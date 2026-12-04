import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  findStoredOrderByIdOrKey,
  getStoredOrders,
  insertStoredOrder,
  supabaseAdmin,
  updateStoredOrderStatus
} from '../../services/dbService.js';
import {
  appendShipmentCheckpoint,
  getOrCreateShipment,
  ShipmentStatus,
  toOrderOwnerShipmentRecord
} from '../logistics/logisticsService.js';
import { evaluateVoucher, evaluateVoucherAsync } from '../retail/retailRoutes.js';
import { isPrivilegedRole, optionalFirebaseAuth, requireFirebaseAuth } from '../../middleware/requireFirebaseAuth.js';
import { isStoreOwnedByUser } from '../vendors/vendorService.js';
import { createUserNotification } from '../notifications/notificationService.js';
import { isLiveDatabaseConfigured } from '../../config/env.js';
import { asyncRoute } from '../../utils/asyncRoute.js';

export const orderRouter = Router();

export type OrderLifecycleStatus = 'confirmed' | 'preparing' | 'in_transit' | 'delivered';

interface ServerOrderRecord {
  id: string;
  createdAt: string;
  status: OrderLifecycleStatus;
  trackingStep: number;
  deliveryAddress: string;
  paymentMethod: string;
  estimatedArrival: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount?: number;
  promoCode?: string;
  promoOfferId?: string;
  total: number;
  items: any[];
  customerId?: string;
  buyerName?: string;
  buyerPhone?: string;
  storeId?: string;
  storeName?: string;
  prescriptionId?: string;
  riderName?: string;
  riderPhone?: string;
  idempotencyKey?: string;
  updatedAt?: string;
}

const serverOrders: ServerOrderRecord[] = [];

const createPublicOrderId = () => `PKM-${randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`;

const STATUS_TO_STEP: Record<OrderLifecycleStatus, number> = {
  confirmed: 1,
  preparing: 2,
  in_transit: 3,
  delivered: 4
};

const VALID_TRANSITIONS: Record<OrderLifecycleStatus, OrderLifecycleStatus[]> = {
  confirmed: ['preparing', 'in_transit', 'delivered'],
  preparing: ['in_transit', 'delivered'],
  in_transit: ['delivered'],
  delivered: []
};

const STATUS_TO_SHIPMENT: Record<OrderLifecycleStatus, ShipmentStatus> = {
  confirmed: 'PENDING',
  preparing: 'PICKUP_ASSIGNED',
  in_transit: 'OUT_FOR_DELIVERY',
  delivered: 'DELIVERED'
};

export async function persistOrderStatusUpdate(
  order: Pick<ServerOrderRecord, 'id' | 'status' | 'trackingStep' | 'updatedAt'>,
  status: OrderLifecycleStatus,
  updatedAt: string,
  persist: typeof updateStoredOrderStatus = updateStoredOrderStatus
): Promise<boolean> {
  if (!(await persist(order.id, status, updatedAt))) return false;

  order.status = status;
  order.trackingStep = STATUS_TO_STEP[status];
  order.updatedAt = updatedAt;
  return true;
}

// GET /api/orders
orderRouter.get('/', requireFirebaseAuth, asyncRoute(async (_req: Request, res: Response) => {
  const auth = res.locals.auth;
  const privileged = isPrivilegedRole(auth);
  const orders = await getStoredOrders(
    privileged ? serverOrders : serverOrders.filter((o) => o.customerId === auth.uid),
    auth.uid,
    privileged
  );
  res.json({ orders });
}));

// GET /api/orders/:id
orderRouter.get('/:id', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const order =
    (await findStoredOrderByIdOrKey(req.params.id)) ||
    serverOrders.find((o) => o.id === req.params.id || o.idempotencyKey === req.params.id);

  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const auth = res.locals.auth;
  if (!isPrivilegedRole(auth) && order.customerId !== auth.uid) {
    res.status(403).json({ error: 'Not authorized to view this order.' });
    return;
  }

  const shipment = getOrCreateShipment(order.id, {
    dropLocation: order.deliveryAddress,
    shippingFee: order.deliveryFee
  });
  res.json({ order, shipment: toOrderOwnerShipmentRecord(shipment) });
}));

// GET /api/orders/:id/track (Public zero-PII status & milestone projection)
orderRouter.get('/:id/track', asyncRoute(async (req: Request, res: Response) => {
  const order =
    (await findStoredOrderByIdOrKey(req.params.id)) ||
    serverOrders.find((o) => o.id === req.params.id || o.idempotencyKey === req.params.id);

  if (!order) {
    res.status(404).json({ success: false, error: 'Order not found.' });
    return;
  }

  const shipment = getOrCreateShipment(order.id, {
    dropLocation: order.deliveryAddress,
    shippingFee: order.deliveryFee,
  });

  res.json({
    success: true,
    order: {
      id: order.id,
      status: order.status,
      trackingStep: order.trackingStep,
      estimatedArrival: order.estimatedArrival,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      storeName: order.storeName,
    },
    shipment: {
      trackingNumber: shipment.trackingNumber,
      orderId: shipment.orderId,
      courierPartner: shipment.courierPartner,
      status: shipment.status,
      estimatedDelivery: shipment.estimatedDelivery,
      etaText: shipment.etaText,
      checkpoints: shipment.checkpoints,
      updatedAt: shipment.updatedAt,
    }
  });
}));

async function calculateAuthoritativeOrderTotals(params: {
  items: any[];
  promoCode?: string;
  storeId?: string | null;
  buyerUid?: string | null;
}) {
  const sanitizedItems = Array.isArray(params.items) ? params.items : [];
  const uuidIds = sanitizedItems
    .map((item) => item?.product?.id || item?.productId || item?.id)
    .filter((id): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id));

  const authoritativePriceMap = new Map<string, number>();
  if (supabaseAdmin && uuidIds.length > 0) {
    try {
      const [{ data: listingRows }, { data: legacyProdRows }] = await Promise.all([
        supabaseAdmin
          .from('seller_listings')
          .select('id, price')
          .in('id', uuidIds)
          .eq('is_active', true),
        supabaseAdmin
          .from('products')
          .select('id, price')
          .in('id', uuidIds)
          .eq('in_stock', true),
      ]);

      for (const row of [...(listingRows || []), ...(legacyProdRows || [])]) {
        const price = Number(row.price);
        if (Number.isFinite(price) && price >= 0) {
          authoritativePriceMap.set(row.id, price);
        }
      }
    } catch {
      // Fallback gracefully when DB client unavailable
    }
  }

  let computedSubtotal = 0;
  for (const item of sanitizedItems) {
    const itemId = String(item?.product?.id || item?.productId || item?.id || '');
    const dbUnitPrice = authoritativePriceMap.get(itemId);

    // Production orders must use a price resolved from a live catalog record.
    if (
      dbUnitPrice === undefined &&
      isLiveDatabaseConfigured() &&
      process.env.NODE_ENV === 'production'
    ) {
      throw new Error('AUTHORITATIVE_SKU_NOT_FOUND');
    }

    const rawUnit = dbUnitPrice !== undefined
      ? dbUnitPrice
      : Number(item?.product?.price ?? item?.price ?? 0);
    const safeUnit = Number.isFinite(rawUnit) && rawUnit >= 0 ? rawUnit : 0;
    const rawQty = Number(item?.quantity ?? 1);
    const safeQty = Number.isFinite(rawQty) ? Math.max(1, Math.min(10000, Math.floor(rawQty))) : 1;
    computedSubtotal += safeUnit * safeQty;
  }

  const subtotal = Number(computedSubtotal.toFixed(2));
  const rawDeliveryFee = subtotal > 2000 || subtotal === 0 ? 0 : 60;
  const tax = Number((subtotal * 0.05).toFixed(2));
  const promoCode = params.promoCode ? String(params.promoCode).trim().toUpperCase() : undefined;

  let discount = 0;
  let effectiveDeliveryFee = rawDeliveryFee;
  let promoOfferId: string | undefined = undefined;

  if (promoCode) {
    const categories = sanitizedItems.map((i: any) => String(i?.product?.category || i?.category || ''));
    const itemProductIds = sanitizedItems
      .map((i: any) => String(i?.product?.id || i?.productId || i?.id || ''))
      .filter(Boolean);

    const evalResult = await evaluateVoucherAsync({
      rawCode: promoCode,
      subtotalBdt: subtotal,
      categories,
      itemProductIds,
      storeId: params.storeId,
      buyerUid: params.buyerUid,
    });

    if (!evalResult.valid) {
      const err = new Error(evalResult.message || `Promo code "${promoCode}" is invalid or expired.`);
      (err as any).code = 'PROMO_INVALID';
      throw err;
    }

    discount = evalResult.discountBdt;
    promoOfferId = evalResult.offerId;
    if (evalResult.freeShipping) {
      effectiveDeliveryFee = 0;
    }
  }

  const total = Math.max(0, Number((subtotal + effectiveDeliveryFee + tax - discount).toFixed(2)));
  return {
    subtotal,
    deliveryFee: effectiveDeliveryFee,
    tax,
    discount,
    promoCode: discount > 0 || (promoCode && effectiveDeliveryFee === 0) ? promoCode : undefined,
    promoOfferId,
    total
  };
}

// POST /api/orders
orderRouter.post('/', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const requestedPaymentMethod =
    typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod.trim() : '';
  if (requestedPaymentMethod && requestedPaymentMethod !== 'Cash on Delivery') {
    res.status(400).json({ error: 'Only Cash on Delivery is currently available for orders.' });
    return;
  }

  const auth = res.locals.auth;
  if (!auth?.uid) {
    res.status(401).json({ error: 'Sign in to place an order. Guest checkout is not available yet.' });
    return;
  }

  const idempotencyKey =
    (req.headers['x-idempotency-key'] as string) || req.body?.idempotencyKey;

  if (idempotencyKey) {
    const existing =
      (await findStoredOrderByIdOrKey(idempotencyKey)) ||
      serverOrders.find((o) => o.idempotencyKey === idempotencyKey);
    if (existing) {
      if (existing.customerId !== auth.uid && !isPrivilegedRole(auth)) {
        res.status(403).json({ error: 'Not authorized to access this order.' });
        return;
      }
      const shipment = getOrCreateShipment(existing.id, {
        dropLocation: existing.deliveryAddress,
        shippingFee: existing.deliveryFee
      });
      res.status(200).json({
        success: true,
        order: existing,
        shipment: toOrderOwnerShipmentRecord(shipment)
      });
      return;
    }
  }

  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0) {
    res.status(400).json({ error: 'At least one order item is required.' });
    return;
  }

  let totals: Awaited<ReturnType<typeof calculateAuthoritativeOrderTotals>>;
  try {
    totals = await calculateAuthoritativeOrderTotals({
      items,
      promoCode: req.body?.promoCode,
      storeId: req.body?.storeId ? String(req.body.storeId) : undefined,
      buyerUid: auth.uid,
    });
  } catch (err: any) {
    if (err?.message === 'AUTHORITATIVE_SKU_NOT_FOUND') {
      res.status(400).json({ error: 'One or more ordered SKUs could not be verified in the catalog.' });
      return;
    }
    if (err?.code === 'PROMO_INVALID') {
      res.status(400).json({ error: err.message });
      return;
    }
    throw err;
  }

  const orderId = createPublicOrderId();
  const nowIso = new Date().toISOString();
  const newOrder: ServerOrderRecord = {
    id: orderId,
    customerId: auth.uid,
    createdAt: nowIso,
    status: 'confirmed',
    trackingStep: 1,
    deliveryAddress: String(req.body?.deliveryAddress || 'Dhaka, Bangladesh').slice(0, 300),
    paymentMethod: 'Cash on Delivery',
    estimatedArrival: String(req.body?.estimatedArrival || '45 mins').slice(0, 60),
    subtotal: totals.subtotal,
    deliveryFee: totals.deliveryFee,
    tax: totals.tax,
    discount: totals.discount,
    promoCode: totals.promoCode,
    promoOfferId: totals.promoOfferId,
    total: totals.total,
    items,
    buyerName: req.body?.buyerName ? String(req.body.buyerName).slice(0, 100) : undefined,
    buyerPhone: req.body?.buyerPhone ? String(req.body.buyerPhone).slice(0, 32) : undefined,
    storeId: req.body?.storeId ? String(req.body.storeId).slice(0, 120) : undefined,
    storeName: req.body?.storeName ? String(req.body.storeName).slice(0, 120) : undefined,
    prescriptionId: req.body?.prescriptionId ? String(req.body.prescriptionId).slice(0, 120) : undefined,
    idempotencyKey,
    updatedAt: nowIso
  };

  const persisted = await insertStoredOrder({
    ...newOrder,
    ...(auth.email ? { customerEmail: auth.email, customerEmailVerified: Boolean(auth.emailVerified) } : {}),
  });
  if (!persisted) {
    res.status(503).json({ error: 'We could not save your order. Please try again later.' });
    return;
  }
  serverOrders.unshift(newOrder);

  const shipment = getOrCreateShipment(newOrder.id, {
    dropLocation: newOrder.deliveryAddress,
    shippingFee: newOrder.deliveryFee
  });

  if (newOrder.customerId) {
    void createUserNotification({
      authUid: newOrder.customerId,
      type: 'order',
      title: `Order Confirmed · ${newOrder.id}`,
      message: `Your order totaling ৳${newOrder.total.toLocaleString()} is confirmed (${newOrder.paymentMethod}).`,
      actionTab: 'orders',
      linkId: newOrder.id,
    });
  }

  res.status(201).json({
    success: true,
    order: newOrder,
    shipment: toOrderOwnerShipmentRecord(shipment)
  });
}));

// POST /api/orders/:id/reorder
orderRouter.post('/:id/reorder', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const previous =
    (await findStoredOrderByIdOrKey(req.params.id)) ||
    serverOrders.find((o) => o.id === req.params.id || o.idempotencyKey === req.params.id);
  const auth = res.locals.auth;
  if (previous && !isPrivilegedRole(auth) && previous.customerId !== auth.uid) {
    res.status(403).json({ error: 'Not authorized to reorder this order.' });
    return;
  }

  const sourceOrder = previous;

  if (!sourceOrder) {
    res.status(404).json({ error: 'Original order not found for reorder' });
    return;
  }

  const sourceItems = Array.isArray(sourceOrder.items) ? sourceOrder.items : [];
  if (sourceItems.length === 0) {
    res.status(400).json({ error: 'Original order contains no items to reorder.' });
    return;
  }
  let totals: Awaited<ReturnType<typeof calculateAuthoritativeOrderTotals>>;
  try {
    totals = await calculateAuthoritativeOrderTotals({
      items: sourceItems,
      promoCode: sourceOrder.promoCode,
      storeId: sourceOrder.storeId,
      buyerUid: auth.uid,
    });
  } catch (err: any) {
    if (err?.code === 'PROMO_INVALID') {
      totals = await calculateAuthoritativeOrderTotals({
        items: sourceItems,
        promoCode: undefined,
        storeId: sourceOrder.storeId,
        buyerUid: auth.uid,
      });
    } else if (err?.message === 'AUTHORITATIVE_SKU_NOT_FOUND') {
      res.status(400).json({ error: 'One or more ordered SKUs could not be verified in the catalog.' });
      return;
    } else {
      throw err;
    }
  }

  const nextId = createPublicOrderId();
  const nowIso = new Date().toISOString();
  const cloned: ServerOrderRecord = {
    id: nextId,
    customerId: auth.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
    status: 'confirmed',
    trackingStep: 1,
    deliveryAddress: String(sourceOrder.deliveryAddress || 'Dhaka, Bangladesh').slice(0, 300),
    paymentMethod: 'Cash on Delivery',
    estimatedArrival: '40 mins',
    subtotal: totals.subtotal,
    deliveryFee: totals.deliveryFee,
    tax: totals.tax,
    discount: totals.discount,
    promoCode: totals.promoCode,
    promoOfferId: totals.promoOfferId,
    total: totals.total,
    items: sourceItems,
    buyerName: sourceOrder.buyerName,
    buyerPhone: sourceOrder.buyerPhone,
    storeId: sourceOrder.storeId,
    storeName: sourceOrder.storeName
  };

  const persisted = await insertStoredOrder({
    ...cloned,
    ...(auth.email ? { customerEmail: auth.email, customerEmailVerified: Boolean(auth.emailVerified) } : {}),
  });
  if (!persisted) {
    res.status(503).json({ error: 'We could not save your order. Please try again later.' });
    return;
  }
  serverOrders.unshift(cloned);

  const shipment = getOrCreateShipment(cloned.id, {
    dropLocation: cloned.deliveryAddress,
    shippingFee: cloned.deliveryFee
  });

  res.status(201).json({
    success: true,
    order: cloned,
    shipment: toOrderOwnerShipmentRecord(shipment)
  });
}));

const handleUpdateStatus = asyncRoute(async (req: Request, res: Response) => {
  const targetStatus = req.body?.status as OrderLifecycleStatus | undefined;
  const validStatuses: OrderLifecycleStatus[] = [
    'confirmed',
    'preparing',
    'in_transit',
    'delivered'
  ];

  if (!targetStatus || !validStatuses.includes(targetStatus)) {
    res.status(400).json({ error: 'Valid lifecycle status is required' });
    return;
  }

  const auth = res.locals.auth;
  const order =
    serverOrders.find((o) => o.id === req.params.id || o.idempotencyKey === req.params.id) ||
    (await findStoredOrderByIdOrKey(req.params.id));

  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const isAdmin = isPrivilegedRole(auth);
  const isOwningVendor = await isStoreOwnedByUser(order.storeId, auth.uid);
  const isBuyerConfirmingDelivery =
    order.customerId === auth.uid &&
    targetStatus === 'delivered' &&
    order.status === 'in_transit';

  if (!isAdmin && !isOwningVendor && !isBuyerConfirmingDelivery) {
    res.status(403).json({ error: 'Not authorized to update this order status.' });
    return;
  }

  if (order.status !== targetStatus) {
    const allowed = VALID_TRANSITIONS[order.status] || [];
    if (!allowed.includes(targetStatus)) {
      res.status(400).json({
        error: `Cannot transition order from ${order.status} to ${targetStatus}`
      });
      return;
    }
  }

  const nowIso = new Date().toISOString();
  const persisted = await persistOrderStatusUpdate(order, targetStatus, nowIso);
  if (!persisted) {
    res.status(503).json({ error: 'We could not save the order status. Please try again later.' });
    return;
  }

  const shipmentStatus = STATUS_TO_SHIPMENT[targetStatus];
  const shipment = appendShipmentCheckpoint(
    order.id,
    shipmentStatus,
    req.body?.checkpointMessage,
    req.body?.checkpointLocation
  );

  if (order.customerId) {
    const labelMap: Record<OrderLifecycleStatus, string> = {
      confirmed: 'Confirmed',
      preparing: 'Preparing',
      in_transit: 'Out for Delivery',
      delivered: 'Delivered',
    };
    void createUserNotification({
      authUid: order.customerId,
      type: 'order',
      title: `Order ${labelMap[targetStatus]} · ${order.id}`,
      message: `Order status updated to ${labelMap[targetStatus]} via ${shipment.courierPartner}.`,
      actionTab: 'orders',
      linkId: order.id,
    });
  }

  res.json({
    success: true,
    order,
    shipment: toOrderOwnerShipmentRecord(shipment)
  });
});

orderRouter.patch('/:id/status', requireFirebaseAuth, handleUpdateStatus);
orderRouter.put('/:id/status', requireFirebaseAuth, handleUpdateStatus);

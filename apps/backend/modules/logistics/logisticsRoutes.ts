import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  appendShipmentCheckpoint,
  assignCourierToShipment,
  computeLogisticsQuote,
  CourierPartner,
  createLogisticsDispatch,
  createReturnPickup,
  canAccessShipmentOutboundPayload,
  canUpdateShipmentCheckpoint,
  canVerifyShipmentPodForProfile,
  findShipmentPersistent,
  getFleetVehicleById,
  getNearbyFleetVehicles,
  listLogisticsDispatches,
  listReturnPickups,
  listShipmentsPersistent,
  loadShipmentPersistent,
  registerFleetVehicle,
  ShipmentStatus,
  toPublicFleetVehicle,
  toPublicShipmentRecord,
  toggleFleetVehicleAvailability,
  verifyShipmentPod
} from './logisticsService.js';
import {
  buildOutboundCourierPayload,
  mapPartnerStatusToShipmentStatus,
  normalizeCourierPartner,
  verifyWebhookSignature
} from './courierAdapters.js';
import { evaluateStoreGeofence, rankHyperlocalProviders } from './distanceEngine.js';
import { LogisticsVehicleClass, VEHICLE_TARIFF_TABLE } from './tariffConfig.js';
import { isPrivilegedRole, optionalFirebaseAuth, requireFirebaseAuth, requireRole } from '../../middleware/requireFirebaseAuth.js';
import { podVerificationRateLimiter } from '../../middleware/rateLimit.js';
import { backendEnv, isCourierWebhookConfigured, isLiveDatabaseConfigured } from '../../config/env.js';
import {
  findStoredOrderByIdOrKey,
  getStoredShipmentAuthorization,
  resolveCourierProfileIdByAuthUid,
  upsertStoredShipmentWaybill
} from '../../services/dbService.js';
import { isStoreOwnedByUser } from '../vendors/vendorService.js';
import { asyncRoute } from '../../utils/asyncRoute.js';

export const logisticsRouter = Router();

// POST /api/logistics/quote
logisticsRouter.post('/quote', (req: Request, res: Response) => {
  const {
    vehicleClass,
    distanceKm,
    pickupCoords,
    dropCoords,
    weightKg,
    stopCount,
    rentalHours,
    weatherMode,
    dispatchType
  } = req.body;

  const targetClass: LogisticsVehicleClass =
    vehicleClass && vehicleClass in VEHICLE_TARIFF_TABLE ? vehicleClass : 'bike';

  const quote = computeLogisticsQuote({
    vehicleClass: targetClass,
    distanceKm: distanceKm ? Number(distanceKm) : undefined,
    pickupCoords,
    dropCoords,
    weightKg: weightKg ? Number(weightKg) : undefined,
    stopCount: stopCount ? Number(stopCount) : 1,
    rentalHours: rentalHours ? Number(rentalHours) : undefined,
    weatherMode,
    dispatchType
  });

  res.json({
    success: true,
    quote
  });
});

// POST /api/logistics/geofence-check
logisticsRouter.post('/geofence-check', (req: Request, res: Response) => {
  const { storeLat, storeLng, buyerLat, buyerLng, serviceRadiusKm, prepMinutes } = req.body;

  if (
    storeLat == null ||
    storeLng == null ||
    buyerLat == null ||
    buyerLng == null
  ) {
    res.status(400).json({ error: 'storeLat, storeLng, buyerLat, and buyerLng are required' });
    return;
  }

  const evaluation = evaluateStoreGeofence({
    storeLat: Number(storeLat),
    storeLng: Number(storeLng),
    buyerLat: Number(buyerLat),
    buyerLng: Number(buyerLng),
    serviceRadiusKm: serviceRadiusKm ? Number(serviceRadiusKm) : 5,
    prepMinutes: prepMinutes ? Number(prepMinutes) : 12
  });

  res.json({
    success: true,
    geofence: evaluation
  });
});

// POST /api/logistics/hyperlocal/rank
logisticsRouter.post('/hyperlocal/rank', (req: Request, res: Response) => {
  const { buyerLat, buyerLng, radiusKm, providers } = req.body || {};

  if (buyerLat == null || buyerLng == null || !Array.isArray(providers)) {
    res.status(400).json({ error: 'buyerLat, buyerLng, and providers[] are required' });
    return;
  }

  const ranked = rankHyperlocalProviders({
    buyerLat: Number(buyerLat),
    buyerLng: Number(buyerLng),
    radiusKm: radiusKm ? Number(radiusKm) : 5,
    providers
  });

  res.json({
    success: true,
    ranked
  });
});

// GET /api/logistics/shipments
logisticsRouter.get(
  '/shipments',
  requireFirebaseAuth,
  requireRole(['vendor', 'driver', 'logistics', 'moderator', 'admin', 'super_admin']),
  asyncRoute(async (_req: Request, res: Response) => {
    const auth = res.locals.auth;
    const privileged = isPrivilegedRole(auth);
    const shipments = await listShipmentsPersistent();
    const visible = privileged
      ? shipments
      : shipments.filter(
          (s) => Boolean(auth?.profileId && s.assignedCourierProfileId === auth.profileId)
        );
    res.json({
      success: true,
      shipments: visible.map(toPublicShipmentRecord)
    });
  })
);

// GET /api/logistics/shipments/:orderId
logisticsRouter.get('/shipments/:orderId', optionalFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const existing = await findShipmentPersistent(orderId);
  if (!existing) {
    res.status(404).json({ error: 'Shipment not found.' });
    return;
  }

  res.json({
    success: true,
    shipment: toPublicShipmentRecord(existing)
  });
}));

// GET /api/logistics/shipments/:orderId/outbound-payload
logisticsRouter.get(
  '/shipments/:orderId/outbound-payload',
  requireFirebaseAuth,
  asyncRoute(async (req: Request, res: Response) => {
    const { orderId } = req.params;
    const auth = res.locals.auth;
    const access = await getStoredShipmentAuthorization(orderId);
    if (access.status === 'unavailable') {
      res.status(503).json({ error: 'Shipment authorization is temporarily unavailable.' });
      return;
    }
    if (access.status === 'not-found') {
      res.status(404).json({ error: 'Shipment not found.' });
      return;
    }
    if (!access.hasStoredShipment) {
      res.status(404).json({ error: 'Persisted shipment not found.' });
      return;
    }

    const roles = [auth?.role, ...(auth?.roles || [])];
    const isLogisticsOrAdmin = roles.some(
      (role: string | undefined) =>
        role === 'logistics' || role === 'admin' || role === 'super_admin'
    );
    if (
      !canAccessShipmentOutboundPayload(
        auth?.profileId,
        access.assignedCourierProfileId,
        isLogisticsOrAdmin
      )
    ) {
      res.status(403).json({ error: 'Not authorized to access this courier payload.' });
      return;
    }

    const shipment = await loadShipmentPersistent(orderId);
    if (!shipment) {
      res.status(503).json({ error: 'Persisted shipment data is temporarily unavailable.' });
      return;
    }
    res.json({
      success: true,
      partner: shipment.courierPartner,
      payload: buildOutboundCourierPayload(shipment)
    });
  })
);

// POST /api/logistics/webhooks/:partner (Signed external courier status updates)
logisticsRouter.post('/webhooks/:partner', asyncRoute(async (req: Request, res: Response) => {
  const partner = normalizeCourierPartner(req.params.partner);
  if (!partner) {
    res.status(400).json({ error: 'Unsupported courier partner.' });
    return;
  }

  if (!isCourierWebhookConfigured()) {
    res.status(503).json({
      error: 'Courier webhook secret is not configured. External tracking updates remain fail-closed.'
    });
    return;
  }

  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  const isSignatureValid = verifyWebhookSignature({
    rawBody,
    bodyFallback: req.body,
    providedSignature: req.header('x-courier-signature') || req.header('x-webhook-signature'),
    providedSecretHeader: req.header('x-courier-secret'),
    authorizationHeader: req.header('authorization'),
    secret: backendEnv.courierWebhookSecret
  });

  if (!isSignatureValid) {
    res.status(401).json({ error: 'Invalid or missing courier webhook signature.' });
    return;
  }

  const body = req.body || {};
  const lookupKey = String(
    body.trackingNumber ||
      body.tracking_code ||
      body.consignment_id ||
      body.orderId ||
      body.merchant_order_id ||
      ''
  ).trim();

  if (!lookupKey) {
    res.status(400).json({ error: 'trackingNumber, consignment_id, or orderId is required.' });
    return;
  }

  const existing = await findShipmentPersistent(lookupKey);
  if (!existing && !body.orderId) {
    res.status(404).json({ error: 'Matching waybill or order not found for tracking update.' });
    return;
  }

  const rawPartnerStatus = String(
    body.status || body.delivery_status || body.order_status || 'IN_TRANSIT'
  );
  const mappedStatus = mapPartnerStatusToShipmentStatus(partner, rawPartnerStatus);
  const message =
    typeof body.message === 'string' && body.message.trim()
      ? `${partner}: ${body.message.trim().slice(0, 240)}`
      : `${partner} webhook update (${rawPartnerStatus})`;
  const location =
    typeof body.location === 'string' && body.location.trim()
      ? body.location.trim().slice(0, 140)
      : undefined;

  const targetOrderId = existing ? existing.orderId : String(body.orderId);
  const updated = appendShipmentCheckpoint(targetOrderId, mappedStatus, message, location);
  const persisted = await upsertStoredShipmentWaybill(updated);

  res.json({
    success: true,
    partner,
    mappedStatus,
    persisted,
    shipment: toPublicShipmentRecord(updated)
  });
}));

// POST /api/logistics/shipments/:orderId/checkpoint
logisticsRouter.post(
  '/shipments/:orderId/checkpoint',
  requireFirebaseAuth,
  requireRole(['vendor', 'driver', 'logistics', 'moderator', 'admin', 'super_admin']),
  asyncRoute(async (req: Request, res: Response) => {
    const { orderId } = req.params;
    const { status, message, location } = req.body as {
      status?: ShipmentStatus;
      message?: string;
      location?: string;
    };

    const validStatuses: ShipmentStatus[] = [
      'PENDING',
      'PICKUP_ASSIGNED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'RETURN_REQUESTED',
      'CANCELLED'
    ];

    const targetStatus: ShipmentStatus =
      status && validStatuses.includes(status) ? status : 'IN_TRANSIT';

    const auth = res.locals.auth;
    const access = await getStoredShipmentAuthorization(orderId);
    if (access.status === 'unavailable') {
      res.status(503).json({ error: 'Shipment authorization is temporarily unavailable.' });
      return;
    }
    if (access.status === 'not-found' || !access.hasStoredShipment) {
      res.status(404).json({ error: 'Shipment not found.' });
      return;
    }

    const roles = [auth?.role, ...(auth?.roles || [])];
    const isLogisticsOrAdmin = roles.some(
      (role: string | undefined) =>
        role === 'logistics' || role === 'admin' || role === 'super_admin'
    );
    if (
      !canUpdateShipmentCheckpoint(
        auth?.profileId,
        access.assignedCourierProfileId,
        isLogisticsOrAdmin
      )
    ) {
      res.status(403).json({ error: 'Not authorized to update this shipment.' });
      return;
    }

    const shipment = await loadShipmentPersistent(orderId);
    if (!shipment) {
      res.status(503).json({ error: 'Persisted shipment data is temporarily unavailable.' });
      return;
    }

    const updated = appendShipmentCheckpoint(orderId, targetStatus, message, location);
    if (!(await upsertStoredShipmentWaybill(updated))) {
      res.status(503).json({ error: 'Shipment checkpoint could not be saved.' });
      return;
    }
    res.json({
      success: true,
      shipment: toPublicShipmentRecord(updated)
    });
  })
);

// POST /api/logistics/shipments/:orderId/verify-pod
logisticsRouter.post(
  '/shipments/:orderId/verify-pod',
  requireFirebaseAuth,
  podVerificationRateLimiter,
  asyncRoute(async (req: Request, res: Response) => {
    const { orderId } = req.params;
    const { otp, recipientName, photoDataUrl, signatureDataUrl } = req.body;

    if (!otp) {
      res.status(400).json({ error: '4-digit recipient Delivery OTP is required.' });
      return;
    }

    const auth = res.locals.auth;
    const access = await getStoredShipmentAuthorization(orderId);
    if (access.status === 'unavailable') {
      res.status(503).json({ error: 'Shipment authorization is temporarily unavailable.' });
      return;
    }
    if (access.status === 'not-found') {
      res.status(404).json({ error: 'Shipment not found.' });
      return;
    }
    if (!access.hasStoredShipment) {
      res.status(404).json({ error: 'Persisted shipment not found.' });
      return;
    }

    const authRoles = [auth?.role, ...(auth?.roles || [])];
    const isAdmin = authRoles.some(
      (role: string | undefined) => role === 'admin' || role === 'super_admin'
    );
    if (
      !canVerifyShipmentPodForProfile(
        auth?.profileId,
        access.orderOwnerProfileId,
        access.assignedCourierProfileId,
        isAdmin
      )
    ) {
      res.status(403).json({ error: 'Not authorized to verify this shipment.' });
      return;
    }

    if (!(await loadShipmentPersistent(orderId))) {
      res.status(503).json({ error: 'Persisted shipment data is temporarily unavailable.' });
      return;
    }

    const result = await verifyShipmentPod(orderId, {
      otp: String(otp),
      recipientName,
      photoDataUrl,
      signatureDataUrl,
      userId: auth.uid,
      isPrivileged: isAdmin
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    if (!result.shipment) {
      res.status(500).json({ error: 'POD verification completed without shipment data.' });
      return;
    }

    res.json({
      success: true,
      shipment: toPublicShipmentRecord(result.shipment),
      escrowReleased: result.escrowReleased
    });
  }));

// POST /api/logistics/shipments/:orderId/assign-courier
logisticsRouter.post('/shipments/:orderId/assign-courier', requireFirebaseAuth, requireRole(['vendor', 'driver', 'logistics', 'moderator', 'admin', 'super_admin']), asyncRoute(async (req: Request, res: Response) => {
  const { orderId } = req.params;
  const { courierPartner, assignedCourierUid } = req.body as {
    courierPartner?: CourierPartner;
    assignedCourierUid?: string;
  };
  const validPartners: CourierPartner[] = ['PaikarForce', 'Steadfast', 'Pathao', 'RedX'];

  if (!courierPartner || !validPartners.includes(courierPartner)) {
    res.status(400).json({ error: 'Invalid courier partner' });
    return;
  }

  const auth = res.locals.auth;
  const roles = [auth?.role, ...(auth?.roles || [])];
  const isLogisticsOrAdmin = roles.some(
    (role: string | undefined) => role === 'admin' || role === 'super_admin' || role === 'logistics'
  );

  if (assignedCourierUid !== undefined && !isLogisticsOrAdmin) {
    res.status(403).json({ error: 'Only logistics staff can assign a courier account.' });
    return;
  }

  if (!isLogisticsOrAdmin) {
    const order = await findStoredOrderByIdOrKey(orderId);
    const isOwningVendor = Boolean(
      order?.storeId && (await isStoreOwnedByUser(order.storeId, auth.uid))
    );
    if (!isOwningVendor) {
      res.status(403).json({ error: 'Only logistics staff or the owning store can assign a courier.' });
      return;
    }
  }

  let assignedCourierProfileId: string | undefined;
  if (assignedCourierUid !== undefined) {
    const courierUid = typeof assignedCourierUid === 'string' ? assignedCourierUid.trim() : '';
    if (!courierUid || courierUid.length > 128) {
      res.status(400).json({ error: 'A valid courier account ID is required.' });
      return;
    }

    const access = await getStoredShipmentAuthorization(orderId);
    if (access.status === 'unavailable') {
      res.status(503).json({ error: 'Shipment authorization is temporarily unavailable.' });
      return;
    }
    if (access.status === 'not-found') {
      res.status(404).json({ error: 'Shipment not found.' });
      return;
    }

    const courierLookup = await resolveCourierProfileIdByAuthUid(courierUid);
    if (courierLookup.status === 'unavailable') {
      res.status(503).json({ error: 'Courier account validation is temporarily unavailable.' });
      return;
    }
    if (courierLookup.status === 'not-found') {
      res.status(400).json({ error: 'Courier account must have an active driver or logistics role.' });
      return;
    }
    assignedCourierProfileId = courierLookup.profileId;
  } else if (isLiveDatabaseConfigured()) {
    const access = await getStoredShipmentAuthorization(orderId);
    if (access.status === 'unavailable') {
      res.status(503).json({ error: 'Shipment authorization is temporarily unavailable.' });
      return;
    }
    if (access.status === 'not-found') {
      res.status(404).json({ error: 'Shipment not found.' });
      return;
    }
  }

  const shipment = assignCourierToShipment(orderId, courierPartner, assignedCourierProfileId);
  if (assignedCourierProfileId) {
    const persisted = await upsertStoredShipmentWaybill(shipment);
    if (!persisted) {
      res.status(503).json({ error: 'Courier assignment could not be saved.' });
      return;
    }
  }

  res.json({
    success: true,
    shipment: toPublicShipmentRecord(shipment)
  });
}));

// GET /api/logistics/returns & POST /api/logistics/returns
logisticsRouter.get('/returns', requireFirebaseAuth, asyncRoute(async (_req: Request, res: Response) => {
  const returns = await listReturnPickups(
    res.locals.auth.uid,
    isPrivilegedRole(res.locals.auth)
  );
  res.json({
    success: true,
    returns
  });
}));

logisticsRouter.post('/returns', requireFirebaseAuth, asyncRoute(async (req: Request, res: Response) => {
  const { orderId, reason, pickupAddress, courierPartner } = req.body;
  if (!orderId || !reason || !pickupAddress) {
    res.status(400).json({ error: 'orderId, reason, and pickupAddress are required' });
    return;
  }

  const auth = res.locals.auth;
  const targetOrderId = String(orderId).trim();
  const privileged = isPrivilegedRole(auth);
  const storedOrder = await findStoredOrderByIdOrKey(targetOrderId);
  if (storedOrder) {
    if (!privileged && storedOrder.customerId !== auth.uid) {
      res.status(403).json({ error: 'Not authorized to request a return for this order.' });
      return;
    }
  } else if (isLiveDatabaseConfigured()) {
    const access = await getStoredShipmentAuthorization(targetOrderId);
    if (access.status === 'unavailable') {
      res.status(503).json({ error: 'Return authorization is temporarily unavailable.' });
      return;
    }
    if (access.status === 'not-found') {
      res.status(404).json({ error: 'Order not found for return pickup.' });
      return;
    }
    if (!privileged && (!auth?.profileId || auth.profileId !== access.orderOwnerProfileId)) {
      res.status(403).json({ error: 'Not authorized to request a return for this order.' });
      return;
    }
  } else if (!privileged) {
    const existingShipment = await findShipmentPersistent(targetOrderId);
    if (!existingShipment) {
      res.status(404).json({ error: 'Order not found for return pickup.' });
      return;
    }
  }

  const returnRecord = await createReturnPickup({
    orderId: targetOrderId,
    userId: auth.uid,
    reason: String(reason),
    pickupAddress: String(pickupAddress),
    courierPartner
  });

  res.status(201).json({
    success: true,
    returnRecord
  });
}));

// GET /api/logistics/vehicles/nearby
logisticsRouter.get('/vehicles/nearby', (req: Request, res: Response) => {
  const type = typeof req.query.type === 'string' ? req.query.type : undefined;
  const includeOffline = req.query.includeOffline === 'true';
  const vehicles = getNearbyFleetVehicles(type, includeOffline).map(toPublicFleetVehicle);

  res.json({
    success: true,
    vehicles,
    meta: { count: vehicles.length }
  });
});

// GET / POST / PATCH /api/logistics/fleet
logisticsRouter.get('/fleet', (_req: Request, res: Response) => {
  res.json({
    success: true,
    vehicles: getNearbyFleetVehicles(undefined, true).map(toPublicFleetVehicle)
  });
});

logisticsRouter.post('/fleet', requireFirebaseAuth, requireRole(['vendor', 'driver', 'logistics', 'moderator', 'admin', 'super_admin']), (req: Request, res: Response) => {
  const { type, model, licensePlate, capacity, driverName, driverPhone, currentArea } = req.body;
  if (!model || !licensePlate || !driverName || !driverPhone) {
    res.status(400).json({ error: 'Model, license plate, driver name, and phone are required.' });
    return;
  }

  const vehicle = registerFleetVehicle({
    ownerUid: res.locals.auth.uid,
    type: type && type in VEHICLE_TARIFF_TABLE ? type : 'bike',
    model: String(model),
    licensePlate: String(licensePlate),
    capacity: String(capacity || ''),
    driverName: String(driverName),
    driverPhone: String(driverPhone),
    currentArea: String(currentArea || 'Dhaka Metro')
  });

  res.status(201).json({
    success: true,
    vehicle
  });
});

logisticsRouter.patch('/fleet/:vehicleId/availability', requireFirebaseAuth, requireRole(['vendor', 'driver', 'logistics', 'moderator', 'admin', 'super_admin']), (req: Request, res: Response) => {
  const { vehicleId } = req.params;
  const auth = res.locals.auth;
  const existing = getFleetVehicleById(vehicleId);
  if (!existing) {
    res.status(404).json({ error: 'Fleet vehicle not found' });
    return;
  }

  const roles = [auth?.role, ...(auth?.roles || [])];
  const canManageAllFleet = isPrivilegedRole(auth) || roles.includes('logistics');
  if (!canManageAllFleet && existing.ownerUid !== auth.uid) {
    res.status(403).json({ error: 'Not authorized to update availability for this fleet vehicle.' });
    return;
  }

  const { isOnline, currentArea } = req.body;
  const updated = toggleFleetVehicleAvailability(vehicleId, isOnline, currentArea);

  if (!updated) {
    res.status(404).json({ error: 'Fleet vehicle not found' });
    return;
  }

  res.json({
    success: true,
    vehicle: toPublicFleetVehicle(updated)
  });
});

// GET /api/logistics/rides
logisticsRouter.get('/rides', requireFirebaseAuth, (_req: Request, res: Response) => {
  const auth = res.locals.auth;
  const all = listLogisticsDispatches();
  const visible = isPrivilegedRole(auth)
    ? all
    : all.filter((d) => d.userId === auth.uid);
  res.json({
    success: true,
    dispatches: visible
  });
});

// POST /api/logistics/rides
logisticsRouter.post('/rides', requireFirebaseAuth, (req: Request, res: Response) => {
  const {
    category,
    vehicleType,
    courierPartner,
    pickupName,
    dropName,
    stops,
    distanceKm,
    weightKg,
    rentalHours,
    dispatchType,
    scheduledAt,
    weatherMode
  } = req.body;

  if (!pickupName || !dropName) {
    res.status(400).json({ error: 'Pickup and destination locations are required' });
    return;
  }

  const dispatch = createLogisticsDispatch({
    userId: res.locals.auth.uid,
    category,
    vehicleType,
    courierPartner,
    pickupName,
    dropName,
    stops: Array.isArray(stops) ? stops : undefined,
    distanceKm: Number(distanceKm || 5),
    weightKg: weightKg ? Number(weightKg) : undefined,
    rentalHours: rentalHours ? Number(rentalHours) : undefined,
    dispatchType,
    scheduledAt,
    weatherMode
  });

  res.status(201).json({
    success: true,
    dispatch
  });
});

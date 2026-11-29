import React, { useEffect, useState } from 'react';
import {
  X,
  Trash2,
  ShoppingBag,
  CreditCard,
  ArrowRight,
  Plus,
  Minus,
  AlertCircle
} from 'lucide-react';
import { CartItem, Order, User } from '@/types';
import { CheckoutSuccessSummary } from '@/features/marketplace/components/CheckoutSuccessSummary';
import { useAuth } from '@/features/auth';

import { getEffectiveUnitPrice } from '@/features/marketplace/utils/commerceUtils';
import { retailApiClient } from '@/features/marketplace/services/retailApiClient';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number, selectedVariant?: string, isWholesale?: boolean) => void;
  onRemoveItem: (productId: string, selectedVariant?: string, isWholesale?: boolean) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
  currentUser?: User;
  initialPromoCode?: string;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  currentUser,
  initialPromoCode,
}) => {
  const { firebaseUser } = useAuth();
  const isAuthenticated = Boolean(firebaseUser);
  const [deliveryAddress, setDeliveryAddress] = useState('House 12, Road 4, Dhanmondi, Dhaka');
  const [promoCode, setPromoCode] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [discount, setDiscount] = useState(0);
  const [freeShippingPromo, setFreeShippingPromo] = useState(false);
  const [promoStatus, setPromoStatus] = useState<{ valid: boolean; text: string } | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // States for registered user quick checkout
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [tempUserDetails, setTempUserDetails] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || '',
    address: currentUser?.location || ''
  });

  useEffect(() => {
    if (currentUser) {
      setTempUserDetails({
        name: currentUser.name,
        phone: currentUser.phone || '',
        address: currentUser.location
      });
    }
  }, [currentUser]);

  const subtotal = items.reduce((acc, item) => {
    const unitPrice = getEffectiveUnitPrice(item.product, item.quantity);
    return acc + (unitPrice * item.quantity);
  }, 0);

  const itemCategories = Array.from(new Set(items.map((item) => item.product.category).filter(Boolean)));

  useEffect(() => {
    if (isOpen && initialPromoCode) {
      setPromoCode(initialPromoCode);
      if (items.length > 0 && subtotal > 0) {
        retailApiClient.validateVoucher(initialPromoCode, subtotal, itemCategories).then((res) => {
          if (res.valid) {
            setDiscount(res.discountBdt);
            setFreeShippingPromo(res.freeShipping);
            setAppliedCode(res.code);
            setPromoStatus({ valid: true, text: res.message });
          } else {
            setDiscount(0);
            setFreeShippingPromo(false);
            setAppliedCode(null);
            setPromoStatus({ valid: false, text: res.message });
          }
        });
      }
    }
  }, [isOpen, initialPromoCode]);

  useEffect(() => {
    if (!isOpen || items.length === 0) {
      setShowClearConfirm(false);
    }
  }, [isOpen, items.length]);

  if (!isOpen) return null;

  const handleConfirmClearAll = () => {
    onClearCart();
    setPromoCode('');
    setAppliedCode(null);
    setDiscount(0);
    setFreeShippingPromo(false);
    setPromoStatus(null);
    setCheckoutError(null);
    setShowClearConfirm(false);
  };

  const baseDeliveryFee = subtotal > 0 ? (subtotal > 2000 ? 0 : 60) : 0;
  const deliveryFee = freeShippingPromo ? 0 : baseDeliveryFee;
  const tax = Number((subtotal * 0.05).toFixed(2));
  const total = Math.max(0, Number((subtotal + deliveryFee + tax - discount).toFixed(2)));

  const handleApplyPromo = async () => {
    const clean = promoCode.trim().toUpperCase();
    if (!clean) {
      setPromoStatus({ valid: false, text: 'Enter a promo code first.' });
      return;
    }

    setIsApplyingPromo(true);
    const res = await retailApiClient.validateVoucher(clean, subtotal, itemCategories);
    setIsApplyingPromo(false);

    if (res.valid) {
      setDiscount(res.discountBdt);
      setFreeShippingPromo(res.freeShipping);
      setAppliedCode(res.code);
      setPromoStatus({ valid: true, text: res.message });
    } else {
      setDiscount(0);
      setFreeShippingPromo(false);
      setAppliedCode(null);
      setPromoStatus({ valid: false, text: res.message });
    }
  };

  const submitCodOrder = async () => {
    if (items.length === 0) return;
    if (!isAuthenticated) {
      setCheckoutError('Sign in to place an order. Guest checkout is not available yet.');
      return;
    }
    setCheckoutError(null);
    setIsProcessing(true);

    const resolvedAddress = tempUserDetails.address || deliveryAddress;
    const resolvedPayment: Order['paymentMethod'] = 'Cash on Delivery';
    const resolvedBuyerName = tempUserDetails.name || currentUser?.name;
    const resolvedBuyerPhone = tempUserDetails.phone || currentUser?.handle;
    const idempotencyKey = `cart-${Date.now()}-${items.length}`;

    try {
      const serverRes = await retailApiClient.createServerOrder({
        idempotencyKey,
        items: [...items],
        subtotal,
        deliveryFee,
        tax,
        promoCode: appliedCode || undefined,
        deliveryAddress: resolvedAddress,
        paymentMethod: resolvedPayment,
        estimatedArrival: '30 - 45 Minutes',
        buyerName: resolvedBuyerName,
        buyerPhone: resolvedBuyerPhone,
        storeId: items[0]?.product.storeId,
        storeName: items[0]?.product.storeName,
      });

      const created = serverRes.order;
      const newOrder: Order = {
        id: created.id,
        createdAt: created.createdAt || new Date().toISOString(),
        items: [...items],
        subtotal: Number(created.subtotal ?? subtotal),
        deliveryFee: Number(created.deliveryFee ?? deliveryFee),
        tax: Number(created.tax ?? tax),
        total: Number(created.total ?? total),
        status: 'confirmed',
        deliveryAddress: created.deliveryAddress || resolvedAddress,
        paymentMethod: (created.paymentMethod || resolvedPayment) as Order['paymentMethod'],
        estimatedArrival: created.estimatedArrival || '30 - 45 Minutes',
        trackingStep: 1,
        buyerName: resolvedBuyerName,
        buyerPhone: resolvedBuyerPhone,
        storeId: created.storeId || items[0]?.product.storeId,
        storeName: created.storeName || items[0]?.product.storeName,
      };

      setConfirmedOrder(newOrder);
      onOrderPlaced(newOrder);
      onClearCart();
      setPromoCode('');
      setAppliedCode(null);
      setDiscount(0);
      setFreeShippingPromo(false);
      setPromoStatus(null);
    } catch (err: any) {
      setCheckoutError(err?.message || 'Unable to place order right now. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePlaceOrder = async () => {
    await submitCodOrder();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div role="dialog" aria-modal="true" aria-labelledby="bag-title" className="relative w-full max-w-lg bg-[var(--pm-card)] text-[var(--pm-text)] sm:border-l border-[var(--pm-border)] shadow-2xl h-full flex flex-col justify-between overflow-y-auto sm:rounded-l-[26px]">

        {/* Header */}
        <div className="p-5 border-b border-[var(--pm-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-5 h-5 text-[#315CFF] shrink-0" />
            <h2 id="bag-title" className="text-lg font-black text-[var(--pm-text)] truncate">
              Your Unified Bag ({items.reduce((a, b) => a + b.quantity, 0)})
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {items.length > 0 && !confirmedOrder && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-[var(--pm-danger)] hover:bg-[var(--pm-danger-soft)] border border-[var(--pm-danger)]/25 transition-all cursor-pointer pm-touch active:scale-95"
                title="Empty entire shopping bag"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                setCheckoutError(null);
                setShowClearConfirm(false);
                onClose();
              }}
              aria-label="Close bag"
              className="p-1.5 rounded-full text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:bg-[var(--pm-surface)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clear All Confirmation Prompt */}
        {showClearConfirm && items.length > 0 && !confirmedOrder && (
          <div
            role="alertdialog"
            aria-label="Confirm clearing shopping bag"
            className="mx-5 mt-4 p-3.5 rounded-2xl bg-[var(--pm-danger-soft)] border border-[var(--pm-danger)]/30 flex flex-col gap-3 animate-fadeIn"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--pm-danger)] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-[var(--pm-text)]">
                  Empty your entire shopping bag?
                </p>
                <p className="text-[var(--pm-muted)] mt-0.5">
                  This will remove all {items.reduce((a, b) => a + b.quantity, 0)} item(s) and reset any applied promo code.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--pm-text)] bg-[var(--pm-card)] border border-[var(--pm-border)] hover:bg-[var(--pm-surface)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClearAll}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[var(--pm-danger)] hover:opacity-90 cursor-pointer"
              >
                Empty Bag
              </button>
            </div>
          </div>
        )}

        {/* Confirmed Order State */}
        {confirmedOrder ? (
          <CheckoutSuccessSummary
            order={confirmedOrder}
            onClose={() => {
              setConfirmedOrder(null);
              onClose();
            }}
          />
        ) : (
          <>
            {/* Bag Items List */}
            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-[var(--pm-surface)] border border-[var(--pm-border)] flex items-center justify-center mx-auto text-[var(--pm-muted)]">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <h4 className="text-base font-bold text-[var(--pm-text)]">
                    Your bag is empty
                  </h4>
                  <p className="text-xs text-[var(--pm-muted)] max-w-xs mx-auto">
                    Add wholesale lots, gourmet meals, retail goods, or service bookings from any commercial portal.
                  </p>
                </div>
              ) : (
                items.map((cartItem) => {
                  const unitPrice = getEffectiveUnitPrice(cartItem.product, cartItem.quantity);
                  const moq = cartItem.product.minWholesaleQty || 20;

                  return (
                    <div
                      key={`${cartItem.product.id}-${cartItem.isWholesale ? 'w' : 'r'}-${cartItem.selectedVariant || 'default'}`}
                      className="p-3.5 rounded-[20px] bg-[var(--pm-surface)] border border-[var(--pm-border)] flex items-start gap-3 shadow-xs"
                    >
                      <img
                        src={cartItem.product.imageUrl}
                        alt={cartItem.product.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-[14px] object-cover shrink-0 bg-[var(--pm-card)] shadow-xs"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className={`text-[10px] font-bold uppercase ${cartItem.isWholesale ? 'text-[var(--pm-success)]' : 'text-[#315CFF]'}`}>
                              {cartItem.isWholesale ? 'B2B Wholesale' : cartItem.product.storeName}
                            </span>
                            <h4 className="text-xs font-bold text-[var(--pm-text)] truncate mt-0.5">
                              {cartItem.product.title}
                            </h4>
                            {cartItem.selectedVariant && (
                              <p className="text-[10px] text-[var(--pm-muted)] truncate">{cartItem.selectedVariant}</p>
                            )}
                            <p className="text-[11px] text-[var(--pm-muted)] font-mono tabular-nums">
                              ৳{unitPrice.toLocaleString()} / unit
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(cartItem.product.id, cartItem.selectedVariant, cartItem.isWholesale)}
                            className="text-[var(--pm-muted)] hover:text-[var(--pm-danger)] p-1 transition-colors cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          <span className="font-mono tabular-nums text-sm font-black text-[var(--pm-text)]">
                            ৳{(unitPrice * cartItem.quantity).toLocaleString()}
                          </span>

                          <div className="flex items-center gap-1 bg-[var(--pm-card)] px-2 py-1 rounded-full border border-[var(--pm-border)] shadow-xs">
                            <button
                              type="button"
                              disabled={cartItem.isWholesale && cartItem.quantity <= moq}
                              onClick={() => onUpdateQuantity(
                                cartItem.product.id,
                                cartItem.quantity - (cartItem.isWholesale ? 10 : 1),
                                cartItem.selectedVariant,
                                cartItem.isWholesale
                              )}
                              className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-[var(--pm-surface)] text-[var(--pm-muted)] disabled:opacity-30 cursor-pointer active:scale-90 transition-transform"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-mono tabular-nums font-black px-2 min-w-[2rem] text-center">
                              {cartItem.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(
                                cartItem.product.id,
                                cartItem.quantity + (cartItem.isWholesale ? 10 : 1),
                                cartItem.selectedVariant,
                                cartItem.isWholesale
                              )}
                              className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-[var(--pm-surface)] text-[var(--pm-muted)] cursor-pointer active:scale-90 transition-transform"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Delivery Details & Payment Form */}
              {items.length > 0 && (
                <div className="space-y-4 pt-3 border-t border-[var(--pm-border)]">
                  {!isAuthenticated || !currentUser ? (
                    <div className="rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4">
                      <p className="text-sm font-bold text-[var(--pm-text)]">Sign in to place an order</p>
                      <p className="mt-1 text-xs text-[var(--pm-muted)]">
                        Guest checkout is not available in the first release. Your bag will be here when you return.
                      </p>
                      <button
                        type="button"
                        onClick={onClose}
                        className="mt-3 text-xs font-bold text-[var(--pm-accent)] hover:underline cursor-pointer"
                      >
                        Close checkout and sign in
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {!isEditingDetails ? (
                        <div className="space-y-3">
                          {currentUser.savedAddresses && currentUser.savedAddresses.length > 0 && (
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                              {currentUser.savedAddresses.map(addr => (
                                <button
                                  key={addr.id}
                                  type="button"
                                  onClick={() => setTempUserDetails({
                                    name: addr.recipientName,
                                    phone: addr.phone,
                                    address: addr.streetAddress + ', ' + addr.city
                                  })}
                                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase whitespace-nowrap border transition-all cursor-pointer ${
                                    tempUserDetails.address === (addr.streetAddress + ', ' + addr.city)
                                      ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] border-transparent shadow-sm'
                                      : 'bg-[var(--pm-surface)] text-[var(--pm-muted)] border-[var(--pm-border)]'
                                  }`}
                                >
                                  {addr.label}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="p-4 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-3">
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold text-[var(--pm-muted)] uppercase">Delivery Address</span>
                                <p className="text-xs font-bold text-[var(--pm-text)]">{tempUserDetails.address || currentUser.location}</p>
                              </div>
                              <button type="button" onClick={() => setIsEditingDetails(true)} className="text-[10px] font-black text-[var(--pm-accent)] uppercase cursor-pointer">Edit</button>
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-[var(--pm-muted)] uppercase">Contact Info</span>
                              <p className="text-xs font-bold text-[var(--pm-text)]">
                                {tempUserDetails.name || currentUser.name} · {tempUserDetails.phone || currentUser.handle}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 p-4 rounded-2xl border border-[var(--pm-accent-border)] bg-[var(--pm-accent-soft)]">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-[var(--pm-muted)] uppercase">Full Name</label>
                            <input
                              type="text"
                              className="w-full p-2 rounded-lg bg-[var(--pm-input)] text-[var(--pm-text)] text-xs border border-[var(--pm-border)] outline-none focus:border-[var(--pm-accent)]"
                              value={tempUserDetails.name}
                              onChange={e => setTempUserDetails({...tempUserDetails, name: e.target.value})}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-[var(--pm-muted)] uppercase">Phone / Handle</label>
                            <input
                              type="text"
                              className="w-full p-2 rounded-lg bg-[var(--pm-input)] text-[var(--pm-text)] text-xs border border-[var(--pm-border)] outline-none focus:border-[var(--pm-accent)]"
                              value={tempUserDetails.phone}
                              onChange={e => setTempUserDetails({...tempUserDetails, phone: e.target.value})}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-[var(--pm-muted)] uppercase">Address</label>
                            <textarea
                              className="w-full p-2 rounded-lg bg-[var(--pm-input)] text-[var(--pm-text)] text-xs border border-[var(--pm-border)] outline-none focus:border-[var(--pm-accent)]"
                              value={tempUserDetails.address}
                              onChange={e => setTempUserDetails({...tempUserDetails, address: e.target.value})}
                            />
                          </div>
                          <button type="button" onClick={() => setIsEditingDetails(false)} className="w-full py-2 rounded-lg bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-xs font-bold cursor-pointer">Save Changes</button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Cash on delivery is the only supported checkout method for now. */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
                      Payment method
                    </label>
                    <div className="p-3 rounded-xl border border-[var(--pm-accent-border)] bg-[var(--pm-accent-soft)]">
                      <p className="text-xs font-bold text-[var(--pm-accent)]">Cash on Delivery</p>
                      <p className="mt-1 text-[11px] text-[var(--pm-muted)]">
                        Pay the courier in cash when your order arrives. Online payment is temporarily unavailable.
                      </p>
                    </div>
                  </div>

                  {/* Server-Validated Promo Code */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder="Promo Code (SUPER10, PAIKAR50, FREEDEL)"
                        className="flex-1 px-4 py-2.5 rounded-full bg-[var(--pm-input)] text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] border border-[var(--pm-border)] focus:outline-none focus:border-[#315CFF]"
                      />
                      <button
                        type="button"
                        disabled={isApplyingPromo}
                        onClick={handleApplyPromo}
                        className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer pm-touch active:scale-95"
                      >
                        {isApplyingPromo ? 'Checking...' : 'Apply'}
                      </button>
                    </div>
                    {promoStatus && (
                      <p className={`text-[11px] font-semibold px-2 ${promoStatus.valid ? 'text-[var(--pm-success)]' : 'text-[var(--pm-danger)]'}`}>
                        {promoStatus.text}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Summary & Checkout */}
            {items.length > 0 && (
              <div className="p-5 border-t border-[var(--pm-border)] bg-[var(--pm-surface)] space-y-3 pb-[calc(20px+env(safe-area-inset-bottom))]">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[var(--pm-muted)]">
                    <span>Subtotal:</span>
                    <span className="font-mono tabular-nums text-[var(--pm-text)]">৳{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--pm-muted)]">
                    <span>Delivery Fee:</span>
                    <span className="font-mono tabular-nums text-[var(--pm-text)]">
                      {deliveryFee === 0 ? 'FREE' : `৳${deliveryFee.toLocaleString()}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--pm-muted)]">
                    <span>VAT / Service Tax (5%):</span>
                    <span className="font-mono tabular-nums text-[var(--pm-text)]">৳{tax.toLocaleString()}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex items-center justify-between text-[var(--pm-success)] font-bold">
                      <span>Discount ({appliedCode}):</span>
                      <span className="font-mono tabular-nums">-৳{discount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between font-extrabold text-base text-[var(--pm-text)] pt-2 border-t border-[var(--pm-border)]">
                    <span>Total Amount:</span>
                    <span className="font-mono tabular-nums text-lg text-[#315CFF]">৳{total.toLocaleString()}</span>
                  </div>
                </div>

                {checkoutError && (
                  <div className="p-2.5 rounded-xl bg-[var(--pm-danger-soft)] border border-[var(--pm-danger)]/30 text-[var(--pm-danger)] text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handlePlaceOrder()}
                  disabled={isProcessing || isEditingDetails || !isAuthenticated || !currentUser}
                  className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] hover:opacity-95 disabled:opacity-40 text-white font-bold text-xs sm:text-sm shadow-lg shadow-[#315CFF]/25 transition-all flex items-center justify-center gap-2 cursor-pointer pm-touch active:scale-[0.98]"
                >
                  <span>
                    {isProcessing
                      ? 'Processing Secure Order...'
                      : !isAuthenticated || !currentUser
                        ? 'Sign in to place order'
                        : `Place Order · ৳${total.toLocaleString()}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
};

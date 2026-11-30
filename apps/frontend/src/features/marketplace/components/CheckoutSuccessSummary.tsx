import React from 'react';
import { CheckCircle2, Receipt, ArrowRight } from 'lucide-react';
import { Order } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

interface CheckoutSuccessSummaryProps {
  order: Order;
  onClose: () => void;
}

export const CheckoutSuccessSummary: React.FC<CheckoutSuccessSummaryProps> = ({ order, onClose }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  return (
    <div className="p-6 space-y-6 animate-fadeIn">
      <div className="text-center space-y-2">
        <div className="w-16 h-16 rounded-full bg-[var(--pm-success)] text-white flex items-center justify-center mx-auto shadow-lg">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h3 className="text-xl font-black text-[var(--pm-text)]">
          {isBn ? 'অর্ডার কনফার্ম হয়েছে!' : 'Order Confirmed!'}
        </h3>
        <p className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
          {isBn
            ? `আপনার অর্ডার ${order.id} সফলভাবে সম্পন্ন হয়েছে।`
            : `Your order ${order.id} has been placed successfully.`}
        </p>
      </div>

      <div className="p-4 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--pm-muted)] uppercase tracking-wider">
          <Receipt className="w-4 h-4" />
          <span>{isBn ? 'অর্ডার বিবরণী' : 'Order Breakdown'}</span>
        </div>
        <div className="space-y-1.5 text-xs text-[var(--pm-muted)]">
          <div className="flex justify-between">
            <span>{isBn ? 'পেমেন্ট' : 'Payment'}</span>
            <span className="font-bold text-[var(--pm-text)]">
              {isBn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{isBn ? 'সাবটোটাল' : 'Subtotal'}</span>
            <span className="font-mono tabular-nums">৳{order.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span>{isBn ? 'ডেলিভারি ফি' : 'Delivery Fee'}</span>
            <span className="font-mono tabular-nums">৳{order.deliveryFee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span>{isBn ? 'ভ্যাট / ট্যাক্স' : 'Tax'}</span>
            <span className="font-mono tabular-nums">৳{order.tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-black text-[var(--pm-text)] pt-2 border-t border-[var(--pm-border)]">
            <span>{isBn ? 'সর্বমোট' : 'Total'}</span>
            <span className="font-mono tabular-nums">৳{order.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-12 py-3.5 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] hover:opacity-95 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer pm-touch"
      >
        <span>{isBn ? 'কেনাকাটা চালিয়ে যান' : 'Continue Shopping'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Send,
  CheckCircle2,
  Clock,
  Building2,
  Phone,
  AlertCircle,
  ThumbsUp,
  XCircle,
  Award,
  Sparkles,
} from 'lucide-react';
import {
  fetchDemandResponsesApi,
  submitDemandResponseApi,
  updateDemandResponseStatusApi,
  markDemandFulfilledApi,
  type DemandResponseItem,
} from '../services/contentPublishingApiClient';

interface DemandResponsesDrawerProps {
  contentId: string;
  demandTitle: string;
  isOwner: boolean;
  lifecycleStatus?: string;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdated?: (newStatus: string) => void;
}

export const DemandResponsesDrawer: React.FC<DemandResponsesDrawerProps> = ({
  contentId,
  demandTitle,
  isOwner,
  lifecycleStatus = 'open',
  isOpen,
  onClose,
  onStatusUpdated,
}) => {
  const [responses, setResponses] = useState<DemandResponseItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Proposal form state (for suppliers / responders)
  const [quotedPrice, setQuotedPrice] = useState<number | ''>('');
  const [quantityOffered, setQuantityOffered] = useState<number | ''>('');
  const [deliveryDays, setDeliveryDays] = useState<number | ''>('');
  const [message, setMessage] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Owner fulfillment modal/prompt
  const [isFulfilling, setIsFulfilling] = useState(false);
  const [fulfillmentNote, setFulfillmentNote] = useState('');
  const [showFulfillConfirm, setShowFulfillConfirm] = useState(false);

  const isClosed = ['fulfilled', 'completed', 'expired', 'archived', 'deleted'].includes(lifecycleStatus);

  const loadResponses = useCallback(async () => {
    if (!contentId || !isOpen) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchDemandResponsesApi(contentId);
      setResponses(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier quotes.');
    } finally {
      setIsLoading(false);
    }
  }, [contentId, isOpen]);

  useEffect(() => {
    if (isOpen) {
      void loadResponses();
    }
  }, [isOpen, loadResponses]);

  if (!isOpen) return null;

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosed) {
      setError('This demand is closed or fulfilled. Further quotes are disabled.');
      return;
    }

    if (!quotedPrice || Number(quotedPrice) <= 0) {
      setError('Please enter a valid quoted price (BDT).');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      await submitDemandResponseApi(contentId, {
        proposedPriceBdt: Number(quotedPrice),
        message: message.trim() || 'Wholesale proposal quote',
        deliveryEta: deliveryDays ? `${deliveryDays} days` : undefined,
      });

      setSuccessMessage('Your proposal quote has been submitted to the buyer!');
      setQuotedPrice('');
      setQuantityOffered('');
      setDeliveryDays('');
      setMessage('');
      setContactPhone('');
      await loadResponses();
      onStatusUpdated?.('responses_received');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit quote.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (
    responseId: string,
    status: 'shortlisted' | 'accepted' | 'rejected'
  ) => {
    setError(null);
    try {
      await updateDemandResponseStatusApi({ contentId, responseId, status });
      await loadResponses();
      if (status === 'accepted') {
        setSuccessMessage('Quote accepted! You can now mark this demand as fulfilled once agreement is complete.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update quote status.');
    }
  };

  const handleMarkFulfilled = async () => {
    setIsFulfilling(true);
    setError(null);
    try {
      await markDemandFulfilledApi(contentId, fulfillmentNote.trim() || 'Fulfilled by buyer agreement');
      setShowFulfillConfirm(false);
      setSuccessMessage('Demand marked as fulfilled! Active quoting has been closed.');
      onStatusUpdated?.('fulfilled');
      await loadResponses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fulfill demand.');
    } finally {
      setIsFulfilling(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demand-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs transition-opacity duration-300"
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl pb-[env(safe-area-inset-bottom)] animate-in slide-in-from-right duration-300"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-50">
          <div className="min-w-0 pr-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                <Building2 className="h-3.5 w-3.5" />
                Demand Sourcing
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium uppercase tracking-wide ${
                  isClosed
                    ? 'bg-slate-200 text-slate-700'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {lifecycleStatus}
              </span>
            </div>
            <h2 id="demand-drawer-title" className="mt-1 truncate text-base font-bold text-slate-900">
              {demandTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Owner Quick Actions Banner */}
          {isOwner && !isClosed && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-indigo-950 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Buyer Sourcing Controls
                  </h4>
                  <p className="mt-0.5 text-xs text-indigo-800">
                    Review incoming quotes below. When you agree with a vendor, accept their proposal or mark this demand fulfilled to stop incoming quotes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFulfillConfirm(true)}
                  className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shadow-xs"
                >
                  Mark Fulfilled
                </button>
              </div>
            </div>
          )}

          {/* Fulfillment Confirmation Prompt */}
          {showFulfillConfirm && (
            <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4 space-y-3">
              <h4 className="text-sm font-bold text-emerald-950">Confirm Demand Fulfillment</h4>
              <p className="text-xs text-emerald-800">
                Marking this demand as fulfilled will immediately close active quoting across PaikarMart and archive the request.
              </p>
              <textarea
                value={fulfillmentNote}
                onChange={(e) => setFulfillmentNote(e.target.value)}
                placeholder="Optional note: supplier name, deal quantity, or fulfillment remarks..."
                rows={2}
                className="w-full rounded-md border border-emerald-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFulfillConfirm(false)}
                  className="rounded-md px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isFulfilling}
                  onClick={handleMarkFulfilled}
                  className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isFulfilling ? 'Closing Demand...' : 'Confirm & Close Demand'}
                </button>
              </div>
            </div>
          )}

          {/* Quotes Section */}
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-slate-900">
                Received Proposals ({responses.length})
              </h3>
              {isLoading && <span className="text-xs text-slate-400">Refreshing...</span>}
            </div>

            {responses.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No vendor proposals submitted yet.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {responses.map((resp) => (
                  <div
                    key={resp.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-slate-900">
                          {resp.responderName || 'Verified Supplier'}
                        </span>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-sm font-bold text-emerald-700">
                            ৳{resp.proposedPriceBdt ? resp.proposedPriceBdt.toLocaleString('en-BD') : '0'}
                          </span>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize ${
                          resp.status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : resp.status === 'shortlisted'
                            ? 'bg-amber-100 text-amber-800'
                            : resp.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {resp.status}
                      </span>
                    </div>

                    {resp.deliveryEta && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3 text-slate-400" />
                        Estimated delivery: {resp.deliveryEta}
                      </p>
                    )}

                    {resp.message && (
                      <p className="mt-2 text-xs text-slate-700 bg-slate-50 p-2 rounded">
                        {resp.message}
                      </p>
                    )}

                    {/* Owner Decision Controls */}
                    {isOwner && !isClosed && (
                      <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
                        {resp.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(resp.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                          >
                            <XCircle className="h-3 w-3" />
                            Reject
                          </button>
                        )}
                        {resp.status !== 'shortlisted' && resp.status !== 'accepted' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(resp.id, 'shortlisted')}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50"
                          >
                            <ThumbsUp className="h-3 w-3" />
                            Shortlist
                          </button>
                        )}
                        {resp.status !== 'accepted' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(resp.id, 'accepted')}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <Award className="h-3 w-3" />
                            Accept Quote
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Supplier Proposal Submission Form (Visible to Non-Owners when Demand is Open) */}
          {!isOwner && !isClosed && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                Submit Your Wholesale Proposal
              </h3>
              <p className="text-xs text-slate-600 mb-3">
                Offer your best wholesale price, quantity, and lead time directly to the buyer.
              </p>

              <form onSubmit={handleSubmitQuote} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Total Quoted Price (৳)*
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      placeholder="e.g. 50000"
                      value={quotedPrice}
                      onChange={(e) =>
                        setQuotedPrice(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Quantity Offered
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 200"
                      value={quantityOffered}
                      onChange={(e) =>
                        setQuantityOffered(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Delivery Lead Time (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 3"
                      value={deliveryDays}
                      onChange={(e) =>
                        setDeliveryDays(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Direct Contact Phone
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 01700000000"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Proposal Note / Specifications
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Describe your stock availability, specifications, or packaging details..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors shadow-xs"
                >
                  <Send className="h-4 w-4" />
                  <span>{isSubmitting ? 'Submitting Quote...' : 'Send Wholesale Proposal'}</span>
                </button>
              </form>
            </div>
          )}

          {isClosed && (
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                This demand has been fulfilled or closed.
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                No new proposals can be submitted for this request.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

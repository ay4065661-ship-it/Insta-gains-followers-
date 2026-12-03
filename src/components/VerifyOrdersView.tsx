import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Search,
  ShieldCheck,
  XCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import type { BoosterOrder, OrderStatus } from '../types';

interface VerifyOrdersViewProps {
  orders: BoosterOrder[];
  upiNumber: string;
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onVerifyOrder: (orderId: string, action: 'confirm' | 'reject', note?: string) => Promise<void>;
  onSelectForPayment: (order: BoosterOrder) => void;
  onBackToCheckout: () => void;
}

type StatusFilter = 'all' | OrderStatus;

function StatusIndicator({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Payment Verified · Confirmed</span>
        </span>
      );
    case 'pending_verification':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <Clock className="w-4 h-4 shrink-0" />
          <span>Pending Payment Verification</span>
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>UTR Rejected</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Awaiting UPI Payment</span>
        </span>
      );
  }
}

export function VerifyOrdersView({
  orders,
  upiNumber,
  isLoading,
  onRefresh,
  onVerifyOrder,
  onSelectForPayment,
  onBackToCheckout,
}: VerifyOrdersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      all: orders.length,
      pending_verification: orders.filter((o) => o.status === 'pending_verification').length,
      confirmed: orders.filter((o) => o.status === 'confirmed').length,
      awaiting_payment: orders.filter((o) => o.status === 'awaiting_payment').length,
      rejected: orders.filter((o) => o.status === 'rejected').length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== 'all' && order.status !== filter) return false;
      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.targetHandle.toLowerCase().includes(q) ||
        (order.transactionId && order.transactionId.toLowerCase().includes(q))
      );
    });
  }, [orders, filter, searchQuery]);

  const handleAction = async (orderId: string, action: 'confirm' | 'reject') => {
    setActionError(null);
    setProcessingId(orderId);
    try {
      await onVerifyOrder(orderId, action);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update verification.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Payment Verification & Order Tracker
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verify UPI Transaction IDs received on{' '}
            <span className="font-mono font-semibold text-slate-900">{upiNumber}</span> before
            confirming follower delivery orders.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onBackToCheckout}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            New Order
          </button>
        </div>
      </div>

      {/* Search and segmented status filter */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID (e.g. FB-10482), Transaction ID / UTR, or @username"
            className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'pending_verification', label: `Pending (${counts.pending_verification})` },
              { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
              { id: 'awaiting_payment', label: `Awaiting Pay (${counts.awaiting_payment})` },
              { id: 'rejected', label: `Rejected (${counts.rejected})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900">
            {orders.length === 0 ? 'No follower orders yet' : 'No matching orders found'}
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {orders.length === 0
              ? 'Select a follower package, pay via UPI to 9006825709, and submit a Transaction ID to verify it here.'
              : 'Try clearing your search filter or switching status tabs.'}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onBackToCheckout}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              Create Follower Order
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredOrders.map((order) => (
            <article
              key={order.orderId}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono font-semibold text-slate-900 text-sm">
                      {order.orderId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(order.createdAt).toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{order.platform}</span>
                  </div>
                  <StatusIndicator status={order.status} />
                </div>

                <div className="sm:text-right tabular-nums">
                  <div className="font-display text-xl font-bold text-slate-900">
                    ₹{order.amount}
                  </div>
                  <div className="text-xs text-slate-500">
                    {order.followers.toLocaleString('en-IN')} Followers
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Target Profile</span>
                  <span className="font-medium text-slate-900 break-all">
                    {order.targetHandle}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Transaction ID (UTR)</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {order.transactionId || 'Not submitted yet'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">UPI Recipient</span>
                  <span className="font-mono text-slate-800 tabular-nums">
                    {order.upiNumber}
                    {order.payerApp ? ` (${order.payerApp})` : ''}
                  </span>
                </div>
              </div>

              {order.verifierNote && (
                <p className="text-xs text-slate-600 pt-1">{order.verifierNote}</p>
              )}

              {/* Verification or Resume Payment Actions */}
              {order.status === 'pending_verification' && (
                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={processingId === order.orderId}
                    onClick={() => handleAction(order.orderId, 'confirm')}
                    className="min-h-[44px] flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {processingId === order.orderId
                        ? 'Verifying...'
                        : `Verify ₹${order.amount} & Confirm Order`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={processingId === order.orderId}
                    onClick={() => handleAction(order.orderId, 'reject')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Reject UTR
                  </button>
                </div>
              )}

              {(order.status === 'awaiting_payment' || order.status === 'rejected') && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectForPayment(order)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {order.status === 'rejected'
                      ? 'Resubmit Transaction ID'
                      : 'Complete UPI Payment & Submit UTR'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

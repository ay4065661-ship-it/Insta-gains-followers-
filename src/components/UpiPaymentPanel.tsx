import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Smartphone,
  QrCode,
  ShieldCheck,
  Clock,
  AlertCircle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import type { BoosterOrder, FollowerPackage } from '../types';

interface UpiPaymentPanelProps {
  upiNumber: string;
  upiVpa: string;
  merchantName: string;
  selectedPackage: FollowerPackage;
  targetHandle: string;
  activeOrder: BoosterOrder | null;
  isCreatingOrder: boolean;
  isSubmittingUtr: boolean;
  isRefreshingOrder: boolean;
  errorMessage: string | null;
  onEnsureOrder: () => Promise<BoosterOrder | null>;
  onSubmitUtr: (transactionId: string, payerApp: string) => Promise<boolean>;
  onRefreshOrder: () => Promise<void>;
  onOpenVerifyDesk: () => void;
  onStartNewOrder: () => void;
}

const UPI_APPS = [
  { id: 'Google Pay', label: 'GPay', scheme: 'tez://upi/pay' },
  { id: 'PhonePe', label: 'PhonePe', scheme: 'phonepe://pay' },
  { id: 'Paytm', label: 'Paytm', scheme: 'paytmmp://pay' },
  { id: 'BHIM', label: 'BHIM / Any UPI', scheme: 'upi://pay' },
] as const;

export function UpiPaymentPanel({
  upiNumber,
  upiVpa,
  merchantName,
  selectedPackage,
  targetHandle,
  activeOrder,
  isCreatingOrder,
  isSubmittingUtr,
  isRefreshingOrder,
  errorMessage,
  onEnsureOrder,
  onSubmitUtr,
  onRefreshOrder,
  onOpenVerifyDesk,
  onStartNewOrder,
}: UpiPaymentPanelProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(true);
  const [selectedApp, setSelectedApp] = useState<string>('Google Pay');
  const [transactionId, setTransactionId] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const amount = activeOrder ? activeOrder.amount : selectedPackage.price;
  const followers = activeOrder ? activeOrder.followers : selectedPackage.followers;
  const orderRef = activeOrder ? activeOrder.orderId : 'FollowersBooster';

  const buildUpiUrl = useMemo(() => {
    return (scheme = 'upi://pay') => {
      const params = new URLSearchParams({
        pa: upiVpa,
        pn: merchantName,
        am: String(amount),
        cu: 'INR',
        tn: `${orderRef} ${followers} Followers`,
      });
      return `${scheme}?${params.toString()}`;
    };
  }, [upiVpa, merchantName, amount, orderRef, followers]);

  const universalUpiUrl = buildUpiUrl('upi://pay');

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(upiNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy via temporary input for restrictive contexts
      const el = document.createElement('textarea');
      el.value = upiNumber;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handlePayNow = async (customScheme?: string, appName?: string) => {
    setLocalError(null);
    let order = activeOrder;
    if (!order) {
      order = await onEnsureOrder();
      if (!order) return;
    }

    if (appName) {
      setSelectedApp(appName);
    }

    const params = new URLSearchParams({
      pa: upiVpa,
      pn: merchantName,
      am: String(order.amount),
      cu: 'INR',
      tn: `${order.orderId} ${order.followers} Followers`,
    });
    const paymentUri = `${customScheme || 'upi://pay'}?${params.toString()}`;

    setLaunchNotice(
      `UPI request for ₹${order.amount} ready for ${upiNumber}. After paying in ${appName || 'your UPI app'}, enter the 12-digit Transaction ID below to verify.`
    );

    const anchor = document.createElement('a');
    anchor.href = paymentUri;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleUtrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleaned = transactionId.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{10,22}$/.test(cleaned)) {
      setLocalError(
        'Enter the 12-digit UPI Transaction ID / UTR from your payment receipt (10–22 letters or numbers).'
      );
      return;
    }
    const ok = await onSubmitUtr(cleaned, selectedApp);
    if (ok) {
      setTransactionId('');
      setLaunchNotice(null);
    }
  };

  const displayError = localError || errorMessage;

  // Post-submission Verification & Confirmation States
  if (activeOrder && activeOrder.status === 'pending_verification') {
    return (
      <section
        id="upi-payment"
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs"
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-amber-700 font-semibold text-sm">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Pending Payment Verification</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Order {activeOrder.orderId}
            </h2>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xs text-slate-500">Payable</div>
            <div className="font-display text-2xl font-bold text-slate-900">
              ₹{activeOrder.amount}
            </div>
          </div>
        </div>

        <div className="py-5 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Your Transaction ID has been recorded. Payment of{' '}
            <strong className="text-slate-900 tabular-nums">₹{activeOrder.amount}</strong> to UPI
            number{' '}
            <strong className="font-mono text-slate-900 tabular-nums">
              {activeOrder.upiNumber}
            </strong>{' '}
            must be verified before confirming delivery of{' '}
            <strong className="text-slate-900 tabular-nums">
              {activeOrder.followers.toLocaleString('en-IN')} Followers
            </strong>
            .
          </p>

          <dl className="divide-y divide-slate-100 border-t border-b border-slate-200 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Transaction ID (UTR)</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {activeOrder.transactionId}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Target Account</dt>
              <dd className="font-medium text-slate-900 truncate max-w-[200px]">
                {activeOrder.platform} · {activeOrder.targetHandle}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Payment Method</dt>
              <dd className="font-medium text-slate-900">
                {activeOrder.payerApp || 'UPI App'} → {activeOrder.upiNumber}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onRefreshOrder}
              disabled={isRefreshingOrder}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold text-sm hover:bg-slate-50 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshingOrder ? 'animate-spin' : ''}`} />
              <span>Check Status</span>
            </button>
            <button
              type="button"
              onClick={onOpenVerifyDesk}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Verify Payment Now</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onStartNewOrder}
            className="w-full min-h-[44px] text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Place another follower order
          </button>
        </div>
      </section>
    );
  }

  if (activeOrder && activeOrder.status === 'confirmed') {
    return (
      <section
        id="upi-payment"
        className="bg-white border border-emerald-200 rounded-2xl p-5 sm:p-6 shadow-xs"
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Payment Verified · Order Confirmed</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Order {activeOrder.orderId}
            </h2>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xs text-slate-500">Paid via UPI</div>
            <div className="font-display text-2xl font-bold text-emerald-700">
              ₹{activeOrder.amount}
            </div>
          </div>
        </div>

        <div className="py-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            {activeOrder.verifierNote ||
              `UPI payment verified. ${activeOrder.followers.toLocaleString('en-IN')} followers are queued for ${activeOrder.targetHandle}.`}
          </p>

          <dl className="divide-y divide-slate-100 border-t border-b border-slate-200 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Followers Package</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {activeOrder.followers.toLocaleString('en-IN')} Followers
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Verified UTR</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {activeOrder.transactionId}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Target Account</dt>
              <dd className="font-medium text-slate-900 truncate max-w-[200px]">
                {activeOrder.platform} · {activeOrder.targetHandle}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenVerifyDesk}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold text-sm hover:bg-slate-50 transition-all cursor-pointer"
            >
              View All Orders
            </button>
            <button
              type="button"
              onClick={onStartNewOrder}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 transition-all cursor-pointer"
            >
              Boost Another Account
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="upi-payment"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs"
    >
      {/* Header: Amount & Package */}
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            02. Direct UPI Payment {activeOrder ? `· ${activeOrder.orderId}` : ''}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
            Pay via Any UPI App
          </h2>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            {followers.toLocaleString('en-IN')} Followers
            {targetHandle.trim() ? ` · ${targetHandle.trim()}` : ''}
          </p>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <span className="text-xs text-slate-500 block">Total</span>
          <span className="font-display text-3xl font-bold text-slate-900">₹{amount}</span>
        </div>
      </div>

      {/* Rejected notice if previous UTR failed verification */}
      {activeOrder?.status === 'rejected' && (
        <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Previous Transaction ID Rejected</div>
            <p className="text-rose-800 mt-0.5">
              {activeOrder.verifierNote ||
                'Payment could not be verified. Please confirm the ₹ amount and submit a valid Transaction ID.'}
            </p>
          </div>
        </div>
      )}

      {/* Prominent UPI Mobile Number & Copy Number */}
      <div className="py-5 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 block">
              UPI Mobile Number (GPay / PhonePe / Paytm / BHIM)
            </span>
            <div className="flex items-center gap-2.5 mt-1">
              <Smartphone className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 tabular-nums select-all">
                {upiNumber}
              </span>
            </div>
            <span className="text-xs text-slate-500 mt-1 block">
              Pay exactly ₹{amount} to number {upiNumber}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyNumber}
            className={`min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
              copied
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Number Copied' : 'Copy Number'}</span>
          </button>
        </div>
      </div>

      {/* Primary Pay Now + UPI App Launchers + Optional Scannable QR */}
      <div className="py-5 border-b border-slate-200 space-y-4">
        <button
          type="button"
          onClick={() => handlePayNow('upi://pay', selectedApp)}
          disabled={isCreatingOrder}
          className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-emerald-600 text-white font-semibold text-base hover:bg-emerald-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 shadow-sm cursor-pointer disabled:opacity-60"
        >
          <span>{isCreatingOrder ? 'Preparing UPI Link...' : `Pay Now · ₹${amount}`}</span>
          <ExternalLink className="w-4 h-4" />
        </button>

        {/* Quick UPI App Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {UPI_APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => handlePayNow(app.scheme, app.id)}
              disabled={isCreatingOrder}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                selectedApp === app.id
                  ? 'border-emerald-600 bg-emerald-50/70 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {app.label}
            </button>
          ))}
        </div>

        {launchNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 leading-relaxed">
            {launchNotice}
          </div>
        )}

        {/* Scannable QR Code Toggle (great for desktop users paying with phone) */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowQr((prev) => !prev)}
            className="min-h-[40px] inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-slate-500" />
            <span>{showQr ? 'Hide UPI QR Code' : 'Show Scannable UPI QR Code'}</span>
          </button>

          {showQr && (
            <div className="mt-3 flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="p-2.5 bg-white rounded-xl border border-slate-200 shrink-0">
                <QRCodeSVG
                  value={universalUpiUrl}
                  size={128}
                  bgColor="#FFFFFF"
                  fgColor="#0F172A"
                  level="M"
                />
              </div>
              <div className="text-center sm:text-left space-y-1">
                <div className="text-sm font-semibold text-slate-900">
                  Scan & Pay ₹{amount}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Scan with Google Pay, PhonePe, Paytm, or BHIM, or pay directly to UPI mobile
                  number <span className="font-mono font-semibold text-slate-900">{upiNumber}</span>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transaction ID (UTR) Submission Form */}
      <form onSubmit={handleUtrSubmit} className="pt-5 space-y-3.5">
        <div>
          <label
            htmlFor="utr-input"
            className="block text-sm font-semibold text-slate-900"
          >
            03. Submit Transaction ID (UTR)
          </label>
          <p className="text-xs text-slate-500 mt-0.5">
            After completing payment, paste your 12-digit UPI Reference / Transaction ID to verify
            and confirm your order.
          </p>
        </div>

        <div className="space-y-2.5">
          <input
            id="utr-input"
            type="text"
            inputMode="text"
            autoComplete="off"
            value={transactionId}
            onChange={(e) => {
              setTransactionId(e.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="e.g. 412345678901"
            maxLength={24}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />

          <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>Paid using:</span>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {['Google Pay', 'PhonePe', 'Paytm', 'Other UPI'].map((app) => (
                <button
                  key={app}
                  type="button"
                  onClick={() => setSelectedApp(app)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    selectedApp === app
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {app}
                </button>
              ))}
            </div>
          </div>
        </div>

        {displayError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{displayError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmittingUtr || isCreatingOrder}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 text-white font-semibold text-sm sm:text-base hover:bg-slate-800 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {isSubmittingUtr ? 'Submitting Transaction ID...' : 'Submit & Verify Payment'}
          </span>
        </button>
      </form>
    </section>
  );
}

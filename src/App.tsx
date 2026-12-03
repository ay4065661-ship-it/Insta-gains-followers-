import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ArrowRight, Users, ShieldCheck, Smartphone } from 'lucide-react';
import { TopBar, type AppView } from './components/TopBar';
import { UpiPaymentPanel } from './components/UpiPaymentPanel';
import { VerifyOrdersView } from './components/VerifyOrdersView';
import type {
  AppConfigResponse,
  BoosterOrder,
  FollowerPackage,
  SocialPlatform,
} from './types';

const DEFAULT_PACKAGES: FollowerPackage[] = [
  {
    id: 'pkg-200',
    followers: 200,
    price: 5,
    label: 'Starter 200',
    deliveryWindow: '15–30 mins',
    summary: 'Quick starter boost for new posts and creator profiles',
  },
  {
    id: 'pkg-400',
    followers: 400,
    price: 10,
    label: 'Creator 400',
    deliveryWindow: '20–45 mins',
    summary: 'Balanced follower growth with steady natural pacing',
  },
  {
    id: 'pkg-1000',
    followers: 1000,
    price: 20,
    label: 'Milestone 1K',
    deliveryWindow: '30–60 mins',
    summary: 'Best value 1,000 followers milestone for creator reach',
    popular: true,
  },
  {
    id: 'pkg-5000',
    followers: 5000,
    price: 80,
    label: 'Scale 5K',
    deliveryWindow: '1–3 hours',
    summary: 'High-volume campaign pack for brand and business pages',
  },
];

const PLATFORMS: SocialPlatform[] = ['Instagram', 'YouTube', 'Facebook', 'Threads', 'X'];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('checkout');
  const [config, setConfig] = useState<AppConfigResponse>({
    upiNumber: '9006825709',
    upiVpa: '9006825709@upi',
    merchantName: 'Followers Booster',
    packages: DEFAULT_PACKAGES,
  });

  const [selectedPackageId, setSelectedPackageId] = useState<string>('pkg-1000');
  const [platform, setPlatform] = useState<SocialPlatform>('Instagram');
  const [targetHandle, setTargetHandle] = useState<string>('');
  const [activeOrder, setActiveOrder] = useState<BoosterOrder | null>(null);
  const [orders, setOrders] = useState<BoosterOrder[]>([]);

  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isSubmittingUtr, setIsSubmittingUtr] = useState(false);
  const [isRefreshingOrder, setIsRefreshingOrder] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const handleInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPackage = useMemo(() => {
    return (
      config.packages.find((p) => p.id === selectedPackageId) || config.packages[0]
    );
  }, [config.packages, selectedPackageId]);

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === 'pending_verification').length,
    [orders]
  );

  const fetchOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      }
    } catch {
      // Keep current list on transient network failure
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const data: AppConfigResponse = await res.json();
          if (data.packages?.length) {
            setConfig(data);
          }
        }
      } catch {
        // Fallback to default config
      }
    })();
    fetchOrders();
  }, [fetchOrders]);

  const handleSelectPackage = (pkgId: string) => {
    setSelectedPackageId(pkgId);
    setPaymentError(null);
    if (activeOrder && activeOrder.status === 'awaiting_payment') {
      setActiveOrder(null);
    }
  };

  const handlePlatformChange = (nextPlatform: SocialPlatform) => {
    setPlatform(nextPlatform);
    if (activeOrder && activeOrder.status === 'awaiting_payment') {
      setActiveOrder(null);
    }
  };

  const handleHandleChange = (value: string) => {
    setTargetHandle(value);
    if (formError) setFormError(null);
    if (activeOrder && activeOrder.status === 'awaiting_payment') {
      setActiveOrder(null);
    }
  };

  const ensureOrder = useCallback(async (): Promise<BoosterOrder | null> => {
    if (
      activeOrder &&
      activeOrder.packageId === selectedPackage.id &&
      (activeOrder.status === 'awaiting_payment' || activeOrder.status === 'rejected')
    ) {
      return activeOrder;
    }

    const cleanHandle = targetHandle.trim();
    if (cleanHandle.length < 2) {
      const msg = 'Enter your social profile username or link before proceeding to UPI payment.';
      setFormError(msg);
      setPaymentError(msg);
      handleInputRef.current?.focus();
      handleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return null;
    }

    setIsCreatingOrder(true);
    setFormError(null);
    setPaymentError(null);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageId: selectedPackage.id,
          targetHandle: cleanHandle,
          platform,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errText = data.error || 'Could not create order.';
        setPaymentError(errText);
        return null;
      }
      const created: BoosterOrder = data.order;
      setActiveOrder(created);
      setOrders((prev) => [created, ...prev.filter((o) => o.orderId !== created.orderId)]);
      return created;
    } catch {
      setPaymentError('Network error while creating order. Please try again.');
      return null;
    } finally {
      setIsCreatingOrder(false);
    }
  }, [activeOrder, selectedPackage.id, targetHandle, platform]);

  const handleSubmitUtr = async (
    transactionId: string,
    payerApp: string
  ): Promise<boolean> => {
    setPaymentError(null);
    const order = await ensureOrder();
    if (!order) return false;

    setIsSubmittingUtr(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/submit-utr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId, payerApp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPaymentError(data.error || 'Failed to submit Transaction ID.');
        return false;
      }
      const updated: BoosterOrder = data.order;
      setActiveOrder(updated);
      setOrders((prev) => [updated, ...prev.filter((o) => o.orderId !== updated.orderId)]);
      return true;
    } catch {
      setPaymentError('Network error while submitting Transaction ID.');
      return false;
    } finally {
      setIsSubmittingUtr(false);
    }
  };

  const handleRefreshActiveOrder = async () => {
    if (!activeOrder) return;
    setIsRefreshingOrder(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrder.orderId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.order) {
          setActiveOrder(data.order);
          setOrders((prev) =>
            prev.map((o) => (o.orderId === data.order.orderId ? data.order : o))
          );
        }
      }
    } finally {
      setIsRefreshingOrder(false);
    }
  };

  const handleVerifyOrder = async (
    orderId: string,
    action: 'confirm' | 'reject',
    note?: string
  ) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Verification request failed.');
    }
    const updated: BoosterOrder = data.order;
    setOrders((prev) => prev.map((o) => (o.orderId === updated.orderId ? updated : o)));
    if (activeOrder?.orderId === updated.orderId) {
      setActiveOrder(updated);
    }
  };

  const handleSelectOrderForPayment = (order: BoosterOrder) => {
    setSelectedPackageId(order.packageId);
    setPlatform(order.platform);
    setTargetHandle(order.targetHandle);
    setActiveOrder(order);
    setPaymentError(null);
    setFormError(null);
    setActiveView('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewOrder = () => {
    setActiveOrder(null);
    setPaymentError(null);
    setFormError(null);
    setTargetHandle('');
    setActiveView('checkout');
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        pendingCount={pendingCount}
      />

      {/* Mobile View Switcher (keeps navigation fast and ergonomic on 375px–430px screens) */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveView('checkout')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeView === 'checkout'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Packages & UPI Pay
          </button>
          <button
            type="button"
            onClick={() => setActiveView('verify')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
              activeView === 'verify'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Verify Orders{pendingCount > 0 ? ` (${pendingCount})` : ''}
          </button>
        </div>
      </div>

      <main className="flex-1">
        {activeView === 'verify' ? (
          <VerifyOrdersView
            orders={orders}
            upiNumber={config.upiNumber}
            isLoading={isLoadingOrders}
            onRefresh={fetchOrders}
            onVerifyOrder={handleVerifyOrder}
            onSelectForPayment={handleSelectOrderForPayment}
            onBackToCheckout={() => setActiveView('checkout')}
          />
        ) : (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-12">
            {/* Hero + Main 2-Column Checkout Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Package Selector & Target Profile */}
              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-2.5">
                  <p className="text-xs sm:text-sm font-medium text-emerald-700">
                    UPI Mobile Checkout · Instant UTR Verification
                  </p>
                  <h1
                    className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    Grow your followers with simple UPI payments
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                    Pick a follower package starting at ₹5, pay directly to UPI mobile number{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {config.upiNumber}
                    </span>
                    , and submit your Transaction ID for fast order confirmation.
                  </p>
                </div>

                {/* Step 1 Card: Profile & Packages */}
                <section
                  id="packages"
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6 shadow-xs"
                >
                  {/* Platform & Handle */}
                  <div className="space-y-3 pb-5 border-b border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        01. Account Details & Package
                      </span>
                      <span className="text-xs text-slate-500">No password required</span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {PLATFORMS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handlePlatformChange(item)}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            platform === item
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label
                        htmlFor="target-handle"
                        className="block text-sm font-semibold text-slate-900 mb-1.5"
                      >
                        {platform} Username or Profile Link
                      </label>
                      <input
                        ref={handleInputRef}
                        id="target-handle"
                        type="text"
                        value={targetHandle}
                        onChange={(e) => handleHandleChange(e.target.value)}
                        placeholder={`e.g. @yourhandle or ${platform.toLowerCase()}.com/yourprofile`}
                        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                      {formError && (
                        <p className="mt-1.5 text-xs font-medium text-rose-700">{formError}</p>
                      )}
                    </div>
                  </div>

                  {/* 4 Follower Packages */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                        Choose Follower Package
                      </h2>
                      <span className="text-xs text-slate-500">4 UPI tiers</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {config.packages.map((pkg) => {
                        const isSelected = pkg.id === selectedPackage.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => handleSelectPackage(pkg.id)}
                            aria-pressed={isSelected}
                            className={`min-h-[112px] text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                              isSelected
                                ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                                  ₹{pkg.price}
                                </span>
                                <span className="text-xs text-slate-500 block mt-0.5">
                                  {pkg.popular ? 'Most popular' : pkg.label}
                                </span>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                  isSelected
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </span>
                            </div>

                            <div className="pt-1 border-t border-slate-200/70">
                              <div className="font-semibold text-sm sm:text-base text-slate-900 tabular-nums">
                                {pkg.followers.toLocaleString('en-IN')} Followers
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                Est. start {pkg.deliveryWindow}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile jump link to payment card */}
                  <div className="lg:hidden pt-1">
                    <a
                      href="#upi-payment"
                      onClick={(e) => {
                        e.preventDefault();
                        document
                          .getElementById('upi-payment')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <span>Continue to Pay ₹{selectedPackage.price}</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  </div>
                </section>
              </div>

              {/* Right Column: Dedicated UPI Payment & UTR Verification */}
              <div className="lg:col-span-6 lg:sticky lg:top-24">
                <UpiPaymentPanel
                  upiNumber={config.upiNumber}
                  upiVpa={config.upiVpa}
                  merchantName={config.merchantName}
                  selectedPackage={selectedPackage}
                  targetHandle={targetHandle}
                  activeOrder={activeOrder}
                  isCreatingOrder={isCreatingOrder}
                  isSubmittingUtr={isSubmittingUtr}
                  isRefreshingOrder={isRefreshingOrder}
                  errorMessage={paymentError}
                  onEnsureOrder={ensureOrder}
                  onSubmitUtr={handleSubmitUtr}
                  onRefreshOrder={handleRefreshActiveOrder}
                  onOpenVerifyDesk={() => setActiveView('verify')}
                  onStartNewOrder={handleStartNewOrder}
                />
              </div>
            </div>

            {/* How It Works Section */}
            <section
              id="how-it-works"
              className="pt-8 border-t border-slate-200 space-y-5"
            >
              <div className="max-w-2xl">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  How UPI Payment & Verification Works
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Every order is verified against your UPI Transaction ID before follower delivery
                  begins.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <Users className="w-5 h-5 text-slate-900" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    01. Select Package & Profile
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Choose ₹5 (200), ₹10 (400), ₹20 (1,000), or ₹80 (5,000) followers and enter
                    your public username or profile link.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <Smartphone className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    02. Pay UPI {config.upiNumber}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Tap Pay Now to open Google Pay, PhonePe, Paytm, or BHIM, or copy{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {config.upiNumber}
                    </span>{' '}
                    to transfer manually.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <ShieldCheck className="w-5 h-5 text-slate-900" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    03. Verify Transaction ID
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Submit your 12-digit UTR number. Once payment is verified in the order desk,
                    your order is confirmed for delivery.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Followers Booster · Direct UPI Checkout ({config.upiNumber})
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveView('checkout')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Packages
            </button>
            <button
              type="button"
              onClick={() => setActiveView('verify')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Verify Orders
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

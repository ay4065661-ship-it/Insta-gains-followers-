import React from 'react';

export type AppView = 'checkout' | 'verify';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  pendingCount: number;
}

export function TopBar({ activeView, onNavigate, pendingCount }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('checkout');
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Followers Booster
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="#packages"
            onClick={() => onNavigate('checkout')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Packages
          </a>
          <a
            href="#upi-payment"
            onClick={() => onNavigate('checkout')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Pay via UPI
          </a>
          <button
            type="button"
            onClick={() => onNavigate('verify')}
            className={`hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'verify' ? 'text-slate-900 underline underline-offset-4' : ''
            }`}
          >
            Verify Orders
            {pendingCount > 0 ? ` (${pendingCount})` : ''}
          </button>
          <a
            href="#how-it-works"
            onClick={() => onNavigate('checkout')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(activeView === 'checkout' ? 'verify' : 'checkout')}
            className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeView === 'checkout'
              ? pendingCount > 0
                ? `Verify Orders (${pendingCount})`
                : 'Track Orders'
              : 'New Order'}
          </button>
        </div>
      </div>
    </header>
  );
}

import React from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ScanLine,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { SpotlightSurface, trackSpotlight } from '../components/SpotlightSurface';
import { CATEGORY_COLOR_MAP, EXPIRY_STATUS_MAP } from '../utils/expiryLogic';

export const LandingPage: React.FC = () => {
  const { navigate, metrics, user } = useInventory();

  const categorySamples = Object.values(CATEGORY_COLOR_MAP);
  const expirySamples = Object.values(EXPIRY_STATUS_MAP).filter((s) => s.key !== 'Unrecorded');

  return (
    <div className="min-h-screen bg-[#F6F8F6] text-[#18221D]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8E3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#14452F] whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <span>EXPIRY TRACKER</span>
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#47564D]"
          >
            <a href="#workflow" className="hover:text-[#14452F] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#colour-system" className="hover:text-[#14452F] transition-colors whitespace-nowrap shrink-0">
              Dual Labels
            </a>
            <a href="#reminders" className="hover:text-[#14452F] transition-colors whitespace-nowrap shrink-0">
              Reminders
            </a>
            <a href="#pos-sync" className="hover:text-[#14452F] transition-colors whitespace-nowrap shrink-0">
              Retailer POS
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-3.5 py-2 rounded-lg border border-[#D4DDD6] bg-white text-[#18221D] text-sm font-medium hover:bg-[#F3F6F4] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Account' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-sm font-medium hover:bg-[#0F3524] transition-colors whitespace-nowrap shrink-0"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split Section */}
      <section id="top" className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#228B5D] mb-3">
              Smart Expiry &amp; Inventory Platform
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#13221B] leading-[1.08] [text-wrap:balance]">
              Scan Smart. Track Better. Waste Less.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#47564D] leading-relaxed max-w-xl">
              Capture groceries, medicines, and household products from your phone camera. EXPIRY TRACKER extracts printed expiry dates, monitors live local countdowns, and asks before food goes to waste.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="saas-btn px-6 py-3 rounded-xl bg-[#14452F] text-white font-medium text-sm hover:bg-[#0F3524] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('scan')}
                className="saas-btn px-6 py-3 rounded-xl bg-white border border-[#D4DDD6] text-[#18221D] font-medium text-sm hover:bg-[#EEF3EF] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <ScanLine className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
                <span>Scan a Product</span>
              </button>
            </div>

            <div className="mt-7 pt-6 border-t border-[#E2E8E3] text-xs text-[#5C6B62] flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#18221D]">Workflow:</span>
              <span>Scan</span>
              <span aria-hidden="true">→</span>
              <span>Identify</span>
              <span aria-hidden="true">→</span>
              <span>Save</span>
              <span aria-hidden="true">→</span>
              <span>Track</span>
              <span aria-hidden="true">→</span>
              <span>Notify</span>
              <span aria-hidden="true">→</span>
              <span>Respond</span>
              <span aria-hidden="true">→</span>
              <span>Update</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <SpotlightSurface className="saas-card h-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#DCE4DE] bg-white">
              <img
                src="/src/assets/images/hero_pantry_fresh_1797359240948.jpg"
                alt="Organized modern kitchen refrigerator and pantry stocked with fresh dairy, bread, grains, and tomatoes"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </SpotlightSurface>
          </div>
        </div>

        {/* Full-Width 4-Column Feature / Live Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onMouseMove={trackSpotlight}
            onClick={() => navigate('inventory')}
            className="relative spotlight-surface saas-card saas-btn text-left bg-white border border-[#E2E8E3] rounded-xl p-5 hover:border-[#14452F]/40 cursor-pointer"
          >
            <div className="text-xs font-medium text-[#5C6B62]">Tracked in Kitchen</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#18221D] tabular-nums">
              <AnimatedNumber value={metrics.totalStored} /> products
            </div>
            <div className="mt-1 text-xs text-[#228B5D]">
              <AnimatedNumber value={metrics.activeCount} /> active batches
            </div>
          </button>

          <button
            type="button"
            onMouseMove={trackSpotlight}
            onClick={() => navigate('inventory')}
            className="relative spotlight-surface-amber saas-card saas-btn text-left bg-white border border-[#E2E8E3] rounded-xl p-5 hover:border-orange-400 cursor-pointer"
          >
            <div className="text-xs font-medium text-[#5C6B62]">Expiring Within 3 Days</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-orange-700 tabular-nums">
              <AnimatedNumber value={metrics.expiringSoonCount} /> urgent
            </div>
            <div className="mt-1 text-xs text-[#5C6B62]">
              <AnimatedNumber value={metrics.expiredCount} /> overdue review
            </div>
          </button>

          <button
            type="button"
            onMouseMove={trackSpotlight}
            onClick={() => navigate('notifications')}
            className="relative spotlight-surface saas-card saas-btn text-left bg-white border border-[#E2E8E3] rounded-xl p-5 hover:border-[#14452F]/40 cursor-pointer"
          >
            <div className="text-xs font-medium text-[#5C6B62]">Pending Responses</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#18221D] tabular-nums">
              <AnimatedNumber value={metrics.pendingNotificationsCount} /> alerts
            </div>
            <div className="mt-1 text-xs text-[#5C6B62]">Interactive Yes / Partial / Snooze</div>
          </button>

          <button
            type="button"
            onMouseMove={trackSpotlight}
            onClick={() => navigate('analytics')}
            className="relative spotlight-surface saas-card saas-btn text-left bg-white border border-[#E2E8E3] rounded-xl p-5 hover:border-[#14452F]/40 cursor-pointer"
          >
            <div className="text-xs font-medium text-[#5C6B62]">Consumed Before Expiry</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#14452F] tabular-nums">
              <AnimatedNumber value={metrics.wasteAvoidedCount} /> logged
            </div>
            <div className="mt-1 text-xs text-[#5C6B62]">
              <AnimatedNumber value={metrics.wasteAvoidanceRate} suffix="%" /> avoidance rate
            </div>
          </button>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="workflow" className="bg-white border-y border-[#E2E8E3] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
              Built around the complete shelf-life lifecycle
            </h2>
            <p className="mt-2 text-[#47564D] text-sm sm:text-base">
              Every module in EXPIRY TRACKER connects directly to live inventory state—from camera capture to partial consumption.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <SpotlightSurface className="saas-card p-6 rounded-xl border border-[#E2E8E3] hover:border-[#14452F]/35 bg-[#F9FBF9] flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-[#228B5D] mb-2">01. Mobile Scanner &amp; OCR</div>
                <h3 className="font-display text-lg font-semibold text-[#18221D]">
                  Barcode + Printed Date Capture
                </h3>
                <p className="mt-2 text-sm text-[#47564D] leading-relaxed">
                  Decodes retail barcodes for product identity and uses AI vision OCR on packaging photos to extract expiry dates, always requiring user confirmation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('scan')}
                className="saas-btn mt-5 text-sm font-semibold text-[#14452F] inline-flex items-center gap-1.5 hover:underline self-start cursor-pointer"
              >
                <ScanLine className="w-4 h-4" aria-hidden="true" />
                <span>Try Scanner</span>
              </button>
            </SpotlightSurface>

            <SpotlightSurface className="saas-card p-6 rounded-xl border border-[#E2E8E3] hover:border-[#14452F]/35 bg-[#F9FBF9] flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-[#228B5D] mb-2">02. Live Countdowns</div>
                <h3 className="font-display text-lg font-semibold text-[#18221D]">
                  Batch-Level Expiry Tracking
                </h3>
                <p className="mt-2 text-sm text-[#47564D] leading-relaxed">
                  Tracks multiple batches of the same item separately using local calendar dates, displaying days and remaining hours when due today.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('inventory')}
                className="saas-btn mt-5 text-sm font-semibold text-[#14452F] inline-flex items-center gap-1.5 hover:underline self-start cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>View Inventory</span>
              </button>
            </SpotlightSurface>

            <SpotlightSurface id="reminders" className="saas-card p-6 rounded-xl border border-[#E2E8E3] hover:border-[#14452F]/35 bg-[#F9FBF9] flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-[#228B5D] mb-2">03. Smart Reminders</div>
                <h3 className="font-display text-lg font-semibold text-[#18221D]">
                  &ldquo;Have you used this product?&rdquo;
                </h3>
                <p className="mt-2 text-sm text-[#47564D] leading-relaxed">
                  Responds to 7, 3, 1, and 0-day alerts with Yes Used It, Not Yet, Remind Me Later snoozing, or Partial Consumption quantity updates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('notifications')}
                className="saas-btn mt-5 text-sm font-semibold text-[#14452F] inline-flex items-center gap-1.5 hover:underline self-start cursor-pointer"
              >
                <BellRing className="w-4 h-4" aria-hidden="true" />
                <span>Open Reminders</span>
              </button>
            </SpotlightSurface>

            <SpotlightSurface id="pos-sync" className="saas-card p-6 rounded-xl border border-[#E2E8E3] hover:border-[#14452F]/35 bg-[#F9FBF9] flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-[#228B5D] mb-2">04. Retailer POS Sync</div>
                <h3 className="font-display text-lg font-semibold text-[#18221D]">
                  Simulated Checkout Integration
                </h3>
                <p className="mt-2 text-sm text-[#47564D] leading-relaxed">
                  Demonstrates how supermarket checkout systems can transfer batch numbers and verified expiry dates directly into a shopper&apos;s inventory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('pos')}
                className="saas-btn mt-5 text-sm font-semibold text-[#14452F] inline-flex items-center gap-1.5 hover:underline self-start cursor-pointer"
              >
                <Store className="w-4 h-4" aria-hidden="true" />
                <span>Launch POS Demo</span>
              </button>
            </SpotlightSurface>
          </div>
        </div>
      </section>

      {/* Dual Colour-Coding Specification Showcase */}
      <section id="colour-system" className="max-w-7xl mx-auto px-4 sm:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#5C6B62]">
              Label System 01
            </div>
            <h3 className="mt-1 font-display text-xl font-bold text-[#18221D]">
              Product Category &amp; Storage Type
            </h3>
            <p className="mt-1.5 text-sm text-[#47564D]">
              Identifies what the product is and how it is stored, kept completely independent from expiry urgency.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {categorySamples.map((meta) => (
                <span
                  key={meta.key}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                  <span>{meta.key}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#5C6B62]">
              Label System 02
            </div>
            <h3 className="mt-1 font-display text-xl font-bold text-[#18221D]">
              Live Expiry Status &amp; Urgency
            </h3>
            <p className="mt-1.5 text-sm text-[#47564D]">
              Automatically transitions based on remaining calendar days until consumption stops the countdown.
            </p>
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {expirySamples.map((meta) => (
                <div
                  key={meta.key}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold flex items-center gap-2 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                  <span>{meta.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E2E8E3] bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C6B62]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
            <span className="font-semibold text-[#18221D]">EXPIRY TRACKER</span>
            <span aria-hidden="true">·</span>
            <span>Smart Shelf-Life &amp; Inventory Platform</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => navigate('dashboard')} className="hover:text-[#14452F]">
              Dashboard
            </button>
            <button type="button" onClick={() => navigate('calendar')} className="hover:text-[#14452F] inline-flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Expiry Calendar</span>
            </button>
            <button type="button" onClick={() => navigate('pos')} className="hover:text-[#14452F]">
              POS Simulator
            </button>
            <button type="button" onClick={() => navigate('settings')} className="hover:text-[#14452F]">
              Settings
            </button>
            <button type="button" onClick={() => navigate('login')} className="hover:text-[#14452F]">
              {user ? 'Account' : 'Sign In'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

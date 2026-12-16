import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  Package,
  PlusCircle,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { DualProductLabels } from '../components/ProductBadges';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { ShelfLifeBar } from '../components/ShelfLifeBar';
import { SpotlightSurface, trackSpotlight } from '../components/SpotlightSurface';
import {
  EXPIRY_STATUS_MAP,
  formatCountdown,
  getDaysRemaining,
  getExpiryStatus,
} from '../utils/expiryLogic';
import type { Product } from '../types/expiryguard';

export const DashboardPage: React.FC = () => {
  const {
    authSession,
    state,
    metrics,
    now,
    navigate,
    openInventoryWithFilter,
    openCommandPalette,
    consumeProduct,
    partialConsumeProduct,
    resetDemoData,
  } = useInventory();

  const [partialTarget, setPartialTarget] = useState<Product | null>(null);
  const [partialRemaining, setPartialRemaining] = useState<string>('');
  const [partialLocation, setPartialLocation] = useState<string>('');

  const activeSorted = [...state.products]
    .filter((p) => p.status === 'Active')
    .sort((a, b) => {
      const da = getDaysRemaining(a.expiryDate, now) ?? 99999;
      const db = getDaysRemaining(b.expiryDate, now) ?? 99999;
      return da - db;
    });

  const priorityProducts = activeSorted.filter((p) => {
    const d = getDaysRemaining(p.expiryDate, now);
    return d !== null && d <= 3;
  });

  const expiringSoonList = activeSorted.filter((p) => {
    const d = getDaysRemaining(p.expiryDate, now);
    return d !== null && d >= 0 && d <= 7;
  });

  const recentProducts = [...state.products]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);

  const pendingNotifications = state.notifications.filter((n) => n.status === 'Pending').slice(0, 4);

  const expiringTodayCount = state.products.filter(
    (p) => getExpiryStatus(p, state.settings.thresholds, now) === 'Expiring Today',
  ).length;
  const nearExpiryCount = state.products.filter(
    (p) => getExpiryStatus(p, state.settings.thresholds, now) === 'Near Expiry',
  ).length;

  const quickStatusFilters = [
    {
      filter: 'Expiring Today' as const,
      label: 'Expiring Today',
      count: expiringTodayCount,
      dotHex: EXPIRY_STATUS_MAP['Expiring Today'].hex,
    },
    {
      filter: 'Near Expiry' as const,
      label: 'Near Expiry',
      count: nearExpiryCount,
      dotHex: EXPIRY_STATUS_MAP['Near Expiry'].hex,
    },
    {
      filter: 'Approaching' as const,
      label: 'Approaching',
      count: metrics.approachingCount,
      dotHex: EXPIRY_STATUS_MAP.Approaching.hex,
    },
    {
      filter: 'Safe' as const,
      label: 'Safe',
      count: metrics.safeCount,
      dotHex: EXPIRY_STATUS_MAP.Safe.hex,
    },
    {
      filter: 'Expired' as const,
      label: 'Expired',
      count: metrics.expiredCount,
      dotHex: EXPIRY_STATUS_MAP.Expired.hex,
    },
    {
      filter: 'Consumed' as const,
      label: 'Consumed',
      count: metrics.consumedCount,
      dotHex: EXPIRY_STATUS_MAP.Consumed.hex,
    },
  ];

  const statusBreakdown = [
    { key: 'Safe' as const, count: metrics.safeCount },
    { key: 'Approaching' as const, count: metrics.approachingCount },
    { key: 'Near Expiry' as const, count: metrics.expiringSoonCount },
    { key: 'Expired' as const, count: metrics.expiredCount },
    { key: 'Consumed' as const, count: metrics.consumedCount },
  ];
  const breakdownTotal = Math.max(
    1,
    statusBreakdown.reduce((acc, s) => acc + s.count, 0),
  );

  const greetingName = (
    authSession.method !== 'guest' ? authSession.displayName : state.settings.userName
  ).split(' ')[0];

  const openPartialModal = (p: Product) => {
    setPartialTarget(p);
    setPartialRemaining(String(Math.max(0.1, Number((p.quantity / 2).toFixed(2)))));
    setPartialLocation(p.storageLocation || '');
  };

  const submitPartial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partialTarget) return;
    const num = Number(partialRemaining);
    if (Number.isNaN(num) || num < 0) return;
    partialConsumeProduct(partialTarget.id, num, partialLocation);
    setPartialTarget(null);
  };

  return (
    <div className="space-y-7 saas-panel-enter">
      {/* Welcome Banner + Quick Actions */}
      <SpotlightSurface
        as="section"
        className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#E2E8E3] rounded-2xl p-6"
      >
        <div>
          <p className="text-xs font-medium text-[#5C6B62]">{state.settings.householdLabel}</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            Welcome back, {greetingName}
          </h1>
          <p className="mt-1 text-sm text-[#47564D]">
            {priorityProducts.length > 0
              ? `You have ${priorityProducts.length} ${priorityProducts.length === 1 ? 'item' : 'items'} needing attention within 3 days.`
              : 'All tracked inventory items currently have healthy shelf life remaining.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={resetDemoData}
            className="saas-btn min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE4DE] bg-white text-[#47564D] hover:bg-[#F3F6F4] hover:text-[#18221D] text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset Demo Data</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('add')}
            className="saas-btn min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE4DE] bg-white text-[#18221D] hover:bg-[#F3F6F4] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
            <span>Add Manually</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('scan')}
            className="saas-btn min-h-[42px] px-4 py-2 rounded-xl bg-[#14452F] text-white hover:bg-[#0F3524] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <ScanLine className="w-4 h-4" aria-hidden="true" />
            <span>Quick Scan Product</span>
          </button>
        </div>
      </SpotlightSurface>

      {state.products.length === 0 && (
        <section className="bg-white border border-[#DCE4DE] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#13221B]">
              Your EXPIRY TRACKER inventory is empty
            </h2>
            <p className="text-sm text-[#47564D] mt-1">
              Scan or add your first product above, or load 8 sample grocery items to explore live countdowns and colour labels right away.
            </p>
          </div>
          <button
            type="button"
            onClick={resetDemoData}
            className="saas-btn self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#EEF3EF] border border-[#D4DDD6] text-[#14452F] text-sm font-semibold hover:bg-[#E1EBE3] whitespace-nowrap cursor-pointer"
          >
            Load Sample Pantry (8 items)
          </button>
        </section>
      )}

      {/* Interactive Quick Command Search + Status Filters */}
      <section
        aria-label="Quick search and status filters"
        className="bg-white border border-[#E2E8E3] rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={openCommandPalette}
            className="saas-btn flex-1 text-left px-3.5 py-2.5 rounded-xl border border-[#D4DDD6] bg-[#F9FBF9] hover:bg-[#EEF3EF] hover:border-[#14452F]/40 flex items-center justify-between gap-3 cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-sm text-[#47564D] min-w-0">
              <Search className="w-4 h-4 text-[#14452F] shrink-0" aria-hidden="true" />
              <span className="truncate">
                Quick search products, status filters, or jump to Scan / Notifications...
              </span>
            </span>
            <kbd className="hidden sm:inline-block px-2 py-0.5 rounded bg-white border border-[#DCE4DE] text-[11px] font-mono text-[#5C6B62] shrink-0">
              ⌘K / Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => openInventoryWithFilter('All')}
            className="saas-btn px-3 py-2 text-xs font-semibold text-[#14452F] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0"
          >
            <span>All Inventory (<AnimatedNumber value={metrics.totalStored} />)</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EEF2EE]">
          <span className="text-xs font-semibold text-[#5C6B62] mr-1">Jump to status:</span>
          {quickStatusFilters.map((item) => (
            <button
              key={item.filter}
              type="button"
              onClick={() => openInventoryWithFilter(item.filter)}
              className="saas-btn px-2.5 py-1.5 rounded-lg border border-[#E2E8E3] bg-[#F9FBF9] hover:bg-[#EEF3EF] hover:border-[#14452F]/35 text-xs font-medium text-[#18221D] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: item.dotHex }}
                aria-hidden="true"
              />
              <span>{item.label}</span>
              <span className="font-mono text-[11px] font-semibold text-[#5C6B62] tabular-nums">
                <AnimatedNumber value={item.count} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Dynamic KPI Stat Cards */}
      <section aria-label="Inventory metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <button
          type="button"
          onMouseMove={trackSpotlight}
          onClick={() => openInventoryWithFilter('All')}
          className="relative spotlight-surface saas-card saas-btn text-left bg-white border border-[#E2E8E3] hover:border-[#14452F]/40 rounded-xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Total Stored</span>
            <Package className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#18221D] tabular-nums">
            <AnimatedNumber value={metrics.totalStored} />
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">
            <AnimatedNumber value={metrics.activeCount} /> active items
          </div>
        </button>

        <button
          type="button"
          onMouseMove={trackSpotlight}
          onClick={() => openInventoryWithFilter('Expiring Soon')}
          className="relative spotlight-surface-amber saas-card saas-btn text-left bg-white border border-[#E2E8E3] hover:border-orange-500/45 rounded-xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Expiring Soon</span>
            <AlertTriangle className="w-4 h-4 text-orange-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-orange-700 tabular-nums">
            <AnimatedNumber value={metrics.expiringSoonCount} />
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Within 3 days</div>
        </button>

        <button
          type="button"
          onMouseMove={trackSpotlight}
          onClick={() => openInventoryWithFilter('Expired')}
          className="relative spotlight-surface-amber saas-card saas-btn text-left bg-white border border-[#E2E8E3] hover:border-red-600/45 rounded-xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Expired</span>
            <Clock className="w-4 h-4 text-red-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#991B1B] tabular-nums">
            <AnimatedNumber value={metrics.expiredCount} />
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Past expiry date</div>
        </button>

        <button
          type="button"
          onMouseMove={trackSpotlight}
          onClick={() => openInventoryWithFilter('Safe')}
          className="relative spotlight-surface saas-card saas-btn text-left bg-white border border-[#E2E8E3] hover:border-emerald-600/45 rounded-xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Long Shelf Life</span>
            <ShieldCheck className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-green-700 tabular-nums">
            <AnimatedNumber value={metrics.safeCount} />
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">&gt; 7 days remaining</div>
        </button>

        <button
          type="button"
          onMouseMove={trackSpotlight}
          onClick={() => openInventoryWithFilter('Consumed')}
          className="relative spotlight-surface-neutral saas-card saas-btn text-left bg-white border border-[#E2E8E3] hover:border-neutral-500/45 rounded-xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Consumed</span>
            <CheckCircle2 className="w-4 h-4 text-neutral-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#18221D] tabular-nums">
            <AnimatedNumber value={metrics.consumedCount} />
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Tracked as used</div>
        </button>

        <button
          type="button"
          onMouseMove={trackSpotlight}
          onClick={() => navigate('analytics')}
          className="relative spotlight-surface saas-card saas-btn text-left bg-white border border-[#E2E8E3] hover:border-[#14452F]/40 rounded-xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Waste Avoided</span>
            <Sparkles className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#14452F] tabular-nums">
            <AnimatedNumber value={metrics.wasteAvoidedCount} />
          </div>
          <div className="mt-1 text-xs text-[#5C6B62] tabular-nums">
            <AnimatedNumber value={metrics.wasteAvoidanceRate} suffix="%" /> saved rate
          </div>
        </button>
      </section>

      {/* Priority Actions + Expiry Overview Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#18221D]">Priority Actions</h2>
              <p className="text-xs text-[#5C6B62]">
                Items expired or due within 3 days requiring immediate consumption or review
              </p>
            </div>
            <button
              type="button"
              onClick={() => openInventoryWithFilter('All')}
              className="saas-btn text-xs font-semibold text-[#14452F] hover:underline whitespace-nowrap cursor-pointer"
            >
              View All
            </button>
          </div>

          {priorityProducts.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-[#DCE4DE] rounded-xl">
              <ShieldCheck className="w-8 h-8 text-[#16A34A] mx-auto mb-2" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#18221D]">No urgent items right now</div>
              <p className="text-xs text-[#5C6B62] mt-1">
                Everything active has more than 3 days remaining.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2EE]">
              {priorityProducts.slice(0, 5).map((product) => {
                const cd = formatCountdown(product, now);
                return (
                  <div
                    key={product.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <ProductThumbnail
                        name={product.name}
                        category={product.category}
                        storageType={product.storageType}
                        imageUrl={product.imageUrl}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1 max-w-md">
                        <button
                          type="button"
                          onClick={() => navigate('details', product.id)}
                          className="font-semibold text-sm text-[#18221D] hover:text-[#14452F] hover:underline text-left truncate block max-w-full cursor-pointer"
                        >
                          {product.name}
                        </button>
                        <div className="mt-1">
                          <DualProductLabels product={product} />
                        </div>
                        <div className="mt-1.5 text-xs text-[#5C6B62] font-mono tabular-nums">
                          {product.quantity} {product.unit} · {cd.headline}
                        </div>
                        <div className="mt-2">
                          <ShelfLifeBar product={product} showHeader={false} compact />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => consumeProduct(product.id)}
                        className="saas-btn min-h-[36px] px-3 py-1.5 rounded-lg bg-[#14452F] text-white text-xs font-medium hover:bg-[#0F3524] whitespace-nowrap cursor-pointer"
                      >
                        Yes, Used It
                      </button>
                      <button
                        type="button"
                        onClick={() => openPartialModal(product)}
                        className="saas-btn min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DCE4DE] text-[#18221D] text-xs font-medium hover:bg-[#F3F6F4] whitespace-nowrap cursor-pointer"
                      >
                        Consume Partially
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Expiry Overview Chart & Upcoming Reminders */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          <SpotlightSurface className="bg-white border border-[#E2E8E3] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#18221D]">Expiry Overview</h2>
              <button
                type="button"
                onClick={() => navigate('analytics')}
                className="saas-btn text-xs font-semibold text-[#14452F] hover:underline cursor-pointer"
              >
                Analytics
              </button>
            </div>

            {/* Segmented Horizontal Distribution Bar */}
            <div
              className="h-3.5 w-full rounded-full overflow-hidden flex bg-[#EEF2EE]"
              role="img"
              aria-label="Inventory expiry status distribution"
            >
              {statusBreakdown.map((seg) => {
                if (seg.count === 0) return null;
                const pct = (seg.count / breakdownTotal) * 100;
                const meta = EXPIRY_STATUS_MAP[seg.key];
                return (
                  <div
                    key={seg.key}
                    style={{ width: `${pct}%`, backgroundColor: meta.hex }}
                    title={`${meta.label}: ${seg.count}`}
                  />
                );
              })}
            </div>

            <div className="mt-5 space-y-1">
              {statusBreakdown.map((seg) => {
                const meta = EXPIRY_STATUS_MAP[seg.key];
                const pct = Math.round((seg.count / breakdownTotal) * 100);
                return (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() => openInventoryWithFilter(seg.key)}
                    className="saas-btn w-full flex items-center justify-between text-xs px-2 py-1.5 -mx-2 rounded-lg hover:bg-[#F3F6F4] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: meta.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#18221D]">{meta.label}</span>
                    </div>
                    <div className="font-mono tabular-nums text-[#47564D]">
                      {seg.count} ({pct}%)
                    </div>
                  </button>
                );
              })}
            </div>
          </SpotlightSurface>

          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-[#18221D]">Upcoming Reminders</h2>
              <button
                type="button"
                onClick={() => navigate('notifications')}
                className="saas-btn text-xs font-semibold text-[#14452F] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open Centre</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {pendingNotifications.length === 0 ? (
              <p className="text-xs text-[#5C6B62] py-3">
                All reminders have been responded to.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {pendingNotifications.map((n) => {
                  const prod = state.products.find((p) => p.id === n.productId);
                  const cd = prod ? formatCountdown(prod, now) : null;
                  return (
                    <li
                      key={n.id}
                      className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 border-[#EEF2EE]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Bell className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#18221D] truncate">
                            {n.productName}
                          </div>
                          <div className="text-xs text-[#5C6B62]">
                            {cd ? cd.headline : n.notificationType}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('notifications')}
                        className="saas-btn text-xs font-semibold text-[#14452F] hover:underline shrink-0 cursor-pointer"
                      >
                        Respond
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Expiring Soon (7-Day Window) & Recent Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#18221D]">Expiring Within 7 Days</h2>
              <p className="text-xs text-[#5C6B62]">Chronological countdown queue</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('calendar')}
              className="saas-btn text-xs font-semibold text-[#14452F] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Calendar</span>
            </button>
          </div>

          {expiringSoonList.length === 0 ? (
            <p className="text-sm text-[#5C6B62] py-4">No active products expire in the next 7 days.</p>
          ) : (
            <div className="space-y-3">
              {expiringSoonList.slice(0, 5).map((p) => {
                const cd = formatCountdown(p, now);
                const status = getExpiryStatus(p, state.settings.thresholds, now);
                const meta = EXPIRY_STATUS_MAP[status];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onMouseMove={trackSpotlight}
                    onClick={() => navigate('details', p.id)}
                    className="relative spotlight-surface saas-card saas-btn w-full text-left flex flex-col gap-2.5 p-3 rounded-xl border border-[#E8EDE9] hover:border-[#14452F]/40 cursor-pointer"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full">
                      <div className="min-w-0 space-y-1.5">
                        <div className="text-sm font-semibold text-[#18221D] truncate">{p.name}</div>
                        <DualProductLabels product={p} />
                      </div>
                      <span
                        className={`self-start sm:self-auto font-mono text-xs font-semibold px-2.5 py-1 rounded-md border whitespace-nowrap shrink-0 tabular-nums ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                      >
                        {cd.headline}
                      </span>
                    </div>
                    <ShelfLifeBar product={p} showHeader={false} compact />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#18221D]">Recent Products</h2>
              <p className="text-xs text-[#5C6B62]">Latest additions across scan, POS, and manual entry</p>
            </div>
            <button
              type="button"
              onClick={() => openInventoryWithFilter('All')}
              className="saas-btn text-xs font-semibold text-[#14452F] hover:underline cursor-pointer"
            >
              My Inventory
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentProducts.map((p) => {
              const cd = formatCountdown(p, now);
              return (
                <button
                  key={p.id}
                  type="button"
                  onMouseMove={trackSpotlight}
                  onClick={() => navigate('details', p.id)}
                  className="relative spotlight-surface saas-card saas-btn text-left p-3 rounded-xl border border-[#E8EDE9] hover:border-[#14452F]/40 flex flex-col gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <ProductThumbnail
                      name={p.name}
                      category={p.category}
                      storageType={p.storageType}
                      imageUrl={p.imageUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#18221D] truncate">{p.name}</div>
                      <div className="text-xs text-[#5C6B62] font-mono tabular-nums truncate">
                        {cd.headline}
                      </div>
                    </div>
                  </div>
                  <DualProductLabels product={p} />
                  <ShelfLifeBar product={p} showHeader={false} compact />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Partial Consumption Dialog */}
      {partialTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="partial-modal-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={submitPartial}
            className="saas-modal-enter bg-white rounded-2xl border border-[#DCE4DE] max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 id="partial-modal-title" className="font-display text-lg font-bold text-[#18221D]">
              Partial Consumption — {partialTarget.name}
            </h3>
            <p className="text-xs text-[#5C6B62]">
              Current quantity: {partialTarget.quantity} {partialTarget.unit}. Enter the remaining quantity to keep tracking it.
            </p>

            <div>
              <label htmlFor="partial-qty" className="block text-xs font-semibold text-[#18221D] mb-1">
                Remaining Quantity ({partialTarget.unit})
              </label>
              <input
                id="partial-qty"
                type="number"
                step="0.01"
                min="0"
                max={partialTarget.quantity}
                required
                value={partialRemaining}
                onChange={(e) => setPartialRemaining(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono tabular-nums focus:outline-none focus:border-[#14452F]"
              />
            </div>

            <div>
              <label htmlFor="partial-loc" className="block text-xs font-semibold text-[#18221D] mb-1">
                Updated Storage Location (optional)
              </label>
              <input
                id="partial-loc"
                type="text"
                value={partialLocation}
                onChange={(e) => setPartialLocation(e.target.value)}
                placeholder="e.g., Top Fridge Shelf"
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm focus:outline-none focus:border-[#14452F]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPartialTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm font-medium text-[#47564D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-sm font-medium hover:bg-[#0F3524]"
              >
                Update Remaining Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

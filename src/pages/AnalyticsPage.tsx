import React, { useMemo } from 'react';
import { CheckCircle2, Clock, PackageCheck, TrendingUp } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { getExpiryStatus } from '../utils/expiryLogic';

export const AnalyticsPage: React.FC = () => {
  const { state, metrics, now } = useInventory();

  const categoryStats = useMemo(() => {
    const map = new Map<
      string,
      { activeSafe: number; approaching: number; expired: number; consumed: number }
    >();

    for (const p of state.products) {
      const entry = map.get(p.category) || {
        activeSafe: 0,
        approaching: 0,
        expired: 0,
        consumed: 0,
      };
      const status = getExpiryStatus(p, state.settings.thresholds, now);
      if (status === 'Consumed') entry.consumed += 1;
      else if (status === 'Expired') entry.expired += 1;
      else if (status === 'Safe' || status === 'Unrecorded') entry.activeSafe += 1;
      else entry.approaching += 1;
      map.set(p.category, entry);
    }
    return Array.from(map.entries());
  }, [now, state.products, state.settings.thresholds]);

  const weeklyBuckets = useMemo(() => {
    // Group consumption history into last 4 weekly buckets honestly from recorded history
    const buckets = [
      { label: '3w ago', consumed: 0, discarded: 0 },
      { label: '2w ago', consumed: 0, discarded: 0 },
      { label: 'Last week', consumed: 0, discarded: 0 },
      { label: 'This week', consumed: 0, discarded: 0 },
    ];
    for (const rec of state.consumptionHistory) {
      const recDate = new Date(rec.consumptionDate);
      const diffDays = Math.floor((now.getTime() - recDate.getTime()) / (1000 * 60 * 60 * 24));
      const idx = diffDays <= 6 ? 3 : diffDays <= 13 ? 2 : diffDays <= 20 ? 1 : 0;
      if (rec.consumptionType === 'Expired Discarded') {
        buckets[idx].discarded += 1;
      } else {
        buckets[idx].consumed += 1;
      }
    }
    const maxVal = Math.max(1, ...buckets.map((b) => b.consumed + b.discarded));
    return { buckets, maxVal };
  }, [now, state.consumptionHistory]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
          Waste Reduction Analytics
        </h1>
        <p className="text-sm text-[#47564D]">
          Distinguishes actual recorded consumption events from items currently approaching expiry.
        </p>
      </div>

      {/* Key Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8E3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Consumed Before Expiry</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#14452F] tabular-nums">
            {metrics.wasteAvoidedCount} events
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Actual recorded full &amp; partial usage</div>
        </div>

        <div className="bg-white border border-[#E2E8E3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Expired Unused / Overdue</span>
            <Clock className="w-4 h-4 text-red-700" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#991B1B] tabular-nums">
            {metrics.expiredDiscardedCount} items
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Active expired + discarded records</div>
        </div>

        <div className="bg-white border border-[#E2E8E3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Currently Approaching</span>
            <PackageCheck className="w-4 h-4 text-orange-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-orange-700 tabular-nums">
            {metrics.expiringSoonCount + metrics.approachingCount} items
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Due within 7 days</div>
        </div>

        <div className="bg-white border border-[#E2E8E3] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C6B62]">
            <span>Estimated Waste Avoided</span>
            <TrendingUp className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#18221D] tabular-nums">
            {metrics.wasteAvoidanceRate}%
          </div>
          <div className="mt-1 text-xs text-[#5C6B62]">Share consumed prior to expiry</div>
        </div>
      </section>

      {/* Weekly Consumption Trend & Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#18221D]">
            4-Week Consumption vs. Expiry Trend
          </h2>
          <p className="text-xs text-[#5C6B62] mb-6">
            Computed from recorded consumption history log
          </p>

          <div className="grid grid-cols-4 gap-4 items-end h-44 pt-4 border-b border-[#EEF2EE]">
            {weeklyBuckets.buckets.map((b) => {
              const consH = Math.round((b.consumed / weeklyBuckets.maxVal) * 120);
              const discH = Math.round((b.discarded / weeklyBuckets.maxVal) * 120);
              return (
                <div key={b.label} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-1.5 h-32">
                    <div
                      className="w-5 rounded-t-md bg-[#14452F]"
                      style={{ height: `${Math.max(4, consH)}px` }}
                      title={`Consumed: ${b.consumed}`}
                    />
                    <div
                      className="w-5 rounded-t-md bg-red-600/80"
                      style={{ height: `${Math.max(4, discH)}px` }}
                      title={`Expired: ${b.discarded}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#5C6B62] pb-2">{b.label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center gap-5 text-xs text-[#47564D]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#14452F]" aria-hidden="true" />
              <span>Consumed Before Expiry</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-red-600/80" aria-hidden="true" />
              <span>Expired / Discarded</span>
            </span>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#18221D]">
            Category-Wise Inventory Status
          </h2>
          <p className="text-xs text-[#5C6B62] mb-4">
            Distribution of Safe, Approaching, Expired, and Consumed batches
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E3] text-[#5C6B62]">
                  <th className="py-2 font-semibold">Category</th>
                  <th className="py-2 text-right font-semibold">Safe</th>
                  <th className="py-2 text-right font-semibold">Due &le;7d</th>
                  <th className="py-2 text-right font-semibold">Expired</th>
                  <th className="py-2 text-right font-semibold">Used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EE] font-mono tabular-nums">
                {categoryStats.map(([cat, s]) => (
                  <tr key={cat}>
                    <td className="py-2.5 font-sans font-medium text-[#18221D]">{cat}</td>
                    <td className="py-2.5 text-right text-green-700">{s.activeSafe}</td>
                    <td className="py-2.5 text-right text-orange-700">{s.approaching}</td>
                    <td className="py-2.5 text-right text-red-700">{s.expired}</td>
                    <td className="py-2.5 text-right text-[#5C6B62]">{s.consumed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Recorded Consumption History Log */}
      <section className="bg-white border border-[#E2E8E3] rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold text-[#18221D] mb-4">
          Recorded Consumption History
        </h2>
        {state.consumptionHistory.length === 0 ? (
          <p className="text-xs text-[#5C6B62]">No consumption actions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E3] text-[#5C6B62]">
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5">Category</th>
                  <th className="py-2.5">Type</th>
                  <th className="py-2.5 text-right">Quantity</th>
                  <th className="py-2.5 text-right">Date Logged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EE]">
                {state.consumptionHistory.slice(0, 10).map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 font-semibold text-[#18221D]">{rec.productName}</td>
                    <td className="py-2.5 text-[#47564D]">{rec.category}</td>
                    <td className="py-2.5 font-medium text-[#14452F]">{rec.consumptionType}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {rec.quantityConsumed} {rec.unit}
                    </td>
                    <td className="py-2.5 text-right font-mono text-[#5C6B62] tabular-nums">
                      {rec.consumptionDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

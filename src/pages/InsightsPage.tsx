import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { DualProductLabels } from '../components/ProductBadges';
import {
  formatCountdown,
  generateDataDrivenInsights,
  getDaysRemaining,
} from '../utils/expiryLogic';

interface AiRecommendation {
  title: string;
  action: string;
  targetItems: string[];
}

export const InsightsPage: React.FC = () => {
  const { state, metrics, now, navigate } = useInventory();

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRecs, setAiRecs] = useState<AiRecommendation[] | null>(null);

  const dataInsights = useMemo(
    () => generateDataDrivenInsights(state, now),
    [now, state],
  );

  const urgentQueue = useMemo(() => {
    return [...state.products]
      .filter((p) => p.status === 'Active' && p.expiryDate !== null)
      .sort((a, b) => {
        const da = getDaysRemaining(a.expiryDate, now) ?? 99999;
        const db = getDaysRemaining(b.expiryDate, now) ?? 99999;
        return da - db;
      })
      .slice(0, 6);
  }, [now, state.products]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; expiringSoon: number }>();
    for (const p of state.products) {
      if (p.status !== 'Active') continue;
      const entry = map.get(p.category) || { total: 0, expiringSoon: 0 };
      entry.total += 1;
      const d = getDaysRemaining(p.expiryDate, now);
      if (d !== null && d <= 7) entry.expiringSoon += 1;
      map.set(p.category, entry);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].expiringSoon - a[1].expiringSoon);
  }, [now, state.products]);

  const fetchAiSuggestions = async () => {
    setAiLoading(true);
    setAiError(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const summary = urgentQueue.map((p) => ({
        name: p.name,
        category: p.category,
        storageType: p.storageType,
        quantity: `${p.quantity} ${p.unit}`,
        daysRemaining: getDaysRemaining(p.expiryDate, now),
      }));

      const resp = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inventorySummary: summary }),
        signal: controller.signal,
      });
      const json = await resp.json();
      if (!resp.ok || !Array.isArray(json.recommendations)) {
        setAiError(json.error || 'AI service unavailable. Showing data-driven inventory insights.');
      } else {
        setAiRecs(json.recommendations);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAiError('AI insights request timed out. Deterministic inventory insights remain active.');
      } else {
        setAiError('Could not connect to AI insights endpoint. Deterministic inventory insights remain active.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            AI Insights &amp; Priority Planning
          </h1>
          <p className="text-sm text-[#47564D]">
            Data-driven consumption priority combined with optional AI meal and storage suggestions.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAiSuggestions}
          disabled={aiLoading}
          className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] inline-flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
        >
          {aiLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>Generate AI Usage Plan</span>
        </button>
      </div>

      {/* Honest AI Transparency Disclaimer */}
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#47564D]">
        <ShieldAlert className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-semibold text-[#18221D]">Transparency &amp; Safety Notice:</span>{' '}
          EXPIRY TRACKER never replaces a manufacturer&apos;s printed expiry date with an AI estimate, and never claims to determine whether food or medicine is safe to consume. All insights below compute directly from your recorded inventory dates.
        </div>
      </div>

      {/* Deterministic Data-Driven Insights */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dataInsights.map((item) => (
          <article
            key={item.id}
            className={`rounded-2xl border p-5 bg-white ${
              item.severity === 'urgent'
                ? 'border-orange-200'
                : item.severity === 'warning'
                  ? 'border-amber-200'
                  : 'border-[#E2E8E3]'
            }`}
          >
            <div className="flex items-start gap-3">
              {item.severity === 'info' ? (
                <Info className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    item.severity === 'urgent' ? 'text-orange-600' : 'text-amber-600'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div>
                <h2 className="font-display text-base font-bold text-[#18221D]">{item.title}</h2>
                <p className="mt-1 text-xs text-[#47564D] leading-relaxed">{item.description}</p>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* AI-Assisted Suggestions Output (Clearly Labeled) */}
      {(aiRecs || aiError) && (
        <section className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#18221D] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
              <span>AI-Assisted Usage Recommendations</span>
            </h2>
            <span className="text-[11px] font-medium text-[#5C6B62]">
              Advisory Only · Based on your active stock
            </span>
          </div>

          {aiError && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {aiError}
            </div>
          )}

          {aiRecs && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {aiRecs.map((rec, i) => (
                <div key={i} className="p-4 rounded-xl border border-[#E8EDE9] bg-[#F9FBF9] space-y-2">
                  <div className="font-semibold text-sm text-[#18221D]">{rec.title}</div>
                  <p className="text-xs text-[#47564D] leading-relaxed">{rec.action}</p>
                  <div className="text-[11px] font-mono text-[#14452F]">
                    Items: {rec.targetItems.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Priority Consumption Sequence & Category Exposure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#18221D] mb-1">
            Priority Consumption Sequence
          </h2>
          <p className="text-xs text-[#5C6B62] mb-4">
            Ordered chronologically by earliest recorded expiry date
          </p>

          <div className="divide-y divide-[#EEF2EE]">
            {urgentQueue.map((p, idx) => {
              const cd = formatCountdown(p, now);
              return (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-[#14452F] bg-[#EEF3EF] w-6 h-6 rounded-md flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate('details', p.id)}
                        className="font-semibold text-sm text-[#18221D] hover:text-[#14452F] hover:underline text-left"
                      >
                        {p.name}
                      </button>
                      <div className="mt-1">
                        <DualProductLabels product={p} />
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs text-[#47564D] tabular-nums shrink-0">
                    {cd.shortLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#18221D] mb-1">
            Category Exposure Analysis
          </h2>
          <p className="text-xs text-[#5C6B62] mb-4">
            Active batches vs. batches expiring within 7 days ({metrics.wasteAvoidanceRate}% overall avoidance rate)
          </p>

          <div className="space-y-3.5">
            {categoryBreakdown.map(([cat, stats]) => {
              const riskPct = stats.total > 0 ? Math.round((stats.expiringSoon / stats.total) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#18221D]">{cat}</span>
                    <span className="font-mono text-[#5C6B62] tabular-nums">
                      {stats.expiringSoon}/{stats.total} due &le;7d
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EEF2EE] overflow-hidden">
                    <div
                      className="h-full bg-[#14452F] rounded-full"
                      style={{ width: `${Math.max(8, riskPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

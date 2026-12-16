import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { DualProductLabels } from '../components/ProductBadges';
import { ShelfLifeBar } from '../components/ShelfLifeBar';
import {
  EXPIRY_STATUS_MAP,
  formatCountdown,
  getExpiryStatus,
  toLocalDateString,
} from '../utils/expiryLogic';
import type { Product, ProductCategory } from '../types/expiryguard';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Dairy',
  'Fruits and Vegetables',
  'Bakery',
  'Meat and Seafood',
  'Liquids and Beverages',
  'Pantry / Dry Goods',
  'Canned and Packaged Foods',
  'Medicines',
  'Cosmetics',
  'Household Products',
  'Other',
];

export const CalendarPage: React.FC = () => {
  const { state, now, navigate, consumeProduct } = useInventory();

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateString(now));
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>('All');

  const filteredProducts = useMemo(() => {
    return state.products.filter((p) => {
      if (!p.expiryDate) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, state.products]);

  const productsByDate = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of filteredProducts) {
      if (!p.expiryDate) continue;
      const arr = map.get(p.expiryDate) || [];
      arr.push(p);
      map.set(p.expiryDate, arr);
    }
    return map;
  }, [filteredProducts]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = firstDayOfMonth.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ dateStr: null, dayNum: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(viewYear, viewMonth, d);
    cells.push({ dateStr: toLocalDateString(dt), dayNum: d });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectedItems = productsByDate.get(selectedDate) || [];
  const todayStr = toLocalDateString(now);

  return (
    <div className="space-y-6 saas-panel-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            Expiry Calendar
          </h1>
          <p className="text-sm text-[#47564D]">
            Hover or focus any marked date for a quick expiry count, or click to inspect batches.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="cal-cat" className="text-xs font-medium text-[#5C6B62]">
            Category:
          </label>
          <select
            id="cal-cat"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | ProductCategory)}
            className="px-3 py-2 rounded-xl border border-[#D4DDD6] bg-white text-xs font-medium focus:outline-none focus:border-[#14452F]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Grid */}
        <section className="lg:col-span-8 bg-white border border-[#E2E8E3] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-[#18221D]">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="saas-btn min-h-[36px] min-w-[36px] rounded-lg border border-[#D4DDD6] flex items-center justify-center hover:bg-[#F3F6F4] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                  setSelectedDate(todayStr);
                }}
                className="saas-btn px-3 py-1.5 rounded-lg border border-[#D4DDD6] text-xs font-semibold hover:bg-[#F3F6F4] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="saas-btn min-h-[36px] min-w-[36px] rounded-lg border border-[#D4DDD6] flex items-center justify-center hover:bg-[#F3F6F4] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#5C6B62] mb-2">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell, idx) => {
              if (!cell.dateStr || cell.dayNum === null) {
                return <div key={`empty_${idx}`} className="h-20 rounded-xl bg-[#FAFBF9]" />;
              }
              const items = productsByDate.get(cell.dateStr) || [];
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;
              const showPreview = hoveredDate === cell.dateStr && items.length > 0;
              const colIdx = idx % 7;
              const isFirstRow = idx < 7;
              const horizontalAlignClass =
                colIdx <= 1 ? 'left-0' : colIdx >= 5 ? 'right-0' : 'left-1/2 -translate-x-1/2';
              const verticalAlignClass = isFirstRow ? 'top-full mt-1.5' : 'bottom-full mb-1.5';

              return (
                <div key={cell.dateStr} className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    onMouseEnter={() => {
                      if (items.length > 0) setHoveredDate(cell.dateStr!);
                    }}
                    onMouseLeave={() => {
                      setHoveredDate((curr) => (curr === cell.dateStr ? null : curr));
                    }}
                    onFocus={() => {
                      if (items.length > 0) setHoveredDate(cell.dateStr!);
                    }}
                    onBlur={() => {
                      setHoveredDate((curr) => (curr === cell.dateStr ? null : curr));
                    }}
                    aria-label={`${cell.dateStr} (${items.length} products)`}
                    className={`saas-btn w-full h-20 p-2 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#14452F] bg-[#EEF3EF]'
                        : isToday
                          ? 'border-[#228B5D] bg-white hover:border-[#14452F]/50'
                          : 'border-[#E8EDE9] bg-white hover:bg-[#F9FBF9] hover:border-[#C8D3CB]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isToday ? 'text-[#14452F] underline' : 'text-[#18221D]'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {items.length > 0 && (
                        <span className="font-mono text-[10px] font-semibold text-[#5C6B62] tabular-nums">
                          {items.length}
                        </span>
                      )}
                    </div>

                    {items.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {items.slice(0, 4).map((p) => {
                          const status = getExpiryStatus(p, state.settings.thresholds, now);
                          const meta = EXPIRY_STATUS_MAP[status];
                          return (
                            <span
                              key={p.id}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: meta.hex }}
                              title={`${p.name} — ${meta.label}`}
                            />
                          );
                        })}
                      </div>
                    )}
                  </button>

                  {showPreview && (
                    <div
                      role="tooltip"
                      className={`hidden sm:block pointer-events-none absolute ${verticalAlignClass} ${horizontalAlignClass} z-30 w-56 rounded-xl border border-[#DCE4DE] bg-white/95 backdrop-blur-xs p-3 shadow-lg saas-dropdown-enter`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#EEF2EE]">
                        <span className="font-mono text-[11px] font-semibold text-[#14452F] tabular-nums">
                          {items.length} {items.length === 1 ? 'item' : 'items'} expiring
                        </span>
                        <span className="font-mono text-[10px] text-[#5C6B62] tabular-nums">
                          {cell.dateStr}
                        </span>
                      </div>
                      <ul className="space-y-1">
                        {items.slice(0, 3).map((p) => {
                          const status = getExpiryStatus(p, state.settings.thresholds, now);
                          const meta = EXPIRY_STATUS_MAP[status];
                          return (
                            <li key={p.id} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: meta.hex }}
                                  aria-hidden="true"
                                />
                                <span className="font-medium text-[#18221D] truncate">{p.name}</span>
                              </span>
                              <span className="text-[10px] font-medium text-[#5C6B62] shrink-0">
                                {meta.label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      {items.length > 3 && (
                        <div className="mt-1.5 text-[10px] font-medium text-[#5C6B62]">
                          +{items.length - 3} more — click to inspect
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Selected Date Detail Drawer */}
        <section className="lg:col-span-4 bg-white border border-[#E2E8E3] rounded-2xl p-5 flex flex-col">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EEF2EE]">
            <CalendarDays className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#18221D]">
              Expiring on <span className="font-mono">{selectedDate}</span>
            </h2>
          </div>

          {selectedItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#5C6B62] flex-1 flex flex-col justify-center">
              No recorded products expire on this date. Click a date with colour indicators to view items.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {selectedItems.map((p) => {
                const cd = formatCountdown(p, now);
                return (
                  <div
                    key={p.id}
                    className="saas-card p-3.5 rounded-xl border border-[#E8EDE9] bg-[#F9FBF9] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('details', p.id)}
                        className="font-semibold text-sm text-[#18221D] hover:text-[#14452F] hover:underline text-left cursor-pointer"
                      >
                        {p.name}
                      </button>
                      <span className="font-mono text-xs text-[#5C6B62] tabular-nums shrink-0">
                        {p.quantity} {p.unit}
                      </span>
                    </div>

                    <DualProductLabels product={p} />

                    <ShelfLifeBar product={p} showHeader={false} compact />

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[11px] text-[#47564D] tabular-nums">
                        {cd.headline}
                      </span>
                      {p.status === 'Active' && (
                        <button
                          type="button"
                          onClick={() => consumeProduct(p.id)}
                          className="saas-btn px-2.5 py-1 rounded-lg bg-[#14452F] hover:bg-[#0F3524] text-white text-[11px] font-medium cursor-pointer"
                        >
                          Yes, Used It
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

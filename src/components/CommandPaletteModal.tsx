import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  CalendarDays,
  LayoutDashboard,
  Package,
  PlusCircle,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useInventory, type InventoryStatusFilter } from '../context/InventoryContext';
import { EXPIRY_STATUS_MAP, formatCountdown, getExpiryStatus } from '../utils/expiryLogic';
import type { AppPage } from '../types/expiryguard';

interface PaletteItem {
  id: string;
  section: 'Products' | 'Status Filters' | 'Quick Actions';
  title: string;
  subtitle: string;
  dotHex?: string;
  icon?: React.ReactNode;
  badge?: string;
  onSelect: () => void;
}

export const CommandPaletteModal: React.FC = () => {
  const {
    commandPaletteOpen,
    closeCommandPalette,
    state,
    now,
    navigate,
    openInventoryWithFilter,
    resetDemoData,
  } = useInventory();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const results: PaletteItem[] = [];

    const matchingProducts = state.products
      .filter((p) => {
        if (!q) return p.status === 'Active';
        const hay = `${p.name} ${p.category} ${p.storageType} ${p.barcode || ''} ${p.storageLocation || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, q ? 6 : 4);

    for (const p of matchingProducts) {
      const status = getExpiryStatus(p, state.settings.thresholds, now);
      const meta = EXPIRY_STATUS_MAP[status];
      const cd = formatCountdown(p, now);
      results.push({
        id: `prod_${p.id}`,
        section: 'Products',
        title: p.name,
        subtitle: `${p.category} · ${p.quantity} ${p.unit}${p.storageLocation ? ` · ${p.storageLocation}` : ''}`,
        dotHex: meta.hex,
        badge: cd.headline,
        onSelect: () => {
          closeCommandPalette();
          navigate('details', p.id);
        },
      });
    }

    const statusFilters: Array<{ filter: InventoryStatusFilter; label: string; desc: string; hex?: string }> = [
      {
        filter: 'Expiring Today',
        label: 'Filter: Expiring Today',
        desc: 'Items expiring today requiring urgent attention',
        hex: EXPIRY_STATUS_MAP['Expiring Today'].hex,
      },
      {
        filter: 'Near Expiry',
        label: 'Filter: Near Expiry (1–3 days)',
        desc: 'Items nearing expiry within 3 days',
        hex: EXPIRY_STATUS_MAP['Near Expiry'].hex,
      },
      {
        filter: 'Approaching',
        label: 'Filter: Approaching (4–7 days)',
        desc: 'Items due this week',
        hex: EXPIRY_STATUS_MAP.Approaching.hex,
      },
      {
        filter: 'Safe',
        label: 'Filter: Safe (> 7 days)',
        desc: 'Long shelf-life items',
        hex: EXPIRY_STATUS_MAP.Safe.hex,
      },
      {
        filter: 'Expired',
        label: 'Filter: Expired',
        desc: 'Items past expiry date',
        hex: EXPIRY_STATUS_MAP.Expired.hex,
      },
      {
        filter: 'Consumed',
        label: 'Filter: Consumed',
        desc: 'Used items with stopped countdowns',
        hex: EXPIRY_STATUS_MAP.Consumed.hex,
      },
    ];

    for (const sf of statusFilters) {
      if (!q || sf.label.toLowerCase().includes(q) || sf.desc.toLowerCase().includes(q)) {
        results.push({
          id: `filter_${sf.filter}`,
          section: 'Status Filters',
          title: sf.label,
          subtitle: sf.desc,
          dotHex: sf.hex,
          onSelect: () => {
            closeCommandPalette();
            openInventoryWithFilter(sf.filter);
          },
        });
      }
    }

    const pageActions: Array<{
      id: string;
      title: string;
      subtitle: string;
      page?: AppPage;
      icon: React.ReactNode;
      action?: () => void;
    }> = [
      {
        id: 'act_scan',
        title: 'Scan Product / Barcode',
        subtitle: 'Open camera barcode scanner, sample barcode lookup, or OCR capture',
        page: 'scan',
        icon: <ScanLine className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_add',
        title: 'Add Product Manually',
        subtitle: 'Enter product details and expiry date directly',
        page: 'add',
        icon: <PlusCircle className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_dash',
        title: 'Go to Dashboard',
        subtitle: 'Overview, priority actions, and expiry distribution',
        page: 'dashboard',
        icon: <LayoutDashboard className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_inv',
        title: 'Go to My Inventory',
        subtitle: 'Browse, filter, adjust quantities, or mark items consumed',
        page: 'inventory',
        icon: <Package className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_notif',
        title: 'Open Notifications Centre',
        subtitle: 'Respond Yes, Used It, Not Yet, or Remind Me Later',
        page: 'notifications',
        icon: <Bell className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_cal',
        title: 'Open Expiry Calendar',
        subtitle: 'Inspect upcoming expiry dates day by day',
        page: 'calendar',
        icon: <CalendarDays className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_insights',
        title: 'AI Insights & Recipes',
        subtitle: 'Smart usage suggestions for items nearing expiry',
        page: 'insights',
        icon: <Sparkles className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_analytics',
        title: 'Waste Analytics',
        subtitle: 'Track waste avoidance rate and consumption history',
        page: 'analytics',
        icon: <BarChart3 className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_pos',
        title: 'Retailer POS Portal',
        subtitle: 'Simulate receipt barcode sync into pantry',
        page: 'pos',
        icon: <Store className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_settings',
        title: 'Settings',
        subtitle: 'Configure reminder intervals, thresholds, and preferences',
        page: 'settings',
        icon: <Settings className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
      },
      {
        id: 'act_reset',
        title: 'Reset Demo Data',
        subtitle: 'Restore sample inventory items and live countdowns',
        icon: <RotateCcw className="w-4 h-4 text-[#14452F]" aria-hidden="true" />,
        action: () => {
          closeCommandPalette();
          resetDemoData();
        },
      },
    ];

    for (const act of pageActions) {
      if (!q || act.title.toLowerCase().includes(q) || act.subtitle.toLowerCase().includes(q)) {
        results.push({
          id: act.id,
          section: 'Quick Actions',
          title: act.title,
          subtitle: act.subtitle,
          icon: act.icon,
          onSelect:
            act.action ??
            (() => {
              closeCommandPalette();
              if (act.page) navigate(act.page);
            }),
        });
      }
    }

    return results;
  }, [closeCommandPalette, navigate, now, openInventoryWithFilter, query, resetDemoData, state.products, state.settings.thresholds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!commandPaletteOpen) return null;

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCommandPalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    } else if (e.key === 'Enter' && items[safeIndex]) {
      e.preventDefault();
      items[safeIndex].onSelect();
    }
  };

  let lastSection: string | null = null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick search and command palette"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center p-4 pt-16 sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCommandPalette();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="saas-modal-enter bg-white border border-[#DCE4DE] rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8E3]">
          <Search className="w-4 h-4 text-[#14452F] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            id="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, jump to status filters, or run an action..."
            className="flex-1 bg-transparent text-sm text-[#18221D] placeholder:text-[#5C6B62] focus:outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#F3F6F4] border border-[#DCE4DE] text-[10px] font-mono text-[#5C6B62]">
            ESC
          </kbd>
          <button
            type="button"
            onClick={closeCommandPalette}
            aria-label="Close quick search"
            className="p-1 rounded-lg text-[#5C6B62] hover:text-[#18221D] hover:bg-[#F3F6F4] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-semibold text-[#18221D]">No matching items or actions</p>
              <p className="text-xs text-[#5C6B62] mt-1">
                Try searching by product name, category, expiry status, or page.
              </p>
            </div>
          ) : (
            items.map((item, idx) => {
              const showSectionHeader = item.section !== lastSection;
              lastSection = item.section;
              const isSelected = idx === safeIndex;
              return (
                <React.Fragment key={item.id}>
                  {showSectionHeader && (
                    <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#5C6B62]">
                      {item.section}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#EEF3EF] text-[#14452F]' : 'text-[#18221D] hover:bg-[#F6F8F6]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.dotHex ? (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.dotHex }}
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="shrink-0">{item.icon}</span>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{item.title}</div>
                        <div className="text-xs text-[#5C6B62] truncate">{item.subtitle}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && (
                        <span className="font-mono text-[11px] font-semibold text-[#47564D] tabular-nums">
                          {item.badge}
                        </span>
                      )}
                      <ArrowRight
                        className={`w-3.5 h-3.5 ${isSelected ? 'text-[#14452F]' : 'text-[#9BA8A0]'}`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 bg-[#F9FBF9] border-t border-[#EEF2EE] flex items-center justify-between text-[11px] text-[#5C6B62]">
          <span>Use ↑ ↓ to navigate · Enter to open</span>
          <span className="font-mono">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};

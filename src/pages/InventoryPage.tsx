import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Grid,
  List,
  Minus,
  Plus,
  PlusCircle,
  ScanLine,
  Search,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { DualProductLabels } from '../components/ProductBadges';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { ShelfLifeBar } from '../components/ShelfLifeBar';
import { SpotlightSurface } from '../components/SpotlightSurface';
import { formatCountdown, getDaysRemaining, getExpiryStatus } from '../utils/expiryLogic';
import type { Product, ProductCategory, StorageType } from '../types/expiryguard';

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

const STORAGE_TYPES: Array<'All' | StorageType> = [
  'All',
  'Refrigerated / Chilled',
  'Frozen',
  'Pantry / Shelf-Stable',
  'Countertop',
  'Medicine Cabinet',
];

export const InventoryPage: React.FC = () => {
  const {
    state,
    now,
    navigate,
    inventoryStatusFilter: statusFilter,
    setInventoryStatusFilter: setStatusFilter,
    consumeProduct,
    partialConsumeProduct,
    adjustProductQuantity,
    deleteProduct,
    openCommandPalette,
  } = useInventory();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [storageFilter, setStorageFilter] = useState<'All' | StorageType>('All');
  const [groupBy, setGroupBy] = useState<'none' | 'category' | 'storageType'>('none');
  const [sortBy, setSortBy] = useState<'expiry-asc' | 'expiry-desc' | 'recent' | 'name'>('expiry-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(state.settings.defaultViewMode);

  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [partialTarget, setPartialTarget] = useState<Product | null>(null);
  const [partialRemaining, setPartialRemaining] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleSlash = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleSlash);
    return () => window.removeEventListener('keydown', handleSlash);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = state.products.filter((p) => {
      if (q) {
        const hay = `${p.name} ${p.category} ${p.storageType} ${p.barcode || ''} ${p.batchNumber || ''} ${p.storageLocation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (storageFilter !== 'All' && p.storageType !== storageFilter) return false;

      const status = getExpiryStatus(p, state.settings.thresholds, now);
      if (statusFilter === 'Expiring Soon') {
        if (status !== 'Near Expiry' && status !== 'Expiring Today' && status !== 'Approaching') {
          return false;
        }
      } else if (statusFilter !== 'All' && status !== statusFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'recent') return b.createdAt.localeCompare(a.createdAt);
      const da = a.status === 'Consumed' ? 999999 : (getDaysRemaining(a.expiryDate, now) ?? 99999);
      const db = b.status === 'Consumed' ? 999999 : (getDaysRemaining(b.expiryDate, now) ?? 99999);
      return sortBy === 'expiry-asc' ? da - db : db - da;
    });
  }, [categoryFilter, now, search, sortBy, state.products, state.settings.thresholds, statusFilter, storageFilter]);

  const groupedEntries = useMemo(() => {
    if (groupBy === 'none') {
      return [['All Products', filteredProducts] as const];
    }
    const map = new Map<string, Product[]>();
    for (const p of filteredProducts) {
      const key = groupBy === 'category' ? p.category : p.storageType;
      const arr = map.get(key) || [];
      arr.push(p);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filteredProducts, groupBy]);

  const openPartial = (p: Product) => {
    setPartialTarget(p);
    setPartialRemaining(String(Math.max(0.1, Number((p.quantity / 2).toFixed(2)))));
  };

  return (
    <div className="space-y-6 saas-panel-enter">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            My Inventory
          </h1>
          <p className="text-sm text-[#47564D]">
            Showing <span className="font-mono font-semibold tabular-nums"><AnimatedNumber value={filteredProducts.length} /></span> of{' '}
            <span className="font-mono tabular-nums"><AnimatedNumber value={state.products.length} /></span> stored product batches
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCommandPalette}
            className="saas-btn hidden sm:inline-flex min-h-[40px] px-3 py-2 rounded-xl border border-[#D4DDD6] bg-[#F9FBF9] text-xs font-semibold text-[#47564D] hover:bg-[#EEF3EF] hover:text-[#14452F] items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#14452F]" aria-hidden="true" />
            <span>Quick Jump</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#DCE4DE] text-[10px] font-mono">
              ⌘K
            </kbd>
          </button>
          <button
            type="button"
            onClick={() => navigate('add')}
            className="saas-btn min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-sm font-medium text-[#18221D] hover:bg-[#F3F6F4] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
            <span>Add Product</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('scan')}
            className="saas-btn min-h-[40px] px-4 py-2 rounded-xl bg-[#14452F] text-white text-sm font-medium hover:bg-[#0F3524] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ScanLine className="w-4 h-4" aria-hidden="true" />
            <span>Scan</span>
          </button>
        </div>
      </div>

      {/* Search, Filters & View Controls */}
      <section aria-label="Inventory filters" className="bg-white border border-[#E2E8E3] rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#5C6B62] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="inventory-search" className="sr-only">
              Search products by name, batch, barcode, or storage
            </label>
            <input
              ref={searchInputRef}
              id="inventory-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, batch number, barcode, location..."
              className="w-full pl-9 pr-10 py-2 rounded-lg border border-[#D4DDD6] text-sm focus:outline-none focus:border-[#14452F]"
            />
            {!search && (
              <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#F3F6F4] border border-[#DCE4DE] text-[10px] font-mono text-[#5C6B62] pointer-events-none">
                /
              </kbd>
            )}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-category" className="sr-only">Filter by category</label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | ProductCategory)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white focus:outline-none focus:border-[#14452F]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Categories' : c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-storage" className="sr-only">Filter by storage type</label>
            <select
              id="filter-storage"
              value={storageFilter}
              onChange={(e) => setStorageFilter(e.target.value as 'All' | StorageType)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white focus:outline-none focus:border-[#14452F]"
            >
              {STORAGE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Storage Types' : s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`saas-btn min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#14452F] text-white border-[#14452F]'
                  : 'bg-white text-[#47564D] border-[#D4DDD6] hover:bg-[#F3F6F4]'
              }`}
            >
              <Grid className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`saas-btn min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#14452F] text-white border-[#14452F]'
                  : 'bg-white text-[#47564D] border-[#D4DDD6] hover:bg-[#F3F6F4]'
              }`}
            >
              <List className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Status Quick Tabs + Grouping + Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#EEF2EE]">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by expiry status">
            {(
              [
                ['All', 'All'],
                ['Expiring Soon', 'Expiring Soon'],
                ['Expiring Today', 'Expiring Today'],
                ['Near Expiry', 'Near Expiry'],
                ['Approaching', 'Approaching'],
                ['Safe', 'Safe'],
                ['Expired', 'Expired'],
                ['Consumed', 'Consumed'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`saas-btn px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === val
                    ? 'bg-[#14452F] text-white'
                    : 'bg-[#F3F6F4] text-[#47564D] hover:text-[#18221D] hover:bg-[#E7EEE9]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="group-by" className="text-[#5C6B62] font-medium">
              Group:
            </label>
            <select
              id="group-by"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'none' | 'category' | 'storageType')}
              className="px-2.5 py-1.5 rounded-lg border border-[#D4DDD6] bg-white text-xs"
            >
              <option value="none">No Grouping</option>
              <option value="category">By Category</option>
              <option value="storageType">By Storage Type</option>
            </select>

            <label htmlFor="sort-by" className="text-[#5C6B62] font-medium ml-1">
              Sort:
            </label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-2.5 py-1.5 rounded-lg border border-[#D4DDD6] bg-white text-xs"
            >
              <option value="expiry-asc">Expiry: Soonest First</option>
              <option value="expiry-desc">Expiry: Latest First</option>
              <option value="recent">Recently Added</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Inventory Content */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#E2E8E3] rounded-2xl px-6 py-12 text-center max-w-2xl mx-auto">
          <svg
            className="w-24 h-24 mx-auto mb-4 text-[#14452F]"
            viewBox="0 0 96 96"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="48" cy="48" r="44" fill="#EEF3EF" />
            <rect x="24" y="28" width="48" height="44" rx="8" fill="#FFFFFF" stroke="#14452F" strokeWidth="2.5" />
            <path d="M24 43H72M24 57H72" stroke="#DCE4DE" strokeWidth="2" />
            <rect x="31" y="33" width="12" height="7" rx="2" fill="#228B5D" fillOpacity="0.25" stroke="#228B5D" strokeWidth="1.5" />
            <rect x="49" y="47" width="14" height="7" rx="2" fill="#EAB308" fillOpacity="0.25" stroke="#CA8A04" strokeWidth="1.5" />
            <circle cx="67" cy="27" r="10" fill="#14452F" />
            <path d="M63 27L66 30L72 24" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h2 className="font-display text-lg font-bold text-[#18221D]">
            {state.products.length === 0 ? 'Your pantry inventory is empty' : 'No matching products found'}
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6B62] max-w-md mx-auto">
            {state.products.length === 0
              ? 'Scan a product barcode or packaging label to start tracking live expiry countdowns.'
              : 'No products match the active search or filter criteria. Clear your filters or scan a new item.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {(search || categoryFilter !== 'All' || storageFilter !== 'All' || statusFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('All');
                  setStorageFilter('All');
                  setStatusFilter('All');
                }}
                className="saas-btn px-4 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-semibold text-[#18221D] hover:bg-[#F3F6F4] cursor-pointer"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('scan')}
              className="saas-btn px-5 py-2.5 rounded-xl bg-[#14452F] hover:bg-[#0F3524] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ScanLine className="w-4 h-4" aria-hidden="true" />
              <span>Scan Product</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedEntries.map(([groupTitle, items]) => (
            <section key={groupTitle} className="space-y-3">
              {groupBy !== 'none' && (
                <div className="flex items-center justify-between border-b border-[#E2E8E3] pb-2">
                  <h2 className="font-display text-base font-bold text-[#18221D]">{groupTitle}</h2>
                  <span className="font-mono text-xs text-[#5C6B62] tabular-nums">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
              )}

              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((product) => {
                    const countdown = formatCountdown(product, now);
                    return (
                      <SpotlightSurface
                        as="article"
                        key={product.id}
                        data-testid={`product-card-${product.id}`}
                        className="saas-card bg-white border border-[#E2E8E3] rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-[#14452F]/35"
                      >
                        <div className="space-y-3">
                          <ProductThumbnail
                            name={product.name}
                            category={product.category}
                            storageType={product.storageType}
                            imageUrl={product.imageUrl}
                            size="md"
                          />

                          <div>
                            <button
                              type="button"
                              onClick={() => navigate('details', product.id)}
                              className="font-display text-base font-bold text-[#18221D] hover:text-[#14452F] hover:underline text-left cursor-pointer"
                            >
                              {product.name}
                            </button>
                            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#5C6B62]">
                              <span className="truncate">
                                {product.storageType} · {product.productForm}
                              </span>
                              {product.status === 'Active' ? (
                                <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DE] bg-[#F9FBF9] px-1 py-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustProductQuantity(
                                        product.id,
                                        product.quantity > 1 && Number.isInteger(product.quantity) ? -1 : -0.5,
                                      )
                                    }
                                    disabled={product.quantity <= 0.25}
                                    aria-label={`Decrease quantity for ${product.name}`}
                                    className="w-5 h-5 rounded flex items-center justify-center text-[#14452F] hover:bg-[#E7EEE9] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                  <span className="font-mono font-semibold text-[#18221D] tabular-nums px-1">
                                    {product.quantity} {product.unit}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adjustProductQuantity(
                                        product.id,
                                        Number.isInteger(product.quantity) ? 1 : 0.5,
                                      )
                                    }
                                    aria-label={`Increase quantity for ${product.name}`}
                                    className="w-5 h-5 rounded flex items-center justify-center text-[#14452F] hover:bg-[#E7EEE9] cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <span className="font-mono font-semibold text-[#18221D] tabular-nums shrink-0">
                                  {product.quantity} {product.unit}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Independent Dual Colour-Coded Labels */}
                          <DualProductLabels product={product} />

                          <div className="pt-2 border-t border-[#EEF2EE] space-y-2">
                            <ShelfLifeBar product={product} compact />
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-semibold text-[#18221D] tabular-nums">
                                {countdown.headline}
                              </span>
                              <span className="font-mono text-[#5C6B62] tabular-nums">
                                {product.expiryDate || 'No date'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          {product.status === 'Active' ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => consumeProduct(product.id)}
                                className="saas-btn px-2.5 py-1.5 rounded-lg bg-[#14452F] text-white text-xs font-medium hover:bg-[#0F3524] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Used</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openPartial(product)}
                                className="saas-btn px-2.5 py-1.5 rounded-lg border border-[#DCE4DE] text-xs font-medium text-[#18221D] hover:bg-[#F3F6F4] whitespace-nowrap cursor-pointer"
                              >
                                Consume Partially
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#5C6B62] font-medium">Completed</span>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => navigate('details', product.id)}
                              className="saas-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#14452F] hover:bg-[#EEF3EF] cursor-pointer"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(product)}
                              aria-label={`Delete ${product.name}`}
                              className="saas-btn min-h-[32px] min-w-[32px] rounded-lg text-[#5C6B62] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </SpotlightSurface>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E2E8E3] bg-[#F9FBF9] text-[11px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                          <th className="py-3 px-4">Product</th>
                          <th className="py-3 px-4">Dual Labels (Category &amp; Expiry)</th>
                          <th className="py-3 px-4 text-right">Qty</th>
                          <th className="py-3 px-4">Countdown &amp; Shelf Life</th>
                          <th className="py-3 px-4">Expiry Date</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2EE] text-sm">
                        {items.map((product) => {
                          const countdown = formatCountdown(product, now);
                          return (
                            <tr key={product.id} className="hover:bg-[#F9FBF9]">
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() => navigate('details', product.id)}
                                  className="font-semibold text-[#18221D] hover:text-[#14452F] hover:underline text-left cursor-pointer"
                                >
                                  {product.name}
                                </button>
                                <div className="text-xs text-[#5C6B62]">
                                  {product.storageType}
                                  {product.batchNumber ? ` · Batch ${product.batchNumber}` : ''}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <DualProductLabels product={product} />
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                                {product.status === 'Active' ? (
                                  <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DE] bg-[#F9FBF9] px-1 py-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        adjustProductQuantity(
                                          product.id,
                                          product.quantity > 1 && Number.isInteger(product.quantity) ? -1 : -0.5,
                                        )
                                      }
                                      disabled={product.quantity <= 0.25}
                                      aria-label={`Decrease quantity for ${product.name}`}
                                      className="w-5 h-5 rounded flex items-center justify-center text-[#14452F] hover:bg-[#E7EEE9] disabled:opacity-40 cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                    <span className="px-1 text-xs font-semibold">
                                      {product.quantity} {product.unit}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        adjustProductQuantity(
                                          product.id,
                                          Number.isInteger(product.quantity) ? 1 : 0.5,
                                        )
                                      }
                                      aria-label={`Increase quantity for ${product.name}`}
                                      className="w-5 h-5 rounded flex items-center justify-center text-[#14452F] hover:bg-[#E7EEE9] cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : (
                                  <span>
                                    {product.quantity} {product.unit}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 min-w-[180px]">
                                <div className="font-mono text-xs tabular-nums whitespace-nowrap text-[#18221D] mb-1">
                                  {countdown.headline}
                                </div>
                                <ShelfLifeBar product={product} showHeader={false} compact />
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-[#5C6B62] tabular-nums whitespace-nowrap">
                                {product.expiryDate || 'Not Recorded'}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {product.status === 'Active' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => consumeProduct(product.id)}
                                        className="saas-btn px-2.5 py-1 rounded-md bg-[#14452F] text-white text-xs font-medium cursor-pointer"
                                      >
                                        Used
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openPartial(product)}
                                        className="saas-btn px-2.5 py-1 rounded-md border border-[#DCE4DE] text-xs font-medium text-[#18221D] cursor-pointer"
                                      >
                                        Consume Partially
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => navigate('details', product.id)}
                                    className="saas-btn px-2.5 py-1 rounded-md border border-[#DCE4DE] text-xs font-medium text-[#18221D] cursor-pointer"
                                  >
                                    View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDelete(product)}
                                    aria-label={`Delete ${product.name}`}
                                    className="saas-btn p-1.5 rounded-md text-[#5C6B62] hover:text-red-700 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="saas-modal-enter bg-white rounded-2xl border border-[#DCE4DE] max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 id="delete-dialog-title" className="font-display text-lg font-bold text-[#18221D]">
              Remove {confirmDelete.name}?
            </h3>
            <p className="text-sm text-[#47564D]">
              This removes the batch from active inventory and cancels all future reminders for it.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="saas-btn px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm font-medium text-[#47564D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProduct(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="saas-btn px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 cursor-pointer"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partial Consumption Dialog */}
      {partialTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inv-partial-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = Number(partialRemaining);
              if (!Number.isNaN(num) && num >= 0) {
                partialConsumeProduct(partialTarget.id, num);
                setPartialTarget(null);
              }
            }}
            className="saas-modal-enter bg-white rounded-2xl border border-[#DCE4DE] max-w-sm w-full p-6 space-y-4 shadow-xl"
          >
            <h3 id="inv-partial-title" className="font-display text-lg font-bold text-[#18221D]">
              Update Remaining Quantity
            </h3>
            <p className="text-xs text-[#5C6B62]">
              {partialTarget.name} (currently {partialTarget.quantity} {partialTarget.unit})
            </p>
            <div>
              <label htmlFor="inv-partial-qty" className="block text-xs font-semibold mb-1">
                Remaining ({partialTarget.unit})
              </label>
              <input
                id="inv-partial-qty"
                type="number"
                step="0.01"
                min="0"
                max={partialTarget.quantity}
                required
                value={partialRemaining}
                onChange={(e) => setPartialRemaining(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPartialTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-sm font-medium"
              >
                Save Remaining
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

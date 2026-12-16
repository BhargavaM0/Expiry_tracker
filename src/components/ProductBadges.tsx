import React from 'react';
import {
  AlertTriangle,
  Archive,
  Beef,
  CheckCircle2,
  Clock,
  Croissant,
  Droplets,
  HelpCircle,
  Leaf,
  Milk,
  Package,
  ShieldCheck,
  Snowflake,
  ThermometerSnowflake,
  XCircle,
} from 'lucide-react';
import type { CategoryColorKey, ExpiryStatusKey, Product } from '../types/expiryguard';
import {
  EXPIRY_STATUS_MAP,
  getCategoryStorageMeta,
  getExpiryStatus,
} from '../utils/expiryLogic';
import { useInventory } from '../context/InventoryContext';

function CategoryIcon({ colorKey }: { colorKey: CategoryColorKey }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (colorKey) {
    case 'Refrigerated / Chilled':
      return <ThermometerSnowflake className={cls} aria-hidden="true" />;
    case 'Frozen':
      return <Snowflake className={cls} aria-hidden="true" />;
    case 'Fruits and Vegetables':
      return <Leaf className={cls} aria-hidden="true" />;
    case 'Dairy':
      return <Milk className={cls} aria-hidden="true" />;
    case 'Liquids and Beverages':
      return <Droplets className={cls} aria-hidden="true" />;
    case 'Bakery':
      return <Croissant className={cls} aria-hidden="true" />;
    case 'Meat and Seafood':
      return <Beef className={cls} aria-hidden="true" />;
    case 'Pantry / Dry Goods':
      return <Archive className={cls} aria-hidden="true" />;
    case 'Canned and Packaged Foods':
      return <Package className={cls} aria-hidden="true" />;
  }
}

function ExpiryStatusIcon({ status }: { status: ExpiryStatusKey }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (status) {
    case 'Safe':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'Approaching':
      return <Clock className={cls} aria-hidden="true" />;
    case 'Near Expiry':
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case 'Expiring Today':
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case 'Expired':
      return <XCircle className={cls} aria-hidden="true" />;
    case 'Consumed':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'Unrecorded':
      return <HelpCircle className={cls} aria-hidden="true" />;
  }
}

export const CategoryStorageLabel: React.FC<{
  product: Pick<Product, 'category' | 'storageType'>;
  compact?: boolean;
}> = ({ product, compact = false }) => {
  const meta = getCategoryStorageMeta(product);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap shrink-0 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
      title={`Category/Storage Color: ${meta.colorName} (${product.category} · ${product.storageType})`}
    >
      <CategoryIcon colorKey={meta.key} />
      <span>{compact ? meta.label : `${meta.label}`}</span>
    </span>
  );
};

export const ExpiryStatusLabel: React.FC<{
  product: Pick<Product, 'status' | 'expiryDate'>;
  overrideStatus?: ExpiryStatusKey;
}> = ({ product, overrideStatus }) => {
  const { state, now } = useInventory();
  const status = overrideStatus ?? getExpiryStatus(product, state.settings.thresholds, now);
  const meta = EXPIRY_STATUS_MAP[status];
  const isUrgentToday = status === 'Expiring Today';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap shrink-0 transition-all duration-200 ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${
        isUrgentToday ? 'eg-badge-urgent' : ''
      }`}
      title={`Expiry Status: ${meta.label} (${meta.colorName})`}
    >
      <ExpiryStatusIcon status={status} />
      <span>{meta.label}</span>
    </span>
  );
};

export const DualProductLabels: React.FC<{
  product: Pick<Product, 'category' | 'storageType' | 'status' | 'expiryDate'>;
}> = ({ product }) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Category and expiry labels">
      <CategoryStorageLabel product={product} />
      <ExpiryStatusLabel product={product} />
    </div>
  );
};

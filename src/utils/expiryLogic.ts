import type {
  AppState,
  CategoryColorKey,
  ConsumptionRecord,
  ExpiryStatusKey,
  ExpiryThresholds,
  NotificationItem,
  Product,
  ProductCategory,
  ProductForm,
  StorageType,
} from '../types/expiryguard';

export const DEFAULT_THRESHOLDS: ExpiryThresholds = {
  safeMinDays: 8,
  approachingMinDays: 4,
  nearExpiryMinDays: 1,
};

export interface CategoryColorMeta {
  key: CategoryColorKey;
  label: string;
  colorName: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  hex: string;
}

export const CATEGORY_COLOR_MAP: Record<CategoryColorKey, CategoryColorMeta> = {
  'Refrigerated / Chilled': {
    key: 'Refrigerated / Chilled',
    label: 'REFRIGERATED',
    colorName: 'Blue',
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-800',
    borderClass: 'border-blue-200',
    dotClass: 'bg-blue-600',
    hex: '#2563EB',
  },
  Frozen: {
    key: 'Frozen',
    label: 'FROZEN',
    colorName: 'Deep Blue',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-900',
    borderClass: 'border-indigo-200',
    dotClass: 'bg-indigo-700',
    hex: '#312E81',
  },
  'Fruits and Vegetables': {
    key: 'Fruits and Vegetables',
    label: 'FRUITS & VEG',
    colorName: 'Green',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
    hex: '#059669',
  },
  Dairy: {
    key: 'Dairy',
    label: 'DAIRY',
    colorName: 'Purple',
    bgClass: 'bg-purple-50',
    textClass: 'text-purple-800',
    borderClass: 'border-purple-200',
    dotClass: 'bg-purple-600',
    hex: '#7C3AED',
  },
  'Liquids and Beverages': {
    key: 'Liquids and Beverages',
    label: 'BEVERAGES',
    colorName: 'Cyan',
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-800',
    borderClass: 'border-cyan-200',
    dotClass: 'bg-cyan-600',
    hex: '#0891B2',
  },
  Bakery: {
    key: 'Bakery',
    label: 'BAKERY',
    colorName: 'Amber',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-500',
    hex: '#D97706',
  },
  'Meat and Seafood': {
    key: 'Meat and Seafood',
    label: 'MEAT & SEAFOOD',
    colorName: 'Coral Red',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
    dotClass: 'bg-rose-500',
    hex: '#F43F5E',
  },
  'Pantry / Dry Goods': {
    key: 'Pantry / Dry Goods',
    label: 'PANTRY / DRY',
    colorName: 'Brown',
    bgClass: 'bg-amber-100/70',
    textClass: 'text-[#6B4226]',
    borderClass: 'border-[#D4B499]',
    dotClass: 'bg-[#7C4A26]',
    hex: '#7C4A26',
  },
  'Canned and Packaged Foods': {
    key: 'Canned and Packaged Foods',
    label: 'PACKAGED / CANNED',
    colorName: 'Slate Grey',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-300',
    dotClass: 'bg-slate-600',
    hex: '#475569',
  },
};

export interface ExpiryStatusMeta {
  key: ExpiryStatusKey;
  label: string;
  colorName: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  hex: string;
}

export const EXPIRY_STATUS_MAP: Record<ExpiryStatusKey, ExpiryStatusMeta> = {
  Safe: {
    key: 'Safe',
    label: 'Safe',
    colorName: 'Green',
    bgClass: 'bg-green-50',
    textClass: 'text-green-800',
    borderClass: 'border-green-200',
    dotClass: 'bg-green-600',
    hex: '#16A34A',
  },
  Approaching: {
    key: 'Approaching',
    label: 'Approaching',
    colorName: 'Yellow',
    bgClass: 'bg-yellow-50',
    textClass: 'text-yellow-800',
    borderClass: 'border-yellow-300',
    dotClass: 'bg-yellow-500',
    hex: '#CA8A04',
  },
  'Near Expiry': {
    key: 'Near Expiry',
    label: 'Near Expiry',
    colorName: 'Orange',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
    dotClass: 'bg-orange-500',
    hex: '#EA580C',
  },
  'Expiring Today': {
    key: 'Expiring Today',
    label: 'Expiring Today',
    colorName: 'Red',
    bgClass: 'bg-red-50',
    textClass: 'text-red-700',
    borderClass: 'border-red-200',
    dotClass: 'bg-red-600',
    hex: '#DC2626',
  },
  Expired: {
    key: 'Expired',
    label: 'Expired',
    colorName: 'Dark Red',
    bgClass: 'bg-[#FEF2F2]',
    textClass: 'text-[#7F1D1D]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#991B1B]',
    hex: '#991B1B',
  },
  Consumed: {
    key: 'Consumed',
    label: 'Consumed',
    colorName: 'Grey',
    bgClass: 'bg-neutral-100',
    textClass: 'text-neutral-600',
    borderClass: 'border-neutral-300',
    dotClass: 'bg-neutral-500',
    hex: '#737373',
  },
  Unrecorded: {
    key: 'Unrecorded',
    label: 'Not Recorded',
    colorName: 'Neutral',
    bgClass: 'bg-stone-100',
    textClass: 'text-stone-700',
    borderClass: 'border-stone-300',
    dotClass: 'bg-stone-500',
    hex: '#78716C',
  },
};

/**
 * Formats a Date into local YYYY-MM-DD without UTC drift.
 */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToLocalDate(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + days);
  return toLocalDateString(d);
}

/**
 * Parses YYYY-MM-DD as local midnight Date.
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/**
 * Computes integer days remaining relative to user's local calendar day.
 * 0 = expires today, 1 = expires tomorrow, -2 = expired 2 days ago.
 */
export function getDaysRemaining(expiryDate: string | null, now: Date = new Date()): number | null {
  if (!expiryDate) return null;
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const expiryMidnight = parseLocalDate(expiryDate);
  const diffMs = expiryMidnight.getTime() - todayMidnight.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Computes hours remaining until end of the expiry calendar day (23:59:59 local).
 */
export function getHoursRemainingToday(expiryDate: string | null, now: Date = new Date()): number | null {
  if (!expiryDate) return null;
  const expiryEnd = parseLocalDate(expiryDate);
  expiryEnd.setHours(23, 59, 59, 999);
  const diffMs = expiryEnd.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60)));
}

export function getExpiryStatus(
  product: Pick<Product, 'status' | 'expiryDate'>,
  thresholds: ExpiryThresholds = DEFAULT_THRESHOLDS,
  now: Date = new Date(),
): ExpiryStatusKey {
  if (product.status === 'Consumed') return 'Consumed';
  if (!product.expiryDate) return 'Unrecorded';

  const days = getDaysRemaining(product.expiryDate, now);
  if (days === null) return 'Unrecorded';
  if (days < 0) return 'Expired';
  if (days === 0) return 'Expiring Today';
  if (days < thresholds.approachingMinDays) return 'Near Expiry'; // 1-3 days default
  if (days < thresholds.safeMinDays) return 'Approaching'; // 4-7 days default
  return 'Safe'; // >7 days default
}

export interface CountdownDisplay {
  headline: string;
  shortLabel: string;
  daysRemaining: number | null;
  hoursRemaining: number | null;
  isStopped: boolean;
}

export function formatCountdown(
  product: Pick<Product, 'status' | 'expiryDate' | 'consumedAt'>,
  now: Date = new Date(),
): CountdownDisplay {
  if (product.status === 'Consumed') {
    return {
      headline: 'Countdown stopped (Consumed)',
      shortLabel: 'Consumed',
      daysRemaining: null,
      hoursRemaining: null,
      isStopped: true,
    };
  }

  if (!product.expiryDate) {
    return {
      headline: 'Expiry Not Recorded',
      shortLabel: 'No expiry date',
      daysRemaining: null,
      hoursRemaining: null,
      isStopped: true,
    };
  }

  const days = getDaysRemaining(product.expiryDate, now)!;
  if (days < 0) {
    const abs = Math.abs(days);
    const label = abs === 1 ? 'Expired 1 day ago' : `Expired ${abs} days ago`;
    return {
      headline: label,
      shortLabel: `-${abs}d`,
      daysRemaining: days,
      hoursRemaining: 0,
      isStopped: false,
    };
  }

  if (days === 0) {
    const hrs = getHoursRemainingToday(product.expiryDate, now) ?? 0;
    return {
      headline: hrs > 0 ? `Expires today (${hrs}h left)` : 'Expires today',
      shortLabel: hrs > 0 ? `Today · ${hrs}h` : 'Today',
      daysRemaining: 0,
      hoursRemaining: hrs,
      isStopped: false,
    };
  }

  if (days === 1) {
    const hrs = getHoursRemainingToday(product.expiryDate, now) ?? 24;
    return {
      headline: 'Expires tomorrow',
      shortLabel: '1d left',
      daysRemaining: 1,
      hoursRemaining: hrs,
      isStopped: false,
    };
  }

  return {
    headline: `Expires in ${days} days`,
    shortLabel: `${days}d left`,
    daysRemaining: days,
    hoursRemaining: null,
    isStopped: false,
  };
}

export interface ShelfLifeProgress {
  percent: number;
  status: ExpiryStatusKey;
  label: string;
  barHex: string;
  trackClass: string;
  isConsumed: boolean;
  isExpired: boolean;
  isUnrecorded: boolean;
}

/**
 * Computes normalized remaining shelf-life percentage (0..100) for visual progress indicators.
 * Uses manufacturingDate or purchaseDate as the start of the shelf-life window when valid,
 * with a clean fallback horizon when start date is missing or equal to expiryDate.
 */
export function getShelfLifeProgress(
  product: Pick<Product, 'status' | 'expiryDate' | 'purchaseDate' | 'manufacturingDate' | 'consumedAt'>,
  thresholds: ExpiryThresholds = DEFAULT_THRESHOLDS,
  now: Date = new Date(),
): ShelfLifeProgress {
  const status = getExpiryStatus(product, thresholds, now);
  const meta = EXPIRY_STATUS_MAP[status];

  if (status === 'Consumed') {
    return {
      percent: 100,
      status,
      label: 'Consumed',
      barHex: meta.hex,
      trackClass: 'bg-neutral-200',
      isConsumed: true,
      isExpired: false,
      isUnrecorded: false,
    };
  }

  if (status === 'Unrecorded' || !product.expiryDate) {
    return {
      percent: 0,
      status: 'Unrecorded',
      label: 'No expiry date',
      barHex: meta.hex,
      trackClass: 'bg-stone-200',
      isConsumed: false,
      isExpired: false,
      isUnrecorded: true,
    };
  }

  const daysRemaining = getDaysRemaining(product.expiryDate, now) ?? 0;
  if (daysRemaining < 0) {
    return {
      percent: 0,
      status,
      label: 'Expired',
      barHex: meta.hex,
      trackClass: 'bg-red-100',
      isConsumed: false,
      isExpired: true,
      isUnrecorded: false,
    };
  }

  const trackClass =
    status === 'Safe'
      ? 'bg-emerald-100'
      : status === 'Approaching'
        ? 'bg-yellow-100'
        : status === 'Near Expiry'
          ? 'bg-orange-100'
          : 'bg-red-100';

  const countdown = formatCountdown(product, now);

  if (daysRemaining === 0) {
    const hrs = getHoursRemainingToday(product.expiryDate, now) ?? 6;
    const pct = Math.max(4, Math.min(14, Math.round((hrs / 24) * 14)));
    return {
      percent: pct,
      status,
      label: countdown.shortLabel,
      barHex: meta.hex,
      trackClass,
      isConsumed: false,
      isExpired: false,
      isUnrecorded: false,
    };
  }

  const startStr = product.manufacturingDate || product.purchaseDate;
  let totalSpanDays = 14;
  if (startStr) {
    const startDate = parseLocalDate(startStr);
    const expiryDate = parseLocalDate(product.expiryDate);
    const span = Math.round((expiryDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    if (span > 0) {
      totalSpanDays = Math.max(span, daysRemaining);
    } else {
      totalSpanDays = Math.max(14, daysRemaining + 3);
    }
  } else {
    totalSpanDays = Math.max(14, daysRemaining + 3);
  }

  const rawPercent = Math.round((daysRemaining / totalSpanDays) * 100);
  const percent = Math.max(8, Math.min(100, rawPercent));

  return {
    percent,
    status,
    label: countdown.shortLabel,
    barHex: meta.hex,
    trackClass,
    isConsumed: false,
    isExpired: false,
    isUnrecorded: false,
  };
}

/**
 * Resolves the independent Category / Storage Color Label from the 9-color specification.
 */
export function resolveCategoryColorKey(
  category: ProductCategory,
  storageType: StorageType,
): CategoryColorKey {
  if (storageType === 'Frozen') return 'Frozen';
  switch (category) {
    case 'Dairy':
      return 'Dairy';
    case 'Fruits and Vegetables':
      return 'Fruits and Vegetables';
    case 'Liquids and Beverages':
      return 'Liquids and Beverages';
    case 'Bakery':
      return 'Bakery';
    case 'Meat and Seafood':
      return 'Meat and Seafood';
    case 'Pantry / Dry Goods':
      return 'Pantry / Dry Goods';
    case 'Canned and Packaged Foods':
      return 'Canned and Packaged Foods';
    default:
      if (storageType === 'Refrigerated / Chilled') return 'Refrigerated / Chilled';
      if (storageType === 'Pantry / Shelf-Stable') return 'Pantry / Dry Goods';
      return 'Canned and Packaged Foods';
  }
}

export function getCategoryStorageMeta(
  product: Pick<Product, 'category' | 'storageType'>,
): CategoryColorMeta {
  const key = resolveCategoryColorKey(product.category, product.storageType);
  return CATEGORY_COLOR_MAP[key];
}

/**
 * Rule-based smart category suggestion from product name or barcode.
 */
export function suggestCategoryFromName(name: string): {
  category: ProductCategory;
  storageType: StorageType;
  productForm: ProductForm;
  unit: string;
} {
  const lower = name.toLowerCase();
  if (/\b(milk|curd|yogurt|yoghurt|paneer|butter|cheese|cream|ghee|lassi|dahi)\b/.test(lower)) {
    return {
      category: 'Dairy',
      storageType: 'Refrigerated / Chilled',
      productForm: /\b(milk|lassi)\b/.test(lower) ? 'Liquid' : /\b(butter|cheese|paneer)\b/.test(lower) ? 'Solid' : 'Semi-Solid',
      unit: /\b(milk|lassi)\b/.test(lower) ? 'L' : 'g',
    };
  }
  if (/\b(frozen|ice cream|peas|nuggets|berries)\b/.test(lower)) {
    return {
      category: 'Fruits and Vegetables',
      storageType: 'Frozen',
      productForm: 'Solid',
      unit: 'g',
    };
  }
  if (/\b(tomato|tomatoes|onion|potato|spinach|apple|banana|mango|lettuce|carrot|broccoli|fruit|veg|vegetables)\b/.test(lower)) {
    return {
      category: 'Fruits and Vegetables',
      storageType: /\b(banana|tomato|onion|potato|apple)\b/.test(lower) ? 'Countertop' : 'Refrigerated / Chilled',
      productForm: 'Solid',
      unit: 'kg',
    };
  }
  if (/\b(bread|bun|croissant|muffin|cake|bagel|pav|toast)\b/.test(lower)) {
    return {
      category: 'Bakery',
      storageType: 'Countertop',
      productForm: 'Solid',
      unit: 'Pack',
    };
  }
  if (/\b(juice|soda|cola|water|tea|coffee|drink|smoothie|kombucha|beverage|beverages)\b/.test(lower)) {
    return {
      category: 'Liquids and Beverages',
      storageType: /\b(fresh|cold|smoothie)\b/.test(lower) ? 'Refrigerated / Chilled' : 'Pantry / Shelf-Stable',
      productForm: 'Liquid',
      unit: 'L',
    };
  }
  if (/\b(chicken|fish|salmon|mutton|prawn|shrimp|beef|pork|meat|seafood|egg|eggs)\b/.test(lower)) {
    return {
      category: 'Meat and Seafood',
      storageType: 'Refrigerated / Chilled',
      productForm: 'Solid',
      unit: /\b(egg|eggs)\b/.test(lower) ? 'pcs' : 'g',
    };
  }
  if (/\b(rice|flour|atta|dal|lentil|sugar|salt|spice|oat|oats|cereal|pasta|oil|grain|noodle|noodles)\b/.test(lower)) {
    return {
      category: 'Pantry / Dry Goods',
      storageType: 'Pantry / Shelf-Stable',
      productForm: /\b(oil)\b/.test(lower) ? 'Liquid' : /\b(flour|sugar|salt|spice)\b/.test(lower) ? 'Powder' : 'Solid',
      unit: /\b(oil)\b/.test(lower) ? 'L' : 'kg',
    };
  }
  if (/\b(tablet|tablets|syrup|capsule|capsules|paracetamol|ibuprofen|vitamin|medicine|medicines|cough|drops|ointment)\b/.test(lower)) {
    return {
      category: 'Medicines',
      storageType: 'Medicine Cabinet',
      productForm: /\b(syrup|drops)\b/.test(lower) ? 'Liquid' : /\b(ointment)\b/.test(lower) ? 'Gel / Cream' : 'Solid',
      unit: 'Strip',
    };
  }
  if (/\b(serum|lotion|sunscreen|cream|shampoo|cleanser|moisturizer|cosmetic|cosmetics)\b/.test(lower)) {
    return {
      category: 'Cosmetics',
      storageType: 'Countertop',
      productForm: /\b(shampoo|cleanser)\b/.test(lower) ? 'Liquid' : 'Gel / Cream',
      unit: 'ml',
    };
  }
  if (/\b(detergent|soap|cleaner|bleach|dishwash|spray|toothpaste)\b/.test(lower)) {
    return {
      category: 'Household Products',
      storageType: 'Pantry / Shelf-Stable',
      productForm: 'Liquid',
      unit: 'L',
    };
  }
  if (/\b(chips|snack|snacks|biscuit|biscuits|cookie|cookies|canned|beans|soup|sauce|ketchup|jam|pickle)\b/.test(lower)) {
    return {
      category: 'Canned and Packaged Foods',
      storageType: 'Pantry / Shelf-Stable',
      productForm: /\b(sauce|ketchup|soup)\b/.test(lower) ? 'Liquid' : 'Solid',
      unit: 'Pack',
    };
  }
  return {
    category: 'Canned and Packaged Foods',
    storageType: 'Pantry / Shelf-Stable',
    productForm: 'Solid',
    unit: 'Pack',
  };
}

export interface BarcodeLookupEntry {
  barcode: string;
  name: string;
  category: ProductCategory;
  storageType: StorageType;
  productForm: ProductForm;
  defaultUnit: string;
  defaultQuantity: number;
  note: string;
}

export const KNOWN_BARCODES: Record<string, BarcodeLookupEntry> = {
  '8901425001234': {
    barcode: '8901425001234',
    name: 'Nandini GoodLife Toned Milk',
    category: 'Dairy',
    storageType: 'Refrigerated / Chilled',
    productForm: 'Liquid',
    defaultUnit: 'L',
    defaultQuantity: 1,
    note: 'Standard EAN-13 identifies the product only; expiry date is not encoded in standard retail barcodes.',
  },
  '8901063142015': {
    barcode: '8901063142015',
    name: 'Britannia Whole Wheat Bread',
    category: 'Bakery',
    storageType: 'Countertop',
    productForm: 'Solid',
    defaultUnit: 'Pack',
    defaultQuantity: 1,
    note: 'EAN-13 product match found. Scan or enter the printed Best Before date on the clip/wrapper.',
  },
  '8901262010016': {
    barcode: '8901262010016',
    name: 'Amul Pasteurised Butter',
    category: 'Dairy',
    storageType: 'Refrigerated / Chilled',
    productForm: 'Solid',
    defaultUnit: 'g',
    defaultQuantity: 500,
    note: 'EAN-13 matched Amul Butter 500g. Verify printed expiry date from packaging.',
  },
  '8901058851755': {
    barcode: '8901058851755',
    name: 'Maggi 2-Minute Masala Noodles',
    category: 'Pantry / Dry Goods',
    storageType: 'Pantry / Shelf-Stable',
    productForm: 'Solid',
    defaultUnit: 'g',
    defaultQuantity: 280,
    note: 'Matched Maggi Masala Noodles (4-pack). Enter the printed Best Before date from the back seam.',
  },
  '8901719110016': {
    barcode: '8901719110016',
    name: 'Parle-G Original Gluco Biscuits',
    category: 'Canned and Packaged Foods',
    storageType: 'Pantry / Shelf-Stable',
    productForm: 'Solid',
    defaultUnit: 'g',
    defaultQuantity: 250,
    note: 'Matched Parle-G Biscuits. Enter the printed Best Before date on the wrapper.',
  },
  '8901314010018': {
    barcode: '8901314010018',
    name: 'Colgate Strong Teeth Toothpaste',
    category: 'Household Products',
    storageType: 'Countertop',
    productForm: 'Gel / Cream',
    defaultUnit: 'g',
    defaultQuantity: 150,
    note: 'Matched Colgate Strong Teeth 150g. Confirm the printed expiry month/year on the crimp.',
  },
  '8901148250659': {
    barcode: '8901148250659',
    name: 'Dolo 650 Paracetamol Tablets',
    category: 'Medicines',
    storageType: 'Medicine Cabinet',
    productForm: 'Solid',
    defaultUnit: 'Strip',
    defaultQuantity: 1,
    note: 'Matched Dolo 650 (15 tablets/strip). Verify printed EXP date on the blister foil before saving.',
  },
  '8901491101837': {
    barcode: '8901491101837',
    name: 'Tropicana 100% Orange Juice',
    category: 'Liquids and Beverages',
    storageType: 'Pantry / Shelf-Stable',
    productForm: 'Liquid',
    defaultUnit: 'L',
    defaultQuantity: 1,
    note: 'Shelf-stable Tetra Pak until opened. Verify printed expiry date.',
  },
  '8906009530112': {
    barcode: '8906009530112',
    name: 'India Gate Basmati Rice',
    category: 'Pantry / Dry Goods',
    storageType: 'Pantry / Shelf-Stable',
    productForm: 'Solid',
    defaultUnit: 'kg',
    defaultQuantity: 5,
    note: 'EAN-13 matched 5 kg pack. Verify best-before month/year.',
  },
};

export function parseQuantityText(raw?: string): { quantity: number; unit: string } | null {
  if (!raw) return null;
  const match = raw.trim().match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pcs|pack|strip|tab|tablets|capsules|oz|lb)/i);
  if (!match) return null;
  const num = Number(match[1]);
  if (Number.isNaN(num) || num <= 0) return null;
  const rawUnit = match[2].toLowerCase();
  const unit =
    rawUnit === 'l'
      ? 'L'
      : rawUnit === 'pack'
        ? 'Pack'
        : rawUnit === 'strip'
          ? 'Strip'
          : rawUnit;
  return { quantity: num, unit };
}

export interface OpenFoodFactsPayload {
  barcode: string;
  productName: string;
  brands?: string;
  categoriesTags?: string[];
  quantityText?: string;
  imageUrl?: string;
}

export function mapOpenFoodFactsProduct(payload: OpenFoodFactsPayload): BarcodeLookupEntry {
  const brandPrefix = payload.brands?.split(',')[0]?.trim();
  const cleanName = payload.productName.trim();
  const displayName =
    brandPrefix && !cleanName.toLowerCase().includes(brandPrefix.toLowerCase())
      ? `${brandPrefix} ${cleanName}`
      : cleanName;

  const tagsText = (payload.categoriesTags || []).join(' ').toLowerCase();
  const inferred = suggestCategoryFromName(`${displayName} ${tagsText}`);
  const parsedQty = parseQuantityText(payload.quantityText);

  return {
    barcode: payload.barcode,
    name: displayName,
    category: inferred.category,
    storageType: inferred.storageType,
    productForm: inferred.productForm,
    defaultQuantity: parsedQty ? parsedQty.quantity : 1,
    defaultUnit: parsedQty ? parsedQty.unit : inferred.unit,
    note: `Matched via Open Food Facts (${payload.barcode}). Product identity loaded—please verify or scan the printed expiry date below.`,
  };
}

export function lookupBarcode(rawBarcode: string): {
  found: boolean;
  entry?: BarcodeLookupEntry;
  gs1ExpiryDate?: string | null;
} {
  const cleaned = rawBarcode.trim().replace(/^\][A-Za-z0-9]{2}/, '');
  // Support GS1-128 AI (17) YYMMDD if someone scans a pharmaceutical/retail GS1 code like 01...17261225
  const gs1Match = cleaned.match(/\(17\)(\d{6})|(?:^01\d{14}|[\x1d])17(\d{2})(0[1-9]|1[0-2])(\d{2})|17(\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/);
  let gs1ExpiryDate: string | null = null;
  if (gs1Match) {
    const digits =
      gs1Match[1] ||
      (gs1Match[2] ? `${gs1Match[2]}${gs1Match[3]}${gs1Match[4]}` : `${gs1Match[5]}${gs1Match[6]}${gs1Match[7]}`);
    if (digits && digits.length === 6) {
      const yy = parseInt(digits.slice(0, 2), 10);
      const year = yy >= 80 ? 1900 + yy : 2000 + yy;
      const month = parseInt(digits.slice(2, 4), 10);
      const day = parseInt(digits.slice(4, 6), 10);
      if (month >= 1 && month <= 12) {
        const resolvedDay = day === 0 ? new Date(year, month, 0).getDate() : day;
        gs1ExpiryDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(resolvedDay).padStart(2, '0')}`;
      }
    }
  }

  let lookupKey = cleaned;
  const gtinParenMatch = cleaned.match(/\(01\)(\d{8,14})/);
  const gtinRawMatch = cleaned.match(/^01(\d{14})/);
  const extractedGtin = gtinParenMatch?.[1] || gtinRawMatch?.[1];
  if (extractedGtin) {
    lookupKey = extractedGtin.length === 14 && extractedGtin.startsWith('0')
      ? extractedGtin.slice(1)
      : extractedGtin;
  } else if (/^0\d{13}$/.test(cleaned)) {
    lookupKey = cleaned.slice(1);
  }

  const entry = KNOWN_BARCODES[lookupKey] || KNOWN_BARCODES[cleaned];
  if (entry) {
    return { found: true, entry, gs1ExpiryDate };
  }
  return { found: false, gs1ExpiryDate };
}

/**
 * Generates or synchronizes notifications for active products based on configured intervals.
 * Preserves user responses & snoozed states; cancels reminders if product is Consumed.
 */
export function syncNotificationsForProduct(
  product: Product,
  existingNotifications: NotificationItem[],
  now: Date = new Date(),
): NotificationItem[] {
  const others = existingNotifications.filter((n) => n.productId !== product.id);

  if (product.status === 'Consumed' || !product.expiryDate) {
    // Cancel all non-responded notifications for consumed/unrecorded products
    const cancelled = existingNotifications
      .filter((n) => n.productId === product.id)
      .map((n) =>
        n.status === 'Responded'
          ? n
          : { ...n, status: 'Cancelled' as const },
      );
    return [...others, ...cancelled];
  }

  const daysLeft = getDaysRemaining(product.expiryDate, now);
  if (daysLeft === null) return existingNotifications;

  const productNotifs = existingNotifications.filter((n) => n.productId === product.id);
  const intervals = [...product.reminderIntervals].sort((a, b) => b - a);

  // Determine which reminder milestones are currently due (daysLeft <= interval)
  const dueOffsets = intervals.filter((offset) => daysLeft <= offset);
  if (daysLeft < 0 && !dueOffsets.includes(-1)) {
    dueOffsets.push(-1);
  }

  const nextProductNotifs = [...productNotifs];

  // If product has an active/pending or snoozed notification for the tightest due offset, keep it updated;
  // otherwise create a new Pending notification for the most urgent due offset.
  if (dueOffsets.length > 0) {
    const mostUrgentOffset = Math.min(...dueOffsets);
    const hasActiveForProduct = nextProductNotifs.some(
      (n) => (n.status === 'Pending' || n.status === 'Snoozed') && n.triggerOffsetDays === mostUrgentOffset,
    );

    if (!hasActiveForProduct) {
      const alreadyRespondedThisOffset = nextProductNotifs.some(
        (n) => n.status === 'Responded' && n.triggerOffsetDays === mostUrgentOffset,
      );

      // Don't regenerate the exact same milestone if the user already responded "Not Yet" to it,
      // unless a closer milestone (e.g. 1d or 0d) has arrived.
      if (!alreadyRespondedThisOffset) {
        const notifType: NotificationItem['notificationType'] =
          daysLeft < 0
            ? 'Expired Alert'
            : daysLeft === 0
              ? 'Expiring Today'
              : 'Upcoming Expiry';

        nextProductNotifs.unshift({
          id: `notif_${product.id}_${mostUrgentOffset}_${now.getTime()}`,
          productId: product.id,
          productName: product.name,
          productImageUrl: product.imageUrl,
          category: product.category,
          storageType: product.storageType,
          expiryDate: product.expiryDate,
          scheduledFor: now.toISOString(),
          triggerOffsetDays: mostUrgentOffset,
          notificationType: notifType,
          status: 'Pending',
          createdAt: now.toISOString(),
        });
      }
    }
  }

  // Keep product metadata fresh on pending/snoozed items
  const refreshed = nextProductNotifs.map((n) =>
    n.status === 'Pending' || n.status === 'Snoozed'
      ? {
          ...n,
          productName: product.name,
          productImageUrl: product.imageUrl,
          category: product.category,
          storageType: product.storageType,
          expiryDate: product.expiryDate,
        }
      : n,
  );

  return [...others, ...refreshed];
}

export function syncAllProductNotifications(
  products: Product[],
  existingNotifications: NotificationItem[],
  now: Date = new Date(),
): NotificationItem[] {
  let next = existingNotifications;
  for (const product of products) {
    next = syncNotificationsForProduct(product, next, now);
  }
  return next;
}

export function markProductConsumed(
  state: AppState,
  productId: string,
  now: Date = new Date(),
): AppState {
  const target = state.products.find((p) => p.id === productId);
  if (!target) return state;

  const daysLeft = getDaysRemaining(target.expiryDate, now);
  const nowIso = now.toISOString();

  const updatedProducts = state.products.map((p) =>
    p.id === productId
      ? {
          ...p,
          status: 'Consumed' as const,
          consumedAt: nowIso,
          updatedAt: nowIso,
        }
      : p,
  );

  const updatedNotifications = state.notifications.map((n) => {
    if (n.productId !== productId) return n;
    if (n.status === 'Pending' || n.status === 'Snoozed') {
      return {
        ...n,
        status: 'Responded' as const,
        userResponse: 'Yes, Used It' as const,
        responseTimestamp: nowIso,
      };
    }
    return n;
  });

  const record: ConsumptionRecord = {
    id: `cons_${productId}_${now.getTime()}`,
    productId: target.id,
    productName: target.name,
    category: target.category,
    quantityConsumed: target.quantity,
    unit: target.unit,
    consumptionDate: toLocalDateString(now),
    consumptionType: daysLeft !== null && daysLeft < 0 ? 'Expired Discarded' : 'Full',
    daysBeforeExpiry: daysLeft,
  };

  return {
    ...state,
    products: updatedProducts,
    notifications: updatedNotifications,
    consumptionHistory: [record, ...state.consumptionHistory],
    lastUpdated: nowIso,
  };
}

export function markProductPartiallyUsed(
  state: AppState,
  productId: string,
  remainingQuantity: number,
  updatedStorageLocation?: string,
  now: Date = new Date(),
): AppState {
  const target = state.products.find((p) => p.id === productId);
  if (!target) return state;

  if (remainingQuantity <= 0) {
    return markProductConsumed(state, productId, now);
  }

  const usedAmount = Math.max(0, Number((target.quantity - remainingQuantity).toFixed(2)));
  const daysLeft = getDaysRemaining(target.expiryDate, now);
  const nowIso = now.toISOString();

  const updatedProducts = state.products.map((p) =>
    p.id === productId
      ? {
          ...p,
          quantity: remainingQuantity,
          storageLocation: updatedStorageLocation !== undefined ? updatedStorageLocation : p.storageLocation,
          updatedAt: nowIso,
        }
      : p,
  );

  const updatedNotifications = state.notifications.map((n) => {
    if (n.productId !== productId) return n;
    if (n.status === 'Pending' || n.status === 'Snoozed') {
      return {
        ...n,
        status: 'Responded' as const,
        userResponse: 'Partially Used' as const,
        responseTimestamp: nowIso,
      };
    }
    return n;
  });

  const record: ConsumptionRecord = {
    id: `cons_${productId}_${now.getTime()}`,
    productId: target.id,
    productName: target.name,
    category: target.category,
    quantityConsumed: usedAmount > 0 ? usedAmount : remainingQuantity,
    unit: target.unit,
    consumptionDate: toLocalDateString(now),
    consumptionType: 'Partial',
    daysBeforeExpiry: daysLeft,
  };

  return {
    ...state,
    products: updatedProducts,
    notifications: updatedNotifications,
    consumptionHistory: [record, ...state.consumptionHistory],
    lastUpdated: nowIso,
  };
}

export function respondNotYet(
  state: AppState,
  notificationId: string,
  now: Date = new Date(),
): AppState {
  const nowIso = now.toISOString();
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId
        ? {
            ...n,
            status: 'Responded',
            userResponse: 'Not Yet',
            responseTimestamp: nowIso,
          }
        : n,
    ),
    lastUpdated: nowIso,
  };
}

export function snoozeNotification(
  state: AppState,
  notificationId: string,
  snoozeHours: number,
  now: Date = new Date(),
): AppState {
  const snoozeDate = new Date(now.getTime() + snoozeHours * 60 * 60 * 1000);
  const nowIso = now.toISOString();
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId
        ? {
            ...n,
            status: 'Snoozed',
            notificationType: 'Snoozed Reminder',
            userResponse: 'Remind Me Later',
            snoozeUntil: snoozeDate.toISOString(),
            scheduledFor: snoozeDate.toISOString(),
            responseTimestamp: nowIso,
          }
        : n,
    ),
    lastUpdated: nowIso,
  };
}

export interface DashboardMetrics {
  totalStored: number;
  activeCount: number;
  expiringSoonCount: number; // 0..3 days (Near Expiry + Expiring Today)
  approachingCount: number; // 4..7 days
  safeCount: number; // >7 days
  expiredCount: number;
  consumedCount: number;
  unrecordedCount: number;
  pendingNotificationsCount: number;
  wasteAvoidedCount: number; // Consumed before expiry (recorded)
  expiredDiscardedCount: number;
  wasteAvoidanceRate: number; // percentage
}

export function calculateDashboardMetrics(
  state: AppState,
  now: Date = new Date(),
): DashboardMetrics {
  const thresholds = state.settings.thresholds;
  let activeCount = 0;
  let expiringSoonCount = 0;
  let approachingCount = 0;
  let safeCount = 0;
  let expiredCount = 0;
  let consumedCount = 0;
  let unrecordedCount = 0;

  for (const product of state.products) {
    const status = getExpiryStatus(product, thresholds, now);
    if (status === 'Consumed') {
      consumedCount++;
      continue;
    }
    activeCount++;
    if (status === 'Expired') expiredCount++;
    else if (status === 'Expiring Today' || status === 'Near Expiry') expiringSoonCount++;
    else if (status === 'Approaching') approachingCount++;
    else if (status === 'Safe') safeCount++;
    else if (status === 'Unrecorded') unrecordedCount++;
  }

  const pendingNotificationsCount = state.notifications.filter(
    (n) => n.status === 'Pending',
  ).length;

  const wasteAvoidedCount = state.consumptionHistory.filter(
    (c) => c.consumptionType === 'Full' || c.consumptionType === 'Partial',
  ).length;

  const expiredDiscardedCount =
    expiredCount +
    state.consumptionHistory.filter((c) => c.consumptionType === 'Expired Discarded').length;

  const totalOutcomes = wasteAvoidedCount + expiredDiscardedCount;
  const wasteAvoidanceRate =
    totalOutcomes > 0 ? Math.round((wasteAvoidedCount / totalOutcomes) * 100) : 100;

  return {
    totalStored: state.products.length,
    activeCount,
    expiringSoonCount,
    approachingCount,
    safeCount,
    expiredCount,
    consumedCount,
    unrecordedCount,
    pendingNotificationsCount,
    wasteAvoidedCount,
    expiredDiscardedCount,
    wasteAvoidanceRate,
  };
}

export interface DataInsightItem {
  id: string;
  severity: 'urgent' | 'warning' | 'info';
  title: string;
  description: string;
  relatedProductIds: string[];
}

export function generateDataDrivenInsights(
  state: AppState,
  now: Date = new Date(),
): DataInsightItem[] {
  const insights: DataInsightItem[] = [];
  const active = state.products.filter((p) => p.status === 'Active' && p.expiryDate);

  const within48h = active.filter((p) => {
    const d = getDaysRemaining(p.expiryDate, now);
    return d !== null && d >= 0 && d <= 2;
  });

  if (within48h.length > 0) {
    insights.push({
      id: 'urgent-48h',
      severity: 'urgent',
      title: `${within48h.length} ${within48h.length === 1 ? 'product expires' : 'products expire'} within 48 hours`,
      description: `Prioritize consuming ${within48h.map((p) => p.name).join(', ')} first before opening newer pantry stock.`,
      relatedProductIds: within48h.map((p) => p.id),
    });
  }

  const expired = active.filter((p) => {
    const d = getDaysRemaining(p.expiryDate, now);
    return d !== null && d < 0;
  });
  if (expired.length > 0) {
    insights.push({
      id: 'expired-review',
      severity: 'urgent',
      title: `${expired.length} ${expired.length === 1 ? 'item has passed its' : 'items have passed their'} recorded expiry date`,
      description: `Review ${expired.map((p) => p.name).join(', ')} and remove or mark ${expired.length === 1 ? 'it' : 'them'} as resolved in your inventory.`,
      relatedProductIds: expired.map((p) => p.id),
    });
  }

  // Category concentration among approaching/near-expiry items
  const riskByCat: Record<string, Product[]> = {};
  for (const p of active) {
    const d = getDaysRemaining(p.expiryDate, now);
    if (d !== null && d >= 0 && d <= 7) {
      riskByCat[p.category] = riskByCat[p.category] || [];
      riskByCat[p.category].push(p);
    }
  }
  const topRiskCat = Object.entries(riskByCat).sort((a, b) => b[1].length - a[1].length)[0];
  if (topRiskCat) {
    insights.push({
      id: 'category-concentration',
      severity: 'warning',
      title: `${topRiskCat[0]} has the highest short-term expiry exposure`,
      description: `${topRiskCat[1].length} ${topRiskCat[1].length === 1 ? 'item' : 'items'} in ${topRiskCat[0]} ${topRiskCat[1].length === 1 ? 'is' : 'are'} due within 7 days (${topRiskCat[1].map((p) => p.name).join(', ')}). Plan upcoming meals or usage around this category.`,
      relatedProductIds: topRiskCat[1].map((p) => p.id),
    });
  }

  // Multi-batch FIFO check
  const byName: Record<string, Product[]> = {};
  for (const p of active) {
    const key = p.name.toLowerCase().trim();
    byName[key] = byName[key] || [];
    byName[key].push(p);
  }
  const multiBatches = Object.values(byName).filter((list) => list.length > 1);
  for (const batchList of multiBatches) {
    const sorted = [...batchList].sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
    insights.push({
      id: `fifo-${sorted[0].id}`,
      severity: 'info',
      title: `Multiple batches detected for ${sorted[0].name}`,
      description: `Use batch ${sorted[0].batchNumber || 'earlier'} (expires ${sorted[0].expiryDate}) before batch ${sorted[1].batchNumber || 'newer'} (expires ${sorted[1].expiryDate}).`,
      relatedProductIds: sorted.map((p) => p.id),
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'all-clear',
      severity: 'info',
      title: 'Inventory shelf life is well balanced',
      description: 'No active products are within the 7-day warning window. Keep scanning new groceries to stay ahead of expiry.',
      relatedProductIds: [],
    });
  }

  return insights;
}

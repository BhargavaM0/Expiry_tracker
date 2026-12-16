export type ProductCategory =
  | 'Dairy'
  | 'Fruits and Vegetables'
  | 'Bakery'
  | 'Meat and Seafood'
  | 'Liquids and Beverages'
  | 'Pantry / Dry Goods'
  | 'Canned and Packaged Foods'
  | 'Medicines'
  | 'Cosmetics'
  | 'Household Products'
  | 'Other';

export type StorageType =
  | 'Refrigerated / Chilled'
  | 'Frozen'
  | 'Pantry / Shelf-Stable'
  | 'Countertop'
  | 'Medicine Cabinet';

export type ProductForm = 'Solid' | 'Liquid' | 'Semi-Solid' | 'Powder' | 'Gel / Cream';

export type CategoryColorKey =
  | 'Refrigerated / Chilled'
  | 'Frozen'
  | 'Fruits and Vegetables'
  | 'Dairy'
  | 'Liquids and Beverages'
  | 'Bakery'
  | 'Meat and Seafood'
  | 'Pantry / Dry Goods'
  | 'Canned and Packaged Foods';

export type ExpiryStatusKey =
  | 'Safe'
  | 'Approaching'
  | 'Near Expiry'
  | 'Expiring Today'
  | 'Expired'
  | 'Consumed'
  | 'Unrecorded';

export type ExpirySource =
  | 'OCR Extraction'
  | 'GS1 Barcode'
  | 'Retailer POS'
  | 'Manual Entry';

export type VerificationStatus = 'Verified' | 'Needs Confirmation' | 'Unrecorded';

export type ProductRecordStatus = 'Active' | 'Consumed';

export interface Product {
  id: string;
  userId: string;
  name: string;
  category: ProductCategory;
  storageType: StorageType;
  productForm: ProductForm;
  imageUrl?: string;
  barcode?: string;
  batchNumber?: string;
  quantity: number;
  unit: string;
  purchaseDate: string; // YYYY-MM-DD
  manufacturingDate?: string; // YYYY-MM-DD
  expiryDate: string | null; // YYYY-MM-DD or null
  expiryDateSource: ExpirySource;
  ocrConfidence?: number;
  verificationStatus: VerificationStatus;
  storageLocation?: string;
  status: ProductRecordStatus;
  reminderIntervals: number[];
  consumedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationStatus = 'Pending' | 'Responded' | 'Snoozed' | 'Cancelled';

export type NotificationResponse =
  | 'Yes, Used It'
  | 'Not Yet'
  | 'Remind Me Later'
  | 'Partially Used';

export interface NotificationItem {
  id: string;
  productId: string;
  productName: string;
  productImageUrl?: string;
  category: ProductCategory;
  storageType: StorageType;
  expiryDate: string | null;
  scheduledFor: string;
  triggerOffsetDays: number;
  notificationType: 'Upcoming Expiry' | 'Expiring Today' | 'Expired Alert' | 'Snoozed Reminder';
  status: NotificationStatus;
  userResponse?: NotificationResponse;
  snoozeUntil?: string;
  responseTimestamp?: string;
  createdAt: string;
}

export interface ConsumptionRecord {
  id: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  quantityConsumed: number;
  unit: string;
  consumptionDate: string;
  consumptionType: 'Full' | 'Partial' | 'Expired Discarded';
  daysBeforeExpiry: number | null;
}

export interface ExpiryThresholds {
  safeMinDays: number; // default 8 (> 7 days)
  approachingMinDays: number; // default 4 (4-7 days)
  nearExpiryMinDays: number; // default 1 (1-3 days)
}

export interface UserSettings {
  reminderIntervals: number[]; // default [7, 3, 1, 0]
  browserNotificationsEnabled: boolean;
  thresholds: ExpiryThresholds;
  defaultViewMode: 'grid' | 'list';
  userName: string;
  householdLabel: string;
}

export interface AppState {
  products: Product[];
  notifications: NotificationItem[];
  consumptionHistory: ConsumptionRecord[];
  settings: UserSettings;
  lastUpdated: string;
}

export type AppPage =
  | 'landing'
  | 'login'
  | 'dashboard'
  | 'inventory'
  | 'scan'
  | 'add'
  | 'details'
  | 'calendar'
  | 'notifications'
  | 'insights'
  | 'analytics'
  | 'pos'
  | 'settings';

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPIRY_STATUS_MAP,
  addDaysToLocalDate,
  calculateDashboardMetrics,
  formatCountdown,
  getCategoryStorageMeta,
  getDaysRemaining,
  getExpiryStatus,
  getShelfLifeProgress,
  lookupBarcode,
  mapOpenFoodFactsProduct,
  markProductConsumed,
  markProductPartiallyUsed,
  snoozeNotification,
  syncNotificationsForProduct,
} from './expiryLogic';
import { createSampleState } from '../data/sampleData';
import type { AppState, Product } from '../types/expiryguard';

const NOW = new Date(2026, 11, 15, 10, 0, 0); // Dec 15, 2026 10:00 AM local

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    userId: 'demo-user',
    name: 'Nandini Milk',
    category: 'Dairy',
    storageType: 'Refrigerated / Chilled',
    productForm: 'Liquid',
    quantity: 1,
    unit: 'L',
    purchaseDate: '2026-12-12',
    expiryDate: addDaysToLocalDate(NOW, 2),
    expiryDateSource: 'Manual Entry',
    verificationStatus: 'Verified',
    status: 'Active',
    reminderIntervals: [7, 3, 1, 0],
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

test('calculates local days remaining accurately without UTC drift', () => {
  assert.equal(getDaysRemaining('2026-12-15', NOW), 0);
  assert.equal(getDaysRemaining('2026-12-16', NOW), 1);
  assert.equal(getDaysRemaining('2026-12-17', NOW), 2);
  assert.equal(getDaysRemaining('2026-12-13', NOW), -2);
  assert.equal(getDaysRemaining(null, NOW), null);
});

test('assigns exact expiry status color labels based on thresholds', () => {
  assert.equal(getExpiryStatus(makeProduct({ expiryDate: addDaysToLocalDate(NOW, 12) }), undefined, NOW), 'Safe');
  assert.equal(getExpiryStatus(makeProduct({ expiryDate: addDaysToLocalDate(NOW, 5) }), undefined, NOW), 'Approaching');
  assert.equal(getExpiryStatus(makeProduct({ expiryDate: addDaysToLocalDate(NOW, 2) }), undefined, NOW), 'Near Expiry');
  assert.equal(getExpiryStatus(makeProduct({ expiryDate: addDaysToLocalDate(NOW, 0) }), undefined, NOW), 'Expiring Today');
  assert.equal(getExpiryStatus(makeProduct({ expiryDate: addDaysToLocalDate(NOW, -2) }), undefined, NOW), 'Expired');
  assert.equal(getExpiryStatus(makeProduct({ status: 'Consumed' }), undefined, NOW), 'Consumed');
  assert.equal(getExpiryStatus(makeProduct({ expiryDate: null }), undefined, NOW), 'Unrecorded');

  assert.equal(EXPIRY_STATUS_MAP.Safe.label, 'Safe');
  assert.equal(EXPIRY_STATUS_MAP.Approaching.label, 'Approaching');
  assert.equal(EXPIRY_STATUS_MAP['Near Expiry'].label, 'Near Expiry');
  assert.equal(EXPIRY_STATUS_MAP['Expiring Today'].label, 'Expiring Today');
  assert.equal(EXPIRY_STATUS_MAP.Expired.label, 'Expired');
  assert.equal(EXPIRY_STATUS_MAP.Consumed.label, 'Consumed');
});

test('enforces dual independent color-coding for category/storage vs expiry status', () => {
  const milk = makeProduct({ category: 'Dairy', storageType: 'Refrigerated / Chilled', expiryDate: addDaysToLocalDate(NOW, 2) });
  const catMeta = getCategoryStorageMeta(milk);
  const expStatus = getExpiryStatus(milk, undefined, NOW);

  assert.equal(catMeta.label, 'DAIRY');
  assert.equal(catMeta.colorName, 'Purple');
  assert.equal(expStatus, 'Near Expiry');

  const frozenVeg = makeProduct({
    category: 'Fruits and Vegetables',
    storageType: 'Frozen',
    expiryDate: addDaysToLocalDate(NOW, 60),
  });
  assert.equal(getCategoryStorageMeta(frozenVeg).colorName, 'Deep Blue');
});

test('formats countdowns including tomorrow, today hours, past days, and consumed stop state', () => {
  const todayProd = makeProduct({ expiryDate: addDaysToLocalDate(NOW, 0) });
  const todayCd = formatCountdown(todayProd, NOW);
  assert.match(todayCd.headline, /Expires today \(\d+h left\)/);
  assert.equal(todayCd.isStopped, false);

  const tomorrowCd = formatCountdown(makeProduct({ expiryDate: addDaysToLocalDate(NOW, 1) }), NOW);
  assert.equal(tomorrowCd.headline, 'Expires tomorrow');
  assert.equal(tomorrowCd.isStopped, false);

  const futureCd = formatCountdown(makeProduct({ expiryDate: addDaysToLocalDate(NOW, 12) }), NOW);
  assert.equal(futureCd.headline, 'Expires in 12 days');

  const expiredCd = formatCountdown(makeProduct({ expiryDate: addDaysToLocalDate(NOW, -2) }), NOW);
  assert.equal(expiredCd.headline, 'Expired 2 days ago');

  const consumedProd = makeProduct({ status: 'Consumed', consumedAt: NOW.toISOString() });
  const consumedCd = formatCountdown(consumedProd, NOW);
  assert.equal(consumedCd.isStopped, true);
  assert.equal(consumedCd.shortLabel, 'Consumed');
});

test('marking product as consumed stops countdown, cancels pending notifications, and updates dashboard', () => {
  const milk = makeProduct({ id: 'p_milk', expiryDate: addDaysToLocalDate(NOW, 2) });
  const notifs = syncNotificationsForProduct(milk, [], NOW);
  assert.equal(notifs.length, 1);
  assert.equal(notifs[0].status, 'Pending');

  const initialState: AppState = {
    products: [milk],
    notifications: notifs,
    consumptionHistory: [],
    settings: {
      reminderIntervals: [7, 3, 1, 0],
      browserNotificationsEnabled: false,
      thresholds: { safeMinDays: 8, approachingMinDays: 4, nearExpiryMinDays: 1 },
      defaultViewMode: 'grid',
      userName: 'Aarav',
      householdLabel: 'Home Kitchen',
    },
    lastUpdated: NOW.toISOString(),
  };

  const afterConsume = markProductConsumed(initialState, 'p_milk', NOW);
  assert.equal(afterConsume.products[0].status, 'Consumed');
  assert.equal(afterConsume.notifications[0].status, 'Responded');
  assert.equal(afterConsume.notifications[0].userResponse, 'Yes, Used It');
  assert.equal(afterConsume.consumptionHistory.length, 1);
  assert.equal(afterConsume.consumptionHistory[0].consumptionType, 'Full');

  const metrics = calculateDashboardMetrics(afterConsume, NOW);
  assert.equal(metrics.consumedCount, 1);
  assert.equal(metrics.expiringSoonCount, 0);
  assert.equal(metrics.pendingNotificationsCount, 0);
  assert.equal(metrics.wasteAvoidedCount, 1);
});

test('partial consumption updates remaining quantity and keeps product active', () => {
  const rice = makeProduct({
    id: 'p_rice',
    name: 'Basmati Rice',
    quantity: 5,
    unit: 'kg',
    expiryDate: addDaysToLocalDate(NOW, 3),
  });
  const notifs = syncNotificationsForProduct(rice, [], NOW);

  const state: AppState = {
    products: [rice],
    notifications: notifs,
    consumptionHistory: [],
    settings: {
      reminderIntervals: [7, 3, 1, 0],
      browserNotificationsEnabled: false,
      thresholds: { safeMinDays: 8, approachingMinDays: 4, nearExpiryMinDays: 1 },
      defaultViewMode: 'grid',
      userName: 'Aarav',
      householdLabel: 'Home Kitchen',
    },
    lastUpdated: NOW.toISOString(),
  };

  const afterPartial = markProductPartiallyUsed(state, 'p_rice', 2, 'Upper Pantry Shelf', NOW);
  assert.equal(afterPartial.products[0].status, 'Active');
  assert.equal(afterPartial.products[0].quantity, 2);
  assert.equal(afterPartial.products[0].storageLocation, 'Upper Pantry Shelf');
  assert.equal(afterPartial.consumptionHistory[0].quantityConsumed, 3);
  assert.equal(afterPartial.consumptionHistory[0].consumptionType, 'Partial');
});

test('snoozing reschedules notification without marking product consumed', () => {
  const milk = makeProduct({ id: 'p_milk', expiryDate: addDaysToLocalDate(NOW, 1) });
  const notifs = syncNotificationsForProduct(milk, [], NOW);
  const state: AppState = {
    products: [milk],
    notifications: notifs,
    consumptionHistory: [],
    settings: {
      reminderIntervals: [7, 3, 1, 0],
      browserNotificationsEnabled: false,
      thresholds: { safeMinDays: 8, approachingMinDays: 4, nearExpiryMinDays: 1 },
      defaultViewMode: 'grid',
      userName: 'Aarav',
      householdLabel: 'Home Kitchen',
    },
    lastUpdated: NOW.toISOString(),
  };

  const snoozed = snoozeNotification(state, notifs[0].id, 3, NOW);
  assert.equal(snoozed.notifications[0].status, 'Snoozed');
  assert.equal(snoozed.products[0].status, 'Active');
  assert.ok(snoozed.notifications[0].snoozeUntil);
});

test('barcode lookup separates standard EAN product lookup from GS1 expiry extraction', () => {
  const ean = lookupBarcode('8901425001234');
  assert.equal(ean.found, true);
  assert.equal(ean.entry?.name, 'Nandini GoodLife Toned Milk');
  assert.equal(ean.gs1ExpiryDate, null);

  const gs1 = lookupBarcode('010890142500123417261228');
  assert.equal(gs1.found, true);
  assert.equal(gs1.entry?.name, 'Nandini GoodLife Toned Milk');
  assert.equal(gs1.gs1ExpiryDate, '2026-12-28');
});

test('createSampleState includes all 8 core demo items and relative status coverage', () => {
  const demo = createSampleState(NOW);
  const names = demo.products.map((p) => p.name);
  for (const required of ['Paneer', 'Britannia Bread', 'Nandini Milk', 'Tomatoes', 'Orange Juice', 'Amul Butter', 'Basmati Rice', 'Cooking Oil']) {
    assert.ok(names.some((n) => n.includes(required)), `Expected sample data to include ${required}`);
  }
  const statuses = new Set(demo.products.map((p) => getExpiryStatus(p, demo.settings.thresholds, NOW)));
  assert.ok(statuses.has('Expiring Today'));
  assert.ok(statuses.has('Near Expiry'));
  assert.ok(statuses.has('Approaching'));
  assert.ok(statuses.has('Safe'));
  assert.ok(statuses.has('Expired'));
  assert.ok(statuses.has('Consumed'));
  assert.ok(demo.notifications.some((n) => n.status === 'Pending'));
});

test('computes bounded shelf-life progress across safe, expiring today, expired, consumed, and unrecorded items', () => {
  const safeProd = makeProduct({
    purchaseDate: addDaysToLocalDate(NOW, -2),
    expiryDate: addDaysToLocalDate(NOW, 18),
  });
  const safeProg = getShelfLifeProgress(safeProd, undefined, NOW);
  assert.equal(safeProg.status, 'Safe');
  assert.equal(safeProg.percent, 90);
  assert.equal(safeProg.isExpired, false);

  const todayProd = makeProduct({ expiryDate: addDaysToLocalDate(NOW, 0) });
  const todayProg = getShelfLifeProgress(todayProd, undefined, NOW);
  assert.equal(todayProg.status, 'Expiring Today');
  assert.ok(todayProg.percent >= 4 && todayProg.percent <= 14);

  const expiredProd = makeProduct({ expiryDate: addDaysToLocalDate(NOW, -3) });
  const expiredProg = getShelfLifeProgress(expiredProd, undefined, NOW);
  assert.equal(expiredProg.status, 'Expired');
  assert.equal(expiredProg.percent, 0);
  assert.equal(expiredProg.isExpired, true);

  const consumedProd = makeProduct({ status: 'Consumed', consumedAt: NOW.toISOString() });
  const consumedProg = getShelfLifeProgress(consumedProd, undefined, NOW);
  assert.equal(consumedProg.status, 'Consumed');
  assert.equal(consumedProg.percent, 100);
  assert.equal(consumedProg.isConsumed, true);

  const unrecordedProd = makeProduct({ expiryDate: null });
  const unrecordedProg = getShelfLifeProgress(unrecordedProd, undefined, NOW);
  assert.equal(unrecordedProg.status, 'Unrecorded');
  assert.equal(unrecordedProg.percent, 0);
  assert.equal(unrecordedProg.isUnrecorded, true);
});

test('supports expanded local Indian/household barcodes and Open Food Facts product mapping', () => {
  const dolo = lookupBarcode('8901148250659');
  assert.equal(dolo.found, true);
  assert.equal(dolo.entry?.category, 'Medicines');
  assert.equal(dolo.entry?.storageType, 'Medicine Cabinet');

  const maggi = lookupBarcode('8901058851755');
  assert.equal(maggi.found, true);
  assert.equal(maggi.entry?.defaultQuantity, 280);

  const offMapped = mapOpenFoodFactsProduct({
    barcode: '5449000000996',
    productName: 'Classic Cola Drink',
    brands: 'Coca-Cola',
    categoriesTags: ['en:beverages'],
    quantityText: '500 ml',
  });
  assert.equal(offMapped.name, 'Coca-Cola Classic Cola Drink');
  assert.equal(offMapped.category, 'Liquids and Beverages');
  assert.equal(offMapped.defaultQuantity, 500);
  assert.equal(offMapped.defaultUnit, 'ml');
});



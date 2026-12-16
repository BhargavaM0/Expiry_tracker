import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Edit3,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { DualProductLabels } from '../components/ProductBadges';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { ShelfLifeBar } from '../components/ShelfLifeBar';
import { formatCountdown } from '../utils/expiryLogic';
import type { ProductCategory, ProductForm, StorageType } from '../types/expiryguard';

const CATEGORIES: ProductCategory[] = [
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

const STORAGE_TYPES: StorageType[] = [
  'Refrigerated / Chilled',
  'Frozen',
  'Pantry / Shelf-Stable',
  'Countertop',
  'Medicine Cabinet',
];

const PRODUCT_FORMS: ProductForm[] = ['Solid', 'Liquid', 'Semi-Solid', 'Powder', 'Gel / Cream'];

export const ProductDetailsPage: React.FC = () => {
  const {
    state,
    selectedProductId,
    now,
    navigate,
    updateProduct,
    deleteProduct,
    consumeProduct,
    partialConsumeProduct,
    triggerReminderPreview,
  } = useInventory();

  const product =
    state.products.find((p) => p.id === selectedProductId) || state.products[0] || null;

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(product?.name || '');
  const [editCategory, setEditCategory] = useState<ProductCategory>(product?.category || 'Dairy');
  const [editStorage, setEditStorage] = useState<StorageType>(
    product?.storageType || 'Refrigerated / Chilled',
  );
  const [editForm, setEditForm] = useState<ProductForm>(product?.productForm || 'Solid');
  const [editQty, setEditQty] = useState(String(product?.quantity ?? 1));
  const [editUnit, setEditUnit] = useState(product?.unit || 'pcs');
  const [editExpiry, setEditExpiry] = useState(product?.expiryDate || '');
  const [editLocation, setEditLocation] = useState(product?.storageLocation || '');
  const [editBatch, setEditBatch] = useState(product?.batchNumber || '');
  const [editNoExpiry, setEditNoExpiry] = useState(!product?.expiryDate);

  const [showPartial, setShowPartial] = useState(false);
  const [partialQty, setPartialQty] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setEditing(false);
    setShowPartial(false);
    setConfirmDelete(false);
  }, [product?.id]);

  if (!product) {
    return (
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-10 text-center">
        <h1 className="font-display text-xl font-bold text-[#18221D]">No product selected</h1>
        <button
          type="button"
          onClick={() => navigate('inventory')}
          className="mt-4 px-4 py-2 rounded-xl bg-[#14452F] text-white text-sm font-medium"
        >
          Back to Inventory
        </button>
      </div>
    );
  }

  const startEdit = () => {
    setEditName(product.name);
    setEditCategory(product.category);
    setEditStorage(product.storageType);
    setEditForm(product.productForm);
    setEditQty(String(product.quantity));
    setEditUnit(product.unit);
    setEditExpiry(product.expiryDate || '');
    setEditLocation(product.storageLocation || '');
    setEditBatch(product.batchNumber || '');
    setEditNoExpiry(!product.expiryDate);
    setEditing(true);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = Number(editQty);
    if (!editName.trim() || Number.isNaN(q) || q <= 0) return;
    const finalExpiry = editNoExpiry ? null : editExpiry || null;
    updateProduct(product.id, {
      name: editName.trim(),
      category: editCategory,
      storageType: editStorage,
      productForm: editForm,
      quantity: q,
      unit: editUnit.trim() || 'pcs',
      expiryDate: finalExpiry,
      verificationStatus: finalExpiry ? 'Verified' : 'Unrecorded',
      storageLocation: editLocation.trim() || undefined,
      batchNumber: editBatch.trim() || undefined,
    });
    setEditing(false);
  };

  const countdown = formatCountdown(product, now);
  const relatedNotifications = state.notifications.filter((n) => n.productId === product.id);
  const sameNameBatches = state.products.filter(
    (p) => p.name.toLowerCase() === product.name.toLowerCase() && p.id !== product.id,
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('inventory')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14452F] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to My Inventory</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startEdit}
            className="px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-xs font-semibold text-[#18221D] inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit Details</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-white text-xs font-semibold text-red-700 inline-flex items-center gap-1.5 hover:bg-red-50"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-5">
          <ProductThumbnail
            name={product.name}
            category={product.category}
            storageType={product.storageType}
            imageUrl={product.imageUrl}
            size="lg"
          />
        </div>

        <div className="md:col-span-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
              {product.name}
            </h1>

            <DualProductLabels product={product} />

            <div className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E2E8E3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                    Live Expiry Countdown
                  </div>
                  <div className="font-mono text-lg font-bold text-[#18221D] tabular-nums mt-0.5">
                    {countdown.headline}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                    Recorded Expiry Date
                  </div>
                  <div className="font-mono text-sm font-semibold text-[#18221D] tabular-nums mt-0.5">
                    {product.expiryDate || 'Expiry Not Recorded'}
                  </div>
                </div>
              </div>
              <ShelfLifeBar product={product} />
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <dt className="text-[#5C6B62]">Quantity</dt>
                <dd className="font-mono font-semibold text-[#18221D] tabular-nums">
                  {product.quantity} {product.unit}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B62]">Storage &amp; Form</dt>
                <dd className="font-medium text-[#18221D]">
                  {product.storageType} · {product.productForm}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B62]">Storage Location</dt>
                <dd className="font-medium text-[#18221D]">
                  {product.storageLocation || 'Not specified'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B62]">Batch / Barcode</dt>
                <dd className="font-mono text-[#18221D]">
                  {product.batchNumber || '—'} {product.barcode ? `(${product.barcode})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B62]">Expiry Data Source</dt>
                <dd className="font-medium text-[#18221D] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#14452F]" aria-hidden="true" />
                  <span>{product.expiryDateSource}</span>
                  {product.ocrConfidence ? ` (${product.ocrConfidence}% OCR)` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B62]">Verification Status</dt>
                <dd className="font-medium text-[#18221D]">{product.verificationStatus}</dd>
              </div>
            </dl>
          </div>

          {product.status === 'Active' ? (
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#EEF2EE]">
              <button
                type="button"
                onClick={() => consumeProduct(product.id)}
                className="px-4 py-2.5 rounded-xl bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Yes, Used It</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPartialQty(String(Math.max(0.1, Number((product.quantity / 2).toFixed(2)))));
                  setShowPartial(true);
                }}
                className="px-4 py-2.5 rounded-xl border border-[#D4DDD6] text-xs font-semibold text-[#18221D] hover:bg-[#F3F6F4]"
              >
                Partially Used
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerReminderPreview(product.id);
                  navigate('notifications');
                }}
                className="px-4 py-2.5 rounded-xl border border-[#D4DDD6] text-xs font-semibold text-[#14452F] hover:bg-[#EEF3EF] inline-flex items-center gap-1.5"
              >
                <BellRing className="w-4 h-4" aria-hidden="true" />
                <span>Preview Reminder</span>
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-neutral-100 text-xs text-neutral-700 font-medium">
              Marked as Consumed on {product.consumedAt ? new Date(product.consumedAt).toLocaleString() : 'recently'}. Countdown and future reminders stopped.
            </div>
          )}
        </div>
      </div>

      {/* Edit Form */}
      {editing && (
        <form onSubmit={saveEdit} className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#18221D]">Edit Product Record</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="edit-name" className="block text-xs font-semibold mb-1">
                Product Name *
              </label>
              <input
                id="edit-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-cat" className="block text-xs font-semibold mb-1">
                Category
              </label>
              <select
                id="edit-cat"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as ProductCategory)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-storage" className="block text-xs font-semibold mb-1">
                Storage Type
              </label>
              <select
                id="edit-storage"
                value={editStorage}
                onChange={(e) => setEditStorage(e.target.value as StorageType)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
              >
                {STORAGE_TYPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-form" className="block text-xs font-semibold mb-1">
                Product Form
              </label>
              <select
                id="edit-form"
                value={editForm}
                onChange={(e) => setEditForm(e.target.value as ProductForm)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
              >
                {PRODUCT_FORMS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-qty" className="block text-xs font-semibold mb-1">
                  Quantity *
                </label>
                <input
                  id="edit-qty"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="edit-unit" className="block text-xs font-semibold mb-1">
                  Unit
                </label>
                <input
                  id="edit-unit"
                  type="text"
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="edit-expiry" className="block text-xs font-semibold mb-1">
                Expiry Date
              </label>
              <input
                id="edit-expiry"
                type="date"
                disabled={editNoExpiry}
                value={editNoExpiry ? '' : editExpiry}
                onChange={(e) => setEditExpiry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono disabled:bg-[#F3F6F4]"
              />
              <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#5C6B62]">
                <input
                  type="checkbox"
                  checked={editNoExpiry}
                  onChange={(e) => setEditNoExpiry(e.target.checked)}
                />
                <span>No expiry date</span>
              </label>
            </div>
            <div>
              <label htmlFor="edit-batch" className="block text-xs font-semibold mb-1">
                Batch Number
              </label>
              <input
                id="edit-batch"
                type="text"
                value={editBatch}
                onChange={(e) => setEditBatch(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="edit-loc" className="block text-xs font-semibold mb-1">
                Storage Location
              </label>
              <input
                id="edit-loc"
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 rounded-lg border border-[#D4DDD6] text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-sm font-medium"
            >
              Save Changes
            </button>
          </div>
        </form>
      )}

      {/* Related Batches & Reminder History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-[#18221D] mb-2">
            Reminder Schedule &amp; History
          </h2>
          {relatedNotifications.length === 0 ? (
            <p className="text-xs text-[#5C6B62]">
              No triggered notifications yet. Configured intervals: {product.reminderIntervals.join(', ')} days before expiry.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {relatedNotifications.map((n) => (
                <li
                  key={n.id}
                  className="flex items-center justify-between py-2 border-b last:border-b-0 border-[#EEF2EE]"
                >
                  <span>
                    {n.notificationType} ({n.status})
                  </span>
                  <span className="font-mono text-[#5C6B62]">
                    {n.userResponse || 'Awaiting response'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-[#18221D] mb-2">
            Other Batches of {product.name}
          </h2>
          {sameNameBatches.length === 0 ? (
            <p className="text-xs text-[#5C6B62]">
              Only one batch currently tracked. Adding another purchase creates a separate batch entry automatically.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {sameNameBatches.map((b) => (
                <li key={b.id} className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => navigate('details', b.id)}
                    className="font-medium text-[#14452F] hover:underline"
                  >
                    Batch {b.batchNumber || b.id.slice(-4)} ({b.quantity} {b.unit})
                  </button>
                  <span className="font-mono">{b.expiryDate || 'No date'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Partial Modal */}
      {showPartial && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = Number(partialQty);
              if (!Number.isNaN(num) && num >= 0) {
                partialConsumeProduct(product.id, num);
                setShowPartial(false);
              }
            }}
            className="bg-white rounded-2xl border border-[#DCE4DE] max-w-sm w-full p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold">Partial Consumption</h3>
            <p className="text-xs text-[#5C6B62]">
              Enter remaining quantity ({product.unit}) to keep tracking {product.name}.
            </p>
            <input
              type="number"
              step="0.01"
              min="0"
              max={product.quantity}
              required
              value={partialQty}
              onChange={(e) => setPartialQty(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] font-mono text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPartial(false)}
                className="px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#14452F] text-white text-sm font-medium"
              >
                Save Quantity
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm */}
      {confirmDelete && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#DCE4DE] max-w-sm w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">Delete {product.name}?</h3>
            <p className="text-sm text-[#47564D]">
              This cancels pending reminders and removes the batch from inventory.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-lg border border-[#DCE4DE] text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProduct(product.id);
                  navigate('inventory');
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

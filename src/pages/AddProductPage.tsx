import React, { useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import type { ProductCategory, ProductForm, StorageType } from '../types/expiryguard';
import {
  addDaysToLocalDate,
  getDaysRemaining,
  lookupBarcode,
  suggestCategoryFromName,
  toLocalDateString,
} from '../utils/expiryLogic';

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

export const AddProductPage: React.FC = () => {
  const { addProduct, navigate, pushToast } = useInventory();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Dairy');
  const [storageType, setStorageType] = useState<StorageType>('Refrigerated / Chilled');
  const [productForm, setProductForm] = useState<ProductForm>('Solid');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('Pack');
  const [purchaseDate, setPurchaseDate] = useState(() => toLocalDateString(new Date()));
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState(() => addDaysToLocalDate(new Date(), 5));
  const [noExpiryDate, setNoExpiryDate] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [error, setError] = useState<string | null>(null);

  const daysPreview = noExpiryDate || !expiryDate ? null : getDaysRemaining(expiryDate, new Date());

  const handleAutoCategorise = () => {
    if (!name.trim()) {
      pushToast('info', 'Enter a product name first to suggest category & storage.');
      return;
    }
    const suggestion = suggestCategoryFromName(name);
    setCategory(suggestion.category);
    setStorageType(suggestion.storageType);
    setProductForm(suggestion.productForm);
    setUnit(suggestion.unit);
    pushToast('info', `Suggested ${suggestion.category} · ${suggestion.storageType}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }
    const qtyNum = Number(quantity);
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (!noExpiryDate && !expiryDate) {
      setError('Enter an expiry date or choose "Expiry Not Recorded".');
      return;
    }

    const saved = addProduct({
      name: name.trim(),
      category,
      storageType,
      productForm,
      barcode: barcode.trim() || undefined,
      batchNumber: batchNumber.trim() || undefined,
      quantity: qtyNum,
      unit: unit.trim() || 'pcs',
      purchaseDate,
      manufacturingDate: manufacturingDate || undefined,
      expiryDate: noExpiryDate ? null : expiryDate,
      expiryDateSource: 'Manual Entry',
      verificationStatus: noExpiryDate ? 'Unrecorded' : 'Verified',
      storageLocation: storageLocation.trim() || undefined,
    });

    navigate('details', saved.id);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            Add Product Manually
          </h1>
          <p className="text-sm text-[#47564D]">
            Log new items, separate batches, and products without printed barcodes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('scan')}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-xs font-semibold text-[#14452F] hover:bg-[#EEF3EF]"
        >
          Use Camera Scanner
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-5"
      >
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="add-name" className="text-xs font-semibold text-[#18221D]">
              Product Name *
            </label>
            <button
              type="button"
              onClick={handleAutoCategorise}
              className="text-xs font-semibold text-[#14452F] inline-flex items-center gap-1 hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Suggest Category</span>
            </button>
          </div>
          <input
            id="add-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Fresh Paneer, Paracetamol 500mg, Mango Juice"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DDD6] text-sm focus:outline-none focus:border-[#14452F]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="add-cat" className="block text-xs font-semibold text-[#18221D] mb-1">
              Product Category
            </label>
            <select
              id="add-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="add-storage" className="block text-xs font-semibold text-[#18221D] mb-1">
              Storage Type
            </label>
            <select
              id="add-storage"
              value={storageType}
              onChange={(e) => setStorageType(e.target.value as StorageType)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm bg-white"
            >
              {STORAGE_TYPES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="add-form" className="block text-xs font-semibold text-[#18221D] mb-1">
              Product Form
            </label>
            <select
              id="add-form"
              value={productForm}
              onChange={(e) => setProductForm(e.target.value as ProductForm)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm bg-white"
            >
              {PRODUCT_FORMS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label htmlFor="add-qty" className="block text-xs font-semibold text-[#18221D] mb-1">
              Quantity *
            </label>
            <input
              id="add-qty"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="add-unit" className="block text-xs font-semibold text-[#18221D] mb-1">
              Unit
            </label>
            <input
              id="add-unit"
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="L, kg, g, Pack"
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm"
            />
          </div>

          <div>
            <label htmlFor="add-batch" className="block text-xs font-semibold text-[#18221D] mb-1">
              Batch Number
            </label>
            <input
              id="add-batch"
              type="text"
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              placeholder="e.g., B-204"
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="add-barcode" className="block text-xs font-semibold text-[#18221D] mb-1">
              Barcode
            </label>
            <input
              id="add-barcode"
              type="text"
              value={barcode}
              onChange={(e) => {
                const v = e.target.value;
                setBarcode(v);
                const res = lookupBarcode(v);
                if (res.found && res.entry && !name.trim()) {
                  setName(res.entry.name);
                  setCategory(res.entry.category);
                  setStorageType(res.entry.storageType);
                  setProductForm(res.entry.productForm);
                  setUnit(res.entry.defaultUnit);
                }
                if (res.gs1ExpiryDate) {
                  setExpiryDate(res.gs1ExpiryDate);
                  setNoExpiryDate(false);
                }
              }}
              placeholder="Optional EAN"
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="add-purchase" className="block text-xs font-semibold text-[#18221D] mb-1">
              Purchase Date
            </label>
            <input
              id="add-purchase"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="add-mfg" className="block text-xs font-semibold text-[#18221D] mb-1">
              Manufacturing Date
            </label>
            <input
              id="add-mfg"
              type="date"
              value={manufacturingDate}
              onChange={(e) => setManufacturingDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="add-expiry" className="block text-xs font-semibold text-[#18221D] mb-1">
              Expiry Date {!noExpiryDate && '*'}
            </label>
            <input
              id="add-expiry"
              type="date"
              disabled={noExpiryDate}
              value={noExpiryDate ? '' : expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-mono disabled:bg-[#F3F6F4]"
            />
            <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-[#5C6B62]">
              <input
                type="checkbox"
                checked={noExpiryDate}
                onChange={(e) => setNoExpiryDate(e.target.checked)}
              />
              <span>No expiry date printed</span>
            </label>
          </div>
        </div>

        {daysPreview !== null && daysPreview < 0 && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Notice: This date is {Math.abs(daysPreview)} days in the past. Saving will flag the product as Expired.
            </span>
          </div>
        )}

        <div>
          <label htmlFor="add-loc" className="block text-xs font-semibold text-[#18221D] mb-1">
            Storage Location (optional)
          </label>
          <input
            id="add-loc"
            type="text"
            value={storageLocation}
            onChange={(e) => setStorageLocation(e.target.value)}
            placeholder="e.g., Middle Fridge Shelf, Medicine Box, Kitchen Pantry"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DDD6] text-sm"
          />
        </div>

        <div className="pt-4 border-t border-[#EEF2EE] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('inventory')}
            className="px-4 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-medium text-[#47564D]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524]"
          >
            Save to Inventory
          </button>
        </div>
      </form>
    </div>
  );
};

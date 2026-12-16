import React, { useState } from 'react';
import { CheckCircle2, Info, Loader2, Receipt, Store } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import type { ProductCategory, ProductForm, StorageType } from '../types/expiryguard';
import { addDaysToLocalDate, toLocalDateString } from '../utils/expiryLogic';

interface PosCatalogItem {
  name: string;
  barcode: string;
  category: ProductCategory;
  storageType: StorageType;
  productForm: ProductForm;
  unit: string;
  defaultDays: number;
  defaultBatch: string;
}

const POS_CATALOG: PosCatalogItem[] = [
  {
    name: 'Nandini GoodLife Milk',
    barcode: '8901425001234',
    category: 'Dairy',
    storageType: 'Refrigerated / Chilled',
    productForm: 'Liquid',
    unit: 'L',
    defaultDays: 5,
    defaultBatch: 'POS-ND-901',
  },
  {
    name: 'Fresh Chicken Breast Pack',
    barcode: '8902110045210',
    category: 'Meat and Seafood',
    storageType: 'Refrigerated / Chilled',
    productForm: 'Solid',
    unit: 'g',
    defaultDays: 3,
    defaultBatch: 'POS-MT-204',
  },
  {
    name: 'Tropicana Shelf-Stable Orange Juice',
    barcode: '8901491101837',
    category: 'Liquids and Beverages',
    storageType: 'Pantry / Shelf-Stable',
    productForm: 'Liquid',
    unit: 'L',
    defaultDays: 45,
    defaultBatch: 'POS-OJ-771',
  },
  {
    name: 'Frozen Berry Medley',
    barcode: '8904002910032',
    category: 'Fruits and Vegetables',
    storageType: 'Frozen',
    productForm: 'Solid',
    unit: 'g',
    defaultDays: 180,
    defaultBatch: 'POS-FZ-312',
  },
];

export const PosPortalPage: React.FC = () => {
  const { addProduct, navigate, pushToast } = useInventory();

  const [retailerName, setRetailerName] = useState('FreshMart Supermarket (Simulated POS)');
  const [selectedPreset, setSelectedPreset] = useState<string>(POS_CATALOG[0].name);
  const [productName, setProductName] = useState(POS_CATALOG[0].name);
  const [barcode, setBarcode] = useState(POS_CATALOG[0].barcode);
  const [category, setCategory] = useState<ProductCategory>(POS_CATALOG[0].category);
  const [storageType, setStorageType] = useState<StorageType>(POS_CATALOG[0].storageType);
  const [productForm, setProductForm] = useState<ProductForm>(POS_CATALOG[0].productForm);
  const [batchNumber, setBatchNumber] = useState(POS_CATALOG[0].defaultBatch);
  const [expiryDate, setExpiryDate] = useState(() => addDaysToLocalDate(new Date(), 5));
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState(POS_CATALOG[0].unit);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{
    txId: string;
    retailer: string;
    productName: string;
    batchNumber: string;
    expiryDate: string;
    savedProductId: string;
  } | null>(null);

  const handleSelectCatalog = (item: PosCatalogItem) => {
    setSelectedPreset(item.name);
    setProductName(item.name);
    setBarcode(item.barcode);
    setCategory(item.category);
    setStorageType(item.storageType);
    setProductForm(item.productForm);
    setBatchNumber(item.defaultBatch);
    setExpiryDate(addDaysToLocalDate(new Date(), item.defaultDays));
    setUnit(item.unit);
    setQuantity(item.unit === 'g' ? '500' : '1');
  };

  const handleSimulateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Number(quantity);
    if (!productName.trim() || !expiryDate || Number.isNaN(qtyNum) || qtyNum <= 0) {
      pushToast('error', 'Please fill product name, valid quantity, and batch expiry date.');
      return;
    }

    setSubmitting(true);
    let txId = `POS-SIM-${Date.now().toString(36).toUpperCase()}`;
    try {
      const resp = await fetch('/api/pos/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          retailerName,
          items: [
            {
              name: productName.trim(),
              barcode: barcode.trim(),
              batchNumber: batchNumber.trim(),
              expiryDate,
              quantity: qtyNum,
              unit,
            },
          ],
        }),
      });
      if (resp.ok) {
        const json = await resp.json();
        if (json.posTransactionId) txId = json.posTransactionId;
      }
    } catch {
      // Proceed with local simulated transaction ID if offline
    }

    const saved = addProduct({
      name: productName.trim(),
      category,
      storageType,
      productForm,
      barcode: barcode.trim() || undefined,
      batchNumber: batchNumber.trim() || undefined,
      quantity: qtyNum,
      unit: unit.trim() || 'pcs',
      purchaseDate: toLocalDateString(new Date()),
      expiryDate,
      expiryDateSource: 'Retailer POS',
      verificationStatus: 'Verified',
      storageLocation: 'Transferred via POS',
    });

    setReceipt({
      txId,
      retailer: retailerName,
      productName: saved.name,
      batchNumber: saved.batchNumber || 'N/A',
      expiryDate,
      savedProductId: saved.id,
    });
    setSubmitting(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1 mb-2">
          <Info className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Simulated Retailer POS Integration (Prototype Demo — Not a Live Supermarket Feed)</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
          Retailer POS Portal
        </h1>
        <p className="text-sm text-[#47564D]">
          Demonstrates batch-level supermarket checkout transfer into a customer&apos;s EXPIRY TRACKER inventory.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-[#E2E8E3] rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#18221D] flex items-center gap-2">
            <Store className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
            <span>Quick Retail Catalog</span>
          </h2>
          <p className="text-xs text-[#5C6B62]">
            Select a preset supermarket SKU to populate barcode and batch expiry fields:
          </p>
          <div className="space-y-2">
            {POS_CATALOG.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => handleSelectCatalog(item)}
                className={`w-full text-left p-3 rounded-xl border transition-colors ${
                  selectedPreset === item.name
                    ? 'border-[#14452F] bg-[#EEF3EF]'
                    : 'border-[#E8EDE9] hover:bg-[#F9FBF9]'
                }`}
              >
                <div className="text-sm font-semibold text-[#18221D]">{item.name}</div>
                <div className="text-[11px] font-mono text-[#5C6B62] mt-0.5">
                  EAN {item.barcode} · {item.storageType}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#18221D] mb-4">
            Checkout Batch Transfer Form
          </h2>

          <form onSubmit={handleSimulateCheckout} className="space-y-4">
            <div>
              <label htmlFor="pos-retailer" className="block text-xs font-semibold mb-1">
                Simulated Retailer Terminal
              </label>
              <input
                id="pos-retailer"
                type="text"
                value={retailerName}
                onChange={(e) => setRetailerName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pos-product" className="block text-xs font-semibold mb-1">
                  Product Name *
                </label>
                <input
                  id="pos-product"
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
                />
              </div>
              <div>
                <label htmlFor="pos-barcode" className="block text-xs font-semibold mb-1">
                  Barcode
                </label>
                <input
                  id="pos-barcode"
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="pos-batch" className="block text-xs font-semibold mb-1">
                  Batch Number *
                </label>
                <input
                  id="pos-batch"
                  type="text"
                  required
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="pos-expiry" className="block text-xs font-semibold mb-1">
                  Batch Expiry Date *
                </label>
                <input
                  id="pos-expiry"
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="pos-qty" className="block text-xs font-semibold mb-1">
                    Qty *
                  </label>
                  <input
                    id="pos-qty"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="pos-unit" className="block text-xs font-semibold mb-1">
                    Unit
                  </label>
                  <input
                    id="pos-unit"
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#D4DDD6] text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] inline-flex items-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Receipt className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Simulate Checkout &amp; Transfer</span>
              </button>
            </div>
          </form>

          {receipt && (
            <div className="mt-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Simulated Purchase Transferred to Inventory</span>
              </div>
              <div className="font-mono text-[11px] space-y-0.5">
                <div>Transaction ID: {receipt.txId}</div>
                <div>Item: {receipt.productName} · Batch {receipt.batchNumber}</div>
                <div>Recorded Expiry: {receipt.expiryDate} (Source: Retailer POS)</div>
              </div>
              <button
                type="button"
                onClick={() => navigate('details', receipt.savedProductId)}
                className="mt-2 px-3 py-1.5 rounded-lg bg-[#14452F] text-white font-semibold"
              >
                Inspect in Inventory
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBarcodeForLookup, parseScannedCodePayload } from './clientScanner';

test('normalizes GTIN-14 leading zero to EAN-13 for catalog lookup', () => {
  assert.equal(normalizeBarcodeForLookup('08901425001234'), '8901425001234');
  assert.equal(normalizeBarcodeForLookup('8901425001234'), '8901425001234');
  assert.equal(normalizeBarcodeForLookup('01234567'), '01234567');
  assert.equal(normalizeBarcodeForLookup(''), null);
});

test('parses raw retail barcodes (EAN-13, EAN-8, UPC-A, GTIN-14)', () => {
  const ean13 = parseScannedCodePayload('8901425001234');
  assert.equal(ean13.kind, 'barcode');
  assert.equal(ean13.lookupBarcode, '8901425001234');

  const gtin14 = parseScannedCodePayload('08901425001234');
  assert.equal(gtin14.kind, 'barcode');
  assert.equal(gtin14.lookupBarcode, '8901425001234');
  assert.equal(gtin14.gtin, '08901425001234');
});

test('parses GS1 Digital Link QR URLs including AI 01, 10, 11, and 17', () => {
  const link = parseScannedCodePayload(
    'https://id.gs1.org/01/08901425001234/10/BATCH42?17=261224&11=261201',
  );
  assert.equal(link.kind, 'gs1_digital_link');
  assert.equal(link.lookupBarcode, '8901425001234');
  assert.equal(link.batchNumber, 'BATCH42');
  assert.equal(link.expiryDate, '2026-12-24');
  assert.equal(link.manufacturingDate, '2026-12-01');
});

test('parses GS1-128 element strings with parens, raw format, symbology prefix, and day 00', () => {
  const paren = parseScannedCodePayload('(01)08901425001234(17)261224(10)ND408');
  assert.equal(paren.kind, 'gs1_element');
  assert.equal(paren.lookupBarcode, '8901425001234');
  assert.equal(paren.expiryDate, '2026-12-24');
  assert.equal(paren.batchNumber, 'ND408');

  const raw = parseScannedCodePayload(']C1010890142500123417261200');
  assert.equal(raw.kind, 'gs1_element');
  assert.equal(raw.lookupBarcode, '8901425001234');
  assert.equal(raw.expiryDate, '2026-12-31');

  const rawWithBatch = parseScannedCodePayload('01089014250012341726122410B99');
  assert.equal(rawWithBatch.kind, 'gs1_element');
  assert.equal(rawWithBatch.lookupBarcode, '8901425001234');
  assert.equal(rawWithBatch.expiryDate, '2026-12-24');
  assert.equal(rawWithBatch.batchNumber, 'B99');
});

test('parses JSON QR product payloads with flexible aliases', () => {
  const jsonQr = parseScannedCodePayload(
    JSON.stringify({
      productName: 'Amul Taaza Milk',
      gtin: '08901262010016',
      category: 'Dairy',
      storageType: 'Refrigerated / Chilled',
      productForm: 'Liquid',
      qty: '500 ml',
      batch: 'AM-21',
      exp: '2026-12-30',
    }),
  );
  assert.equal(jsonQr.kind, 'json');
  assert.equal(jsonQr.productName, 'Amul Taaza Milk');
  assert.equal(jsonQr.lookupBarcode, '8901262010016');
  assert.equal(jsonQr.category, 'Dairy');
  assert.equal(jsonQr.storageType, 'Refrigerated / Chilled');
  assert.equal(jsonQr.productForm, 'Liquid');
  assert.equal(jsonQr.quantity, 500);
  assert.equal(jsonQr.unit, 'ml');
  assert.equal(jsonQr.batchNumber, 'AM-21');
  assert.equal(jsonQr.expiryDate, '2026-12-30');
});

test('parses key-value text QR payloads and standard product URLs', () => {
  const textQr = parseScannedCodePayload(
    'Product: Fresh Paneer\nBarcode: 8901425001234\nQty: 200 g\nBatch: PN-9\nEXP: 29/12/2026',
  );
  assert.equal(textQr.kind, 'text');
  assert.equal(textQr.productName, 'Fresh Paneer');
  assert.equal(textQr.lookupBarcode, '8901425001234');
  assert.equal(textQr.quantity, 200);
  assert.equal(textQr.unit, 'g');
  assert.equal(textQr.batchNumber, 'PN-9');
  assert.equal(textQr.expiryDate, '2026-12-29');

  const offUrl = parseScannedCodePayload('https://world.openfoodfacts.org/product/8901058851755/maggi');
  assert.equal(offUrl.kind, 'url');
  assert.equal(offUrl.lookupBarcode, '8901058851755');
});

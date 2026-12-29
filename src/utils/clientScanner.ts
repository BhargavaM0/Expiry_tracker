import { BarcodeFormat, BrowserMultiFormatReader } from '@zxing/browser';
import * as zxingLibrary from '@zxing/library';
import type { DecodeHintType as DecodeHintTypeEnum } from '@zxing/library';
import { createWorker } from 'tesseract.js';
import type { ProductCategory, ProductForm, StorageType } from '../types/expiryguard';

export interface DecodedScanResult {
  rawValue: string;
  format?: string;
  engine: 'native' | 'zxing';
}

export interface ParsedScannedPayload {
  rawValue: string;
  kind: 'barcode' | 'gs1_element' | 'gs1_digital_link' | 'json' | 'text' | 'url' | 'unknown';
  lookupBarcode: string | null;
  gtin?: string | null;
  productName?: string | null;
  category?: ProductCategory | null;
  storageType?: StorageType | null;
  productForm?: ProductForm | null;
  quantity?: number | null;
  unit?: string | null;
  batchNumber?: string | null;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  summary: string;
}

const DESIRED_NATIVE_FORMATS = [
  'qr_code',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'data_matrix',
] as const;

const VALID_CATEGORIES: ProductCategory[] = [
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

const VALID_STORAGE_TYPES: StorageType[] = [
  'Refrigerated / Chilled',
  'Frozen',
  'Pantry / Shelf-Stable',
  'Countertop',
  'Medicine Cabinet',
];

const VALID_PRODUCT_FORMS: ProductForm[] = [
  'Solid',
  'Liquid',
  'Semi-Solid',
  'Powder',
  'Gel / Cream',
];

let cachedZxingReader: BrowserMultiFormatReader | null = null;
let cachedNativeDetectorPromise: Promise<{
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string; format?: string }>>;
} | null> | null = null;

export function isNativeBarcodeDetectorSupported(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window;
}

export async function getSupportedBarcodeFormats(): Promise<string[]> {
  if (!isNativeBarcodeDetectorSupported()) return [];
  try {
    const DetectorCtor = (window as unknown as {
      BarcodeDetector?: { getSupportedFormats?: () => Promise<string[]> };
    }).BarcodeDetector;
    if (typeof DetectorCtor?.getSupportedFormats === 'function') {
      const supported = await DetectorCtor.getSupportedFormats();
      const filtered = DESIRED_NATIVE_FORMATS.filter((fmt) => supported.includes(fmt));
      return filtered.length > 0 ? filtered : supported;
    }
  } catch {
    // Ignore and fall back to default list
  }
  return [...DESIRED_NATIVE_FORMATS];
}

function getDecodeHintType(): typeof DecodeHintTypeEnum {
  const mod = zxingLibrary as unknown as {
    DecodeHintType?: typeof DecodeHintTypeEnum;
    default?: { DecodeHintType?: typeof DecodeHintTypeEnum };
  };
  return (mod.DecodeHintType ?? mod.default?.DecodeHintType) as typeof DecodeHintTypeEnum;
}

function getZxingReader(): BrowserMultiFormatReader {
  if (cachedZxingReader) return cachedZxingReader;
  const DecodeHintType = getDecodeHintType();
  const hints = new Map<DecodeHintTypeEnum, unknown>();
  hints.set(DecodeHintType.TRY_HARDER, true);
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.QR_CODE,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.DATA_MATRIX,
  ]);
  cachedZxingReader = new BrowserMultiFormatReader(hints);
  return cachedZxingReader;
}

async function getNativeDetector(): Promise<{
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string; format?: string }>>;
} | null> {
  if (!isNativeBarcodeDetectorSupported()) return null;
  if (cachedNativeDetectorPromise) return cachedNativeDetectorPromise;

  cachedNativeDetectorPromise = (async () => {
    try {
      const formats = await getSupportedBarcodeFormats();
      const DetectorCtor = (window as unknown as {
        BarcodeDetector: new (opts?: { formats?: string[] }) => {
          detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string; format?: string }>>;
        };
      }).BarcodeDetector;
      return formats.length > 0
        ? new DetectorCtor({ formats })
        : new DetectorCtor();
    } catch {
      try {
        const DetectorCtor = (window as unknown as {
          BarcodeDetector: new () => {
            detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string; format?: string }>>;
          };
        }).BarcodeDetector;
        return new DetectorCtor();
      } catch {
        return null;
      }
    }
  })();

  return cachedNativeDetectorPromise;
}

/**
 * Requests a mobile-friendly camera stream preferring the rear ('environment') camera,
 * gracefully falling back for devices that reject strict resolution constraints.
 */
export async function getCameraMediaStream(
  facingMode: 'environment' | 'user' = 'environment',
): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API is not available in this browser context.');
  }

  const attempts: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    },
    {
      video: { facingMode: { ideal: facingMode } },
      audio: false,
    },
    {
      video: true,
      audio: false,
    },
  ];

  let lastError: unknown;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
      // Do not retry if the user explicitly denied camera permission
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'SecurityError')
      ) {
        throw err;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not open camera');
}

/**
 * Downscales large phone/camera images so OCR & barcode decoding run fast without timing out.
 */
export async function resizeImageDataUrl(
  dataUrl: string,
  maxDimension = 1280,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (width <= maxDimension && height <= maxDimension) {
        resolve(dataUrl);
        return;
      }
      const scale = maxDimension / Math.max(width, height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function drawCroppedRegion(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  cropFraction: number,
  targetCanvas: HTMLCanvasElement,
): boolean {
  const cropW = Math.max(1, Math.round(srcWidth * cropFraction));
  const cropH = Math.max(1, Math.round(srcHeight * cropFraction));
  const sx = Math.round((srcWidth - cropW) / 2);
  const sy = Math.round((srcHeight - cropH) / 2);
  targetCanvas.width = cropW;
  targetCanvas.height = cropH;
  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, cropW, cropH);
  return true;
}

function decodeCanvasWithZxing(canvas: HTMLCanvasElement): DecodedScanResult | null {
  try {
    const reader = getZxingReader();
    const result = reader.decodeFromCanvas(canvas);
    const text = result.getText()?.trim();
    if (!text) return null;
    const formatEnum = result.getBarcodeFormat();
    const formatName =
      typeof formatEnum === 'number' ? BarcodeFormat[formatEnum] : undefined;
    return {
      rawValue: text,
      format: formatName?.toLowerCase(),
      engine: 'zxing',
    };
  } catch {
    return null;
  }
}

/**
 * Decodes QR codes and retail barcodes from a live HTMLVideoElement frame.
 * Uses native BarcodeDetector when available and always falls back to ZXing canvas decoding
 * (critical for iOS Safari, Firefox Mobile, and WebViews without BarcodeDetector).
 */
export async function decodeBarcodeFromVideoFrame(
  video: HTMLVideoElement,
  scratchCanvas?: HTMLCanvasElement | null,
): Promise<DecodedScanResult | null> {
  if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  // 1. Hardware-accelerated native detector (Android Chrome, Desktop Chromium)
  const detector = await getNativeDetector();
  if (detector) {
    try {
      const codes = await detector.detect(video);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        return {
          rawValue: String(codes[0].rawValue).trim(),
          format: codes[0].format,
          engine: 'native',
        };
      }
    } catch {
      // Fall through to ZXing canvas decode
    }
  }

  // 2. Cross-browser ZXing fallback via reusable canvas (Safari iOS, Firefox Mobile, etc.)
  const canvas = scratchCanvas ?? document.createElement('canvas');
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const targetW = Math.max(1, Math.round(video.videoWidth * scale));
  const targetH = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, targetW, targetH);

  const fullMatch = decodeCanvasWithZxing(canvas);
  if (fullMatch) return fullMatch;

  // Retry on a centered 70% crop to catch smaller QR codes or barcodes in portrait viewfinders
  const cropCanvas = document.createElement('canvas');
  if (drawCroppedRegion(video, video.videoWidth, video.videoHeight, 0.7, cropCanvas)) {
    const cropScale = Math.min(1, 720 / Math.max(cropCanvas.width, cropCanvas.height));
    if (cropScale < 1) {
      const resized = document.createElement('canvas');
      resized.width = Math.max(1, Math.round(cropCanvas.width * cropScale));
      resized.height = Math.max(1, Math.round(cropCanvas.height * cropScale));
      const rCtx = resized.getContext('2d', { willReadFrequently: true });
      if (rCtx) {
        rCtx.drawImage(cropCanvas, 0, 0, resized.width, resized.height);
        return decodeCanvasWithZxing(resized);
      }
    }
    return decodeCanvasWithZxing(cropCanvas);
  }

  return null;
}

/**
 * Decodes QR codes and barcodes from an image Data URL with format & engine metadata.
 */
export async function decodeScanResultFromImage(
  imageDataUrl: string,
): Promise<DecodedScanResult | null> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = imageDataUrl;

  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      await new Promise((resolve) => {
        if (img.complete) {
          resolve(undefined);
          return;
        }
        img.onload = resolve;
        img.onerror = resolve;
      });
    }
  } else {
    await new Promise((resolve) => {
      if (img.complete) {
        resolve(undefined);
        return;
      }
      img.onload = resolve;
      img.onerror = resolve;
    });
  }

  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return null;
  }

  // 1. Native BarcodeDetector (now including qr_code + data_matrix)
  const detector = await getNativeDetector();
  if (detector) {
    try {
      const codes = await detector.detect(img);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        return {
          rawValue: String(codes[0].rawValue).trim(),
          format: codes[0].format,
          engine: 'native',
        };
      }
    } catch {
      // Fall through to ZXing
    }
  }

  // 2. ZXing full-frame canvas decode
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx) {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const fullMatch = decodeCanvasWithZxing(canvas);
    if (fullMatch) return fullMatch;
  }

  // 3. ZXing centered crop fallback (helps when packaging photos have small codes)
  const cropCanvas = document.createElement('canvas');
  if (drawCroppedRegion(img, img.naturalWidth, img.naturalHeight, 0.7, cropCanvas)) {
    const cropMatch = decodeCanvasWithZxing(cropCanvas);
    if (cropMatch) return cropMatch;
  }

  // 4. Final ZXing image-element attempt
  try {
    const reader = getZxingReader();
    const result = await reader.decodeFromImageElement(img);
    const text = result.getText()?.trim();
    if (text) {
      const formatEnum = result.getBarcodeFormat();
      const formatName =
        typeof formatEnum === 'number' ? BarcodeFormat[formatEnum] : undefined;
      return {
        rawValue: text,
        format: formatName?.toLowerCase(),
        engine: 'zxing',
      };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Decodes barcodes or QR codes from an image Data URL using native BarcodeDetector first,
 * then falls back to @zxing/browser (works on Safari, Firefox, and Chrome).
 */
export async function decodeBarcodeFromImage(imageDataUrl: string): Promise<string | null> {
  const result = await decodeScanResultFromImage(imageDataUrl);
  return result?.rawValue || null;
}

/**
 * Converts a GS1 YYMMDD date string into YYYY-MM-DD.
 * Per GS1 spec, day "00" means the last calendar day of that month.
 */
function parseGs1Date(yymmdd: string): string | null {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = Number(yymmdd.slice(0, 2));
  const year = yy >= 80 ? 1900 + yy : 2000 + yy;
  const month = Number(yymmdd.slice(2, 4));
  const day = Number(yymmdd.slice(4, 6));
  if (month < 1 || month > 12) return null;
  if (day === 0) {
    const lastDay = new Date(year, month, 0).getDate();
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }
  if (day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Normalizes a barcode / GTIN for catalog lookup:
 * strips leading zeroes from GTIN-14 (e.g. 08901425001234 -> 8901425001234).
 */
export function normalizeBarcodeForLookup(code: string | null | undefined): string | null {
  if (!code) return null;
  const digits = code.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) {
    const trimmed = code.trim();
    return trimmed || null;
  }
  if (digits.length === 14 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  if (digits.length >= 8 && digits.length <= 14) {
    return digits;
  }
  return digits || null;
}

function matchCategory(raw: unknown): ProductCategory | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const target = raw.trim().toLowerCase();
  return VALID_CATEGORIES.find((c) => c.toLowerCase() === target) || null;
}

function matchStorageType(raw: unknown): StorageType | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const target = raw.trim().toLowerCase();
  return VALID_STORAGE_TYPES.find((s) => s.toLowerCase() === target) || null;
}

function matchProductForm(raw: unknown): ProductForm | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const target = raw.trim().toLowerCase();
  return VALID_PRODUCT_FORMS.find((f) => f.toLowerCase() === target) || null;
}

function parseFlexibleDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{6}$/.test(trimmed)) {
    return parseGs1Date(trimmed);
  }
  return parseExpiryDateFromOcrText(trimmed);
}

function parseQuantityAndUnit(rawQty: unknown, rawUnit?: unknown): {
  quantity: number | null;
  unit: string | null;
} {
  let quantity: number | null = null;
  let unit: string | null = typeof rawUnit === 'string' && rawUnit.trim() ? rawUnit.trim() : null;

  if (typeof rawQty === 'number' && Number.isFinite(rawQty) && rawQty > 0) {
    quantity = rawQty;
  } else if (typeof rawQty === 'string' && rawQty.trim()) {
    const match = rawQty.trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?$/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        quantity = parsed;
      }
      if (!unit && match[2]) {
        unit = match[2];
      }
    }
  }

  return { quantity, unit };
}

function parseGs1ElementString(input: string): {
  gtin: string | null;
  expiryDate: string | null;
  manufacturingDate: string | null;
  batchNumber: string | null;
} {
  // Strip optional GS1 symbology identifier prefix (]C1, ]d2, ]Q3, ]e0)
  const stripped = input.replace(/^\][A-Za-z0-9]{2}/, '').trim();
  let gtin: string | null = null;
  let expiryDate: string | null = null;
  let manufacturingDate: string | null = null;
  let batchNumber: string | null = null;

  // Format A: Parenthesized AI syntax, e.g. (01)08901425001234(17)261224(10)BATCH42
  if (/\(\d{2,4}\)/.test(stripped)) {
    const aiPattern = /\((\d{2,4})\)([^(\x1d]+)/g;
    let match: RegExpExecArray | null;
    while ((match = aiPattern.exec(stripped)) !== null) {
      const ai = match[1];
      const val = match[2].trim();
      if (ai === '01' && /^\d{8,14}$/.test(val)) gtin = val;
      if (ai === '17') expiryDate = parseGs1Date(val.slice(0, 6)) ?? expiryDate;
      if (ai === '11') manufacturingDate = parseGs1Date(val.slice(0, 6)) ?? manufacturingDate;
      if (ai === '10' && val) batchNumber = val;
    }
    return { gtin, expiryDate, manufacturingDate, batchNumber };
  }

  // Format B: Raw concatenated GS1 element string (with optional \x1d FNC1 separators)
  let pos = 0;
  const maxLen = stripped.length;
  let sawKnownAi = false;

  while (pos < maxLen) {
    if (stripped[pos] === '\x1d') {
      pos++;
      continue;
    }
    const ai2 = stripped.slice(pos, pos + 2);
    if (ai2 === '01' && /^\d{14}/.test(stripped.slice(pos + 2))) {
      gtin = stripped.slice(pos + 2, pos + 16);
      pos += 16;
      sawKnownAi = true;
      continue;
    }
    if (ai2 === '17' && /^\d{6}/.test(stripped.slice(pos + 2))) {
      const parsed = parseGs1Date(stripped.slice(pos + 2, pos + 8));
      if (parsed) expiryDate = parsed;
      pos += 8;
      sawKnownAi = true;
      continue;
    }
    if (ai2 === '11' && /^\d{6}/.test(stripped.slice(pos + 2))) {
      const parsed = parseGs1Date(stripped.slice(pos + 2, pos + 8));
      if (parsed) manufacturingDate = parsed;
      pos += 8;
      sawKnownAi = true;
      continue;
    }
    if (ai2 === '10' && sawKnownAi) {
      const nextGs = stripped.indexOf('\x1d', pos + 2);
      const end = nextGs === -1 ? maxLen : nextGs;
      const val = stripped.slice(pos + 2, end).trim();
      if (val) batchNumber = val.slice(0, 20);
      pos = end + 1;
      continue;
    }
    // If we didn't start cleanly with a known GS1 AI, bail to regex fallback
    if (!sawKnownAi) break;
    // Unknown trailing data after known AI — advance to next FNC1 separator if present
    const nextGs = stripped.indexOf('\x1d', pos);
    if (nextGs === -1) break;
    pos = nextGs + 1;
  }

  return { gtin, expiryDate, manufacturingDate, batchNumber };
}

/**
 * Parses QR codes, GS1 digital links, GS1 element strings, JSON payloads,
 * plain-text product labels, URLs, and raw retail barcodes into structured fields.
 */
export function parseScannedCodePayload(rawValue: string): ParsedScannedPayload {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return {
      rawValue,
      kind: 'unknown',
      lookupBarcode: null,
      summary: 'Empty scan payload.',
    };
  }

  // 1. JSON QR payload
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        const rawCode =
          obj.barcode ?? obj.gtin ?? obj.ean ?? obj.upc ?? obj.code ?? obj.sku;
        const gtin =
          typeof rawCode === 'string' || typeof rawCode === 'number'
            ? String(rawCode).trim()
            : null;
        const lookupBarcode = normalizeBarcodeForLookup(gtin);
        const rawName =
          obj.productName ?? obj.name ?? obj.product ?? obj.title;
        const productName =
          typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null;
        const { quantity, unit } = parseQuantityAndUnit(
          obj.quantity ?? obj.qty ?? obj.netQty ?? obj.netWeight,
          obj.unit,
        );
        const rawBatch = obj.batchNumber ?? obj.batch ?? obj.lot ?? obj.lotNumber;
        const batchNumber =
          typeof rawBatch === 'string' && rawBatch.trim() ? rawBatch.trim() : null;
        const expiryDate = parseFlexibleDate(
          obj.expiryDate ?? obj.expiry ?? obj.exp ?? obj.bestBefore ?? obj.useBy,
        );
        const manufacturingDate = parseFlexibleDate(
          obj.manufacturingDate ?? obj.mfgDate ?? obj.mfg,
        );
        const category = matchCategory(obj.category);
        const storageType = matchStorageType(obj.storageType ?? obj.storage);
        const productForm = matchProductForm(obj.productForm ?? obj.form);

        return {
          rawValue: trimmed,
          kind: 'json',
          lookupBarcode,
          gtin,
          productName,
          category,
          storageType,
          productForm,
          quantity,
          unit,
          batchNumber,
          manufacturingDate,
          expiryDate,
          summary: productName
            ? `QR JSON decoded: ${productName}${expiryDate ? ` (Exp: ${expiryDate})` : ''}.`
            : lookupBarcode
              ? `QR JSON decoded barcode ${lookupBarcode}${expiryDate ? ` (Exp: ${expiryDate})` : ''}.`
              : 'QR JSON payload decoded. Verify details below.',
        };
      }
    } catch {
      // Fall through to text/URL parsers
    }
  }

  // 2. Pure numeric retail barcode (EAN-8, UPC-A, EAN-13, GTIN-14)
  if (/^\d{8,14}$/.test(trimmed)) {
    const normalized = normalizeBarcodeForLookup(trimmed);
    return {
      rawValue: trimmed,
      kind: 'barcode',
      lookupBarcode: normalized,
      gtin: trimmed.length === 14 ? trimmed : null,
      summary: `Retail barcode detected: ${normalized}.`,
    };
  }

  // 3. URL / GS1 Digital Link
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const pathSegments = url.pathname.split('/').filter(Boolean);
      let gtin: string | null = null;
      let batchNumber: string | null = null;
      let expiryDate: string | null = null;
      let manufacturingDate: string | null = null;
      let isGs1Link = false;

      // GS1 Digital Link path pairs: /01/<gtin>/10/<lot>/17/<exp>
      for (let i = 0; i < pathSegments.length - 1; i++) {
        const key = pathSegments[i];
        const val = decodeURIComponent(pathSegments[i + 1] || '').trim();
        if (key === '01' && /^\d{8,14}$/.test(val)) {
          gtin = val;
          isGs1Link = true;
        } else if (key === '10' && val && isGs1Link) {
          batchNumber = val;
        } else if (key === '17' && /^\d{6}$/.test(val)) {
          expiryDate = parseGs1Date(val) ?? expiryDate;
          isGs1Link = true;
        } else if (key === '11' && /^\d{6}$/.test(val)) {
          manufacturingDate = parseGs1Date(val) ?? manufacturingDate;
          isGs1Link = true;
        }
      }

      // Check query parameters for GS1 AIs and common product fields
      const sp = url.searchParams;
      if (!gtin) {
        const qpGtin = sp.get('01') || sp.get('gtin') || sp.get('barcode') || sp.get('ean') || sp.get('upc');
        if (qpGtin && /^\d{8,14}$/.test(qpGtin.trim())) {
          gtin = qpGtin.trim();
          if (sp.has('01')) isGs1Link = true;
        }
      }
      if (!expiryDate) {
        const qpExp = sp.get('17') || sp.get('exp') || sp.get('expiry') || sp.get('expiryDate') || sp.get('bb');
        expiryDate = parseFlexibleDate(qpExp);
        if (sp.has('17') && expiryDate) isGs1Link = true;
      }
      if (!manufacturingDate) {
        const qpMfg = sp.get('11') || sp.get('mfg') || sp.get('mfgDate');
        manufacturingDate = parseFlexibleDate(qpMfg);
      }
      if (!batchNumber) {
        const qpBatch = sp.get('10') || sp.get('batch') || sp.get('lot');
        if (qpBatch?.trim()) batchNumber = qpBatch.trim();
      }
      const productName = sp.get('name') || sp.get('product') || sp.get('productName') || null;
      const { quantity, unit } = parseQuantityAndUnit(sp.get('qty') || sp.get('quantity'), sp.get('unit'));
      const category = matchCategory(sp.get('category'));
      const storageType = matchStorageType(sp.get('storage') || sp.get('storageType'));
      const productForm = matchProductForm(sp.get('form') || sp.get('productForm'));

      // Non-GS1 product URLs (e.g. Open Food Facts) often put barcode in path
      if (!gtin) {
        const pathDigits = url.pathname.match(/(?:^|\/)(\d{8,14})(?:\/|$)/);
        if (pathDigits) {
          gtin = pathDigits[1];
        }
      }

      const lookupBarcode = normalizeBarcodeForLookup(gtin);
      return {
        rawValue: trimmed,
        kind: isGs1Link ? 'gs1_digital_link' : 'url',
        lookupBarcode,
        gtin,
        productName: productName?.trim() || null,
        category,
        storageType,
        productForm,
        quantity,
        unit,
        batchNumber,
        manufacturingDate,
        expiryDate,
        summary: isGs1Link
          ? `GS1 Digital Link decoded${lookupBarcode ? ` (${lookupBarcode})` : ''}${expiryDate ? ` · Exp: ${expiryDate}` : ''}.`
          : lookupBarcode
            ? `QR URL contained barcode ${lookupBarcode}${expiryDate ? ` · Exp: ${expiryDate}` : ''}.`
            : 'QR URL scanned, but no product barcode was found inside it.',
      };
    } catch {
      // Fall through to element string / text parsing
    }
  }

  // 4. GS1 Element String (with parens, FNC1 \x1d, or raw 01...17...)
  const looksLikeGs1 =
    /\(01\)|\(17\)|\(10\)|\x1d|^\][A-Za-z0-9]{2}|^01\d{14}/.test(trimmed);
  if (looksLikeGs1) {
    const gs1 = parseGs1ElementString(trimmed);
    if (gs1.gtin || gs1.expiryDate || gs1.manufacturingDate || gs1.batchNumber) {
      const lookupBarcode = normalizeBarcodeForLookup(gs1.gtin);
      return {
        rawValue: trimmed,
        kind: 'gs1_element',
        lookupBarcode,
        gtin: gs1.gtin,
        expiryDate: gs1.expiryDate,
        manufacturingDate: gs1.manufacturingDate,
        batchNumber: gs1.batchNumber,
        summary: `GS1 code decoded${lookupBarcode ? ` (${lookupBarcode})` : ''}${gs1.expiryDate ? ` · Exp: ${gs1.expiryDate}` : ''}.`,
      };
    }
  }

  // 5. Key-value / plain-text QR payload
  const lines = trimmed.split(/\r?\n|;\s*/).map((l) => l.trim()).filter(Boolean);
  let productName: string | null = null;
  let gtin: string | null = null;
  let expiryDate: string | null = null;
  let manufacturingDate: string | null = null;
  let batchNumber: string | null = null;
  let quantity: number | null = null;
  let unit: string | null = null;
  let category: ProductCategory | null = null;
  let storageType: StorageType | null = null;
  let productForm: ProductForm | null = null;
  let matchedKv = false;

  for (const line of lines) {
    const kv = line.match(/^([a-zA-Z\s_-]+)[:=]\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1].trim().toLowerCase();
    const val = kv[2].trim();
    if (!val) continue;

    if (/^(product|product\s*name|name|item|title)$/.test(key)) {
      productName = val;
      matchedKv = true;
    } else if (/^(barcode|gtin|ean|upc|code|sku)$/.test(key)) {
      gtin = val;
      matchedKv = true;
    } else if (/^(exp|expiry|expiry\s*date|best\s*before|use\s*by|bb)$/.test(key)) {
      expiryDate = parseFlexibleDate(val) ?? expiryDate;
      matchedKv = true;
    } else if (/^(mfg|mfg\s*date|manufacturing\s*date)$/.test(key)) {
      manufacturingDate = parseFlexibleDate(val) ?? manufacturingDate;
      matchedKv = true;
    } else if (/^(batch|batch\s*no|batch\s*number|lot|lot\s*no)$/.test(key)) {
      batchNumber = val;
      matchedKv = true;
    } else if (/^(qty|quantity|net\s*qty|net\s*weight|size|weight|volume)$/.test(key)) {
      const parsedQty = parseQuantityAndUnit(val);
      if (parsedQty.quantity !== null) quantity = parsedQty.quantity;
      if (parsedQty.unit !== null) unit = parsedQty.unit;
      matchedKv = true;
    } else if (/^unit$/.test(key)) {
      unit = val;
      matchedKv = true;
    } else if (/^category$/.test(key)) {
      category = matchCategory(val) ?? category;
      matchedKv = true;
    } else if (/^(storage|storage\s*type|storage\s*condition)$/.test(key)) {
      storageType = matchStorageType(val) ?? storageType;
      matchedKv = true;
    } else if (/^(form|product\s*form)$/.test(key)) {
      productForm = matchProductForm(val) ?? productForm;
      matchedKv = true;
    }
  }

  // Fallback extraction for embedded barcode or expiry date inside arbitrary QR text
  if (!gtin) {
    const embeddedBarcode = trimmed.match(/\b(\d{8,14})\b/);
    if (embeddedBarcode) {
      gtin = embeddedBarcode[1];
    }
  }
  if (!expiryDate) {
    expiryDate = parseExpiryDateFromOcrText(trimmed);
  }

  const lookupBarcode = normalizeBarcodeForLookup(gtin);
  if (matchedKv || productName || expiryDate || (lookupBarcode && lookupBarcode !== trimmed)) {
    return {
      rawValue: trimmed,
      kind: 'text',
      lookupBarcode,
      gtin,
      productName,
      category,
      storageType,
      productForm,
      quantity,
      unit,
      batchNumber,
      manufacturingDate,
      expiryDate,
      summary: productName
        ? `QR text decoded: ${productName}${expiryDate ? ` · Exp: ${expiryDate}` : ''}.`
        : lookupBarcode
          ? `QR text contained barcode ${lookupBarcode}${expiryDate ? ` · Exp: ${expiryDate}` : ''}.`
          : 'QR text decoded. Verify details below.',
    };
  }

  // 6. Alphanumeric Code 128 or unrecognized string
  return {
    rawValue: trimmed,
    kind: 'unknown',
    lookupBarcode: /^[a-zA-Z0-9()-]{4,64}$/.test(trimmed) ? trimmed : null,
    summary: `Scanned code: ${trimmed}.`,
  };
}

/**
 * Parses printed expiry dates (DD/MM/YYYY, YYYY-MM-DD, DD MMM YYYY, MM/YYYY) from OCR text.
 * Prefers dates near EXP / USE BY / BEST BEFORE keywords when multiple dates exist.
 */
export function parseExpiryDateFromOcrText(rawText: string): string | null {
  if (!rawText) return null;

  const normalized = rawText
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .toUpperCase();

  const months: Record<string, string> = {
    JAN: '01',
    FEB: '02',
    MAR: '03',
    APR: '04',
    MAY: '05',
    JUN: '06',
    JUL: '07',
    AUG: '08',
    SEP: '09',
    SEPT: '09',
    OCT: '10',
    NOV: '11',
    DEC: '12',
  };

  const toValidIso = (yearStr: string, monthStr: string, dayStr: string): string | null => {
    const y = yearStr.length === 2 ? Number(`20${yearStr}`) : Number(yearStr);
    const m = Number(monthStr);
    const d = Number(dayStr);
    if (y < 2020 || y > 2045 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };

  const lastDayOfMonthIso = (yearStr: string, monthStr: string): string | null => {
    const y = yearStr.length === 2 ? Number(`20${yearStr}`) : Number(yearStr);
    const m = Number(monthStr);
    if (y < 2020 || y > 2045 || m < 1 || m > 12) return null;
    const lastDay = new Date(y, m, 0).getDate();
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  };

  // Focus on text after EXP / USE BY / BEST BEFORE if present
  const keywordMatch = normalized.match(
    /(?:EXP(?:IRY)?|USE\s*BY|BEST\s*BEFORE|BB)[:.\s-]*([A-Z0-9\s/.-]{4,25})/,
  );
  const searchWindows = keywordMatch ? [keywordMatch[1], normalized] : [normalized];

  for (const segment of searchWindows) {
    // 1. YYYY-MM-DD or YYYY/MM/DD
    const isoMatch = segment.match(/\b(20\d{2})[/.-](\d{1,2})[/.-](\d{1,2})\b/);
    if (isoMatch) {
      const valid = toValidIso(isoMatch[1], isoMatch[2], isoMatch[3]);
      if (valid) return valid;
    }

    // 2. DD/MM/YYYY or DD-MM-YY
    const dmyMatch = segment.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2}|\d{2})\b/);
    if (dmyMatch) {
      const valid = toValidIso(dmyMatch[3], dmyMatch[2], dmyMatch[1]);
      if (valid) return valid;
    }

    // 3. DD MMM YYYY (e.g., 24 DEC 2026)
    const dMonYMatch = segment.match(
      /\b(\d{1,2})\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*[\s,/-]*(20\d{2}|\d{2})\b/,
    );
    if (dMonYMatch) {
      const mNum = months[dMonYMatch[2]];
      const valid = mNum ? toValidIso(dMonYMatch[3], mNum, dMonYMatch[1]) : null;
      if (valid) return valid;
    }

    // 4. MMM YYYY or MM/YYYY (defaults to last day of that month)
    const monYMatch = segment.match(
      /\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*[\s,/-]*(20\d{2}|\d{2})\b/,
    );
    if (monYMatch) {
      const mNum = months[monYMatch[1]];
      const valid = mNum ? lastDayOfMonthIso(monYMatch[2], mNum) : null;
      if (valid) return valid;
    }

    const myMatch = segment.match(/\b(0?[1-9]|1[0-2])[/.-](20\d{2}|\d{2})\b/);
    if (myMatch) {
      const valid = lastDayOfMonthIso(myMatch[2], myMatch[1]);
      if (valid) return valid;
    }
  }

  return null;
}

/**
 * Runs client-side Tesseract OCR on an image Data URL and extracts text + parsed expiry date.
 */
export async function runClientOcrExtraction(imageDataUrl: string): Promise<{
  rawText: string;
  expiryDate: string | null;
  confidence: number;
}> {
  const worker = await createWorker('eng');
  try {
    const result = await worker.recognize(imageDataUrl);
    const rawText = (result.data.text || '').trim();
    const confidence = Math.round(result.data.confidence || 0);
    const expiryDate = parseExpiryDateFromOcrText(rawText);
    return { rawText, expiryDate, confidence };
  } finally {
    await worker.terminate();
  }
}
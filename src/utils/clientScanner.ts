import { BrowserMultiFormatReader } from '@zxing/browser';
import { createWorker } from 'tesseract.js';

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

/**
 * Decodes barcodes from an image Data URL using native BarcodeDetector first,
 * then falls back to @zxing/browser (works on Safari, Firefox, and Chrome).
 */
export async function decodeBarcodeFromImage(imageDataUrl: string): Promise<string | null> {
  const img = new Image();
  img.src = imageDataUrl;
  await new Promise((resolve) => {
    img.onload = resolve;
    img.onerror = resolve;
  });

  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      // @ts-expect-error BarcodeDetector is experimental in Chromium
      const detector = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });
      const codes = await detector.detect(img);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        return String(codes[0].rawValue).trim();
      }
    } catch {
      // Fall through to ZXing
    }
  }

  try {
    const reader = new BrowserMultiFormatReader();
    const result = await reader.decodeFromImageElement(img);
    const text = result.getText()?.trim();
    return text || null;
  } catch {
    return null;
  }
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
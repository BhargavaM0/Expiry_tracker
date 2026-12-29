import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  ScanBarcode,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import type {
  ExpirySource,
  ProductCategory,
  ProductForm,
  StorageType,
  VerificationStatus,
} from '../types/expiryguard';
import {
  addDaysToLocalDate,
  lookupBarcode,
  mapOpenFoodFactsProduct,
  suggestCategoryFromName,
  toLocalDateString,
  type OpenFoodFactsPayload,
} from '../utils/expiryLogic';
import {
  decodeBarcodeFromVideoFrame,
  decodeScanResultFromImage,
  getCameraMediaStream,
  isNativeBarcodeDetectorSupported,
  parseScannedCodePayload,
  resizeImageDataUrl,
  runClientOcrExtraction,
} from '../utils/clientScanner';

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

const SAMPLE_BARCODE_CHIPS = [
  { label: 'Try Sample Milk Barcode', code: '8901425001234' },
  { label: 'Try Sample Medicine Barcode', code: '8901148250659' },
  { label: 'Try Sample Snack Barcode', code: '8901058851755' },
  { label: 'Parle-G Biscuits', code: '8901719110016' },
  { label: 'Amul Butter', code: '8901262010016' },
  { label: 'Colgate Toothpaste', code: '8901314010018' },
  { label: 'GS1-128 w/ Expiry', code: '010890142500123417261224' },
];

export const ScanProductPage: React.FC = () => {
  const { addProduct, navigate, pushToast } = useInventory();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const barcodeLookupAbortRef = useRef<AbortController | null>(null);
  const lockedCodeRef = useRef<string | null>(null);
  const decodedExpiryDuringCaptureRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [barcodeDetectorSupported, setBarcodeDetectorSupported] = useState(false);
  const [liveLockedBarcode, setLiveLockedBarcode] = useState<string | null>(null);
  const [liveScanFormat, setLiveScanFormat] = useState<string | null>(null);

  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [rawOcrText, setRawOcrText] = useState<string | null>(null);

  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeNote, setBarcodeNote] = useState<string | null>(null);
  const [barcodeMatchSource, setBarcodeMatchSource] = useState<'local' | 'openfoodfacts' | 'gs1' | 'qr' | null>(null);

  // Verification Form State (always requires explicit confirmation before saving)
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Dairy');
  const [storageType, setStorageType] = useState<StorageType>('Refrigerated / Chilled');
  const [productForm, setProductForm] = useState<ProductForm>('Liquid');
  const [barcode, setBarcode] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('L');
  const [purchaseDate, setPurchaseDate] = useState(() => toLocalDateString(new Date()));
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [noExpiryDate, setNoExpiryDate] = useState(false);
  const [expirySource, setExpirySource] = useState<ExpirySource>('Manual Entry');
  const [storageLocation, setStorageLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const unlockLiveScan = useCallback(() => {
    lockedCodeRef.current = null;
    setLiveLockedBarcode(null);
    setLiveScanFormat(null);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (modalVideoRef.current) {
      modalVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
    unlockLiveScan();
  }, [unlockLiveScan]);

  useEffect(() => {
    setBarcodeDetectorSupported(isNativeBarcodeDetectorSupported());
    if (!scratchCanvasRef.current && typeof document !== 'undefined') {
      scratchCanvasRef.current = document.createElement('canvas');
    }
    return () => {
      stopCamera();
      barcodeLookupAbortRef.current?.abort();
    };
  }, [stopCamera]);

  const applyBarcodeEntry = useCallback(
    (
      entry: {
        name: string;
        category: ProductCategory;
        storageType: StorageType;
        productForm: ProductForm;
        defaultQuantity: number;
        defaultUnit: string;
        note: string;
      },
      overrides?: {
        name?: string | null;
        category?: ProductCategory | null;
        storageType?: StorageType | null;
        productForm?: ProductForm | null;
        quantity?: number | null;
        unit?: string | null;
        note?: string | null;
      },
    ) => {
      setName(overrides?.name || entry.name);
      setCategory(overrides?.category || entry.category);
      setStorageType(overrides?.storageType || entry.storageType);
      setProductForm(overrides?.productForm || entry.productForm);
      setQuantity(String(overrides?.quantity ?? entry.defaultQuantity));
      setUnit(overrides?.unit || entry.defaultUnit);
      setBarcodeNote(overrides?.note || entry.note);
    },
    [],
  );

  const handleBarcodeCheck = useCallback(
    async (
      rawCode: string,
      options?: { fromModal?: boolean; showToastOnMatch?: boolean; format?: string },
    ): Promise<{ foundExpiry: boolean }> => {
      const cleaned = rawCode.trim();
      barcodeLookupAbortRef.current?.abort();

      if (!cleaned) {
        setBarcode('');
        setBarcodeLoading(false);
        setBarcodeNote(null);
        setBarcodeMatchSource(null);
        unlockLiveScan();
        return { foundExpiry: false };
      }

      const parsed = parseScannedCodePayload(cleaned);
      const isQrPayload =
        options?.format === 'qr_code' ||
        parsed.kind === 'json' ||
        parsed.kind === 'gs1_digital_link' ||
        parsed.kind === 'text' ||
        parsed.kind === 'url';

      // Display normalized barcode when extracted from QR/URL/JSON/GS1, otherwise show the raw input
      const displayCode = parsed.lookupBarcode || cleaned;
      setBarcode(displayCode);

      // Apply structured product details encoded directly inside QR codes immediately
      if (parsed.productName) {
        setName(parsed.productName);
        if (!parsed.category) {
          const suggested = suggestCategoryFromName(parsed.productName);
          setCategory(suggested.category);
          setStorageType(parsed.storageType || suggested.storageType);
          setProductForm(parsed.productForm || suggested.productForm);
          if (!parsed.unit) setUnit(suggested.unit);
        }
      }
      if (parsed.category) setCategory(parsed.category);
      if (parsed.storageType) setStorageType(parsed.storageType);
      if (parsed.productForm) setProductForm(parsed.productForm);
      if (parsed.quantity !== null && parsed.quantity !== undefined) {
        setQuantity(String(parsed.quantity));
      }
      if (parsed.unit) setUnit(parsed.unit);
      if (parsed.batchNumber) setBatchNumber(parsed.batchNumber);
      if (parsed.manufacturingDate) setManufacturingDate(parsed.manufacturingDate);

      let foundExpiry = false;
      if (parsed.expiryDate) {
        setExpiryDate(parsed.expiryDate);
        setNoExpiryDate(false);
        setExpirySource('GS1 Barcode');
        foundExpiry = true;
      }

      const lookupCandidate = parsed.lookupBarcode || cleaned;
      const res = lookupBarcode(lookupCandidate);

      if (res.gs1ExpiryDate && !parsed.expiryDate) {
        setExpiryDate(res.gs1ExpiryDate);
        setNoExpiryDate(false);
        setExpirySource('GS1 Barcode');
        foundExpiry = true;
      }

      const resolvedExpiry = parsed.expiryDate || res.gs1ExpiryDate || null;
      const qrOverrides = {
        name: parsed.productName,
        category: parsed.category,
        storageType: parsed.storageType,
        productForm: parsed.productForm,
        quantity: parsed.quantity,
        unit: parsed.unit,
      };

      const finishModalIfNeeded = () => {
        if (options?.fromModal) {
          setScannerModalOpen(false);
          stopCamera();
        }
      };

      if (res.found && res.entry) {
        setBarcodeLoading(false);
        const noteParts = [res.entry.name];
        if (parsed.kind === 'gs1_digital_link') {
          noteParts.push('matched via GS1 Digital Link');
        } else if (parsed.kind === 'gs1_element' || res.gs1ExpiryDate) {
          noteParts.push('matched + GS1 AI (17) decoded');
        } else if (isQrPayload) {
          noteParts.push('matched from QR code');
        } else {
          noteParts.push('matched local catalog');
        }
        if (resolvedExpiry) noteParts.push(`expiry date: ${resolvedExpiry}`);
        if (parsed.batchNumber) noteParts.push(`batch: ${parsed.batchNumber}`);

        applyBarcodeEntry(res.entry, {
          ...qrOverrides,
          note: `${noteParts.join(' · ')}. Please verify details before saving.`,
        });
        setBarcodeMatchSource(
          resolvedExpiry ? 'gs1' : isQrPayload ? 'qr' : 'local',
        );
        if (options?.showToastOnMatch) {
          pushToast(
            'success',
            resolvedExpiry
              ? `Identified ${parsed.productName || res.entry.name} (Exp: ${resolvedExpiry}).`
              : `Identified ${parsed.productName || res.entry.name}. Please confirm the expiry date.`,
          );
        }
        finishModalIfNeeded();
        return { foundExpiry };
      }

      // Query Open Food Facts via /api/barcode/:code for numeric retail barcodes (including those decoded from QR/GS1)
      if (/^\d{8,14}$/.test(lookupCandidate)) {
        const controller = new AbortController();
        barcodeLookupAbortRef.current = controller;
        setBarcodeLoading(true);
        setBarcodeMatchSource(resolvedExpiry ? 'gs1' : isQrPayload ? 'qr' : null);
        setBarcodeNote(
          resolvedExpiry
            ? `${parsed.summary} Searching Open Food Facts for product details...`
            : 'Searching Open Food Facts product catalog...',
        );

        try {
          const resp = await fetch(`/api/barcode/${encodeURIComponent(lookupCandidate)}`, {
            signal: controller.signal,
          });
          const json = (await resp.json().catch(() => ({}))) as {
            found?: boolean;
            product?: OpenFoodFactsPayload;
          };

          if (controller.signal.aborted) return { foundExpiry };

          if (json.found && json.product) {
            const mapped = mapOpenFoodFactsProduct(json.product);
            applyBarcodeEntry(mapped, {
              ...qrOverrides,
              note: resolvedExpiry
                ? `Matched "${mapped.name}" via Open Food Facts + decoded expiry date: ${resolvedExpiry}. Please confirm before saving.`
                : mapped.note,
            });
            setBarcodeMatchSource(resolvedExpiry ? 'gs1' : 'openfoodfacts');
            if (options?.showToastOnMatch) {
              pushToast(
                'success',
                resolvedExpiry
                  ? `Found "${mapped.name}" (Exp: ${resolvedExpiry}).`
                  : `Found "${mapped.name}" via Open Food Facts. Enter expiry date below.`,
              );
            }
            finishModalIfNeeded();
            return { foundExpiry };
          }

          if (resolvedExpiry || parsed.productName) {
            setBarcodeMatchSource(resolvedExpiry ? 'gs1' : 'qr');
            setBarcodeNote(
              `${parsed.summary} Not listed in Open Food Facts—please confirm remaining fields below.`,
            );
            if (options?.showToastOnMatch) {
              pushToast('success', parsed.summary);
            }
            finishModalIfNeeded();
          } else {
            setBarcodeMatchSource(null);
            setBarcodeNote(
              'Barcode not found in local catalog or Open Food Facts. Standard retail barcodes also omit expiry dates—please enter product details and expiry date below.',
            );
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return { foundExpiry };
          }
          if (resolvedExpiry || parsed.productName) {
            setBarcodeMatchSource(resolvedExpiry ? 'gs1' : 'qr');
            setBarcodeNote(
              `${parsed.summary} Open Food Facts is unreachable right now—confirm details below.`,
            );
            finishModalIfNeeded();
          } else {
            setBarcodeMatchSource(null);
            setBarcodeNote(
              'Could not reach Open Food Facts right now. Enter product details and expiry date manually below.',
            );
          }
        } finally {
          if (!controller.signal.aborted) {
            setBarcodeLoading(false);
          }
        }
        return { foundExpiry };
      }

      setBarcodeLoading(false);
      if (parsed.productName || resolvedExpiry || parsed.batchNumber) {
        setBarcodeMatchSource(resolvedExpiry ? 'gs1' : 'qr');
        setBarcodeNote(`${parsed.summary} Verify fields below before saving.`);
        if (options?.showToastOnMatch) {
          pushToast('success', parsed.summary);
        }
        finishModalIfNeeded();
      } else {
        setBarcodeMatchSource(null);
        setBarcodeNote(
          parsed.kind === 'url'
            ? 'QR code contains a web link without a product barcode or expiry date. Enter product details below.'
            : 'Scan a QR code, GS1-128 code, or 8–14 digit EAN/UPC retail barcode, tap a sample chip, or enter product details below.',
        );
      }
      return { foundExpiry };
    },
    [applyBarcodeEntry, pushToast, stopCamera, unlockLiveScan],
  );

  // Continuous live camera QR + barcode frame scanning loop (native BarcodeDetector + ZXing fallback)
  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    let timerId: number | undefined;
    const scanDelayMs = barcodeDetectorSupported ? 180 : 280;

    const scanNextFrame = async () => {
      if (cancelled) return;
      const targetVideo = scannerModalOpen ? modalVideoRef.current : videoRef.current;

      if (
        !lockedCodeRef.current &&
        targetVideo &&
        targetVideo.readyState >= 2 &&
        targetVideo.videoWidth > 0 &&
        targetVideo.videoHeight > 0
      ) {
        try {
          const decoded = await decodeBarcodeFromVideoFrame(
            targetVideo,
            scratchCanvasRef.current,
          );
          if (!cancelled && decoded?.rawValue && decoded.rawValue !== lockedCodeRef.current) {
            lockedCodeRef.current = decoded.rawValue;
            setLiveLockedBarcode(decoded.rawValue);
            setLiveScanFormat(decoded.format || null);
            void handleBarcodeCheck(decoded.rawValue, {
              fromModal: scannerModalOpen,
              showToastOnMatch: true,
              format: decoded.format,
            });
          }
        } catch {
          // Ignore single-frame decoding errors and keep scanning
        }
      }

      if (!cancelled) {
        timerId = window.setTimeout(scanNextFrame, scanDelayMs);
      }
    };

    timerId = window.setTimeout(scanNextFrame, 200);

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [barcodeDetectorSupported, cameraActive, handleBarcodeCheck, scannerModalOpen]);

  const attachStreamToActiveVideo = useCallback(
    (stream: MediaStream) => {
      const target = scannerModalOpen ? modalVideoRef.current : videoRef.current;
      if (target) {
        if (target.srcObject !== stream) {
          target.srcObject = stream;
        }
        target.play().catch(() => {});
      }
    },
    [scannerModalOpen],
  );

  const startCamera = async () => {
    setCameraError(null);
    unlockLiveScan();
    if (streamRef.current) {
      setCameraActive(true);
      attachStreamToActiveVideo(streamRef.current);
      return;
    }
    try {
      const stream = await getCameraMediaStream('environment');
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        attachStreamToActiveVideo(stream);
      }, 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Permission denied';
      setCameraError(
        `Could not open camera (${msg}). You can upload a QR/barcode/product image or use the sample barcode chips below.`,
      );
    }
  };

  useEffect(() => {
    if (!cameraActive || !streamRef.current) return;
    attachStreamToActiveVideo(streamRef.current);
  }, [attachStreamToActiveVideo, cameraActive, scannerModalOpen]);

  const runBrowserBarcodeDetector = async (imageDataUrl: string): Promise<boolean> => {
    const decoded = await decodeScanResultFromImage(imageDataUrl);
    if (decoded?.rawValue) {
      const result = await handleBarcodeCheck(decoded.rawValue, {
        showToastOnMatch: true,
        format: decoded.format,
      });
      return result.foundExpiry;
    }
    return false;
  };

  const processCapturedImage = async (
    rawDataUrl: string,
    mimeType: string,
    options?: {
      fileNameHint?: string;
      sampleFallback?: {
        name: string;
        category: ProductCategory;
        storageType: StorageType;
        productForm: ProductForm;
        quantity: string;
        unit: string;
        batchNumber: string;
        barcode: string;
        expiryDate: string;
        manufacturingDate: string;
      };
    },
  ) => {
    const dataUrl = await resizeImageDataUrl(rawDataUrl, 1280);
    setCapturedImage(dataUrl);
    setOcrError(null);
    setOcrConfidence(null);
    setRawOcrText(null);
    setOcrLoading(true);
    setScannerModalOpen(false);

    decodedExpiryDuringCaptureRef.current = await runBrowserBarcodeDetector(dataUrl);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8_000);

    const applyClientOrOfflineFallback = async (reason: string) => {
      try {
        const localOcr = await runClientOcrExtraction(dataUrl);
        if (localOcr.rawText) {
          setRawOcrText(localOcr.rawText);
          setOcrConfidence(localOcr.confidence);
        }
        if (localOcr.expiryDate) {
          setExpiryDate(localOcr.expiryDate);
          setNoExpiryDate(false);
          setExpirySource('OCR Extraction');
          setOcrError(
            localOcr.confidence >= 65
              ? null
              : `Client OCR extracted ${localOcr.expiryDate} with moderate confidence (${localOcr.confidence}%). Please verify before saving.`,
          );
          return;
        }
      } catch {
        // Ignore client OCR failure and fall through to manual/sample fallback
      }

      if (options?.sampleFallback) {
        const fb = options.sampleFallback;
        setName(fb.name);
        setCategory(fb.category);
        setStorageType(fb.storageType);
        setProductForm(fb.productForm);
        setQuantity(fb.quantity);
        setUnit(fb.unit);
        setBatchNumber(fb.batchNumber);
        setBarcode(fb.barcode);
        setManufacturingDate(fb.manufacturingDate);
        setExpiryDate(fb.expiryDate);
        setNoExpiryDate(false);
        setExpirySource('Manual Entry');
        setOcrError(
          `${reason} Visible fields from the sample label were pre-filled—please confirm or edit them below before saving.`,
        );
        return;
      }

      if (options?.fileNameHint && !name.trim()) {
        const cleanBase = options.fileNameHint
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim();
        if (cleanBase && cleanBase.length >= 2 && !/^(img|image|photo|dsc|pxl)\s*\d*$/i.test(cleanBase)) {
          setName(cleanBase.replace(/\b\w/g, (ch) => ch.toUpperCase()));
          const s = suggestCategoryFromName(cleanBase);
          setCategory(s.category);
          setStorageType(s.storageType);
          setProductForm(s.productForm);
          setUnit(s.unit);
        }
      }

      setOcrError(reason);
    };

    try {
      const resp = await fetch('/api/scan-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
        signal: controller.signal,
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.extracted) {
        await applyClientOrOfflineFallback(
          json.error ||
            'Could not automatically read an expiry date from this image. Please confirm or enter the expiry date manually below.',
        );
        return;
      }

      const ex = json.extracted;
      if (ex.productName) setName(ex.productName);
      if (ex.category && CATEGORIES.includes(ex.category)) setCategory(ex.category);
      if (ex.storageType && STORAGE_TYPES.includes(ex.storageType)) setStorageType(ex.storageType);
      if (ex.productForm && PRODUCT_FORMS.includes(ex.productForm)) setProductForm(ex.productForm);
      if (ex.quantity) setQuantity(String(ex.quantity));
      if (ex.unit) setUnit(ex.unit);
      if (ex.batchNumber) setBatchNumber(ex.batchNumber);
      if (ex.barcode) void handleBarcodeCheck(ex.barcode);
      if (ex.manufacturingDate) setManufacturingDate(ex.manufacturingDate);
      if (ex.expiryDate) {
        setExpiryDate(ex.expiryDate);
        setNoExpiryDate(false);
        setExpirySource('OCR Extraction');
      } else if (!decodedExpiryDuringCaptureRef.current) {
        setExpirySource('Manual Entry');
      }
      const conf = typeof ex.confidence === 'number' ? ex.confidence : null;
      if (conf !== null) setOcrConfidence(conf);
      if (ex.rawDetectedText) setRawOcrText(ex.rawDetectedText);

      if ((!ex.expiryDate && !decodedExpiryDuringCaptureRef.current) || (conf !== null && conf < 70)) {
        setOcrError(
          !ex.expiryDate && !decodedExpiryDuringCaptureRef.current
            ? 'OCR could not clearly read an expiry date on this image. Please select the expiry date manually below before saving.'
            : `OCR confidence is low (${conf}%). Please review and adjust the extracted fields and expiry date below before saving.`,
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        await applyClientOrOfflineFallback(
          'Server OCR timed out; tried local OCR. Please verify or enter the expiry date manually below.',
        );
      } else {
        await applyClientOrOfflineFallback(
          'Server OCR unavailable; tried local OCR. Please verify or enter the expiry date manually below.',
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setOcrLoading(false);
    }
  };

  const captureFromCamera = () => {
    const video = scannerModalOpen ? modalVideoRef.current : videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    void processCapturedImage(dataUrl, 'image/jpeg');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void processCapturedImage(reader.result, file.type || 'image/jpeg', {
          fileNameHint: file.name,
        });
      }
    };
    reader.onerror = () => {
      setOcrError('Could not read the selected image file. Please try another image or enter details manually.');
    };
    reader.readAsDataURL(file);
  };

  const loadDemoPackagePhoto = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const expDate = addDaysToLocalDate(new Date(), 3);
    const mfgDate = addDaysToLocalDate(new Date(), -2);

    ctx.fillStyle = '#F7F5EE';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#14452F';
    ctx.fillRect(60, 50, 840, 120);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('NANDINI FRESH SET CURD', 95, 125);

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#C8D3CB';
    ctx.lineWidth = 3;
    ctx.fillRect(60, 190, 840, 340);
    ctx.strokeRect(60, 190, 840, 340);

    ctx.fillStyle = '#18221D';
    ctx.font = 'bold 30px monospace';
    ctx.fillText('NET QTY: 400 g   KEEP REFRIGERATED', 100, 255);
    ctx.fillText(`MFG DATE: ${mfgDate}`, 100, 315);
    ctx.fillStyle = '#B91C1C';
    ctx.fillText(`USE BY / EXPIRY: ${expDate}`, 100, 375);
    ctx.fillStyle = '#18221D';
    ctx.fillText('BATCH NO: ND-408B', 100, 435);
    ctx.fillText('EAN: 8901425001234', 100, 495);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    void processCapturedImage(dataUrl, 'image/jpeg', {
      sampleFallback: {
        name: 'Nandini Fresh Set Curd',
        category: 'Dairy',
        storageType: 'Refrigerated / Chilled',
        productForm: 'Semi-Solid',
        quantity: '400',
        unit: 'g',
        batchNumber: 'ND-408B',
        barcode: '8901425001234',
        expiryDate: expDate,
        manufacturingDate: mfgDate,
      },
    });
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Product name is required.');
      return;
    }
    const qtyNum = Number(quantity);
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }
    if (!noExpiryDate && !expiryDate) {
      setFormError('Please enter an expiry date or check "Expiry date not printed / unrecorded".');
      return;
    }

    const verificationStatus: VerificationStatus = noExpiryDate ? 'Unrecorded' : 'Verified';

    const saved = addProduct({
      name: name.trim(),
      category,
      storageType,
      productForm,
      imageUrl: capturedImage || undefined,
      barcode: barcode.trim() || undefined,
      batchNumber: batchNumber.trim() || undefined,
      quantity: qtyNum,
      unit: unit.trim() || 'pcs',
      purchaseDate,
      manufacturingDate: manufacturingDate || undefined,
      expiryDate: noExpiryDate ? null : expiryDate,
      expiryDateSource: expirySource,
      ocrConfidence: ocrConfidence ?? undefined,
      verificationStatus,
      storageLocation: storageLocation.trim() || undefined,
    });

    navigate('details', saved.id);
  };

  return (
    <div className="space-y-6 saas-panel-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#13221B]">
            Scan Product
          </h1>
          <p className="text-sm text-[#47564D]">
            Identify products via live barcode scan or image upload, then extract or confirm the printed expiry date.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setScannerModalOpen(true)}
            className="saas-btn px-3.5 py-2 rounded-xl bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ScanBarcode className="w-4 h-4" aria-hidden="true" />
            <span>Open Scanner Modal</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('add')}
            className="saas-btn px-3.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-xs font-semibold text-[#18221D] hover:bg-[#F3F6F4] cursor-pointer"
          >
            Switch to Manual Entry
          </button>
        </div>
      </div>

      {/* Clear separation banner: Barcode ID vs Expiry Extraction */}
      <div className="bg-[#EEF3EF] border border-[#D4DDD6] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#18221D]">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-semibold text-[#14452F]">Two-Step Verification:</span>{' '}
            <span>
              <strong>Step A (Product ID)</strong> uses barcode lookup (Open Food Facts + Indian/household catalog) to fill the product name & category.{' '}
              <strong>Step B (Expiry Date)</strong> uses packaging OCR or the manual date picker—always confirm the printed expiry date before saving.
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Camera, Upload & Barcode */}
        <section className="lg:col-span-6 space-y-4">
          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#18221D]">
                1. Camera & Image Capture (OCR + Barcode)
              </h2>
              {capturedImage && (
                <button
                  type="button"
                  onClick={() => {
                    setCapturedImage(null);
                    setOcrError(null);
                    setOcrConfidence(null);
                    setRawOcrText(null);
                  }}
                  className="saas-btn text-xs font-semibold text-[#14452F] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retake Image</span>
                </button>
              )}
            </div>

            {/* Viewfinder / Preview */}
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#13221B] border border-[#DCE4DE] relative flex items-center justify-center">
              {cameraActive && !scannerModalOpen ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-6 border-2 border-dashed border-white/70 rounded-xl pointer-events-none" />
                  {liveLockedBarcode && (
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                      <div className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-mono font-semibold shadow truncate max-w-[70%]">
                        {liveScanFormat === 'qr_code' ? 'QR' : 'Detected'}: {liveLockedBarcode}
                      </div>
                      <button
                        type="button"
                        onClick={unlockLiveScan}
                        className="saas-btn px-2.5 py-1 rounded-lg bg-white text-[#14452F] text-xs font-semibold shadow inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Scan Again</span>
                      </button>
                    </div>
                  )}
                  <div className="absolute bottom-3 inset-x-3 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={captureFromCamera}
                      className="saas-btn px-4 py-2.5 rounded-xl bg-white text-[#14452F] font-semibold text-sm shadow-lg cursor-pointer"
                    >
                      Capture & Extract OCR
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="saas-btn px-4 py-2.5 rounded-xl bg-black/60 text-white text-sm cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </>
              ) : capturedImage ? (
                <img
                  src={capturedImage}
                  alt="Captured product packaging"
                  className="w-full h-full object-contain bg-[#F6F8F6]"
                />
              ) : (
                <div className="text-center p-6 text-white/85 space-y-3">
                  <Camera className="w-10 h-10 mx-auto opacity-80" aria-hidden="true" />
                  <div className="text-sm font-medium">
                    Point camera at QR code, barcode, or printed expiry date
                  </div>
                  <p className="text-xs text-white/65 max-w-xs mx-auto">
                    {barcodeDetectorSupported
                      ? 'Live QR & barcode scanner (Native + ZXing fallback) & OCR ready.'
                      : 'Live QR & barcode scanner (ZXing), Open Food Facts & OCR ready.'}
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{cameraError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row flex-wrap lg:flex-nowrap gap-2">
              <button
                type="button"
                onClick={startCamera}
                className="saas-btn flex-1 min-h-[42px] px-2.5 py-2 rounded-xl bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Open Camera</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="saas-btn flex-[1.3] min-h-[42px] px-2.5 py-2 rounded-xl border border-[#D4DDD6] bg-white text-[#18221D] text-xs font-semibold hover:bg-[#F3F6F4] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Upload Product Image</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
                aria-label="Upload product packaging image"
              />

              <button
                type="button"
                onClick={loadDemoPackagePhoto}
                className="saas-btn flex-1 min-h-[42px] px-2.5 py-2 rounded-xl border border-[#D4DDD6] bg-[#F9FBF9] text-[#14452F] text-xs font-semibold hover:bg-[#EEF3EF] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sample Package</span>
              </button>
            </div>

            {/* OCR Skeleton & Status Feedback */}
            {ocrLoading && (
              <div
                role="status"
                aria-label="Analyzing packaging image"
                className="p-4 rounded-xl bg-[#F6F8F6] border border-[#D4DDD6] space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[#14452F]">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Analyzing packaging image for product details & printed expiry date...</span>
                </div>
                <div className="space-y-2 animate-pulse" aria-hidden="true">
                  <div className="h-3 w-3/4 rounded bg-[#DCE4DE]" />
                  <div className="h-3 w-1/2 rounded bg-[#E4EBE6]" />
                </div>
              </div>
            )}

            {ocrConfidence !== null && ocrConfidence >= 65 && !ocrError && !ocrLoading && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                <div className="flex items-center justify-between font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>OCR Extraction Complete</span>
                  </span>
                  <span className="font-mono tabular-nums">Confidence: {ocrConfidence}%</span>
                </div>
                {rawOcrText && (
                  <p className="text-[11px] text-emerald-900/80 font-mono">
                    Detected: {rawOcrText}
                  </p>
                )}
              </div>
            )}

            {ocrError && !ocrLoading && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold">Manual Verification Needed</div>
                  <p className="mt-0.5">{ocrError}</p>
                </div>
              </div>
            )}
          </div>

          {/* Barcode Lookup Panel */}
          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#18221D] flex items-center gap-2">
                <Barcode className="w-4 h-4 text-[#14452F]" aria-hidden="true" />
                <span>2. Barcode & QR Identification</span>
              </h2>
              {barcodeMatchSource && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                  {barcodeMatchSource === 'openfoodfacts'
                    ? 'Open Food Facts'
                    : barcodeMatchSource === 'gs1'
                      ? 'GS1 / Expiry Decoded'
                      : barcodeMatchSource === 'qr'
                        ? 'QR Code Decoded'
                        : 'Local Catalog Match'}
                </span>
              )}
            </div>

            <p className="text-xs text-[#5C6B62]">
              Supports retail barcodes, QR codes (raw GTIN, GS1 Digital Link, JSON, or text labels), and Open Food Facts lookup. Confirm the expiry date separately on the right.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Manual Barcode / QR Code"
                value={barcode}
                onChange={(e) => void handleBarcodeCheck(e.target.value)}
                placeholder="Barcode, GS1-128, or QR payload (e.g. 8901425001234)..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono focus:outline-none focus:border-[#14452F]"
              />
              {barcode && (
                <button
                  type="button"
                  onClick={() => void handleBarcodeCheck('')}
                  className="saas-btn px-3 py-2 rounded-lg border border-[#D4DDD6] text-xs font-medium text-[#47564D] hover:bg-[#F3F6F4] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {SAMPLE_BARCODE_CHIPS.map((chip) => (
                <button
                  key={chip.code}
                  type="button"
                  onClick={() => void handleBarcodeCheck(chip.code, { showToastOnMatch: true })}
                  className="saas-btn px-2.5 py-1 rounded-lg border border-[#DCE4DE] bg-[#F6F8F6] hover:bg-[#EEF3EF] hover:border-[#14452F]/40 font-medium text-[#14452F] cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {barcodeLoading ? (
              <div
                role="status"
                aria-label="Looking up barcode"
                className="p-3 rounded-lg bg-[#F6F8F6] border border-[#E2E8E3] space-y-2"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-[#14452F]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Querying Open Food Facts & local catalog...</span>
                </div>
                <div className="h-2.5 w-2/3 rounded bg-[#DCE4DE] animate-pulse" aria-hidden="true" />
              </div>
            ) : (
              barcodeNote && (
                <div className="text-xs text-[#314038] bg-[#F6F8F6] border border-[#E2E8E3] rounded-lg p-2.5">
                  {barcodeNote}
                </div>
              )
            )}
          </div>
        </section>

        {/* Right: Mandatory Review & Confirmation Form */}
        <section className="lg:col-span-6 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EEF2EE]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#18221D]">
                3. Review & Confirm Before Saving
              </h2>
              <p className="text-xs text-[#5C6B62]">
                Verify product name, storage type, and expiry date before tracking begins.
              </p>
            </div>
            {name && (
              <button
                type="button"
                onClick={() => {
                  const s = suggestCategoryFromName(name);
                  setCategory(s.category);
                  setStorageType(s.storageType);
                  setProductForm(s.productForm);
                  setUnit(s.unit);
                  pushToast('info', `Suggested ${s.category} (${s.storageType}) from product name.`);
                }}
                className="saas-btn text-xs font-semibold text-[#14452F] hover:underline shrink-0 cursor-pointer"
              >
                Auto-Categorise
              </button>
            )}
          </div>

          {ocrLoading || barcodeLoading ? (
            <div className="mt-5 space-y-4 animate-pulse" aria-label="Preparing product details">
              <div className="space-y-1.5">
                <div className="h-3 w-28 rounded bg-[#DCE4DE]" />
                <div className="h-10 w-full rounded-lg bg-[#EEF2EE]" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="h-10 rounded-lg bg-[#EEF2EE]" />
                <div className="h-10 rounded-lg bg-[#EEF2EE]" />
                <div className="h-10 rounded-lg bg-[#EEF2EE]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="h-10 rounded-lg bg-[#EEF2EE]" />
                <div className="h-10 rounded-lg bg-[#EEF2EE]" />
              </div>
              <p className="text-xs text-[#5C6B62]">
                Extracting product information... you can edit all fields once ready.
              </p>
            </div>
          ) : (
            <form onSubmit={handleConfirmSave} className="mt-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="scan-name" className="block text-xs font-semibold text-[#18221D] mb-1">
                  Product Name *
                </label>
                <input
                  id="scan-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Nandini Milk, Maggi Noodles, Dolo 650"
                  className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm focus:outline-none focus:border-[#14452F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="scan-cat" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Category
                  </label>
                  <select
                    id="scan-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="scan-storage" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Storage Condition
                  </label>
                  <select
                    id="scan-storage"
                    value={storageType}
                    onChange={(e) => setStorageType(e.target.value as StorageType)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
                  >
                    {STORAGE_TYPES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="scan-form" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Product Form
                  </label>
                  <select
                    id="scan-form"
                    value={productForm}
                    onChange={(e) => setProductForm(e.target.value as ProductForm)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
                  >
                    {PRODUCT_FORMS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="scan-qty" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Quantity *
                  </label>
                  <input
                    id="scan-qty"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="scan-unit" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Unit
                  </label>
                  <input
                    id="scan-unit"
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="L, kg, g, Pack"
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="scan-batch" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Batch Number
                  </label>
                  <input
                    id="scan-batch"
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F9FBF9] border border-[#E2E8E3] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#14452F]">
                    Expiry Date Confirmation (Separate from Retail Barcode)
                  </span>
                  {!noExpiryDate && !expiryDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpiryDate(addDaysToLocalDate(new Date(), 7));
                        setExpirySource('Manual Entry');
                      }}
                      className="text-[11px] font-semibold text-[#14452F] underline cursor-pointer"
                    >
                      Quick Set +7 Days
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="scan-expiry" className="block text-xs font-semibold text-[#18221D] mb-1">
                      Expiry Date {!noExpiryDate && '*'}
                    </label>
                    <input
                      id="scan-expiry"
                      type="date"
                      disabled={noExpiryDate}
                      value={noExpiryDate ? '' : expiryDate}
                      onChange={(e) => {
                        setExpiryDate(e.target.value);
                        if (expirySource !== 'OCR Extraction' && expirySource !== 'GS1 Barcode') {
                          setExpirySource('Manual Entry');
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono bg-white disabled:bg-[#F3F6F4]"
                    />
                    <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-[#5C6B62]">
                      <input
                        type="checkbox"
                        checked={noExpiryDate}
                        onChange={(e) => setNoExpiryDate(e.target.checked)}
                      />
                      <span>Expiry date not printed / unrecorded</span>
                    </label>
                  </div>

                  <div>
                    <label htmlFor="scan-source" className="block text-xs font-semibold text-[#18221D] mb-1">
                      Expiry Date Source
                    </label>
                    <select
                      id="scan-source"
                      value={expirySource}
                      onChange={(e) => setExpirySource(e.target.value as ExpirySource)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm bg-white"
                    >
                      <option value="OCR Extraction">OCR Extraction</option>
                      <option value="GS1 Barcode">GS1 Barcode</option>
                      <option value="Manual Entry">Manual Entry</option>
                      <option value="Retailer POS">Retailer POS</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="scan-purchase" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Purchase Date
                  </label>
                  <input
                    id="scan-purchase"
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="scan-loc" className="block text-xs font-semibold text-[#18221D] mb-1">
                    Storage Location
                  </label>
                  <input
                    id="scan-loc"
                    type="text"
                    value={storageLocation}
                    onChange={(e) => setStorageLocation(e.target.value)}
                    placeholder="e.g., Top Fridge Shelf"
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#EEF2EE]">
                <button
                  type="button"
                  onClick={() => navigate('inventory')}
                  className="saas-btn px-4 py-2.5 rounded-xl border border-[#D4DDD6] text-sm font-medium text-[#47564D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="saas-btn px-5 py-2.5 rounded-xl bg-[#14452F] text-white text-sm font-semibold hover:bg-[#0F3524] cursor-pointer"
                >
                  Confirm & Save Product
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Focused Scanner Modal (Camera + Upload + Manual Barcode + Sample Chips) */}
      {scannerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scanner-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="saas-modal-enter bg-white rounded-2xl border border-[#DCE4DE] max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EEF2EE]">
              <div>
                <h3 id="scanner-modal-title" className="font-display text-lg font-bold text-[#13221B]">
                  QR, Barcode & Product Scanner
                </h3>
                <p className="text-xs text-[#5C6B62]">
                  Use live camera scan (QR + retail barcodes), upload a photo, or test with one-click sample chips.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScannerModalOpen(false);
                  stopCamera();
                }}
                aria-label="Close scanner modal"
                className="saas-btn min-h-[36px] min-w-[36px] rounded-lg border border-[#DCE4DE] flex items-center justify-center text-[#5C6B62] hover:text-[#18221D] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="aspect-[4/3] sm:aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#13221B] border border-[#DCE4DE] relative flex items-center justify-center">
              {cameraActive ? (
                <>
                  <video
                    ref={modalVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-10 inset-y-6 border-2 border-dashed border-emerald-300/80 rounded-xl pointer-events-none" />
                  {liveLockedBarcode && (
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                      <div className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-mono font-semibold shadow truncate max-w-[70%]">
                        {liveScanFormat === 'qr_code' ? 'QR' : 'Detected'}: {liveLockedBarcode}
                      </div>
                      <button
                        type="button"
                        onClick={unlockLiveScan}
                        className="saas-btn px-2.5 py-1 rounded-lg bg-white text-[#14452F] text-xs font-semibold shadow inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Scan Again</span>
                      </button>
                    </div>
                  )}
                  <div className="absolute bottom-3 inset-x-3 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={captureFromCamera}
                      className="saas-btn px-4 py-2 rounded-xl bg-white text-[#14452F] text-xs font-semibold shadow cursor-pointer"
                    >
                      Capture Frame
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="saas-btn px-4 py-2 rounded-xl bg-black/60 text-white text-xs cursor-pointer"
                    >
                      Stop Camera
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center p-5 text-white/85 space-y-2">
                  <ScanBarcode className="w-9 h-9 mx-auto text-emerald-300" aria-hidden="true" />
                  <div className="text-sm font-medium">
                    Camera Ready for QR, Barcode & Label Scan
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="saas-btn px-3.5 py-2 rounded-lg bg-white text-[#14452F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start Live Camera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="saas-btn px-3.5 py-2 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload Barcode / Product Image</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {cameraError}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="modal-manual-barcode" className="block text-xs font-semibold text-[#18221D]">
                Manual Barcode / Test Barcode
              </label>
              <div className="flex gap-2">
                <input
                  id="modal-manual-barcode"
                  type="text"
                  value={barcode}
                  onChange={(e) => void handleBarcodeCheck(e.target.value)}
                  placeholder="Type or scan EAN-13 barcode (e.g., 8901425001234)"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#D4DDD6] text-sm font-mono focus:outline-none focus:border-[#14452F]"
                />
                <button
                  type="button"
                  onClick={() => void handleBarcodeCheck(barcode, { fromModal: true, showToastOnMatch: true })}
                  className="saas-btn px-4 py-2 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#0F3524] cursor-pointer"
                >
                  Lookup
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6B62]">
                One-Click Sample Barcodes
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_BARCODE_CHIPS.slice(0, 4).map((chip) => (
                  <button
                    key={chip.code}
                    type="button"
                    onClick={() =>
                      void handleBarcodeCheck(chip.code, { fromModal: true, showToastOnMatch: true })
                    }
                    className="saas-btn px-2.5 py-1.5 rounded-lg border border-[#DCE4DE] bg-[#F6F8F6] hover:bg-[#EEF3EF] text-xs font-medium text-[#14452F] cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
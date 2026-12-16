import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

class UpstreamTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamTimeoutError';
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new UpstreamTimeoutError(timeoutMessage)), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    const ai = getGeminiClient();
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(ai),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/barcode/:code', async (req, res) => {
    const cleanCode = String(req.params.code || '').replace(/[^a-zA-Z0-9()-]/g, '').slice(0, 64);
    if (!cleanCode || cleanCode.length < 4) {
      res.status(400).json({ found: false, error: 'Invalid barcode format.' });
      return;
    }

    try {
      const upstreamUrl = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json?fields=product_name,brands,categories_tags,quantity,serving_size,image_front_small_url`;
      const response = await withTimeout(
        fetch(upstreamUrl, {
          headers: {
            'User-Agent': 'ExpiryTrackerApp/1.0 (https://expirytracker.app)',
            Accept: 'application/json',
          },
        }),
        3500,
        'Open Food Facts lookup timed out.',
      );

      if (!response.ok) {
        res.json({ found: false, source: 'openfoodfacts' });
        return;
      }

      const data = (await response.json()) as {
        status?: number;
        product?: {
          product_name?: string;
          brands?: string;
          categories_tags?: string[];
          quantity?: string;
          image_front_small_url?: string;
        };
      };

      if (data.status !== 1 || !data.product?.product_name) {
        res.json({ found: false, source: 'openfoodfacts' });
        return;
      }

      res.json({
        found: true,
        source: 'openfoodfacts',
        product: {
          barcode: cleanCode,
          productName: data.product.product_name,
          brands: data.product.brands || '',
          categoriesTags: Array.isArray(data.product.categories_tags) ? data.product.categories_tags : [],
          quantityText: data.product.quantity || '',
          imageUrl: data.product.image_front_small_url || undefined,
        },
      });
    } catch {
      res.json({ found: false, source: 'openfoodfacts' });
    }
  });

  app.post('/api/scan-image', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'OCR image analysis service is not configured (GEMINI_API_KEY missing). You can still use barcode lookup or enter the expiry date manually.',
        code: 'GEMINI_UNAVAILABLE',
      });
      return;
    }

    const { imageBase64, mimeType } = req.body as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Missing image payload for OCR analysis.' });
      return;
    }

    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
    const safeMime = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          generation_config: { thinking_level: 'low' },
          system_instruction:
            'You are an OCR and product-packaging extraction assistant for EXPIRY TRACKER. Carefully inspect the product packaging image. Extract only text and dates that are visibly printed on the packaging. NEVER guess or fabricate an expiry date if it is not clearly visible—return null for expiryDate and lower confidence instead. Return dates strictly in YYYY-MM-DD format when readable.',
          input: [
            {
              type: 'image',
              mime_type: safeMime,
              data: cleanBase64,
            },
            {
              type: 'text',
              text: 'Extract product name, category, storageType, productForm, expiryDate (YYYY-MM-DD or null), manufacturingDate (YYYY-MM-DD or null), batchNumber (or null), barcode (or null), quantity, unit, confidence (0-100), and rawDetectedText.',
            },
          ],
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                productName: { type: 'string' },
                category: {
                  type: 'string',
                  enum: [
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
                  ],
                },
                storageType: {
                  type: 'string',
                  enum: [
                    'Refrigerated / Chilled',
                    'Frozen',
                    'Pantry / Shelf-Stable',
                    'Countertop',
                    'Medicine Cabinet',
                  ],
                },
                productForm: {
                  type: 'string',
                  enum: ['Solid', 'Liquid', 'Semi-Solid', 'Powder', 'Gel / Cream'],
                },
                expiryDate: { type: ['string', 'null'] },
                manufacturingDate: { type: ['string', 'null'] },
                batchNumber: { type: ['string', 'null'] },
                barcode: { type: ['string', 'null'] },
                quantity: { type: 'number' },
                unit: { type: 'string' },
                confidence: { type: 'number' },
                rawDetectedText: { type: 'string' },
              },
              required: ['productName', 'category', 'storageType', 'productForm', 'confidence', 'rawDetectedText'],
            },
          },
        }),
        10_000,
        'OCR service timed out. Please verify or enter the expiry date manually.',
      );

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'OCR returned an empty response. Please retake photo or enter details manually.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({ ok: true, extracted: parsed });
    } catch (err) {
      if (err instanceof UpstreamTimeoutError) {
        res.status(504).json({
          error: err.message,
          code: 'OCR_TIMEOUT',
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'OCR analysis failed';
      res.status(500).json({
        error: `OCR extraction error: ${message}`,
        code: 'OCR_FAILED',
      });
    }
  });

  app.post('/api/ai-insights', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI recommendations unavailable without GEMINI_API_KEY. Showing deterministic inventory insights.',
        code: 'GEMINI_UNAVAILABLE',
      });
      return;
    }

    const { inventorySummary } = req.body as { inventorySummary?: unknown };
    if (!inventorySummary) {
      res.status(400).json({ error: 'Missing inventory summary.' });
      return;
    }

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          generation_config: { thinking_level: 'low' },
          system_instruction:
            'You are an inventory planning assistant for EXPIRY TRACKER. Provide practical meal/consumption sequencing and storage tips based on the user inventory list. NEVER claim to assess food or medicine safety, NEVER override manufacturer expiry dates, and never diagnose medical issues. Keep advice concise and actionable.',
          input: `Here is the current inventory summary (JSON): ${JSON.stringify(inventorySummary)}. Provide 3 practical consumption & storage recommendations.`,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                recommendations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      action: { type: 'string' },
                      targetItems: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['title', 'action', 'targetItems'],
                  },
                },
              },
              required: ['recommendations'],
            },
          },
        }),
        10_000,
        'AI insights request timed out. Deterministic inventory insights remain active.',
      );

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'AI insights returned empty output.' });
        return;
      }
      res.json({ ok: true, ...JSON.parse(raw) });
    } catch (err) {
      if (err instanceof UpstreamTimeoutError) {
        res.status(504).json({
          error: err.message,
          code: 'AI_TIMEOUT',
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to generate AI insights';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/pos/checkout', (req, res) => {
    const { retailerName, items } = req.body as {
      retailerName?: string;
      items?: Array<{
        name: string;
        barcode?: string;
        batchNumber?: string;
        expiryDate?: string;
        quantity: number;
        unit: string;
      }>;
    };

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'At least one POS line item is required.' });
      return;
    }

    res.json({
      simulated: true,
      posTransactionId: `POS-SIM-${Date.now().toString(36).toUpperCase()}`,
      retailerName: retailerName || 'FreshMart Supermarket (Simulated)',
      transferredAt: new Date().toISOString(),
      itemCount: items.length,
      items,
      disclaimer:
        'Simulated POS API payload for EXPIRY TRACKER prototype demonstration. No live supermarket connection.',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EXPIRY TRACKER server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  getRecentCacheSnapshots,
  getRecentGarageRenders,
  getRecentStrategyQueries,
  getUserPreferences,
  recordCacheSnapshot,
  saveGarageRender,
  saveStrategyQuery,
  upsertUserPreferences,
} from './src/db/repository.ts';
import {
  DEFAULT_TARGET_URL,
  extractAssetsFromHtmlAndBundle,
  isValidAspectRatio,
  isValidImageSize,
  isValidTargetUrl,
  type ManifestAsset,
} from './src/utils/preloader.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '2mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Cache discovered target manifests briefly to save bandwidth
let manifestCache: {
  url: string;
  assets: ManifestAsset[];
  expiresAt: number;
} | null = null;

async function resolveOptionalUser(req: Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return await getOrCreateUser(
      decoded.uid,
      decoded.email ?? '',
      decoded.name ?? null
    );
  } catch {
    return null;
  }
}

app.get('/api/preload/manifest', async (req: Request, res: Response) => {
  const rawUrl =
    typeof req.query.url === 'string' && req.query.url.trim()
      ? req.query.url.trim()
      : DEFAULT_TARGET_URL;

  if (!isValidTargetUrl(rawUrl)) {
    res.status(400).json({ error: 'Target URL is not in the allowed game origin.' });
    return;
  }

  if (
    manifestCache &&
    manifestCache.url === rawUrl &&
    Date.now() < manifestCache.expiresAt
  ) {
    res.json({
      url: rawUrl,
      assets: manifestCache.assets,
      cached: true,
    });
    return;
  }

  try {
    const htmlRes = await fetch(rawUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'text/html' },
    });
    if (!htmlRes.ok) {
      res.status(502).json({ error: `Unable to inspect target site (HTTP ${htmlRes.status}).` });
      return;
    }
    const htmlText = await htmlRes.text();
    const initial = extractAssetsFromHtmlAndBundle(rawUrl, htmlText);
    const mainScript = initial.find((a) => a.kind === 'script');
    let jsText = '';

    if (mainScript && isValidTargetUrl(mainScript.url)) {
      try {
        const jsRes = await fetch(mainScript.url, {
          signal: AbortSignal.timeout(8000),
        });
        if (jsRes.ok) {
          jsText = await jsRes.text();
        }
      } catch {
        // Proceed with HTML-only assets if script inspection times out
      }
    }

    const assets = extractAssetsFromHtmlAndBundle(rawUrl, htmlText, jsText);
    manifestCache = {
      url: rawUrl,
      assets,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };
    res.json({ url: rawUrl, assets, cached: false });
  } catch (error) {
    console.error('Manifest discovery failed:', error);
    res.json({
      url: rawUrl,
      assets: [
        {
          url: rawUrl,
          kind: 'document',
          priority: 0,
          label: 'index.html',
        },
      ],
      cached: false,
    });
  }
});

app.get('/api/me/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const decoded = req.user!;
    const user = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? '',
      decoded.name ?? null
    );
    const [preferences, snapshots, queries, renders] = await Promise.all([
      getUserPreferences(decoded.uid),
      getRecentCacheSnapshots(decoded.uid),
      getRecentStrategyQueries(decoded.uid),
      getRecentGarageRenders(decoded.uid),
    ]);
    res.json({
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
      },
      preferences: preferences ?? {
        targetUrl: DEFAULT_TARGET_URL,
        dataSaverMode: true,
        autoLockLandscape: true,
        ramPreloadEnabled: true,
        vramWarmupEnabled: true,
      },
      cacheSnapshots: snapshots,
      strategyQueries: queries,
      garageRenders: renders,
    });
  } catch (error) {
    console.error('Failed to load user state:', error);
    res.status(500).json({ error: 'Could not load your synced profile.' });
  }
});

app.put('/api/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    const targetUrl =
      typeof body.targetUrl === 'string' && isValidTargetUrl(body.targetUrl)
        ? body.targetUrl
        : DEFAULT_TARGET_URL;
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? null
    );
    const updated = await upsertUserPreferences(user.id, {
      targetUrl,
      dataSaverMode: Boolean(body.dataSaverMode),
      autoLockLandscape: Boolean(body.autoLockLandscape),
      ramPreloadEnabled: Boolean(body.ramPreloadEnabled),
      vramWarmupEnabled: Boolean(body.vramWarmupEnabled),
    });
    res.json({ preferences: updated });
  } catch (error) {
    console.error('Failed to save preferences:', error);
    res.status(500).json({ error: 'Could not save your preferences.' });
  }
});

app.post(
  '/api/cache-snapshots',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body ?? {};
      const clampInt = (v: unknown) => {
        const n = Number(v);
        if (!Number.isFinite(n) || n < 0) return 0;
        return Math.min(2_000_000_000, Math.round(n));
      };
      const targetUrl =
        typeof body.targetUrl === 'string' && isValidTargetUrl(body.targetUrl)
          ? body.targetUrl
          : DEFAULT_TARGET_URL;
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      const snapshot = await recordCacheSnapshot(user.id, {
        targetUrl,
        cachedAssetsCount: clampInt(body.cachedAssetsCount),
        cachedBytes: clampInt(body.cachedBytes),
        ramBytes: clampInt(body.ramBytes),
        vramTexturesWarmed: clampInt(body.vramTexturesWarmed),
        loadDurationMs: clampInt(body.loadDurationMs),
      });
      res.status(201).json({ snapshot });
    } catch (error) {
      console.error('Failed to record cache snapshot:', error);
      res.status(500).json({ error: 'Could not record preload history.' });
    }
  }
);

app.post('/api/ai/strategy', async (req: Request, res: Response) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 2000) {
      res.status(400).json({
        error: 'Enter a question between 1 and 2000 characters.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are the BTG Online performance engineer and driving strategist for Uga Hot Wheels (a 3D web driving game). Give thorough, crisp, well-structured answers covering mobile landscape ergonomics, WebGL performance, asset preloading, RAM/VRAM memory budgeting, data-saving cache strategies, and racing line/driving technique.',
      generation_config: {
        thinking_level: 'high',
      },
      store: false,
    });

    const answer = interaction.output_text?.trim() || 'No response generated.';
    const thoughtParts: string[] = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'thought' && Array.isArray(step.summary)) {
        const text = step.summary
          .filter((block): block is { type: 'text'; text: string } => block.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text)
          .join('\n');
        if (text) thoughtParts.push(text);
      }
    }
    const thinkingSummary = thoughtParts.length > 0 ? thoughtParts.join('\n\n') : null;

    const dbUser = await resolveOptionalUser(req);
    let savedQuery = null;
    if (dbUser) {
      try {
        savedQuery = await saveStrategyQuery(dbUser.id, prompt, answer, thinkingSummary);
      } catch (dbError) {
        console.error('Could not persist strategy query:', dbError);
      }
    }

    res.json({
      answer,
      thinkingSummary,
      model: 'gemini-helium',
      thinkingLevel: 'high',
      savedQuery,
    });
  } catch (error: unknown) {
    console.error('Strategy Lab error:', error);
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status?: unknown }).status) || 500
        : 500;
    const rawMsg =
      error instanceof Error ? error.message : 'Unable to complete analysis.';
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: rawMsg.includes('API_KEY') || status === 403
        ? 'Check that a valid paid API key is selected in Settings > Secrets.'
        : status === 429
        ? 'Quota reached. Upgrade or select a billing-enabled API key in Settings > Secrets.'
        : 'Strategy Lab encountered an upstream error. Please try again.',
    });
  }
});

app.post('/api/ai/garage-image', async (req: Request, res: Response) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const aspectRatio =
      typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : '16:9';
    const imageSize =
      typeof req.body?.imageSize === 'string' ? req.body.imageSize : '1K';

    if (!prompt || prompt.length > 1000) {
      res.status(400).json({
        error: 'Enter an image prompt between 1 and 1000 characters.',
      });
      return;
    }
    if (!isValidAspectRatio(aspectRatio)) {
      res.status(400).json({ error: 'Unsupported aspect ratio selected.' });
      return;
    }
    if (!isValidImageSize(imageSize)) {
      res.status(400).json({ error: 'Unsupported image resolution selected.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-nano-banana-3',
      input: prompt,
      response_format: {
        type: 'image',
        aspect_ratio: aspectRatio,
        image_size: imageSize,
      },
      store: false,
    });

    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({ error: 'No image was returned. Try refining your prompt.' });
      return;
    }

    const mimeType = img.mime_type || 'image/png';
    const imageUrl = `data:${mimeType};base64,${img.data}`;

    const dbUser = await resolveOptionalUser(req);
    let savedRender = null;
    if (dbUser) {
      try {
        savedRender = await saveGarageRender(dbUser.id, prompt, aspectRatio, imageSize);
      } catch (dbError) {
        console.error('Could not persist garage render metadata:', dbError);
      }
    }

    res.json({
      imageUrl,
      mimeType,
      aspectRatio,
      imageSize,
      prompt,
      savedRender,
    });
  } catch (error: unknown) {
    console.error('Garage Studio error:', error);
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status?: unknown }).status) || 500
        : 500;
    const rawMsg =
      error instanceof Error ? error.message : 'Image generation failed.';
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: rawMsg.includes('API_KEY') || status === 403
        ? 'Check that a valid paid API key is selected in Settings > Secrets.'
        : status === 429
        ? 'Quota reached. Upgrade or select a billing-enabled API key in Settings > Secrets.'
        : 'Garage Studio encountered an upstream error. Please try again.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BTG Online server listening on http://localhost:${PORT}`);
  });
}

void startServer();

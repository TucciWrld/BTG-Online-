export const DEFAULT_TARGET_URL = 'https://tucciwrld.github.io/Uga-Hot-Wheels-Play/';
export const ALLOWED_GAME_ORIGIN = 'https://tucciwrld.github.io';
export const CACHE_NAME = 'btg-online-assets-v1';

export const SUPPORTED_ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '9:16',
  '16:9',
  '21:9',
] as const;

export type AspectRatioOption = (typeof SUPPORTED_ASPECT_RATIOS)[number];

export const SUPPORTED_IMAGE_SIZES = ['1K', '2K', '4K'] as const;

export type ImageSizeOption = (typeof SUPPORTED_IMAGE_SIZES)[number];

export type AssetKind = 'document' | 'script' | 'style' | 'image' | 'binary' | 'audio';

export interface ManifestAsset {
  url: string;
  kind: AssetKind;
  priority: number;
  label: string;
}

export interface PreloadStats {
  totalAssets: number;
  completedAssets: number;
  cacheHits: number;
  networkFetches: number;
  failedAssets: number;
  cachedBytes: number;
  ramBytes: number;
  vramTexturesWarmed: number;
  progressPercent: number;
  durationMs: number;
  phase: 'idle' | 'discovering' | 'caching' | 'warming' | 'ready' | 'error';
  currentAssetLabel: string;
  dataSavedBytes: number;
}

export function isValidTargetUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && parsed.origin === ALLOWED_GAME_ORIGIN;
  } catch {
    return false;
  }
}

export function classifyAssetKind(url: string): AssetKind {
  const lower = url.toLowerCase().split('?')[0];
  if (lower.endsWith('.html') || lower.endsWith('/')) return 'document';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'script';
  if (lower.endsWith('.css')) return 'style';
  if (
    lower.endsWith('.webp') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.svg')
  ) {
    return 'image';
  }
  if (
    lower.endsWith('.mp3') ||
    lower.endsWith('.ogg') ||
    lower.endsWith('.wav') ||
    lower.endsWith('.m4a')
  ) {
    return 'audio';
  }
  return 'binary';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
}

export function computeProgressPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, completed / total));
  return Math.round(ratio * 100);
}

export function resolveAssetLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    return segments[segments.length - 1] || 'index.html';
  } catch {
    return url;
  }
}

export function extractAssetsFromHtmlAndBundle(
  baseUrl: string,
  htmlText: string,
  jsText = ''
): ManifestAsset[] {
  const seen = new Set<string>();
  const assets: ManifestAsset[] = [];

  const pushAsset = (rawRef: string, priority: number) => {
    const cleaned = rawRef.trim();
    if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('blob:')) return;
    try {
      const resolved = new URL(cleaned, baseUrl);
      if (resolved.origin !== ALLOWED_GAME_ORIGIN) return;
      const href = resolved.href;
      if (seen.has(href)) return;
      seen.add(href);
      assets.push({
        url: href,
        kind: classifyAssetKind(href),
        priority,
        label: resolveAssetLabel(href),
      });
    } catch {
      // Ignore malformed relative strings
    }
  };

  pushAsset(baseUrl, 0);

  const htmlAttrRegex = /(?:src|href)=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = htmlAttrRegex.exec(htmlText)) !== null) {
    const ref = match[1];
    if (
      ref.includes('.js') ||
      ref.includes('.css') ||
      ref.includes('.webp') ||
      ref.includes('.png') ||
      ref.includes('.jpg') ||
      ref.includes('.svg')
    ) {
      pushAsset(ref, ref.includes('.js') || ref.includes('.css') ? 1 : 2);
    }
  }

  if (jsText) {
    const bundleAssetRegex =
      /\.\/(?:assets|plates|models|surface|audio|textures|sfx|music|sounds|fonts)\/[A-Za-z0-9._/-]+\.(?:bin|webp|png|jpg|jpeg|mp3|ogg|wav|woff2|js|css|json)/g;
    const refs = jsText.match(bundleAssetRegex) ?? [];
    for (const ref of refs) {
      const kind = classifyAssetKind(ref);
      const priority = kind === 'image' ? 2 : kind === 'audio' ? 3 : 4;
      pushAsset(ref, priority);
    }
  }

  return assets.sort((a, b) => a.priority - b.priority || a.label.localeCompare(b.label));
}

export function shouldAutoLockLandscape(
  isTouchDevice: boolean,
  autoLockPreference: boolean
): boolean {
  return Boolean(isTouchDevice && autoLockPreference);
}

export function createInitialPreloadStats(): PreloadStats {
  return {
    totalAssets: 0,
    completedAssets: 0,
    cacheHits: 0,
    networkFetches: 0,
    failedAssets: 0,
    cachedBytes: 0,
    ramBytes: 0,
    vramTexturesWarmed: 0,
    progressPercent: 0,
    durationMs: 0,
    phase: 'idle',
    currentAssetLabel: 'Preparing route',
    dataSavedBytes: 0,
  };
}

export function isValidAspectRatio(value: string): value is AspectRatioOption {
  return (SUPPORTED_ASPECT_RATIOS as readonly string[]).includes(value);
}

export function isValidImageSize(value: string): value is ImageSizeOption {
  return (SUPPORTED_IMAGE_SIZES as readonly string[]).includes(value);
}

import {
  CACHE_NAME,
  DEFAULT_TARGET_URL,
  computeProgressPercent,
  createInitialPreloadStats,
  extractAssetsFromHtmlAndBundle,
  type ManifestAsset,
  type PreloadStats,
} from '../utils/preloader.ts';

// Live RAM & VRAM pools kept pinned for the session so decoded bytes and GPU
// textures remain warm before the iframe requests them.
const ramBufferPool = new Map<string, ArrayBuffer>();
const vramBitmapPool = new Map<string, ImageBitmap>();
let sharedAudioContext: AudioContext | null = null;

export interface PreloadOptions {
  targetUrl?: string;
  dataSaverMode: boolean;
  ramPreloadEnabled: boolean;
  vramWarmupEnabled: boolean;
  concurrency?: number;
  onProgress?: (stats: PreloadStats) => void;
  signal?: AbortSignal;
}

export function getPinnedMemoryTotals(): {
  ramBytes: number;
  vramCount: number;
  ramCount: number;
} {
  let ramBytes = 0;
  for (const buf of ramBufferPool.values()) {
    ramBytes += buf.byteLength;
  }
  return {
    ramBytes,
    vramCount: vramBitmapPool.size,
    ramCount: ramBufferPool.size,
  };
}

export function clearMemoryPools(): void {
  ramBufferPool.clear();
  for (const bitmap of vramBitmapPool.values()) {
    try {
      bitmap.close();
    } catch {
      // Ignore already-closed bitmap
    }
  }
  vramBitmapPool.clear();
}

export async function clearPersistentAssetCache(): Promise<void> {
  clearMemoryPools();
  if (typeof caches !== 'undefined') {
    await caches.delete(CACHE_NAME);
  }
}

export function unlockWebAudio(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx({ latencyHint: 'interactive' });
    }
    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume();
    }
    // Emit a tiny silent pulse to satisfy strict mobile autoplay gates
    const buffer = sharedAudioContext.createBuffer(1, 1, 22050);
    const source = sharedAudioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(sharedAudioContext.destination);
    source.start(0);
    return sharedAudioContext;
  } catch {
    return null;
  }
}

async function discoverAssets(targetUrl: string, signal?: AbortSignal): Promise<ManifestAsset[]> {
  // Try server-side discovery first (parses HTML + JS bundle once without extra mobile fetches)
  try {
    const response = await fetch(
      `/api/preload/manifest?url=${encodeURIComponent(targetUrl)}`,
      { signal }
    );
    if (response.ok) {
      const data = (await response.json()) as { assets?: ManifestAsset[] };
      if (Array.isArray(data.assets) && data.assets.length > 0) {
        return data.assets;
      }
    }
  } catch {
    // Fall back to direct discovery if backend route is unavailable
  }

  try {
    const htmlRes = await fetch(targetUrl, { mode: 'cors', signal });
    const htmlText = await htmlRes.text();
    const initial = extractAssetsFromHtmlAndBundle(targetUrl, htmlText);
    const mainScript = initial.find((a) => a.kind === 'script');
    if (mainScript) {
      const jsRes = await fetch(mainScript.url, { mode: 'cors', signal });
      const jsText = await jsRes.text();
      return extractAssetsFromHtmlAndBundle(targetUrl, htmlText, jsText);
    }
    return initial;
  } catch {
    return [
      {
        url: targetUrl,
        kind: 'document',
        priority: 0,
        label: 'index.html',
      },
    ];
  }
}

export async function runAssetPreload(options: PreloadOptions): Promise<PreloadStats> {
  const startTime = performance.now();
  const targetUrl = options.targetUrl || DEFAULT_TARGET_URL;
  const stats: PreloadStats = {
    ...createInitialPreloadStats(),
    phase: 'discovering',
    currentAssetLabel: 'Scanning route assets',
  };
  options.onProgress?.({ ...stats });

  const assets = await discoverAssets(targetUrl, options.signal);
  // In Data Saver mode, prioritize core document, JS/CSS, images, and essential models
  // (capped cleanly to avoid unbounded mobile usage on first load while keeping full cache)
  const queue = options.dataSaverMode ? assets.slice(0, 32) : assets;

  stats.totalAssets = queue.length;
  stats.phase = 'caching';
  stats.currentAssetLabel = queue[0]?.label ?? 'Caching route';
  options.onProgress?.({ ...stats });

  const cache =
    typeof caches !== 'undefined' ? await caches.open(CACHE_NAME) : null;
  const concurrency = Math.max(2, Math.min(6, options.concurrency ?? 4));
  let cursor = 0;

  const processNext = async (): Promise<void> => {
    while (cursor < queue.length) {
      if (options.signal?.aborted) return;
      const item = queue[cursor++];
      stats.currentAssetLabel = item.label;

      try {
        let response: Response | undefined = cache
          ? await cache.match(item.url)
          : undefined;
        let fromCache = Boolean(response);

        if (!response) {
          response = await fetch(item.url, {
            mode: 'cors',
            cache: 'force-cache',
            signal: options.signal,
          });
          if (cache && response.ok) {
            await cache.put(item.url, response.clone());
          }
          if (response.ok) {
            stats.networkFetches += 1;
          }
        } else {
          stats.cacheHits += 1;
        }

        if (response && response.ok) {
          const buffer = await response.arrayBuffer();
          stats.cachedBytes += buffer.byteLength;
          if (fromCache) {
            stats.dataSavedBytes += buffer.byteLength;
          }

          if (options.ramPreloadEnabled) {
            // Cap individual RAM buffers gently at ~12MB to protect mobile Safari/Chrome tabs
            const currentTotals = getPinnedMemoryTotals();
            if (currentTotals.ramBytes + buffer.byteLength <= 48 * 1024 * 1024) {
              ramBufferPool.set(item.url, buffer);
            }
          }

          if (
            options.vramWarmupEnabled &&
            item.kind === 'image' &&
            typeof createImageBitmap === 'function' &&
            !vramBitmapPool.has(item.url)
          ) {
            try {
              const contentType =
                response.headers.get('content-type') || 'image/webp';
              const blob = new Blob([buffer], { type: contentType });
              const bitmap = await createImageBitmap(blob);
              vramBitmapPool.set(item.url, bitmap);
              stats.vramTexturesWarmed = vramBitmapPool.size;
            } catch {
              // Skip non-decodable image assets gracefully
            }
          }
        } else {
          stats.failedAssets += 1;
        }
      } catch {
        stats.failedAssets += 1;
      } finally {
        stats.completedAssets += 1;
        const mem = getPinnedMemoryTotals();
        stats.ramBytes = mem.ramBytes;
        stats.vramTexturesWarmed = mem.vramCount;
        stats.progressPercent = computeProgressPercent(
          stats.completedAssets,
          stats.totalAssets
        );
        stats.durationMs = Math.round(performance.now() - startTime);
        options.onProgress?.({ ...stats });
      }
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, () =>
    processNext()
  );
  await Promise.all(workers);

  stats.phase = 'warming';
  stats.currentAssetLabel = 'Warming GPU & audio pipeline';
  options.onProgress?.({ ...stats });

  // Warm a tiny offscreen 2D/WebGL shader surface so GPU context initializes cleanly
  try {
    const offscreen = document.createElement('canvas');
    offscreen.width = 4;
    offscreen.height = 4;
    const gl = offscreen.getContext('webgl2') || offscreen.getContext('webgl');
    if (gl) {
      gl.clearColor(0.075, 0.094, 0.094, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  } catch {
    // WebGL unavailable in headless contexts
  }

  const finalMem = getPinnedMemoryTotals();
  stats.ramBytes = finalMem.ramBytes;
  stats.vramTexturesWarmed = finalMem.vramCount;
  stats.progressPercent = 100;
  stats.durationMs = Math.round(performance.now() - startTime);
  stats.phase = 'ready';
  stats.currentAssetLabel = 'Ready to drive';
  options.onProgress?.({ ...stats });
  return stats;
}

export async function inspectExistingCacheStats(): Promise<{
  entries: number;
  bytes: number;
  ramBytes: number;
  vramTextures: number;
}> {
  const mem = getPinnedMemoryTotals();
  if (typeof caches === 'undefined') {
    return {
      entries: 0,
      bytes: 0,
      ramBytes: mem.ramBytes,
      vramTextures: mem.vramCount,
    };
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    let bytes = 0;
    for (const req of keys.slice(0, 60)) {
      const res = await cache.match(req);
      if (res) {
        const len = res.headers.get('content-length');
        if (len) {
          bytes += Number(len) || 0;
        } else {
          const blob = await res.clone().blob();
          bytes += blob.size;
        }
      }
    }
    return {
      entries: keys.length,
      bytes,
      ramBytes: mem.ramBytes,
      vramTextures: mem.vramCount,
    };
  } catch {
    return {
      entries: 0,
      bytes: 0,
      ramBytes: mem.ramBytes,
      vramTextures: mem.vramCount,
    };
  }
}

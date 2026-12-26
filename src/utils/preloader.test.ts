import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TARGET_URL,
  classifyAssetKind,
  computeProgressPercent,
  extractAssetsFromHtmlAndBundle,
  formatBytes,
  isValidAspectRatio,
  isValidImageSize,
  isValidTargetUrl,
} from './preloader';

test('isValidTargetUrl only allows the configured HTTPS game origin', () => {
  assert.equal(isValidTargetUrl(DEFAULT_TARGET_URL), true);
  assert.equal(isValidTargetUrl('http://tucciwrld.github.io/Uga-Hot-Wheels-Play/'), false);
  assert.equal(isValidTargetUrl('https://evil.example.com/Uga-Hot-Wheels-Play/'), false);
  assert.equal(isValidTargetUrl('javascript:alert(1)'), false);
  assert.equal(isValidTargetUrl('http://127.0.0.1:3000/'), false);
});

test('classifyAssetKind classifies web, image, audio, and 3D binary assets accurately', () => {
  assert.equal(classifyAssetKind('https://tucciwrld.github.io/Uga-Hot-Wheels-Play/'), 'document');
  assert.equal(classifyAssetKind('./assets/index-DqhC55jk.js'), 'script');
  assert.equal(classifyAssetKind('./assets/index-K8qx86WQ.css'), 'style');
  assert.equal(classifyAssetKind('./plates/2.webp'), 'image');
  assert.equal(classifyAssetKind('./models/cockpit.bin'), 'binary');
  assert.equal(classifyAssetKind('./audio/engine.wav'), 'audio');
});

test('formatBytes formats byte sizes cleanly for telemetry readouts', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(256 * 1024), '256 KB');
  assert.equal(formatBytes(3.5 * 1024 * 1024), '3.50 MB');
});

test('computeProgressPercent clamps output between 0 and 100', () => {
  assert.equal(computeProgressPercent(0, 0), 0);
  assert.equal(computeProgressPercent(3, 10), 30);
  assert.equal(computeProgressPercent(15, 10), 100);
  assert.equal(computeProgressPercent(-2, 10), 0);
});

test('extractAssetsFromHtmlAndBundle resolves relative assets and deduplicates URLs', () => {
  const html = `
    <script type="module" src="./assets/index-abc.js"></script>
    <link rel="stylesheet" href="./assets/index-abc.css">
    <img src="./plates/2.webp">
    <img src="data:image/svg+xml,<svg></svg>">
  `;
  const js = `
    const a = "./models/pass.bin";
    const b = "./models/cockpit.bin";
    const c = "./plates/2.webp";
    const d = "./surface/relief.webp";
  `;
  const assets = extractAssetsFromHtmlAndBundle(DEFAULT_TARGET_URL, html, js);
  const urls = assets.map((a) => a.url);
  assert.equal(urls.includes(DEFAULT_TARGET_URL), true);
  assert.equal(urls.includes(`${DEFAULT_TARGET_URL}assets/index-abc.js`), true);
  assert.equal(urls.includes(`${DEFAULT_TARGET_URL}assets/index-abc.css`), true);
  assert.equal(urls.includes(`${DEFAULT_TARGET_URL}plates/2.webp`), true);
  assert.equal(urls.includes(`${DEFAULT_TARGET_URL}models/pass.bin`), true);
  assert.equal(urls.includes(`${DEFAULT_TARGET_URL}surface/relief.webp`), true);
  assert.equal(
    urls.filter((u) => u === `${DEFAULT_TARGET_URL}plates/2.webp`).length,
    1
  );
  assert.equal(assets[0].kind, 'document');
});

test('aspect ratio and image size validators accept required nano banana 3 options', () => {
  for (const ar of ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9']) {
    assert.equal(isValidAspectRatio(ar), true);
  }
  assert.equal(isValidAspectRatio('7:5'), false);

  for (const size of ['1K', '2K', '4K']) {
    assert.equal(isValidImageSize(size), true);
  }
  assert.equal(isValidImageSize('512'), false);
});

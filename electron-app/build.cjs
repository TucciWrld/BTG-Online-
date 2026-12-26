const { cpSync, existsSync, rmSync } = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const appDir = __dirname;
const webDist = path.resolve(appDir, '../dist');
const appDist = path.join(appDir, 'dist');

if (!existsSync(path.join(webDist, 'index.html'))) {
  throw new Error('Build the web app before packaging the desktop app.');
}

if (existsSync(appDist)) {
  rmSync(appDist, { recursive: true, force: true });
}
cpSync(webDist, appDist, { recursive: true });

const builderCli = require.resolve('electron-builder/cli.js');
const result = spawnSync(
  process.execPath,
  [builderCli, ...process.argv.slice(2)],
  { cwd: appDir, stdio: 'inherit' }
);

if (result.error) {
  throw result.error;
}
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

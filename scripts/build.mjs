import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as esbuild from 'esbuild';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const ASSETS_DIR = path.join(ROOT, 'assets');
const DIST_DIR = path.join(ROOT, 'dist');

const JS_FILES = [
  'background/sw.js',
  'content/font-loader.js',
  'content/settings.js',
  'content/ux.js',
  'popup/popup.js',
];

const CSS_FILES = [
  'styles/modern.css',
  'styles/fonts.css',
  'popup/popup.css',
];

const REQUIRED_MODERN_CSS_TOKENS = [
  'corner-shape:',
  'row-rule:',
  'scroll-state(',
  'anchor-name:',
  '--cw-roomlist-scroll',
];

function minifyHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function writeDistFile(relPath, content) {
  const outPath = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, content);
}

async function transformWithEsbuild(relPath, loader) {
  const srcPath = path.join(SRC_DIR, relPath);
  const raw = fs.readFileSync(srcPath, 'utf8');
  const res = await esbuild.transform(raw, {
    loader,
    minify: true,
    target: ['chrome159'],
    legalComments: 'none',
    sourcefile: srcPath,
  });
  writeDistFile(relPath, res.code);
  return { relPath, rawBytes: Buffer.byteLength(raw), minBytes: Buffer.byteLength(res.code), code: res.code };
}

function copyAssets() {
  for (const dir of ['fonts', 'icons']) {
    fs.cpSync(path.join(ASSETS_DIR, dir), path.join(DIST_DIR, dir), { recursive: true });
  }
  fs.copyFileSync(path.join(ASSETS_DIR, 'icon.png'), path.join(DIST_DIR, 'icon.png'));
}

function packZip(version) {
  const zipName = `chatworkaround-v${version}.zip`;
  const zipPath = path.join(ROOT, zipName);
  fs.rmSync(zipPath, { force: true });
  execFileSync('7z', ['a', '-tzip', '-mx=9', '-mfb=258', '-mpass=15', zipPath, '.'], {
    cwd: DIST_DIR,
    stdio: 'pipe',
  });
  return { zipName, zipBytes: fs.statSync(zipPath).size };
}

async function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const manifestRaw = fs.readFileSync(path.join(SRC_DIR, 'manifest.json'), 'utf8');
  const manifestObj = JSON.parse(manifestRaw);
  const manifestMin = JSON.stringify(manifestObj);
  writeDistFile('manifest.json', manifestMin);

  const htmlRaw = fs.readFileSync(path.join(SRC_DIR, 'popup/popup.html'), 'utf8');
  const htmlMin = minifyHtml(htmlRaw);
  writeDistFile('popup/popup.html', htmlMin);

  const jsResults = await Promise.all(JS_FILES.map((f) => transformWithEsbuild(f, 'js')));
  const cssResults = await Promise.all(CSS_FILES.map((f) => transformWithEsbuild(f, 'css')));

  const modernCss = cssResults.find((r) => r.relPath === 'styles/modern.css')?.code || '';
  for (const token of REQUIRED_MODERN_CSS_TOKENS) {
    if (!modernCss.includes(token)) {
      throw new Error(`Modern CSS feature stripped or missing in dist: ${token}`);
    }
  }

  copyAssets();
  const { zipName, zipBytes } = packZip(manifestObj.version);

  const codeRows = [
    { relPath: 'manifest.json', rawBytes: Buffer.byteLength(manifestRaw), minBytes: Buffer.byteLength(manifestMin) },
    { relPath: 'popup/popup.html', rawBytes: Buffer.byteLength(htmlRaw), minBytes: Buffer.byteLength(htmlMin) },
    ...jsResults,
    ...cssResults,
  ];
  const rawTotal = codeRows.reduce((s, r) => s + r.rawBytes, 0);
  const minTotal = codeRows.reduce((s, r) => s + r.minBytes, 0);

  for (const r of codeRows) {
    const pct = (((r.rawBytes - r.minBytes) / r.rawBytes) * 100).toFixed(1);
    console.log(`${r.relPath.padEnd(22)} ${String(r.rawBytes).padStart(7)} -> ${String(r.minBytes).padStart(7)} B (-${pct}%)`);
  }
  console.log(`Code total:            ${rawTotal} -> ${minTotal} B (-${(((rawTotal - minTotal) / rawTotal) * 100).toFixed(1)}%)`);
  console.log(`Archive:               ${zipName} (${(zipBytes / (1024 * 1024)).toFixed(2)} MiB / ${zipBytes} B)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

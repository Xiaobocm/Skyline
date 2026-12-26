#!/usr/bin/env node
/**
 * Build distributable Skyline zip archives from the release/ output.
 * Run after `npm run build:release`:  npm run build:zips
 *
 * Outputs (in release/):
 *   Skyline-<version>.zip           complete package: skyline/, language/, language-packs/, update_log/, PROMPT.md, RELEASE_NOTES.md
 *   Skyline-<version>-plugin.zip    DSH plugin body only: skyline/
 *   Skyline-<version>-language.zip  built-in and optional language packs: language/, language-packs/
 *
 * Uses the bsdtar shipped with Windows 10 1803+ / Windows 11 (`tar -a -c -f`) so that zip entry
 * names use forward slashes as required by the ZIP specification (PowerShell 5.1 Compress-Archive
 * writes backslashes, which some extraction tools mishandle).
 * The generated .zip files are git-ignored and meant to be attached to a GitHub Release.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE = join(ROOT, 'release');

function fail(message) {
  console.error(`[zip] ${message}`);
  process.exit(1);
}

function runTar(args) {
  const res = spawnSync('tar', args, { encoding: 'utf8' });
  if (res.error) fail(`failed to run tar: ${res.error.message}. bsdtar (tar.exe) is required to build zip archives.`);
  if (res.status !== 0) fail(`tar ${args.join(' ')} failed: ${(res.stderr || '').trim()}`);
  return res.stdout || '';
}

function makeZip(zipPath, cwd, items) {
  rmSync(zipPath, { force: true });
  runTar(['-a', '-c', '-f', zipPath, '-C', cwd, ...items]);
  const entries = runTar(['-tf', zipPath]).split(/\r?\n/).filter(Boolean);
  const bad = entries.filter((e) => e.includes('\\'));
  if (bad.length) fail(`zip entries must use forward slashes: ${bad.slice(0, 3).join(', ')}`);
  const tops = [...new Set(entries.map((e) => e.replace(/^\.\//, '').split('/')[0]))].sort();
  const bytes = statSync(zipPath).size;
  console.log(`[zip] ${zipPath.slice(ROOT.length + 1).replace(/\\/g, '/')}  ${bytes.toLocaleString('en-US')} bytes  ${entries.length} entries  top-level: ${tops.join(', ')}`);
  return { entries, tops };
}

function main() {
  const hostJs = readFileSync(join(ROOT, 'src', 'host.js'), 'utf8');
  const m = hostJs.match(/SKYLINE_VERSION\s*=\s*'([^']+)'/);
  if (!m) fail('SKYLINE_VERSION not found in src/host.js');
  const version = m[1];

  for (const name of ['skyline', 'language', 'language-packs', 'update_log', 'PROMPT.md', 'RELEASE_NOTES.md']) {
    if (!existsSync(join(RELEASE, name))) fail(`missing release/${name} — run npm run build:release first`);
  }

  const stage = mkdtempSync(join(tmpdir(), 'skyline-zip-'));
  try {
    const bundle = join(stage, 'bundle');
    mkdirSync(bundle, { recursive: true });
    cpSync(join(RELEASE, 'skyline'), join(bundle, 'skyline'), { recursive: true });
    cpSync(join(RELEASE, 'language'), join(bundle, 'language'), { recursive: true });
    cpSync(join(RELEASE, 'language-packs'), join(bundle, 'language-packs'), { recursive: true });
    cpSync(join(RELEASE, 'update_log'), join(bundle, 'update_log'), { recursive: true });
    cpSync(join(RELEASE, 'PROMPT.md'), join(bundle, 'PROMPT.md'));
    cpSync(join(RELEASE, 'RELEASE_NOTES.md'), join(bundle, 'RELEASE_NOTES.md'));

    const full = makeZip(join(RELEASE, `Skyline-${version}.zip`), bundle, ['skyline', 'language', 'language-packs', 'update_log', 'PROMPT.md', 'RELEASE_NOTES.md']);
    const plugin = makeZip(join(RELEASE, `Skyline-${version}-plugin.zip`), RELEASE, ['skyline']);
    const language = makeZip(join(RELEASE, `Skyline-${version}-language.zip`), RELEASE, ['language', 'language-packs']);

    const need = (zip, names) => {
      for (const n of names) if (!zip.tops.includes(n)) fail(`archive is missing top-level entry: ${n}`);
    };
    need(full, ['skyline', 'language', 'language-packs', 'update_log', 'PROMPT.md', 'RELEASE_NOTES.md']);
    need(plugin, ['skyline']);
    need(language, ['language', 'language-packs']);
    const forbidden = plugin.entries.filter((e) => /(^|\/)(node_modules|vendor|models|\.dsh-home|\.git)(\/|$)/.test(e));
    if (forbidden.length) fail(`plugin archive contains forbidden paths: ${forbidden.slice(0, 3).join(', ')}`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

main();

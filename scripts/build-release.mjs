#!/usr/bin/env node
/**
 * Skyline release builder.
 *
 * Produces:
 *   release/skyline/   DSH-installable plugin body (no local assets, no dev folders)
 *   release/PROMPT.md  AI installation prompt (from docs/INSTALL_PROMPT.md)
 *   release/language/  Skyline-adapted language packs + index.json
 *
 * Run from anywhere: node scripts/build-release.mjs
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE = join(ROOT, 'release');
const BODY = join(RELEASE, 'skyline');
const LANG_SRC = join(ROOT, 'language');
const LANG_DST = join(RELEASE, 'language');

const BODY_FILES = ['cordis.patch.yml', 'package.json', 'README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md'];
const BODY_DIRS = ['src', 'web', 'nexa', 'language'];

function fail(message) {
  console.error(`[release] ${message}`);
  process.exit(1);
}

function copyTree(from, to) {
  cpSync(from, to, {
    recursive: true,
    filter: (src) => {
      const rel = relative(ROOT, src).replace(/\\/g, '/');
      if (!rel) return true;
      // Never ship local-only assets, dependencies, DSH runtime data or build caches.
      if (/(^|\/)(node_modules|vendor|models|\.dsh-home|\.git|dist|coverage)(\/|$)/.test(rel)) return false;
      if (/\.(log|tmp)$/i.test(rel)) return false;
      return true;
    },
  });
}

function walk(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, base, out);
    else out.push({ path: relative(base, full).replace(/\\/g, '/'), size: st.size });
  }
  return out;
}

function main() {
  // 1. Validate sources.
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  if (!existsSync(join(ROOT, 'LICENSE'))) fail('LICENSE is missing');
  if (!existsSync(join(LANG_SRC, 'index.json'))) fail('language/index.json is missing');
  if (!existsSync(join(LANG_SRC, 'en.json')) || !existsSync(join(LANG_SRC, 'zh.json'))) fail('language/en.json and language/zh.json are required');
  if (!existsSync(join(ROOT, 'docs', 'INSTALL_PROMPT.md'))) fail('docs/INSTALL_PROMPT.md is missing (source for release/PROMPT.md)');

  // 2. Clean previous release artifacts (keep the folder itself).
  mkdirSync(RELEASE, { recursive: true });
  for (const target of [BODY, LANG_DST, join(RELEASE, 'PROMPT.md')]) rmSync(target, { recursive: true, force: true });

  // 3. Plugin body.
  mkdirSync(BODY, { recursive: true });
  for (const file of BODY_FILES) {
    cpSync(join(ROOT, file), join(BODY, file));
  }
  for (const dir of BODY_DIRS) {
    const src = join(ROOT, dir);
    if (!existsSync(src)) fail(`${dir}/ is missing`);
    copyTree(src, join(BODY, dir));
  }

  // 4. Language packs.
  mkdirSync(LANG_DST, { recursive: true });
  let langCount = 0;
  for (const name of readdirSync(LANG_SRC)) {
    if (!name.toLowerCase().endsWith('.json')) continue;
    cpSync(join(LANG_SRC, name), join(LANG_DST, name));
    if (name !== 'index.json') langCount++;
  }

  // 5. Install prompt.
  const prompt = readFileSync(join(ROOT, 'docs', 'INSTALL_PROMPT.md'), 'utf8').trim() + '\n';
  writeFileSync(join(RELEASE, 'PROMPT.md'), prompt, 'utf8');

  // 6. Safety checks: the release must not contain local-only or secret-bearing folders.
  const bodyFiles = walk(BODY);
  const forbidden = bodyFiles.filter((f) => /(^|\/)(node_modules|vendor|models|\.dsh-home|\.git|release|dev_log|update_log)(\/|$)/.test(f.path));
  if (forbidden.length) fail(`forbidden files in release body: ${forbidden.map((f) => f.path).join(', ')}`);

  const total = bodyFiles.reduce((n, f) => n + f.size, 0);
  console.log(`[release] version ${pkg.version} (${pkg.license})`);
  console.log(`[release] release/skyline: ${bodyFiles.length} files, ${(total / 1024).toFixed(1)} KiB`);
  console.log(`[release] release/language: ${langCount} packs + index.json`);
  console.log('[release] release/PROMPT.md: written');
}

main();

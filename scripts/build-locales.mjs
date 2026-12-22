#!/usr/bin/env node
/**
 * Skyline language packs build script.
 *
 * `language/zh.json` and `language/en.json` are the default language packs and the
 * single source of truth for the two baseline dictionaries embedded in web/client.js
 * (DSH's locale service requires both zh and en synchronously at plugin activation).
 *
 * Extra `language/<id>.json` packs are NOT embedded: the host serves them from
 * /skyline/locales/<id> and the browser registers them at runtime as external
 * language packs (fallback: en). Drop a JSON pack into language/ to add a language.
 *
 * Usage:
 *   node scripts/build-locales.mjs          # regenerate the embedded zh/en block
 *   node scripts/build-locales.mjs --check  # verify web/client.js is up to date
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOCALES_DIR = join(ROOT, 'language');
const CLIENT = join(ROOT, 'web', 'client.js');
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/;
const START_RE = /([ \t]*)\/\* @skyline-locales:start[\s\S]*?\/\* @skyline-locales:end \*\//;

function readPack(id) {
  const path = join(LOCALES_DIR, `${id}.json`);
  let text = readFileSync(path, 'utf8');
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const raw = JSON.parse(text);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`${id}.json: root must be an object`);
  if (raw.id !== undefined && raw.id !== id) throw new Error(`${id}.json: id "${raw.id}" must match the file name`);
  if (raw.id === undefined) raw.id = id;
  if (!raw.dictionary || typeof raw.dictionary !== 'object' || Array.isArray(raw.dictionary)) throw new Error(`${id}.json: "dictionary" object is required`);
  for (const [key, value] of Object.entries(raw.dictionary)) {
    if (typeof value !== 'string') throw new Error(`${id}.json: "${key}" must be a string`);
  }
  if (!raw.label || typeof raw.label !== 'string') raw.label = id;
  return raw;
}

function loadPacks() {
  let names;
  try { names = readdirSync(LOCALES_DIR); } catch { throw new Error('language/ folder is missing'); }
  const ids = names.filter((name) => name.toLowerCase().endsWith('.json')).map((name) => name.slice(0, -5)).filter((id) => id !== 'index' && ID_RE.test(id)).sort();
  const packs = {};
  for (const id of ids) packs[id] = readPack(id);
  for (const required of ['zh', 'en']) {
    if (!packs[required]) throw new Error(`language/${required}.json is required (default language packs are zh and en)`);
  }
  const zhKeys = Object.keys(packs.zh.dictionary).sort();
  const enKeys = Object.keys(packs.en.dictionary).sort();
  const missingEn = zhKeys.filter((key) => !Object.prototype.hasOwnProperty.call(packs.en.dictionary, key));
  const missingZh = enKeys.filter((key) => !Object.prototype.hasOwnProperty.call(packs.zh.dictionary, key));
  if (missingEn.length || missingZh.length) {
    const detail = [];
    if (missingEn.length) detail.push('missing in en: ' + missingEn.join(', '));
    if (missingZh.length) detail.push('missing in zh: ' + missingZh.join(', '));
    throw new Error('zh/en baseline dictionaries must have the same keys — ' + detail.join('; '));
  }
  return packs;
}

function renderBlock(packs) {
  const indentJson = (value) => JSON.stringify(value, null, '\t').replace(/\n/g, '\n\t\t');
  return [
    '\t\t/* @skyline-locales:start — generated from language/*.json by scripts/build-locales.mjs; edit the JSON packs, then run `npm run build:locales`. */',
    `\t\tconst zh = ${indentJson(packs.zh.dictionary)};`,
    `\t\tconst en = ${indentJson(packs.en.dictionary)};`,
    '\t\t/* @skyline-locales:end */',
  ].join('\n');
}

function main() {
  const check = process.argv.includes('--check');
  const packs = loadPacks();
  const ids = Object.keys(packs);
  const extra = ids.filter((id) => id !== 'zh' && id !== 'en');
  const source = readFileSync(CLIENT, 'utf8').replace(/\r\n/g, '\n');
  if (!START_RE.test(source)) throw new Error('web/client.js is missing the @skyline-locales markers');
  const next = source.replace(START_RE, () => renderBlock(packs));
  console.log(`[locales] default packs: zh, en (${Object.keys(packs.zh.dictionary).length} keys)`);
  console.log(`[locales] extra packs: ${extra.length ? extra.join(', ') : '(none)'}`);
  if (check) {
    if (next !== source) {
      console.error('[locales] web/client.js is out of date — run `npm run build:locales`.');
      process.exit(1);
    }
    console.log('[locales] web/client.js is up to date.');
    return;
  }
  if (next !== source) writeFileSync(CLIENT, next, 'utf8');
  console.log(next !== source ? '[locales] updated web/client.js.' : '[locales] web/client.js already up to date.');
}

main();


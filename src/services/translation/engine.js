import { decompress } from 'fzstd';
import { GROCERIES } from '../../data/reference/groceries/index.js';
import { LANGUAGE_IDS } from '../../data/reference/i18n/languages.js';
import { foodWords } from '../stock/food-words.js';
import { joinBrand, splitBrand } from './brands.js';
import { TRANSLATION_MAX_LENGTH } from './memory.js';
import { engineFile, engineRecordsUrl, modelFiles, recordsUrl, translationRoute } from './registry.js';
import { cleanTranslation, prepareForTranslation } from './text-cleanup.js';

export const ENGINE_URL = 'translation/mozilla-v0.6.0/translation-worker.js';
export const TRANSLATION_CACHE = 'kookia-translation';
const IDLE_MS = 30_000;
const BATCH_SIZE = 16;
const CHECK_WORDS = ['Lait', 'Beurre', 'Eau', 'Pain', 'Fromage'];
const CHECK_MIN = 3;

let worker = null;
let ready = null;
let serial = 0;
let idleTimer = null;
let engineRoute = '';
const calls = new Map();
const loaded = new Set();
const checked = new Set();

export function translationSupported() {
  return typeof Worker === 'function' && typeof WebAssembly === 'object' && typeof caches === 'object' && Boolean(globalThis.crypto?.subtle);
}

function call(name, args, transfer = []) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    calls.set(id, { resolve, reject });
    worker.postMessage({ id, name, args }, transfer);
  });
}

export function stopTranslation(error = new Error('translation stopped')) {
  clearTimeout(idleTimer);
  worker?.terminate();
  worker = null;
  ready = null;
  loaded.clear();
  checked.clear();
  for (const pending of calls.values()) pending.reject(error);
  calls.clear();
}

function start() {
  worker = new Worker(new URL(ENGINE_URL, document.baseURI));
  worker.addEventListener('message', ({ data }) => {
    const pending = calls.get(data?.id);
    if (!pending) return;
    calls.delete(data.id);
    if (data.error) pending.reject(new Error(data.error.message || 'translation error'));
    else pending.resolve(data.result);
  });
  worker.addEventListener('error', (event) => stopTranslation(new Error(event.message || 'translation engine failed')));
  ready = (async () => {
    const file = engineFile(await recordsOf(engineRecordsUrl()));
    if (!file) throw new Error('no translation engine');
    const wasm = await verifiedFile(file);
    return call('initialize', [{ wasm }], [wasm]);
  })();
  return ready;
}

async function recordsOf(url) {
  const cache = await caches.open(TRANSLATION_CACHE);
  try {
    const response = await fetch(url, { credentials: 'omit', cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await cache.put(url, response.clone());
    return (await response.json())?.data;
  } catch (error) {
    const cached = await cache.match(url);
    if (!cached) throw error;
    return (await cached.json())?.data;
  }
}

async function sha256(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function readAll(response, size, onBytes) {
  if (!response.body?.getReader) {
    const buffer = await response.arrayBuffer();
    onBytes(buffer.byteLength);
    return new Uint8Array(buffer);
  }
  const reader = response.body.getReader();
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    bytes.set(chunk.value, offset);
    offset += chunk.value.byteLength;
    onBytes(chunk.value.byteLength);
  }
  if (offset !== size) throw new Error('model file incomplete');
  return bytes;
}

async function verifiedFile(file, onBytes = () => {}) {
  const cache = await caches.open(TRANSLATION_CACHE);
  const cached = await cache.match(file.url);
  const kept = cached ? await cached.arrayBuffer() : null;
  if (kept && await sha256(kept) === file.rawHash) {
    onBytes(file.size);
    return kept;
  }
  const response = await fetch(file.url, { credentials: 'omit' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const packed = await readAll(response, file.size, onBytes);
  if (await sha256(packed) !== file.hash) throw new Error('model file integrity');
  const raw = decompress(packed);
  if (await sha256(raw) !== file.rawHash) throw new Error('model file integrity');
  const buffer = raw.byteOffset === 0 && raw.byteLength === raw.buffer.byteLength ? raw.buffer : raw.slice().buffer;
  await cache.put(file.url, new Response(buffer, { headers: { 'content-type': 'application/octet-stream' } }));
  return buffer;
}

async function loadPair({ from, to, files }, onBytes) {
  const buffers = [];
  for (const file of [files.model, files.lex, ...files.vocabs]) buffers.push(await verifiedFile(file, onBytes));
  const [model, shortlist, ...vocabs] = buffers;
  await call('loadTranslationModel', [{ from, to }, { model, shortlist, vocabs }], buffers);
  loaded.add(`${from}-${to}`);
}

async function preparePairs(route, onProgress) {
  const missing = [];
  for (const [from, to] of route) {
    if (loaded.has(`${from}-${to}`)) continue;
    const files = modelFiles(await recordsOf(recordsUrl(from, to)), from, to);
    if (!files) throw new Error(`no translation model ${from}-${to}`);
    missing.push({ from, to, files });
  }
  const total = missing.flatMap(({ files }) => [files.model, files.lex, ...files.vocabs]).reduce((sum, file) => sum + file.size, 0);
  let done = 0;
  for (const pair of missing) await loadPair(pair, (bytes) => onProgress?.({ phase: 'download', done: (done += bytes), total }));
}

async function checkEngine(models, from, to) {
  if (checked.has(`${from}-${to}`)) return;
  const [source, target] = [from, to].map((lang) => LANGUAGE_IDS.indexOf(lang));
  const rows = GROCERIES.filter((row) => CHECK_WORDS.includes([row[0]].flat()[0]));
  const words = rows.map((row) => [row[source]].flat()[0]);
  const output = await call('translate', [{ models, texts: words.map((word) => ({ text: prepareForTranslation(word, from), html: false, qualityScores: false })) }]);
  const right = rows.filter((row, i) => {
    const got = foodWords(cleanTranslation(output?.[i]?.target?.text, to, words[i]) ?? '');
    return [row[target]].flat().some((name) => foodWords(name) === got);
  });
  if (right.length < CHECK_MIN) throw new Error(`engine check: ${words[0].toLocaleLowerCase(from)} → ${String(output?.[0]?.target?.text ?? '').trim().slice(0, 40) || '∅'}`);
  checked.add(`${from}-${to}`);
}

export async function translateTexts({ from, to, texts, onProgress }) {
  clearTimeout(idleTimer);
  try {
    if (worker && engineRoute !== `${from}-${to}`) stopTranslation();
    engineRoute = `${from}-${to}`;
    await (ready ?? start());
    const route = translationRoute(from, to);
    await preparePairs(route, onProgress);
    const models = route.map(([a, b]) => ({ from: a, to: b }));
    await checkEngine(models, from, to);
    const parts = texts.map((text) => splitBrand(text, { leading: from === 'en' }));
    const results = [];
    let firstOutput = null;
    for (let i = 0; i < parts.length; i += BATCH_SIZE) {
      const batch = parts.slice(i, i + BATCH_SIZE);
      const wanted = batch.filter((part) => part.rest);
      const output = wanted.length ? await call('translate', [{ models, texts: wanted.map(({ rest }) => ({ text: prepareForTranslation(rest, from), html: false, qualityScores: false })) }]) : [];
      firstOutput ??= String(output?.[0]?.target?.text ?? '');
      for (const part of batch) {
        const translated = part.rest ? cleanTranslation(output?.[wanted.indexOf(part)]?.target?.text, to, part.rest) : '';
        const named = joinBrand(translated, part.brand, to);
        results.push((part.rest && !translated) || named.length > TRANSLATION_MAX_LENGTH ? null : named);
      }
      onProgress?.({ phase: 'translate', done: results.length, total: texts.length });
    }
    if (results.length && results.every((result) => result === null)) throw new Error(firstOutput?.trim() ? `unusable output “${firstOutput.trim().slice(0, 60)}”` : 'empty');
    return results;
  } catch (error) {
    stopTranslation(error);
    throw error;
  } finally {
    if (worker) idleTimer = setTimeout(() => stopTranslation(), IDLE_MS);
  }
}

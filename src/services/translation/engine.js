import { GROCERIES } from '../../data/reference/groceries/index.js';
import { LANGUAGE_IDS } from '../../data/reference/i18n/languages.js';
import { foodWords } from '../stock/food-words.js';
import { joinBrand, splitBrand } from './brands.js';
import { recordsOf, removeStaleFiles, verifiedFile } from './files.js';
import { TRANSLATION_MAX_LENGTH } from './memory.js';
import { engineFile, engineRecordsUrl, modelFiles, recordsUrl, translationRoute } from './registry.js';
import { cleanTranslation, prepareForTranslation } from './text-cleanup.js';

export const ENGINE_URL = __TRANSLATION_ENGINE_URL__;
const IDLE_MS = 30_000;
const BATCH_SIZE = 16;
const CHECK_WORDS = ['Lait', 'Beurre', 'Eau', 'Pain', 'Fromage'];
const CHECK_MIN = 3;

let worker = null;
let ready = null;
let serial = 0;
let idleTimer = null;
let engineRoute = '';
let prepared = false;
let tidied = false;
const calls = new Map();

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
  prepared = false;
  for (const pending of calls.values()) pending.reject(error);
  calls.clear();
}

function start() {
  const url = new URL(ENGINE_URL, document.baseURI);
  worker = new Worker(url);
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
    if (!tidied) {
      tidied = true;
      await removeStaleFiles(new URL('.', url).href).catch(() => {});
    }
    const wasm = await verifiedFile(file);
    return call('initialize', [{ wasm }], [wasm]);
  })();
  return ready;
}

async function loadPair({ from, to, files }, onBytes) {
  const buffers = [];
  for (const file of [files.model, files.lex, ...files.vocabs]) buffers.push(await verifiedFile(file, onBytes));
  const [model, shortlist, ...vocabs] = buffers;
  await call('loadTranslationModel', [{ from, to, precision: files.precision }, { model, shortlist, vocabs }], buffers);
}

async function preparePairs(route, onProgress) {
  const missing = [];
  for (const [from, to] of route) {
    const files = modelFiles(await recordsOf(recordsUrl(from, to)), from, to);
    if (!files) throw new Error(`no translation model ${from}-${to}`);
    missing.push({ from, to, files });
  }
  const total = missing.flatMap(({ files }) => [files.model, files.lex, ...files.vocabs]).reduce((sum, file) => sum + file.size, 0);
  let done = 0;
  for (const pair of missing) await loadPair(pair, (bytes) => onProgress?.({ phase: 'download', done: (done += bytes), total }));
}

async function checkEngine(models, from, to) {
  const [source, target] = [from, to].map((lang) => LANGUAGE_IDS.indexOf(lang));
  const rows = GROCERIES.filter((row) => CHECK_WORDS.includes([row[0]].flat()[0]));
  const words = rows.map((row) => [row[source]].flat()[0]);
  const output = await call('translate', [{ models, texts: words.map((word) => ({ text: prepareForTranslation(word, from), html: false, qualityScores: false })) }]);
  const right = rows.filter((row, i) => {
    const got = foodWords(cleanTranslation(output?.[i]?.target?.text, to, words[i]) ?? '');
    return [row[target]].flat().some((name) => foodWords(name) === got);
  });
  if (right.length < CHECK_MIN) throw new Error(`engine check: ${words[0].toLocaleLowerCase(from)} → ${String(output?.[0]?.target?.text ?? '').trim().slice(0, 40) || '∅'}`);
}

export async function translateTexts({ from, to, texts, onProgress }) {
  clearTimeout(idleTimer);
  try {
    if (worker && engineRoute !== `${from}-${to}`) stopTranslation();
    engineRoute = `${from}-${to}`;
    await (ready ?? start());
    const route = translationRoute(from, to);
    const models = route.map(([a, b]) => ({ from: a, to: b }));
    if (!prepared) {
      await preparePairs(route, onProgress);
      await checkEngine(models, from, to);
      prepared = true;
    }
    const parts = texts.map((text) => splitBrand(text, { leading: from === 'en' }));
    const results = [];
    for (let i = 0; i < parts.length; i += BATCH_SIZE) {
      const batch = parts.slice(i, i + BATCH_SIZE);
      const wanted = batch.filter((part) => part.rest);
      const output = wanted.length ? await call('translate', [{ models, texts: wanted.map(({ rest }) => ({ text: prepareForTranslation(rest, from), html: false, qualityScores: false })) }]) : [];
      for (const part of batch) {
        const translated = part.rest ? cleanTranslation(output?.[wanted.indexOf(part)]?.target?.text, to, part.rest) : '';
        const named = joinBrand(translated, part.brand, to);
        results.push((part.rest && !translated) || named.length > TRANSLATION_MAX_LENGTH ? null : named);
      }
      onProgress?.({ phase: 'translate', done: results.length, total: texts.length });
    }
    return results;
  } catch (error) {
    stopTranslation(error);
    throw error;
  } finally {
    if (worker) idleTimer = setTimeout(() => stopTranslation(), IDLE_MS);
  }
}

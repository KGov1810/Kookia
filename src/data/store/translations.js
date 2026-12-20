import { setDoc } from 'firebase/firestore';
import { language } from '../../services/i18n/i18n.js';
import { foodWords } from '../../services/stock/food-names.js';
import { mergeTranslationEntry, setTranslationEntries, translationEntries } from '../../services/translation/memory.js';
import { pendingTranslations } from '../../services/translation/pending.js';
import { reportMemoryError } from './errors.js';
import { emit, state, subscribe } from './state.js';
import { canWrite, ref } from './writes.js';

const DELAY_MS = 2000;
const RETRY_MS = 10 * 60_000;
const WATCHED = ['products', 'shopping', 'movements', 'translations', 'settings'];
const REFUSED_KEY = 'kookia.translation.refused';
const CHECK_FAILED = 'engine check';

let timer = null;
let running = false;
let again = false;
let watching = false;
const attempted = new Map();

export function applyTranslations(data) {
  if (setTranslationEntries(data?.entries)) emit('translations');
}

export function watchTranslations() {
  if (watching) return;
  watching = true;
  subscribe((what) => {
    if (WATCHED.includes(what)) scheduleTranslations();
  });
}

export function scheduleTranslations() {
  clearTimeout(timer);
  timer = setTimeout(runTranslations, DELAY_MS);
}

function setStatus(status) {
  state.translation = status;
  emit('translation');
}

function translatableItems() {
  return [
    ...state.products.map((p) => ({ name: p.name, lang: p.lang, author: p.addedBy })),
    ...state.shopping.map((i) => ({ name: i.name, lang: i.lang, author: i.addedBy })),
    ...state.movements.map((m) => ({ name: m.name, lang: m.lang, author: '' }))
  ];
}

function share(patch) {
  if (canWrite() && Object.keys(patch).length) setDoc(ref('prix', 'traductions'), { entries: patch }, { merge: true }).catch(reportMemoryError);
}

function markAttempted(group, lang) {
  for (const { key } of group) attempted.set(`${lang}:${key}`, Date.now());
}

function keep(group, results, lang) {
  const patch = {};
  markAttempted(group, lang);
  group.forEach(({ key, from }, index) => {
    const result = results[index];
    if (!result) return;
    const src = translationEntries()[key]?.src ?? from;
    const change = foodWords(result) === key ? { src, [lang]: '', kept: { [lang]: true }, ok: { [lang]: true } } : { src, [lang]: result, ok: { [lang]: true } };
    if (mergeTranslationEntry(key, change)) patch[key] = change;
  });
  const count = Object.keys(patch).length;
  if (count) emit('translations');
  share(patch);
  return count;
}

function refusal(engine) {
  try {
    const kept = JSON.parse(localStorage.getItem(REFUSED_KEY));
    return kept?.engine === engine.ENGINE_URL ? String(kept.reason ?? CHECK_FAILED) : '';
  } catch {
    return '';
  }
}

function refuse(engine, reason) {
  try {
    localStorage.setItem(REFUSED_KEY, JSON.stringify({ engine: engine.ENGINE_URL, reason }));
  } catch {
    return;
  }
}

function recentlyAttempted({ key }, lang) {
  return Date.now() - (attempted.get(`${lang}:${key}`) ?? 0) < RETRY_MS;
}

async function runTranslations() {
  if (running) {
    again = true;
    return;
  }
  const lang = language();
  const pending = pendingTranslations(translatableItems(), lang, { members: state.languages, entries: translationEntries(), self: state.settings.userName })
    .filter((item) => !recentlyAttempted(item, lang));
  if (!pending.length) return;
  running = true;
  let engine = null;
  try {
    engine = await import('../../services/translation/engine.js');
    if (!engine.translationSupported() || refusal(engine)) {
      setStatus({ phase: 'unsupported', reason: refusal(engine) });
      return;
    }
    setStatus({ phase: 'preparing', total: pending.length });
    let shown = '';
    const onProgress = ({ phase, done, total }) => {
      const status = { phase: phase === 'download' ? 'downloading' : 'translating', done, total };
      const step = `${status.phase}:${phase === 'download' ? Math.floor((done / Math.max(1, total)) * 20) : done}`;
      if (step === shown) return;
      shown = step;
      setStatus(status);
    };
    let done = 0;
    let failure = '';
    for (const from of [...new Set(pending.map((p) => p.from))]) {
      const group = pending.filter((p) => p.from === from);
      try {
        done += keep(group, await engine.translateTexts({ from, to: lang, texts: group.map((p) => p.text), onProgress }), lang);
      } catch (error) {
        markAttempted(group, lang);
        failure = String(error?.message ?? error).slice(0, 120);
        if (failure.startsWith(CHECK_FAILED)) break;
      }
    }
    if (failure.startsWith(CHECK_FAILED)) refuse(engine, failure);
    if (failure) setStatus({ phase: failure.startsWith(CHECK_FAILED) ? 'unsupported' : 'error', reason: failure });
    else setStatus(done ? { phase: 'ready', done, total: pending.length } : { phase: 'error', reason: 'empty' });
  } catch (error) {
    setStatus({ phase: 'error', reason: String(error?.message ?? error).slice(0, 120) });
  } finally {
    running = false;
    if (again) {
      again = false;
      scheduleTranslations();
    }
  }
}

function correctTranslation(name, text) {
  const key = foodWords(name);
  const lang = language();
  const entry = mergeTranslationEntry(key, { [lang]: text, manual: { [lang]: true } });
  if (!entry?.[lang]) return;
  emit('translations');
  share({ [key]: { [lang]: entry[lang], manual: { [lang]: true } } });
}

export function nameToSave({ stored, shown, typed, translated }) {
  if (typed === shown) return stored;
  if (!translated) return null;
  correctTranslation(stored, typed);
  return stored;
}

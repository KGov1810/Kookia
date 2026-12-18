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

let timer = null;
let running = false;
let again = false;
let failedAt = 0;
let watching = false;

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

function keep(group, results, lang) {
  const patch = {};
  group.forEach(({ key, text, from }, index) => {
    const entry = mergeTranslationEntry(key, { src: translationEntries()[key]?.src ?? from, [lang]: results[index] ?? text });
    if (entry?.[lang]) patch[key] = { src: entry.src, [lang]: entry[lang] };
  });
  emit('translations');
  share(patch);
}

export async function runTranslations() {
  if (running) {
    again = true;
    return;
  }
  const lang = language();
  const pending = pendingTranslations(translatableItems(), lang, { members: state.languages, entries: translationEntries() });
  if (!pending.length || Date.now() - failedAt < RETRY_MS) return;
  running = true;
  try {
    const engine = await import('../../services/translation/engine.js');
    if (!engine.translationSupported()) {
      setStatus({ phase: 'unsupported' });
      return;
    }
    let shown = '';
    const onProgress = ({ phase, done, total }) => {
      const status = { phase: phase === 'download' ? 'downloading' : 'translating', done, total };
      const step = `${status.phase}:${phase === 'download' ? Math.floor((done / Math.max(1, total)) * 20) : done}`;
      if (step === shown) return;
      shown = step;
      setStatus(status);
    };
    for (const from of [...new Set(pending.map((p) => p.from))]) {
      const group = pending.filter((p) => p.from === from);
      keep(group, await engine.translateTexts({ from, to: lang, texts: group.map((p) => p.text), onProgress }), lang);
    }
    setStatus({ phase: 'ready' });
  } catch {
    failedAt = Date.now();
    setStatus({ phase: 'error' });
  } finally {
    running = false;
    if (again) {
      again = false;
      scheduleTranslations();
    }
  }
}

export function correctTranslation(name, text) {
  const key = foodWords(name);
  const lang = language();
  const entry = mergeTranslationEntry(key, { [lang]: text, manual: { [lang]: true } });
  if (!entry?.[lang]) return false;
  emit('translations');
  share({ [key]: { [lang]: entry[lang], manual: { [lang]: true } } });
  return true;
}

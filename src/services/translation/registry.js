export const SETTINGS_BASE = 'https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/';
export const ATTACHMENTS_BASE = 'https://firefox-settings-attachments.cdn.mozilla.net/';
export const MODEL_GENERATION = 3;
export const ENGINE_GENERATION = 4;

const FILE_TYPES = ['model', 'lex', 'vocab', 'srcvocab', 'trgvocab'];
const LOCATION = /^[a-z0-9_-]+(?:\/[a-z0-9_.-]+)+$/i;
const HASH = /^[0-9a-f]{64}$/;
const MAX_FILE_SIZE = 200_000_000;

export function recordsUrl(from, to) {
  return `${SETTINGS_BASE}translations-models-v2/records?sourceLanguage=${encodeURIComponent(from)}&targetLanguage=${encodeURIComponent(to)}`;
}

export function engineRecordsUrl() {
  return `${SETTINGS_BASE}translations-wasm-v2/records`;
}

export function translationRoute(from, to) {
  return from === 'en' || to === 'en' ? [[from, to]] : [[from, 'en'], ['en', to]];
}

function versionParts(version) {
  const match = /^(\d+)\.(\d+)$/.exec(String(version ?? ''));
  return match ? [Number(match[1]), Number(match[2])] : null;
}

function byNewest(a, b) {
  const [majorA, minorA] = versionParts(a);
  const [majorB, minorB] = versionParts(b);
  return majorB - majorA || minorB - minorA;
}

function size(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_FILE_SIZE;
}

function fileOf(record) {
  const attachment = record?.attachment;
  if (!attachment || typeof attachment.location !== 'string') return null;
  if (!LOCATION.test(attachment.location) || attachment.location.split('/').some((part) => part === '..' || part === '.')) return null;
  if (!HASH.test(String(attachment.hash)) || !size(attachment.size)) return null;
  if (!HASH.test(String(record.decompressedHash))) return null;
  return { url: ATTACHMENTS_BASE + attachment.location, hash: attachment.hash, size: attachment.size, rawHash: record.decompressedHash };
}

export function modelFiles(records, from, to) {
  const usable = (Array.isArray(records) ? records : []).filter((r) => r?.sourceLanguage === from && r?.targetLanguage === to
    && FILE_TYPES.includes(r.fileType) && versionParts(r.version)?.[0] === MODEL_GENERATION && fileOf(r));
  for (const version of [...new Set(usable.map((r) => r.version))].sort(byNewest)) {
    const files = Object.fromEntries(usable.filter((r) => r.version === version).map((r) => [r.fileType, fileOf(r)]));
    const vocabs = files.vocab ? [files.vocab] : files.srcvocab && files.trgvocab ? [files.srcvocab, files.trgvocab] : null;
    if (files.model && files.lex && vocabs) return { version, model: files.model, lex: files.lex, vocabs };
  }
  return null;
}

export function engineFile(records) {
  const usable = (Array.isArray(records) ? records : [])
    .filter((r) => r?.name === 'bergamot-translator' && versionParts(r.version)?.[0] === ENGINE_GENERATION && fileOf(r))
    .sort((a, b) => byNewest(a.version, b.version));
  return usable.length ? { version: usable[0].version, ...fileOf(usable[0]) } : null;
}

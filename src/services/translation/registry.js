export const RECORDS_BASE = 'https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models/records';
export const ATTACHMENTS_BASE = 'https://firefox-settings-attachments.cdn.mozilla.net/';
export const MODEL_GENERATION = 2;

const FILE_TYPES = ['model', 'lex', 'vocab', 'srcvocab', 'trgvocab'];
const LOCATION = /^[a-z0-9_-]+(?:\/[a-z0-9_.-]+)+$/i;
const HASH = /^[0-9a-f]{64}$/;
const MAX_FILE_SIZE = 200_000_000;

export function recordsUrl(from, to) {
  return `${RECORDS_BASE}?fromLang=${encodeURIComponent(from)}&toLang=${encodeURIComponent(to)}`;
}

export function translationRoute(from, to) {
  return from === 'en' || to === 'en' ? [[from, to]] : [[from, 'en'], ['en', to]];
}

function versionParts(version) {
  const match = /^(\d+)\.(\d+)$/.exec(String(version ?? ''));
  return match ? [Number(match[1]), Number(match[2])] : null;
}

function fileOf(record) {
  const attachment = record?.attachment;
  if (!attachment || typeof attachment.location !== 'string') return null;
  if (!LOCATION.test(attachment.location) || attachment.location.split('/').some((part) => part === '..' || part === '.')) return null;
  if (!HASH.test(String(attachment.hash)) || !Number.isInteger(attachment.size) || attachment.size <= 0 || attachment.size > MAX_FILE_SIZE) return null;
  return { url: ATTACHMENTS_BASE + attachment.location, hash: attachment.hash, size: attachment.size };
}

export function modelFiles(records, from, to) {
  const usable = (Array.isArray(records) ? records : []).filter((r) => r?.fromLang === from && r?.toLang === to
    && FILE_TYPES.includes(r.fileType) && versionParts(r.version)?.[0] === MODEL_GENERATION && fileOf(r));
  const versions = [...new Set(usable.map((r) => r.version))].sort((a, b) => {
    const [majorA, minorA] = versionParts(a);
    const [majorB, minorB] = versionParts(b);
    return majorB - majorA || minorB - minorA;
  });
  for (const version of versions) {
    const files = Object.fromEntries(usable.filter((r) => r.version === version).map((r) => [r.fileType, fileOf(r)]));
    const vocabs = files.vocab ? [files.vocab] : files.srcvocab && files.trgvocab ? [files.srcvocab, files.trgvocab] : null;
    if (files.model && files.lex && vocabs) return { version, model: files.model, lex: files.lex, vocabs };
  }
  return null;
}

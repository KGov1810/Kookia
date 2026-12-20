import { decompress } from 'fzstd';
import { listedFiles } from './registry.js';

export const TRANSLATION_CACHE = 'kookia-translation';

export async function recordsOf(url) {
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

export async function verifiedFile(file, onBytes = () => {}) {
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

async function cachedRecords(cache, url) {
  try {
    return (await (await cache.match(url)).json())?.data;
  } catch {
    return null;
  }
}

export async function removeStaleFiles(folder) {
  const cache = await caches.open(TRANSLATION_CACHE);
  const urls = (await cache.keys()).map((request) => request.url);
  const kept = new Set(urls.filter((url) => url.startsWith(folder)));
  for (const url of urls) {
    if (listedFiles(url, []) === null) continue;
    kept.add(url);
    for (const file of listedFiles(url, await cachedRecords(cache, url))) kept.add(file);
  }
  await Promise.all(urls.filter((url) => !kept.has(url)).map((url) => cache.delete(url)));
}

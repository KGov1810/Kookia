import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createHash, webcrypto } from 'node:crypto';
import { zstdCompressSync } from 'node:zlib';
import { translationEngine } from '../../build/translation-engine-plugin.js';

const CDN = 'https://firefox-settings-attachments.cdn.mozilla.net/';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const WORDS = { lait: 'milk', beurre: 'butter', eau: 'water', pain: 'bread', fromage: 'cheese', milk: 'lait', butter: 'beurre', water: 'eau', bread: 'pain', cheese: 'fromage' };
const PT = { milk: 'leite', butter: 'manteiga', water: 'água', bread: 'pão', cheese: 'queijo' };
const FROM_PT = Object.fromEntries(Object.entries(PT).map(([en, pt]) => [pt, en]));
const ENGINE = new TextEncoder().encode('moteur-4.0');

function attachment(raw, location, { corrupt = '', oversized = false, truncated = false } = {}) {
  const packed = zstdCompressSync(raw);
  return {
    served: oversized ? new Uint8Array(packed.byteLength + 1000) : truncated ? packed.subarray(0, -4) : packed,
    record: {
      attachment: { location, hash: corrupt === 'packed' ? 'f'.repeat(64) : sha(packed), size: packed.byteLength },
      decompressedHash: corrupt === 'raw' ? 'e'.repeat(64) : sha(raw)
    }
  };
}

function setup({ corrupt = '', oversized = false, truncated = false, engineVersion = '4.0', output = (text, pair) => (pair === 'en-pt' ? PT[text] ?? PT[WORDS[text]] : pair === 'pt-en' ? FROM_PT[text] : WORDS[text]) ?? `le ${text}` } = {}) {
  const files = new Map();
  const records = new Map();
  for (const [from, to] of [['en', 'fr'], ['fr', 'en'], ['en', 'pt'], ['pt', 'en']]) {
    records.set(`${from}${to}`, ['model', 'lex', 'vocab'].map((fileType) => {
      const location = `main-workspace/translations-models-v2/${fileType}-${from}${to}.zst`;
      const { served, record } = attachment(new TextEncoder().encode(`${fileType}-${from}${to}`), location, { corrupt, oversized, truncated });
      files.set(CDN + location, served);
      return { sourceLanguage: from, targetLanguage: to, version: '3.0', fileType, ...record };
    }));
  }
  const engineFile = attachment(ENGINE, 'main-workspace/translations-wasm-v2/engine.zst');
  files.set(CDN + 'main-workspace/translations-wasm-v2/engine.zst', engineFile.served);
  const network = [];
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    network.push(url);
    if (url.startsWith(CDN)) return new Response(files.get(url));
    if (url.includes('translations-wasm-v2')) return new Response(JSON.stringify({ data: [{ name: 'bergamot-translator', version: engineVersion, ...engineFile.record }] }));
    const params = new URL(url).searchParams;
    return new Response(JSON.stringify({ data: records.get(params.get('sourceLanguage') + params.get('targetLanguage')) }));
  }));
  const stores = new Map();
  vi.stubGlobal('caches', {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { match: async (url) => store.get(url)?.clone(), put: async (url, response) => { store.set(url, response); }, delete: async (url) => store.delete(url) };
    }
  });
  const worker = { models: [], translations: [], started: 0, instances: [] };
  vi.stubGlobal('Worker', class {
    constructor(url) {
      worker.started += 1;
      worker.url = String(url);
      this.listeners = {};
      this.calls = [];
      worker.instances.push(this.calls);
    }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    terminate() { worker.terminated = true; }
    postMessage({ id, name, args }) {
      let result = true;
      this.calls.push(name === 'loadTranslationModel' ? `load ${args[0].from}-${args[0].to}` : name);
      if (name === 'initialize') worker.engine = new TextDecoder().decode(args[0].wasm);
      if (name === 'loadTranslationModel') {
        worker.models.push(`${args[0].from}-${args[0].to}`);
        worker.modelBytes = new TextDecoder().decode(args[1].model);
      }
      if (name === 'translate') {
        const pair = args[0].models.map((m) => `${m.from}-${m.to}`).join('+');
        worker.translations.push(pair);
        result = args[0].texts.map(({ text }) => ({ target: { text: output(text, pair.split('+').at(-1)) } }));
      }
      queueMicrotask(() => this.listeners.message({ data: { id, result } }));
    }
  });
  const cdnHits = () => network.filter((url) => url.startsWith(CDN));
  return { cdnHits, worker, stores };
}

const cachedUrls = (stores) => [...(stores.get('kookia-translation')?.keys() ?? [])].filter((url) => url.startsWith(CDN));

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('l’app charge le worker de traduction là où le build le copie, avec le code de Firefox à côté', async () => {
  const { ENGINE_URL } = await import('../../src/services/translation/engine.js');
  const engine = translationEngine();
  expect(ENGINE_URL).toBe(`${engine.folder}translation-worker.js`);
  expect(engine.folder).toBe('translation/mozilla-v0.6.0/');
  expect(engine.files.map((f) => f.name)).toEqual(['translation-worker.js', 'bergamot-translator.js']);
});

it('télécharge chez Mozilla le moteur et les 3 fichiers compressés, vérifiés, une seule fois', async () => {
  const { cdnHits, worker } = setup();
  const { stopTranslation, translateTexts } = await import('../../src/services/translation/engine.js');
  const steps = [];
  const result = await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder', 'Lactel semi-skimmed milk'], onProgress: (p) => steps.push(p.phase) });
  expect(result).toEqual(['Milk powder', 'Semi-skimmed milk Lactel']);
  expect([worker.engine, worker.modelBytes]).toEqual(['moteur-4.0', 'model-enfr']);
  expect(worker.url).toMatch(/\/translation\/mozilla-v[\d.]+\/translation-worker\.js$/);
  expect(cdnHits()).toHaveLength(4);
  expect(steps).toContain('download');
  stopTranslation();
  await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] });
  expect(cdnHits()).toHaveLength(4);
  expect(worker.models).toEqual(['en-fr', 'en-fr']);
});

it('un fichier abîmé dans le cache est retéléchargé', async () => {
  const { cdnHits, stores } = setup();
  const { stopTranslation, translateTexts } = await import('../../src/services/translation/engine.js');
  await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] });
  stopTranslation();
  const store = stores.get('kookia-translation');
  const modelUrl = cachedUrls(stores).find((url) => url.includes('model-enfr'));
  const size = (await store.get(modelUrl).clone().arrayBuffer()).byteLength;
  store.set(modelUrl, new Response(new Uint8Array(size)));
  await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] });
  expect(cdnHits().filter((url) => url.includes('model-enfr'))).toHaveLength(2);
});

it('refuse un fichier dont l’empreinte compressée ou décompressée ne correspond pas, sans rien garder', async () => {
  for (const corrupt of ['packed', 'raw']) {
    vi.resetModules();
    const { stores } = setup({ corrupt });
    const { translateTexts } = await import('../../src/services/translation/engine.js');
    await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow('integrity');
    expect(cachedUrls(stores).some((url) => url.includes('translations-models'))).toBe(false);
  }
});

it('sans moteur de la génération attendue chez Mozilla, échec qui le dit, sans rien télécharger', async () => {
  const { cdnHits } = setup({ engineVersion: '5.0' });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow('no translation engine');
  expect(cdnHits()).toHaveLength(0);
});

it('un téléchargement coupé est signalé comme incomplet, sans rien garder', async () => {
  const { stores } = setup({ truncated: true });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow('model file incomplete');
  expect(cachedUrls(stores).some((url) => url.includes('translations-models'))).toBe(false);
});

it('refuse un fichier plus gros qu’annoncé, sans rien garder', async () => {
  const { stores } = setup({ oversized: true });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow();
  expect(cachedUrls(stores).some((url) => url.includes('translations-models'))).toBe(false);
});

it('contrôle d’abord le moteur sur 5 mots témoins : s’il traduit mal, rien n’est traduit et l’échec dit ce qu’il a rendu', async () => {
  const { worker } = setup({ output: () => 'to to to to to' });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow('engine check: milk → to to to to to');
  expect(worker.translations).toEqual(['en-fr']);
});

it('le contrôle se fait une fois par moteur démarré', async () => {
  const { worker } = setup();
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] });
  await translateTexts({ from: 'en', to: 'fr', texts: ['Heinz baked beans'] });
  expect(worker.translations).toEqual(['en-fr', 'en-fr', 'en-fr']);
});

it('rien d’utilisable pour aucun nom : échec qui dit ce que le moteur a rendu', async () => {
  setup({ output: (text) => (WORDS[text] ?? '') });
  const engine = await import('../../src/services/translation/engine.js');
  await expect(engine.translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder', 'Heinz baked beans'] })).rejects.toThrow('empty');
  vi.resetModules();
  setup({ output: (text) => WORDS[text] ?? 'x'.repeat(300) });
  const again = await import('../../src/services/translation/engine.js');
  await expect(again.translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow(`unusable output “${'x'.repeat(60)}”`);
});

it('un nom dont la traduction, marque comprise, dépasse 120 caractères n’est pas traduit', async () => {
  const FRENCH = 'céréales de riz soufflé au miel et aux morceaux d’amandes pour un petit déjeuner sain tous les matins à la maison';
  setup({ output: (text) => WORDS[text] ?? (text.startsWith('crispy') ? FRENCH : `le ${text}`) });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  const result = await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder', 'Kellogg’s Special crispy rice cereal with honey and almond pieces for a healthy breakfast every single morning at home'] });
  expect(FRENCH.length).toBeLessThanOrEqual(120);
  expect(result).toEqual(['Milk powder', null]);
});

it('du français au portugais : deux modèles, en passant par l’anglais', async () => {
  const { worker } = setup();
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await translateTexts({ from: 'fr', to: 'pt', texts: ['Galettes bretonnes'] });
  expect(worker.models).toEqual(['fr-en', 'en-pt']);
  expect(worker.translations).toEqual(['fr-en+en-pt', 'fr-en+en-pt']);
});

it('chaque couple de langues a son propre moteur, où tous les modèles sont créés avant de traduire (sinon le moteur de Mozilla plante)', async () => {
  const { worker } = setup();
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await translateTexts({ from: 'fr', to: 'en', texts: ['Galettes bretonnes'] });
  await translateTexts({ from: 'pt', to: 'en', texts: ['Pão de queijo'] });
  await translateTexts({ from: 'fr', to: 'pt', texts: ['Galettes bretonnes'] });
  expect(worker.instances).toEqual([
    ['initialize', 'load fr-en', 'translate', 'translate'],
    ['initialize', 'load pt-en', 'translate', 'translate'],
    ['initialize', 'load fr-en', 'load en-pt', 'translate', 'translate']
  ]);
});

it('s’arrête après 30 secondes sans rien à traduire, pour rendre la mémoire', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const { worker } = setup();
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] });
  expect(worker.terminated).toBeUndefined();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(worker.terminated).toBe(true);
});

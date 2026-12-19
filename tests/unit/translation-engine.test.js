import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createHash, webcrypto } from 'node:crypto';
import { translationEngine } from '../../build/translation-engine-plugin.js';

const CDN = 'https://firefox-settings-attachments.cdn.mozilla.net/';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

const WORDS = { lait: 'milk', beurre: 'butter', eau: 'water', pain: 'bread', fromage: 'cheese', milk: 'lait', butter: 'beurre', water: 'eau', bread: 'pain', cheese: 'fromage' };
const PT = { milk: 'leite', butter: 'manteiga', water: 'água', bread: 'pão', cheese: 'queijo' };

function setup({ corrupt = false, oversized = false, output = (text, pair) => (pair === 'en-pt' ? PT[text] ?? PT[WORDS[text]] : WORDS[text]) ?? `le ${text}` } = {}) {
  const files = new Map();
  const records = new Map();
  for (const [from, to] of [['en', 'fr'], ['fr', 'en'], ['en', 'pt']]) {
    const data = ['model', 'lex', 'vocab'].map((fileType) => {
      const bytes = new TextEncoder().encode(`${fileType}-${from}${to}`);
      const location = `main-workspace/translations-models/${fileType}-${from}${to}.bin`;
      files.set(CDN + location, bytes);
      return { fromLang: from, toLang: to, version: '2.0', fileType, attachment: { location, hash: corrupt ? 'f'.repeat(64) : sha(bytes), size: bytes.byteLength } };
    });
    records.set(`${from}${to}`, data);
  }
  const network = [];
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    network.push(url);
    if (url.startsWith(CDN)) return new Response(oversized ? new Uint8Array(files.get(url).byteLength + 1000) : files.get(url));
    const params = new URL(url).searchParams;
    return new Response(JSON.stringify({ data: records.get(params.get('fromLang') + params.get('toLang')) }));
  }));
  const stores = new Map();
  vi.stubGlobal('caches', {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { match: async (url) => store.get(url)?.clone(), put: async (url, response) => { store.set(url, response); } };
    }
  });
  const worker = { models: [], translations: [], started: 0 };
  vi.stubGlobal('Worker', class {
    constructor(url) {
      worker.started += 1;
      worker.url = String(url);
      this.listeners = {};
    }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    terminate() { worker.terminated = true; }
    postMessage({ id, name, args }) {
      let result;
      if (name === 'loadTranslationModel') worker.models.push(`${args[0].from}-${args[0].to}`);
      if (name === 'translate') {
        worker.translations.push(args[0].models.map((m) => `${m.from}-${m.to}`).join('+'));
        result = args[0].texts.map(({ text }) => ({ target: { text: output(text, args[0].models.at(-1).from + '-' + args[0].models.at(-1).to) } }));
      }
      queueMicrotask(() => this.listeners.message({ data: { id, result } }));
    }
  });
  return { network, worker, stores };
}

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('l’app charge le moteur de traduction là où le build le copie (version du paquet installé)', async () => {
  const { ENGINE_URL } = await import('../../src/services/translation/engine.js');
  const engine = translationEngine();
  expect(ENGINE_URL).toBe(`${engine.folder}translator-worker.js`);
  expect(engine.files.map((f) => f.name)).toEqual(['translator-worker.js', 'bergamot-translator-worker.js', 'bergamot-translator-worker.wasm']);
});

it('télécharge les 3 fichiers vérifiés une seule fois, puis les reprend du cache après l’arrêt du moteur', async () => {
  const { network, worker } = setup();
  const { stopTranslation, translateTexts } = await import('../../src/services/translation/engine.js');
  const steps = [];
  const result = await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder', 'Lactel semi-skimmed milk'], onProgress: (p) => steps.push(p.phase) });
  expect(result).toEqual(['Milk powder', 'Semi-skimmed milk Lactel']);
  expect(worker.url).toMatch(/\/translation\/bergamot-[\d.]+\/translator-worker\.js$/);
  expect(network.filter((url) => url.startsWith(CDN))).toHaveLength(3);
  expect(steps).toContain('download');
  stopTranslation();
  await translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] });
  expect(network.filter((url) => url.startsWith(CDN))).toHaveLength(3);
  expect(worker.models).toEqual(['en-fr', 'en-fr']);
});

it('refuse un fichier dont l’empreinte ne correspond pas, sans rien garder', async () => {
  const { stores } = setup({ corrupt: true });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow('integrity');
  expect([...(stores.get('kookia-translation')?.keys() ?? [])].some((url) => url.startsWith(CDN))).toBe(false);
});

it('refuse un fichier plus gros qu’annoncé, sans rien garder', async () => {
  const { stores } = setup({ oversized: true });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow();
  expect([...(stores.get('kookia-translation')?.keys() ?? [])].some((url) => url.startsWith(CDN))).toBe(false);
});

it('contrôle d’abord le moteur sur 5 mots témoins : s’il traduit mal (charabia), rien n’est traduit', async () => {
  const { worker } = setup({ output: () => 'to to to to to' });
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await expect(translateTexts({ from: 'en', to: 'fr', texts: ['Milk powder'] })).rejects.toThrow('engine check');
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

it('du français au portugais : deux modèles, en passant par l’anglais', async () => {
  const { worker } = setup();
  const { translateTexts } = await import('../../src/services/translation/engine.js');
  await translateTexts({ from: 'fr', to: 'pt', texts: ['Galettes bretonnes'] });
  expect(worker.models).toEqual(['fr-en', 'en-pt']);
  expect(worker.translations).toEqual(['fr-en+en-pt', 'fr-en+en-pt']);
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

self.importScripts('bergamot-translator.js');

const ALIGNMENTS = { model: 256, shortlist: 64, vocab: 64 };
const CONFIG = {
  'beam-size': '1',
  normalize: '1.0',
  'word-penalty': '0',
  'max-length-break': '128',
  'mini-batch-words': '1024',
  workspace: '128',
  'max-length-factor': '2.0',
  'skip-cost': 'true',
  'cpu-threads': '0',
  quiet: 'true',
  'quiet-translation': 'true',
  alignment: 'soft'
};

let bergamot = null;
let service = null;
const models = new Map();

function configText(precision) {
  const indent = '            ';
  return `\n${Object.entries({ ...CONFIG, 'gemm-precision': precision }).map(([key, value]) => `${indent}${key}: ${value}\n`).join('')}${indent}`;
}

function aligned(buffer, type) {
  const memory = new bergamot.AlignedMemory(buffer.byteLength, ALIGNMENTS[type]);
  memory.getByteArrayView().set(new Uint8Array(buffer));
  return memory;
}

const handlers = {
  initialize({ wasm }) {
    return new Promise((resolve, reject) => {
      const module = loadBergamot({
        INITIAL_MEMORY: 41_943_040,
        print: () => {},
        printErr: () => {},
        onAbort: () => reject(new Error('translation engine aborted')),
        onRuntimeInitialized: async () => {
          await Promise.resolve();
          bergamot = module;
          service = new bergamot.BlockingService({ cacheSize: 0 });
          resolve(true);
        },
        wasmBinary: wasm
      });
    });
  },

  loadTranslationModel({ from, to, precision }, { model, shortlist, vocabs }) {
    const vocabList = new bergamot.AlignedMemoryList();
    for (const vocab of vocabs) vocabList.push_back(aligned(vocab, 'vocab'));
    models.set(`${from}-${to}`, new bergamot.TranslationModel(from, to, configText(precision), aligned(model, 'model'), aligned(shortlist, 'shortlist'), vocabList, null));
    return true;
  },

  translate({ models: route, texts }) {
    const [first, second] = route.map(({ from, to }) => models.get(`${from}-${to}`));
    if (!first || (route.length > 1 && !second)) throw new Error('translation model missing');
    const messages = new bergamot.VectorString();
    const options = new bergamot.VectorResponseOptions();
    for (const { text } of texts) {
      messages.push_back(text);
      options.push_back({ qualityScores: false, alignment: false, html: false });
    }
    const responses = second ? service.translateViaPivoting(first, second, messages, options) : service.translate(first, messages, options);
    const output = texts.map((_, index) => ({ target: { text: responses.get(index).getTranslatedText() } }));
    for (const vector of [messages, options, responses]) vector.delete();
    return output;
  }
};

self.addEventListener('message', async ({ data }) => {
  const { id, name, args } = data ?? {};
  try {
    const handler = handlers[name];
    if (!handler) throw new Error(`unknown call ${name}`);
    self.postMessage({ id, result: await handler(...args) });
  } catch (error) {
    self.postMessage({ id, error: { message: `${name}: ${String(error?.message ?? error)}` } });
  }
});

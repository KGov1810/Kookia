import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ENGINE_FILES = ['translator-worker.js', 'bergamot-translator-worker.js', 'bergamot-translator-worker.wasm'];
const TYPES = { '.js': 'text/javascript', '.wasm': 'application/wasm' };

export function translationEngine() {
  const root = path.dirname(require.resolve('@browsermt/bergamot-translator/package.json'));
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  return { folder: `translation/bergamot-${version}/`, files: ENGINE_FILES.map((name) => ({ name, path: path.join(root, 'worker', name) })) };
}

export function translationEnginePlugin() {
  const engine = translationEngine();
  return {
    name: 'kookia-translation-engine',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const at = request.url?.indexOf(`/${engine.folder}`) ?? -1;
        const name = at === -1 ? '' : request.url.slice(at + engine.folder.length + 1).split('?')[0];
        const file = engine.files.find((f) => f.name === name);
        if (!file) return next();
        response.setHeader('content-type', TYPES[path.extname(file.name)]);
        response.end(fs.readFileSync(file.path));
      });
    },
    generateBundle() {
      for (const file of engine.files) this.emitFile({ type: 'asset', fileName: engine.folder + file.name, source: fs.readFileSync(file.path) });
    }
  };
}

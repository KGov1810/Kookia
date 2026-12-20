import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.js': 'text/javascript' };

export function translationEngine() {
  const vendor = path.join(ROOT, 'vendor', 'bergamot-translator');
  const release = /^\s*release:\s*(\S+)/m.exec(fs.readFileSync(path.join(vendor, 'moz.yaml'), 'utf8'))[1];
  const files = [
    { name: 'translation-worker.js', path: path.join(ROOT, 'src', 'services', 'translation', 'translation-worker.js') },
    { name: 'bergamot-translator.js', path: path.join(vendor, 'bergamot-translator.js') }
  ];
  const content = createHash('sha256');
  for (const file of files) content.update(fs.readFileSync(file.path));
  return { folder: `translation/mozilla-${release}-${content.digest('hex').slice(0, 10)}/`, files };
}

export function translationEnginePlugin() {
  const engine = translationEngine();
  return {
    name: 'kookia-translation-engine',
    config: () => ({ define: { __TRANSLATION_ENGINE_URL__: JSON.stringify(`${engine.folder}translation-worker.js`) } }),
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

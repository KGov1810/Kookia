import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';
import { doc, setDoc } from '../mocks/firebase-firestore.js';

const engine = vi.hoisted(() => ({ calls: [] }));

vi.mock('../../src/services/translation/engine.js', () => ({
  ENGINE_URL: 'translation/test/translation-worker.js',
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async ({ from, texts }) => {
    engine.calls.push(from);
    if (from === 'pt') throw new Error('loadTranslationModel: memory');
    return texts.map((text) => ({ 'Galettes bretonnes': 'Breton pancakes', 'Biscuits roses de Reims': 'Reims pink biscuits' })[text] ?? null);
  }
}));

test('Le moteur échoue pour une langue : les autres langues et les nouveaux noms sont traduits quand même, la langue en échec attend son tour', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-ERREUR';
  const F = `foyers/${CODE}/`;
  const prod = (name, lang, addedBy) => ({ name, expiry: iso(10), category: 'epicerie', categoryVersion: 2, quantity: '', count: 1, location: 'placard', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy, lang, createdAt: 1, image: '', imageUrl: '' });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/galettes', prod('Galettes bretonnes', 'fr', 'Kevin')],
    [F + 'produits/pao', prod('Pão de queijo congelado', 'pt', 'Laryssa')]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'en', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('traduction-erreur', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, tick } = P;
  const names = () => $$('.product-name').map((n) => n.textContent);
  const memory = () => globalThis.__db.docs.get(F + 'prix/traductions')?.entries ?? {};
  await tick(2500);
  log(JSON.stringify(engine.calls) === '["fr","pt"]', `Un passage par langue (${JSON.stringify(engine.calls)})`);
  log(names().includes('Breton pancakes') && memory()['galette bretonne']?.en === 'Breton pancakes', `Le français est traduit malgré l'échec du portugais (${names().join(', ')})`);
  await setDoc(doc(null, F + 'produits/biscuits'), prod('Biscuits roses de Reims', 'fr', 'Kevin'));
  await tick(2500);
  log(JSON.stringify(engine.calls) === '["fr","pt","fr"]', `Nouveau nom français traduit aussitôt, le portugais en échec attend son tour (${JSON.stringify(engine.calls)})`);
  log(memory()['biscuit rose de reim']?.en === 'Reims pink biscuits', `Nouveau nom partagé (${JSON.stringify(memory()['biscuit rose de reim'])})`);
  await click('[data-action="open-settings"]');
  const status = $('#translation-status')?.textContent.replace(/\s+/g, ' ').trim();
  log(status?.includes('Up to date: 1 name translated out of 1'), `Réglages : dernier passage réussi (${status})`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

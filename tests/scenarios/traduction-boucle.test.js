import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

const engine = vi.hoisted(() => ({ calls: [] }));

vi.mock('../../src/services/translation/engine.js', () => ({
  ENGINE_URL: 'translation/test/translation-worker.js',
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async ({ from, to, texts }) => {
    engine.calls.push({ from, to, texts });
    return texts.map((text) => (text === 'Galettes bretonnes' ? 'Breton pancakes' : text === 'Gâteau basque' ? `Basque cake ${'with cherry jam '.repeat(8)}` : text));
  }
}));

test('Ancienne traduction non vérifiée des versions 2.43 : le nom gardé tel quel n\'est traduit qu\'une fois, sans redessiner le stock en boucle', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-BOUCLE';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(10), category: 'epicerie', categoryVersion: 2, quantity: '', count: 1, location: 'placard', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Laryssa', lang: 'fr', createdAt: 1, image: 'data:image/png;base64,iVBORw0KGgo=', imageUrl: '', ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/whaou', prod('Galettes au beurre Whaou')],
    [F + 'produits/michel', prod('Galettes Saint Michel')],
    [F + 'produits/galettes', prod('Galettes bretonnes')],
    [F + 'produits/basque', prod('Gâteau basque')],
    [F + 'prix/langues', { members: { laryssa: { lang: 'fr', name: 'Laryssa', at: Date.now() } } }],
    [F + 'prix/traductions', { entries: { 'galette au beurre whaou': { src: 'fr', en: 'Whaou butter biscuits from before' }, 'galette saint michel': { src: 'fr', en: 'To to to to' } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'en', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('traduction-boucle', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, tick, w } = P;
  const names = () => $$('.product-name').map((n) => n.textContent);
  const entry = (key) => globalThis.__db.docs.get(F + 'prix/traductions').entries[key];
  await tick(80);
  let redraws = 0;
  new w.MutationObserver(() => { redraws += 1; }).observe($('#fridge-list'), { childList: true });
  await tick(2500);
  log(engine.calls.length === 1, `Un passage du moteur pour les 4 noms français (${engine.calls.length})`);
  await tick(30_000);
  log(engine.calls.length === 1, `Toujours un seul passage 30 secondes plus tard, même pour la traduction trop longue qui ne peut pas être gardée (${engine.calls.length})`);
  log(redraws <= 3, `Stock redessiné quelques fois seulement, pas toutes les 2 secondes (${redraws})`);
  log(entry('galette saint michel')?.kept?.en === true && !entry('galette saint michel')?.en, `Charabia des versions 2.43 remplacé par « gardé tel quel » (${JSON.stringify(entry('galette saint michel'))})`);
  log(entry('galette au beurre whaou')?.kept?.en === true && !entry('galette au beurre whaou')?.en, `Ancien texte non vérifié retiré, pas confirmé par erreur (${JSON.stringify(entry('galette au beurre whaou'))})`);
  log(names().includes('Galettes au beurre Whaou') && names().includes('Galettes Saint Michel') && names().includes('Breton pancakes'), `Stock : noms gardés tels quels, l'autre traduit (${names().join(', ')})`);
  log(!names().includes('Whaou butter biscuits from before'), 'L\'ancien texte non vérifié n\'est jamais affiché');
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

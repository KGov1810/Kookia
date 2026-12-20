import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

const engine = vi.hoisted(() => ({ calls: [] }));

vi.mock('../../src/services/translation/engine.js', () => ({
  ENGINE_URL: 'translation/test/translation-worker.js',
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async ({ from, texts }) => {
    engine.calls.push({ from, texts });
    return texts.map((text) => ({ 'Champignons de Paris blancs': 'White Paris mushrooms', 'Biscuits roses de Reims': 'Rose biscuits from Reims', 'Galettes Saint Michel': 'Galettes Saint Michel' })[text] ?? null);
  }
}));

test('Langue d\'origine notée à tort par une version précédente : corrigée à la traduction, et la traduction s\'affiche', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-LANGUE';
  const F = `foyers/${CODE}/`;
  const prod = (name) => ({ name, expiry: iso(10), category: 'epicerie', categoryVersion: 2, quantity: '', count: 1, location: 'placard', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Kevin', lang: 'en', createdAt: 1, image: '', imageUrl: '' });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/champignons', prod('Champignons de Paris blancs')],
    [F + 'produits/biscuits', prod('Biscuits roses de Reims')],
    [F + 'produits/galettes', prod('Galettes Saint Michel')],
    [F + 'prix/traductions', { entries: {
      'champignon de pari blanc': { src: 'en', fr: 'Champignons de blancs Paris', ok: { fr: true } },
      'biscuit rose de reim': { src: 'en', en: 'Reims pink biscuits of', ok: { en: true } },
      'galette saint michel': { src: 'en' }
    } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'en', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('traduction-langue', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $$, tick } = P;
  const names = () => $$('.product-name').map((n) => n.textContent);
  const memory = () => globalThis.__db.docs.get(F + 'prix/traductions').entries;
  await tick(2500);
  log(engine.calls.length === 1 && engine.calls[0].from === 'fr' && engine.calls[0].texts.length === 3, `Les trois noms français repartent au moteur, depuis le français (${JSON.stringify(engine.calls)})`);
  log(names().includes('White Paris mushrooms') && names().includes('Rose biscuits from Reims'), `Traductions affichées (${names().join(', ')})`);
  log(['champignon de pari blanc', 'biscuit rose de reim', 'galette saint michel'].every((key) => memory()[key]?.src === 'fr'), `Langue d'origine corrigée pour le foyer, aussi pour le nom gardé tel quel (${JSON.stringify(memory())})`);
  log(memory()['galette saint michel']?.kept?.en === true, 'Nom gardé tel quel noté « gardé »');
  await tick(30_000);
  log(engine.calls.length === 1, `Plus rien à retraduire ensuite (${engine.calls.length})`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

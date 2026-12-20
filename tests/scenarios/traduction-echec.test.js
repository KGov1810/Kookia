import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';
import { doc, setDoc } from '../mocks/firebase-firestore.js';

const engine = vi.hoisted(() => ({ calls: 0 }));

vi.mock('../../src/services/translation/engine.js', () => ({
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async ({ texts }) => {
    engine.calls += 1;
    return texts.map((text) => (text === 'Galettes bretonnes' ? 'Breton pancakes' : null));
  }
}));

test('Le moteur ne rend rien : rien d\'enregistré, échec expliqué dans Réglages, pas de nouvel essai aussitôt, mais un nouveau nom est traduit sans attendre', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-ECHEC';
  const F = `foyers/${CODE}/`;
  const prod = (name) => ({ name, expiry: iso(10), category: 'laitier', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Kevin', createdAt: 1, image: '', imageUrl: '' });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/beurre', prod('Beurre gastronomique')],
    [F + 'prix/traductions', { entries: { 'beurre gastronomique': { src: 'fr', en: 'Beurre gastronomique' } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'en', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('traduction-echec', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, click, tick, w } = P;
  await tick(80);
  let redraws = 0;
  let events = 0;
  new w.MutationObserver(() => { redraws += 1; }).observe($('#fridge-list'), { childList: true });
  const store = await import('../../src/data/store/index.js');
  store.subscribe((what) => { if (what === 'translations') events += 1; });
  await tick(2500);
  log(redraws === 0 && events === 0, `Rien de traduit : ni annonce de nouvelles traductions, ni stock redessiné pour rien (${events} annonce, ${redraws} redessin)`);
  log(engine.calls === 1, `Ancienne « traduction » identique au nom : retentée (${engine.calls} passage)`);
  const entry = globalThis.__db.docs.get(F + 'prix/traductions').entries['beurre gastronomique'];
  log(!entry.kept && entry.en === 'Beurre gastronomique', `Rien de nouveau enregistré (${JSON.stringify(entry)})`);
  await click('[data-action="open-settings"]');
  const status = $('#translation-status')?.textContent.replace(/\s+/g, ' ').trim();
  log(status?.includes('Failed, will retry later (the engine returned nothing)'), `Réglages : échec et raison (${status})`);
  await tick(5000);
  log(engine.calls === 1, `Pas de nouvel essai aussitôt (${engine.calls} passage)`);
  await setDoc(doc(null, F + 'produits/galettes'), { ...prod('Galettes bretonnes'), lang: 'fr' });
  await tick(2500);
  log(engine.calls === 2, `Nouveau produit : traduit sans attendre 10 minutes (${engine.calls} passages)`);
  const added = globalThis.__db.docs.get(F + 'prix/traductions').entries['galette bretonne'];
  log(added?.en === 'Breton pancakes', `Nouveau nom traduit et partagé (${JSON.stringify(added)})`);
  log(engine.calls === 2, 'Le nom resté sans traduction n\'est pas redemandé avec le nouveau');
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

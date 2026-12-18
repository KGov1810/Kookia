import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

const engine = vi.hoisted(() => ({ calls: 0 }));

vi.mock('../../src/services/translation/engine.js', () => ({
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async ({ texts }) => {
    engine.calls += 1;
    return texts.map(() => null);
  }
}));

test('Le moteur ne rend rien : rien d\'enregistré, échec expliqué dans Réglages, pas de nouvel essai aussitôt', async () => {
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
  const { $, click, tick } = P;
  await tick(2500);
  log(engine.calls === 1, `Ancienne « traduction » identique au nom : retentée (${engine.calls} passage)`);
  const entry = globalThis.__db.docs.get(F + 'prix/traductions').entries['beurre gastronomique'];
  log(!entry.kept && entry.en === 'Beurre gastronomique', `Rien de nouveau enregistré (${JSON.stringify(entry)})`);
  await click('[data-action="open-settings"]');
  const status = $('#translation-status')?.textContent.replace(/\s+/g, ' ').trim();
  log(status?.includes('Failed, will retry later (the engine returned nothing)'), `Réglages : échec et raison (${status})`);
  await tick(5000);
  log(engine.calls === 1, `Pas de nouvel essai aussitôt (${engine.calls} passage)`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

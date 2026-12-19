import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

const engine = vi.hoisted(() => ({ calls: 0 }));

vi.mock('../../src/services/translation/engine.js', () => ({
  ENGINE_URL: 'translation/bergamot-test/translator-worker.js',
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async () => {
    engine.calls += 1;
    return [];
  }
}));

test('Moteur déjà refusé sur l\'appareil : pas de nouvel essai, Réglages redit ce qu\'il avait rendu, même en anglais', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-REFUS';
  const F = `foyers/${CODE}/`;
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Sam' }],
    [F + 'produits/heinz', { name: 'Galettes bretonnes', expiry: iso(10), category: 'epicerie', categoryVersion: 2, quantity: '', count: 1, location: 'placard', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Kevin', lang: 'fr', createdAt: 1, image: '', imageUrl: '' }],
    [F + 'prix/langues', { members: { kevin: { lang: 'fr', name: 'Kevin', at: Date.now() } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Sam', alertDays: 2, language: 'en', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const refusal = JSON.stringify({ engine: 'translation/bergamot-test/translator-worker.js', reason: 'engine check: milk → ∅' });
  const P = await createPhone('traduction-refus', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings), 'kookia.translation.refused': refusal } });
  const { $, click, tick } = P;
  await tick(2500);
  log(engine.calls === 0, `Aucun essai du moteur (${engine.calls})`);
  await click('[data-action="open-settings"]');
  const status = $('#translation-status .translation-state')?.textContent.trim();
  log(status === 'Not possible on this device (the engine translates incorrectly here: milk → ∅)', `Settings : ${status}`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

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
    throw new Error('engine check: lait → to to to');
  }
}));

test('Moteur qui traduit mal sur l\'appareil : rien d\'affiché ni d\'enregistré, traduction désactivée et expliquée', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-CHECK';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(10), category: 'fruits', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Kevin', createdAt: 1, image: '', imageUrl: '', ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/carottes', prod('Carottes des sables')],
    [F + 'produits/heinz', prod('Heinz baked beans', { lang: 'en', addedBy: 'Sam' })],
    [F + 'produits/pao', prod('Pão de queijo congelado', { lang: 'pt', addedBy: 'Sam' })],
    [F + 'prix/langues', { members: { me: { lang: 'en', name: 'Kevin', at: Date.now() } } }],
    [F + 'prix/traductions', { entries: { 'carotte de sable': { src: 'en', fr: 'To to to to to to to to' } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('traduction-controle', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings), 'kookia.translation.refused': JSON.stringify({ engine: 'translation/mozilla-v0.5.0/translation-worker.js', reason: 'engine check: lait → to to' }) } });
  const { $, w, click, type, tick, $$ } = P;
  const names = () => $$('.product-name').map((n) => n.textContent);
  await tick(2500);

  log(names().includes('Carottes des sables') && !names().some((n) => n.startsWith('To to')), `Charabia d'une version précédente : ignoré, le nom d'origine revient (${names().join(', ')})`);
  log(engine.calls === 1, `Le refus d'un autre moteur n'empêche pas d'essayer celui-ci, une seule fois, même avec des noms de deux langues (${engine.calls})`);
  log(w.localStorage.getItem('kookia.translation.refused') === JSON.stringify({ engine: 'translation/bergamot-test/translator-worker.js', reason: 'engine check: lait → to to to' }), `Moteur noté comme refusé sur cet appareil, pour cette version, avec ce qu'il a rendu (${w.localStorage.getItem('kookia.translation.refused')})`);
  log(!globalThis.__db.docs.get(F + 'prix/traductions').entries['heinz baked bean'], 'Rien d\'enregistré pour le foyer');
  await click('.tab[data-tab="courses"]', 120);
  await type('#new-item', 'Oreo Thins');
  $('#add-item').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(2500);
  log(engine.calls === 1, `Plus d'essai du moteur ensuite (${engine.calls})`);
  await click('.tab[data-tab="frigo"]'); await click('[data-action="open-settings"]');
  const status = $('#translation-status .translation-state')?.textContent.trim();
  log(status === 'Impossible sur cet appareil (le moteur traduit mal ici : lait → to to to)', `Réglages : ${status}`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

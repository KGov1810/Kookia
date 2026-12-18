import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

test('Recettes : pas redessinées pour un simple changement de synchronisation', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'RECET-TESYN';
  const F = `foyers/${CODE}/`;
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/lait', { name: 'Lait', expiry: iso(3), category: 'laitier', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'dlc', barcode: '', addedBy: 'Kevin', createdAt: 1 }],
    [F + 'recettes/r1', { title: 'Crêpes', summary: '', difficulty: 'facile', totalMinutes: 20, prepMinutes: 10, servings: 2, language: 'fr', createdAt: 1, favorite: false, steps: ['Mélanger.'], ingredients: [{ name: 'lait', quantity: '50 cl', source: 'frigo', category: 'laitier' }] }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('recettes-sync', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, click, tick } = P;
  await tick(80);
  await click('.tab[data-tab="recettes"]', 120);
  const card = $('.recipe-card[data-id="r1"]');
  log(card, 'Recettes affichées');
  const { emit } = await import('../../src/data/store/state.js');
  emit('sync');
  await tick(40);
  log($('.recipe-card[data-id="r1"]') === card, 'Changement de synchronisation : l\'écran n\'est pas redessiné');
  emit('products');
  await tick(40);
  log($('.recipe-card[data-id="r1"]') && $('.recipe-card[data-id="r1"]') !== card, 'Stock changé : l\'écran est redessiné');
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

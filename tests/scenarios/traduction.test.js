import { test, expect, vi } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

const FAKE = { 'Heinz baked beans': 'Haricots blancs à la tomate Heinz', 'Peanut butter cups': null, 'Oreo Thins': 'Oreo Thins' };
const engine = vi.hoisted(() => ({ calls: [] }));

vi.mock('../../src/services/translation/engine.js', () => ({
  translationSupported: () => true,
  stopTranslation: () => {},
  translateTexts: async ({ from, to, texts, onProgress }) => {
    engine.calls.push({ from, to, texts });
    onProgress?.({ phase: 'download', done: 50, total: 100 });
    return texts.map((text) => FAKE[text] ?? null);
  }
}));

test('Noms d\'une autre langue du foyer traduits sur l\'iPhone, correction dans sa langue', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'TRADU-CTION';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(10), category: 'laitier', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Sam', createdAt: 1, image: '', imageUrl: '', ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/lactel', prod('Lactel semi-skimmed milk', { lang: 'en' })],
    [F + 'produits/heinz', prod('Heinz baked beans', { lang: 'en', category: 'conserves', location: 'placard' })],
    [F + 'produits/thins', prod('Oreo Thins', { lang: 'en', category: 'sucre', location: 'placard' })],
    [F + 'produits/timtam', prod('Tim Tam', { lang: 'en' })],
    [F + 'produits/danette', prod('Danette chocolat', { lang: 'fr', addedBy: 'Kevin' })],
    [F + 'produits/oreo', prod('Oreo', { addedBy: 'Inconnu' })],
    [F + 'produits/twinkies', prod('Twinkies', { lang: 'en' })],
    [F + 'courses/cups', { name: 'Peanut butter cups', quantity: '', checked: false, addedBy: 'Sam', lang: 'en', createdAt: 1 }],
    [F + 'prix/langues', { members: { sam: { lang: 'en', name: 'Sam', at: Date.now() } } }],
    [F + 'prix/traductions', { entries: { 'tim tam': { src: 'en', fr: 'Biscuits Tim Tam', ok: { fr: true } }, twinkie: { src: 'en', fr: 'Charabia non vérifié' } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('traduction', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings), 'kookia.translation.refused': 'translation/bergamot-0.4.9/translator-worker.js' } });
  const { $, $$, click, type, tick, w } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const names = () => $$('.product-name').map((n) => n.textContent);
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  const memory = () => globalThis.__db.docs.get(F + 'prix/traductions').entries;
  await tick(80);

  log(names().includes('Biscuits Tim Tam'), `Traduction vérifiée du foyer : affichée tout de suite (${names().join(', ')})`);
  log(names().includes('Twinkies') && !names().includes('Charabia non vérifié'), 'Traduction non vérifiée (versions 2.43.0 et 2.43.1) : ignorée');
  log(names().includes('Lait demi-écrémé Lactel'), 'Produit du lexique + marque : traduit tout de suite, sans moteur');
  log(names().includes('Heinz baked beans'), 'Avant la traduction : le nom d\'origine');
  await tick(2500);
  log(engine.calls.length === 1 && engine.calls[0].from === 'en' && engine.calls[0].to === 'fr', `Un seul passage du moteur, de l'anglais vers le français (${JSON.stringify(engine.calls)})`);
  log(JSON.stringify(engine.calls[0]?.texts) === JSON.stringify(['Heinz baked beans', 'Oreo Thins', 'Twinkies', 'Peanut butter cups']), `Seuls les noms anglais sans traduction vérifiée : ni « Tim Tam » (connu), ni « Lactel » (lexique), ni « Danette » (français), ni « Oreo » (langue inconnue) (${JSON.stringify(engine.calls[0]?.texts)})`);
  log(names().includes('Haricots blancs à la tomate Heinz') && names().includes('Danette chocolat') && names().includes('Oreo'), `Stock traduit (${names().join(', ')})`);
  const saved = memory()['heinz baked bean'];
  log(saved?.src === 'en' && saved?.fr === 'Haricots blancs à la tomate Heinz' && saved?.ok?.fr === true, `Traduction vérifiée partagée avec le foyer (${JSON.stringify(saved)})`);
  log(!memory()['peanut butter cup'], `Réponse vide du moteur : rien d'enregistré (${JSON.stringify(memory()['peanut butter cup'])})`);
  log(memory()['oreo thin']?.kept?.fr === true && !memory()['oreo thin']?.fr, `Nom rendu tel quel (marque seule) : noté « gardé » (${JSON.stringify(memory()['oreo thin'])})`);

  await click(row('Haricots blancs à la tomate Heinz').querySelector('.product-main'), 400);
  log(sheet().textContent.includes('« Heinz baked beans »'), 'Fiche : nom d\'origine indiqué');
  await type(sheet().querySelector('[name="name"]'), 'Haricots à la sauce tomate Heinz', 'input');
  await click(sheet().querySelector('[data-action="close"]'), 300);
  log(docs('produits').find((d) => d.id === 'heinz').name === 'Heinz baked beans', 'Correction : le produit garde son nom anglais');
  const fixed = memory()['heinz baked bean'];
  log(fixed?.fr === 'Haricots à la sauce tomate Heinz' && fixed?.manual?.fr === true, `Correction retenue pour le français seulement (${JSON.stringify(fixed)})`);
  log(names().includes('Haricots à la sauce tomate Heinz'), `Stock : nom corrigé (${names().join(', ')})`);
  await click(row('Oreo').querySelector('.product-main'), 400);
  await type(sheet().querySelector('[name="name"]'), 'Oreo double', 'input');
  await click(sheet().querySelector('[data-action="close"]'), 300);
  const oreo = docs('produits').find((d) => d.id === 'oreo');
  log(oreo.name === 'Oreo double' && oreo.lang === 'fr', `Nom non traduit changé sur cet iPhone : renommé, en français (${oreo.name}, ${oreo.lang})`);

  await click('.tab[data-tab="courses"]', 120);
  const shop = () => $$('.shop-text span').map((s) => s.textContent);
  log(shop().includes('Peanut butter cups'), `Sans traduction utilisable : le nom d'origine (${shop().join(', ')})`);
  await type('#new-item', 'Gâteau basque');
  $('#add-item').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(2500);
  log(docs('courses').find((d) => d.name === 'Gâteau basque')?.lang === 'fr', 'Nouvel article : sa langue est notée');
  log(engine.calls.length === 1, `Le nom resté sans traduction n'est pas renvoyé aussitôt au moteur (${engine.calls.length} passage)`);

  await click('.tab[data-tab="frigo"]'); await click('[data-action="open-settings"]');
  log($('#translation-status')?.textContent.includes('À jour : 2 noms traduits sur 4'), `Réglages : nombre de noms traduits (${$('#translation-status')?.textContent.trim()})`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

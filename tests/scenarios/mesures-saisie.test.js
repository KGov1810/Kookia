import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { tapProduce } from '../helpers/produce.js';

test('Mesures à la saisie : fruits et légumes, ticket de caisse, courses rangées', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'MESURES-SAISIE';
  const F = `foyers/${CODE}/`;
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'courses/persil', { name: 'Persil', quantity: '2', checked: true, addedBy: 'Kevin', lang: 'fr', createdAt: 1 }],
    [F + 'courses/jambon', { name: 'Jambon', quantity: '4', measure: 'tranche', checked: true, addedBy: 'Kevin', lang: 'fr', createdAt: 2 }],
    [F + 'courses/pommes', { name: 'Pommes', quantity: '6', checked: true, addedBy: 'Kevin', lang: 'fr', createdAt: 3 }],
    [F + 'prix/categories', { entries: { 'nom:roquette': { measure: 'barquette', at: 1 } } }],
    [F + 'prix/memoire', { prices: { 'nom:jambon': { price: 3, at: 1 }, 'nom:persil': { price: 0.9, at: 1 } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', claudeKey: 'sk-ant-x', model: 'claude-sonnet-5-5', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('mesures-saisie', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick, w } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const product = (name) => docs('produits').find((d) => d.name === name);
  const meta = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name)?.querySelector('.product-meta')?.textContent ?? '';
  await tick(80);

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="produce"]'), 400);
  const line = (name) => [...sheet().querySelectorAll('.produce-line')].find((l) => l.querySelector('[data-action="plus"]').dataset.name === name);
  await tapProduce(P, 'Persil');
  await tapProduce(P, 'Persil');
  await tapProduce(P, 'Ail');
  await tapProduce(P, 'Roquette');
  await tapProduce(P, 'Pommes');
  log(line('Persil').querySelector('output').textContent === '2 bottes', `Grille : persil « ${line('Persil').querySelector('output').textContent} »`);
  log(line('Persil').querySelector('.unit-toggle [aria-pressed="true"]').dataset.unit === 'g' && line('Pommes').querySelector('.unit-toggle [aria-pressed="true"]').dataset.unit === 'kg', 'Poids : gramme pour une botte, kilo pour les pommes');
  log(line('Ail').querySelector('output').textContent === '1 tête' && line('Pommes').querySelector('output').textContent === '1', 'Ail en tête, pommes à la pièce');
  log(line('Roquette').querySelector('output').textContent === '1 barquette', 'Roquette : la mesure choisie la dernière fois');
  await click(sheet().querySelector('.sheet-body [data-action="confirm"]'), 400);
  log(product('Persil').count === 2 && product('Persil').measure === '' && product('Roquette').measure === 'barquette', 'Enregistrés avec leur mesure');
  log(meta('Persil') === '2 bottes, au frigo' && meta('Roquette') === '1 barquette, au frigo', `Stock : « ${meta('Persil')} », « ${meta('Roquette')} »`);

  globalThis.fetch = async (url) => (String(url).includes('anthropic')
    ? { ok: true, status: 200, json: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', input: { produits: [
      { nom: 'Radis roses', texte_ticket: 'RADIS BOTTE', categorie: 'legumes', nombre: 1, contenance: '1 botte', lieu: 'frigo', alimentaire: true, liste: '', vignette: { visible: false }, prix: 1.2 },
      { nom: 'Coriandre', texte_ticket: 'CORIANDRE SACHET', categorie: 'legumes', nombre: 2, contenance: 'sachet', lieu: 'frigo', alimentaire: true, liste: '', vignette: { visible: false }, prix: 2 },
      { nom: 'Mâche', texte_ticket: 'MACHE SACHET 150G', categorie: 'legumes', nombre: 1, contenance: 'sachet de 150 g', lieu: 'frigo', alimentaire: true, liste: '', vignette: { visible: false }, prix: 2 },
      { nom: 'Jambon blanc', texte_ticket: 'JAMBON X4 TR', categorie: 'charcuterie', nombre: 1, contenance: '4 tranches', lieu: 'frigo', alimentaire: true, liste: '', vignette: { visible: false }, prix: 3 },
      { nom: 'Beurre doux', texte_ticket: 'BEURRE DX 250G', categorie: 'laitier', nombre: 2, contenance: '250 g', lieu: 'frigo', alimentaire: true, liste: '', vignette: { visible: false }, prix: 4 }
    ] } }] }) }
    : { ok: true, status: 200, json: async () => ({ hits: [] }) });
  w.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AAAA';
  globalThis.URL.createObjectURL = () => 'blob:fake';
  globalThis.URL.revokeObjectURL = () => {};
  globalThis.Image = class { set src(v) { this.naturalWidth = 1200; this.naturalHeight = 3000; setTimeout(() => this.onload(), 1); } };
  const create = w.document.createElement.bind(w.document);
  w.document.createElement = (tag) => {
    const el = create(tag);
    if (tag === 'input') el.click = () => setTimeout(() => {
      Object.defineProperty(el, 'files', { value: [new w.File(['x'], 'ticket.jpg', { type: 'image/jpeg' })] });
      el.dispatchEvent(new w.Event('change'));
    }, 5);
    return el;
  };
  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="ticket"]'), 400);
  await click(sheet().querySelector('[data-action="add-photo"]'), 60);
  await click(sheet().querySelector('[data-action="analyze"]'), 80);
  const receipt = (name) => [...sheet().querySelectorAll('.receipt-line')].find((l) => l.querySelector('input').value === name);
  log(receipt('Radis roses').querySelector('output').textContent === '1 botte' && receipt('Radis roses').querySelector('[data-field="quantity"]').value === '', 'Ticket : « 1 botte » lu comme mesure, le champ du poids reste libre');
  log(receipt('Coriandre').querySelector('output').textContent === '2 sachets', `Ticket : « ${receipt('Coriandre').querySelector('output').textContent} », la mesure écrite sur le ticket passe avant la botte proposée`);
  log(receipt('Beurre doux').querySelector('output').textContent === '2 plaquettes' && receipt('Beurre doux').querySelector('[data-field="quantity"]').value === '250', 'Ticket : 2 plaquettes de 250 g');
  log(receipt('Mâche').querySelector('output').textContent === '1 sachet' && receipt('Mâche').querySelector('[data-field="quantity"]').value === '150', 'Ticket : « sachet de 150 g » donne la mesure et le poids');
  log(receipt('Jambon blanc').querySelector('output').textContent === '1 paquet' && receipt('Jambon blanc').querySelector('[data-field="quantity"]').value === '4 tranches', 'Ticket : « 4 tranches » reste le contenu du paquet');
  await click(sheet().querySelector('.sheet-body [data-action="confirm"]'), 400);
  log(product('Coriandre').category === 'herbes' && product('Radis roses').category === 'legumes', 'Ticket : coriandre lue comme un légume, rangée dans Herbes');
  log(meta('Radis roses') === '1 botte, au frigo' && meta('Coriandre') === '2 sachets, au frigo' && meta('Beurre doux') === '2 plaquettes de 250 g, au frigo', `Stock : « ${meta('Radis roses')} », « ${meta('Coriandre')} », « ${meta('Beurre doux')} »`);

  await click('.tab[data-tab="courses"]');
  await click('[data-action="put-away-all"]', 400);
  const away = (name) => [...sheet().querySelectorAll('.put-away-line')].find((l) => l.textContent.includes(name));
  log(away('Persil').textContent.includes('2 bottes') && away('Jambon').textContent.includes('4 tranches') && away('Pommes').textContent.includes('6 ×'), `Ranger : « ${away('Persil').querySelector('.receipt-fields small')?.textContent} », « ${away('Jambon').querySelector('.receipt-fields small')?.textContent} »`);
  await click(sheet().querySelector('.sheet-body [data-action="confirm"]'), 400);
  log(product('Jambon').count === 4 && product('Jambon').measure === 'tranche' && meta('Jambon') === '4 tranches, au frigo', `Jambon rangé : « ${meta('Jambon')} »`);
  log(product('Jambon').unitPrice === null, `Prix du paquet (3 €) pas repris pour chaque tranche : ${product('Jambon').unitPrice}`);
  log(docs('produits').filter((d) => d.name === 'Persil').every((d) => d.unitPrice === 0.9), 'Prix de la botte repris pour une botte');
  log(docs('courses').length === 0, 'Liste de courses vidée');

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="manual"]'), 400);
  await type(sheet().querySelector('[name="name"]'), 'Persil', 'change');
  const price = () => sheet().querySelector('[name="price"]').value;
  log(price() === '0,90' || price() === '0,9', `Persil : dernier prix de la botte proposé (${price()})`);
  sheet().querySelector('.measure-select').value = 'sachet';
  sheet().querySelector('.measure-select').dispatchEvent(new w.Event('change', { bubbles: true }));
  await tick();
  log(price() === '', 'Passé en sachet : le prix de la botte n\'est plus proposé');
  await type(sheet().querySelector('[name="price"]'), '0,9');
  await click(sheet().querySelector('[data-action="save"]'), 400);
  const priced = globalThis.__db.docs.get(F + 'prix/memoire').prices['nom:persil'];
  log(priced.price === 0.9 && priced.measure === 'sachet', `Prix retenu avec sa mesure : ${priced.price} € le ${priced.measure}`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});

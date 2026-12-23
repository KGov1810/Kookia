// Scénario : Régimes, portions, calories, ticket de caisse.
import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

test("Régimes, portions, calories, ticket de caisse", async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'ZXCVB-NMKLP';
  const P0 = `foyers/${CODE}/produits/`, R0 = `foyers/${CODE}/recettes/`, C0 = `foyers/${CODE}/courses/`;
  const product = (name, days, extra = {}) => ({ name, expiry: iso(days), category: 'autre', quantity: '', count: 1, barcode: '', addedBy: 'Marie', createdAt: 1, image: '', imageUrl: '', ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Marie' }],
    [P0 + 'courgette', product('Courgettes', 1, { category: 'fruits_legumes' })],
    [P0 + 'poulet', product('Filet de poulet', 4, { category: 'viande' })],
    [R0 + 'ancienne', { title: 'Omelette aux courgettes', summary: '', difficulty: 'facile', totalMinutes: 15, prepMinutes: 5, servings: 2, batchCooking: false, storageDays: 0, storageTips: '', createdAt: 5, favorite: false, steps: ['Battre.'], usedProductIds: ['courgette'],
      ingredients: [{ name: 'Courgettes', quantity: '1', source: 'stock', productId: 'courgette' }, { name: 'Oignon', quantity: '1/2 oignon', source: 'placard', productId: null }] }],
    [C0 + 'lait', { name: 'Lait', quantity: '2', checked: false, addedBy: 'Marie', createdAt: 1 }],
    [C0 + 'farine', { name: 'Farine', quantity: '', checked: false, addedBy: 'Marie', createdAt: 2 }],
    [C0 + 'sel', { name: 'Sel', quantity: '', checked: false, addedBy: 'Marie', createdAt: 3 }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Paul', alertDays: 2, claudeKey: 'sk-ant-x', model: 'claude-sonnet-5-5', householdCode: CODE,
    firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('v4', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, text, w, tick } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (prefix) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const mine = () => $$('.list').at(-1);
  await tick(50);

  // Faux Claude : recettes ou ticket selon l'outil demandé
  let lastPrompt = '';
  const searches = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('openfoodfacts.org/cgi/search.pl')) { // photo cherchée par nom et marque
      searches.push(decodeURIComponent(String(url).split('search_terms=')[1].split('&')[0]));
      return { ok: true, status: 200, json: async () => ({ products: [
        { product_name_fr: 'Farine de blé T55', brands: 'Leclerc', image_front_small_url: 'https://images.openfoodfacts.org/leclerc.jpg' },
        { product_name_fr: 'Farine de blé T45', brands: 'Francine', image_front_small_url: 'https://images.openfoodfacts.org/francine.jpg' }] }) };
    }
    const body = JSON.parse(opts.body);
    const tool = body.tools[0].name;
    lastPrompt = body.messages[0].content.find((c) => c.type === 'text')?.text ?? '';
    globalThis.__images = body.messages[0].content.filter((c) => c.type === 'image').length;
    const input = tool === 'lister_produits'
      ? { produits: [
          { nom: 'Lait demi-écrémé', texte_ticket: 'LAIT 1/2 ECR 1L', categorie: 'laitier', nombre: 2, contenance: '1 L', marque: 'Lactel', vignette: { photo: 0, gauche: 0.04, haut: 0.1, droite: 0.24, bas: 0.18 } },
          { nom: 'Tomates', texte_ticket: 'TOMATE GRAPPE', categorie: 'fruits_legumes', nombre: 1, contenance: '' },
          { nom: 'Farine de blé', texte_ticket: 'FARINE T45 1KG', categorie: 'epicerie', nombre: 1, contenance: '1 kg', marque: 'Francine', vignette: { photo: 9, gauche: 4, haut: 10, droite: 24, bas: 18 } }] }
      : { recettes: [
          { titre: 'Gratin de courgettes', resume: 'Fondant.', difficulte: 'facile', temps_total_minutes: 35, temps_preparation_minutes: 10, portions: 3, regime: 'vegetarien', calories_par_portion: 420, batch_cooking: false, conservation_jours: 2, conseils_conservation: '',
            ingredients: [
              { nom: 'Courgettes', quantite: '3', valeur: 3, unite: '', source: 'stock', ref_stock: 'P1' },
              { nom: 'Pâtes', quantite: '300 g', valeur: 300, unite: 'g', source: 'a_acheter', ref_stock: '' },
              { nom: 'Crème', quantite: '20 cl', valeur: 20, unite: 'cl', source: 'a_acheter', ref_stock: '' },
              { nom: 'Sel', quantite: 'une pincée', valeur: 0, unite: '', source: 'placard', ref_stock: '' }], etapes: ['Cuire.'] },
          { titre: 'Poulet rôti', resume: 'Classique.', difficulte: 'facile', temps_total_minutes: 30, temps_preparation_minutes: 10, portions: 3, regime: 'omnivore', calories_par_portion: 650, batch_cooking: false, conservation_jours: 2, conseils_conservation: '',
            ingredients: [{ nom: 'Filet de poulet', quantite: '450 g', valeur: 450, unite: 'g', source: 'stock', ref_stock: 'P2' }], etapes: ['Rôtir.'] }] };
    return { ok: true, status: 200, json: async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', input }] }) };
  };

  console.log('\n— Personnes, régime, léger —');
  await click('.tab[data-tab="recettes"]');
  const servingsOut = () => $('.servings-pill output');
  log(servingsOut()?.textContent === '2 pers.', 'Par défaut : 2 personnes');
  await click('[data-action="servings-plus"]');
  log(servingsOut().textContent === '3 pers.' && JSON.parse(w.localStorage.getItem('frigo.settings.v1')).servings === 3, '3 personnes, choix mémorisé');
  log(mine().textContent.includes('Omelette'), 'Ancienne recette visible sans filtre');
  // Régime détaillé : fiche « Plus de filtres », appliqué tout de suite
  const setDiet = async (value) => {
    await click('[data-action="more-filters"]', 350);
    await click(sheet().querySelector(`[data-action="set-diet"][data-value="${value}"]`));
    await click(sheet().querySelector('[data-action="close"]'), 350);
  };
  await click('[data-action="quick-diet"]');
  log($('[data-action="quick-diet"]').getAttribute('aria-pressed') === 'true' && $('[data-action="quick-diet"]').textContent.includes('Végétarien'), 'Pastille « Végé » : végétarien');
  log(!mine().textContent.includes('Omelette') && text().includes('1 recette ancienne (sans régime, calories ou origine) est masquée'), 'Végétarien : ancienne recette masquée, avec explication');
  await click('[data-action="quick-light"]');
  log($('[data-action="quick-light"]').textContent.includes('Léger ≤ 500 kcal'), 'Pastille « Léger ≤ 500 kcal »');
  log(JSON.parse(w.localStorage.getItem('frigo.settings.v1')).recipeFilters?.diet === 'vegetarien' && JSON.parse(w.localStorage.getItem('frigo.settings.v1')).recipeFilters.light === true, 'Filtres mémorisés sur l\'iPhone');
  await click('[data-action="generate"]', 80);
  log(lastPrompt.includes('Pour 3 personnes') && lastPrompt.includes('végétariennes') && lastPrompt.includes('au plus 500 kcal'), 'Demande à Claude : 3 personnes, végétarien, 500 kcal max');
  const cards = [...mine().querySelectorAll('.recipe-card')];
  log(cards.length === 1 && cards[0].textContent.includes('Gratin de courgettes'), 'Filtres appliqués : seul le gratin végétarien et léger est affiché');
  log(cards[0].querySelector('.badge')?.textContent === 'Nouvelle' && cards[0].textContent.includes('35 min') && /Il manque|Tout est dans le stock/.test(cards[0].querySelector('.fit')?.textContent ?? '') && cards[0].querySelector('.recipe-thumb'), 'Carte : vignette du plat, « Nouvelle », 35 min, ce qui manque');
  await setDiet('vegan');
  log(!mine().querySelector('.recipe-card') && $('[data-action="clear-filters"]'), 'Vegan : le gratin végétarien (avec crème) disparaît ; bouton « Effacer les filtres »');
  await click('[data-action="clear-filters"]');
  log([...mine().querySelectorAll('.recipe-card')].length === 3 && $('[data-action="quick-light"]').getAttribute('aria-pressed') === 'false', 'Sans filtre : les 3 recettes');
  await setDiet('omnivore');
  const meat = [...mine().querySelectorAll('.recipe-card')];
  log($('[data-action="quick-diet"]').textContent === 'Viande, poisson' && meat.length === 1 && meat[0].textContent.includes('Poulet rôti'), '« Viande, poisson » : seul le poulet rôti est affiché');
  await click('[data-action="generate"]', 80);
  log(lastPrompt.includes('Toutes les recettes doivent contenir de la viande') && !lastPrompt.includes('Équilibre'), 'Demande à Claude : viande ou poisson dans toutes les recettes');
  await click('[data-action="quick-diet"]');
  await click('[data-action="generate"]', 80);
  log(lastPrompt.includes('Équilibre : au moins 2 des recettes contiennent de la viande') && lastPrompt.includes('ingrédients à acheter'), 'Sans filtre : au moins 2 recettes avec viande ou poisson demandées');

  console.log('\n— Portions et calories dans une recette —');
  await click([...mine().querySelectorAll('.recipe-card')].find((c) => c.textContent.includes('Gratin')), 400);
  const portionOut = () => sheet().querySelector('.stepper output');
  const ing = (name) => [...sheet().querySelectorAll('.ingredient')].find((r) => r.textContent.includes(name))?.querySelector('small').textContent;
  log(portionOut().textContent === '3' && ing('Pâtes').startsWith('300 g'), 'Recette pour 3 : 300 g de pâtes');
  log(sheet().textContent.includes('≈ 420 kcal par portion') && sheet().textContent.includes('Végétarien'), 'Calories par portion et régime affichés');
  await click(sheet().querySelector('[data-action="portions-plus"]'));
  log(portionOut().textContent === '4' && ing('Pâtes').startsWith('400 g') && ing('Crème').startsWith('27 cl') && ing('Courgettes').startsWith('4'), '4 portions : 400 g de pâtes, 27 cl de crème, 4 courgettes');
  log(ing('Sel').startsWith('une pincée'), '« une pincée » inchangée');
  log(sheet().textContent.includes('Quantités recalculées (recette prévue pour 3)'), 'Mention « Quantités recalculées »');
  await click(sheet().querySelector('[data-action="add-missing"]'));
  log(docs(C0).some((d) => d.name === 'Pâtes (400 g)' && d.quantity === ''), 'Aux courses : « Pâtes (400 g) » (poids ajusté, dans le nom)');
  w.navigator.share = async (data) => { globalThis.__shared = data.text; };
  await click(sheet().querySelector('[data-action="share"]'), 20);
  log(globalThis.__shared.includes('pour 4 portions') && globalThis.__shared.includes('- 400 g Pâtes') && globalThis.__shared.includes('environ 420 kcal'), 'Partage : quantités pour 4 et calories');
  await click(sheet().querySelector('[data-action="close"]'), 350);
  await click([...mine().querySelectorAll('.recipe-card')].find((c) => c.textContent.includes('Omelette')), 400);
  log(sheet().textContent.includes('Calories non estimées'), 'Ancienne recette : « Calories non estimées »');
  await click(sheet().querySelector('[data-action="portions-plus"]'));
  log(ing('Oignon').startsWith('1 oignon'), 'Ancienne recette recalculée : « 1/2 oignon » pour 3 au lieu de 2 → ¾ arrondi à « 1 oignon »');
  await click(sheet().querySelector('[data-action="close"]'), 350);
  await click('.tab[data-tab="frigo"]'); await click('[data-action="open-settings"]');
  await click('[data-action="kcal-minus"]');
  log($('#kcal-max').textContent === '450 kcal', 'Réglages : seuil léger « 450 kcal »');
  await click('.tab[data-tab="recettes"]');
  await click('[data-action="quick-light"]');
  log(text().includes('Léger ≤ 450 kcal'), 'Écran Recettes : « Léger ≤ 450 kcal »');
  await click('[data-action="quick-light"]');

  console.log('\n— Ticket de caisse —');
  w.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {}, set fillStyle(v) {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,VElDS0VU';
  globalThis.URL.createObjectURL = () => 'blob:fake'; globalThis.URL.revokeObjectURL = () => {};
  let badPhotos = 0; // prochaines photos illisibles
  globalThis.Image = class { set src(v) { if (badPhotos > 0) { badPhotos--; setTimeout(() => this.onerror?.(new Error('illisible')), 1); return; } this.naturalWidth = 1200; this.naturalHeight = 3000; setTimeout(() => this.onload(), 1); } };
  const origCreate = w.document.createElement.bind(w.document);
  let picked = 1; // photos choisies d'un coup dans la photothèque
  let lastInput = null;
  w.document.createElement = (tag) => {
    const el = origCreate(tag);
    if (tag === 'input') el.click = () => setTimeout(() => {
      lastInput = el;
      Object.defineProperty(el, 'files', { value: Array.from({ length: picked }, (_, i) => new w.File(['x'], `ticket${i}.jpg`, { type: 'image/jpeg' })) });
      el.dispatchEvent(new w.Event('change'));
    }, 5);
    return el;
  };
  await click('.tab[data-tab="frigo"]');
  await click('[data-action="add-menu"]');
  log(sheet().textContent.includes('Ticket de caisse'), 'Menu + : « Ticket de caisse »');
  await click(sheet().querySelector('[data-action="ticket"]'), 400);
  log(!sheet().querySelector('.receipt-photo') && sheet().querySelector('[data-action="add-photo"].primary')?.textContent.includes('Photographier le ticket'), 'Fiche du ticket ouverte d\'abord, sans menu de photo qui surgit');
  await click(sheet().querySelector('[data-action="add-photo"]'), 60);
  log(sheet().querySelectorAll('.receipt-photo').length === 1 && lastInput.multiple && !lastInput.hasAttribute('capture'), 'Photo du ticket ajoutée (photothèque, sélection multiple)');
  picked = 2;
  await click(sheet().querySelector('[data-action="add-photo"]'), 80);
  log(sheet().querySelectorAll('.receipt-photo').length === 3 && sheet().textContent.includes('Ajouter des photos'), 'Ticket long : 2 photos de plus choisies d\'un coup');
  picked = 9;
  await click(sheet().querySelector('[data-action="add-photo"]'), 150);
  log(sheet().querySelectorAll('.receipt-photo').length === 10 && !sheet().querySelector('[data-action="add-photo"]') && $('#toast').textContent.includes('10 photos au plus par ticket'), '10 photos au plus : les suivantes sont laissées, le bouton disparaît');
  for (let i = 0; i < 7; i++) await click(sheet().querySelectorAll('[data-action="remove-photo"]')[3]);
  log(sheet().querySelectorAll('.receipt-photo').length === 3 && sheet().querySelector('[data-action="add-photo"]'), 'Photos retirées : on peut en rajouter');
  badPhotos = 1; picked = 2;
  await click(sheet().querySelector('[data-action="add-photo"]'), 80);
  log(sheet().querySelectorAll('.receipt-photo').length === 4 && sheet().querySelector('.note.warn'), 'Une photo illisible puis une bonne : la bonne est ajoutée, l\'erreur reste affichée');
  await click(sheet().querySelectorAll('[data-action="remove-photo"]')[3]);
  await click(sheet().querySelector('[data-action="analyze"]'), 80);
  log(globalThis.__images === 3, 'Les 3 photos envoyées à Claude');
  const lines = () => [...sheet().querySelectorAll('.receipt-line')];
  log(lines().length === 3, '3 produits reconnus');
  const thumbOf = (name) => lines().find((l) => l.querySelector('input').value === name).querySelector('.thumb img')?.getAttribute('src') ?? '';
  log(thumbOf('Lait demi-écrémé').startsWith('data:image/jpeg'), `Capture de commande : image du lait découpée sur la photo (${thumbOf('Lait demi-écrémé').slice(0, 20)})`);
  await tick(60);
  log(thumbOf('Farine de blé') === 'https://images.openfoodfacts.org/francine.jpg' && searches.join() === 'Francine Farine de blé', `Cadre sur une photo qui n'existe pas : photo cherchée par nom et marque, la Farine de blé de la bonne marque (${searches.join()})`);
  log(!thumbOf('Tomates') && lines().find((l) => l.querySelector('input').value === 'Tomates').querySelector('.thumb').textContent.trim(), 'Tomates (sans marque) : pas de recherche, l\'emoji reste');
  const laitLine = lines().find((l) => l.querySelector('input').value === 'Lait demi-écrémé');
  const itemOf = (line) => line.closest('.receipt-item');
  log(laitLine.textContent.includes('« LAIT 1/2 ECR 1L »') && itemOf(laitLine).querySelector('.list-toggle')?.textContent.includes('Retirer « Lait » de la liste') && laitLine.querySelector('output').textContent === '2 briques', 'Lait : libellé du ticket, « Retirer « Lait » de la liste », nombre « 2 briques »');
  log(itemOf(lines().find((l) => l.querySelector('input').value === 'Farine de blé')).querySelector('.list-toggle')?.textContent.includes('« Farine »'), 'Farine reconnue sur la liste de courses');
  log(sheet().textContent.includes('Retirés de la liste de courses : Lait, Farine'), 'Annonce : Lait et Farine retirés de la liste');
  await click(lines().find((l) => l.querySelector('input').value === 'Tomates').querySelector('[data-action="toggle-line"]'));
  log(lines().find((l) => l.querySelector('input').value === 'Tomates').classList.contains('off') && sheet().textContent.includes('Ajouter 2 produits au stock'), 'Tomates décochées : 2 produits à ajouter');
  await click(lines().find((l) => l.querySelector('input').value === 'Farine de blé').querySelector('[data-action="line-plus"]'));
  await type(lines().find((l) => l.querySelector('input').value === 'Lait demi-écrémé').querySelector('input'), 'Lait');
  await click(sheet().querySelector('.sheet-body [data-action="confirm"]'), 350);
  const added = docs(P0).filter((d) => ['Lait', 'Farine de blé'].includes(d.name));
  log(added.find((d) => d.name === 'Lait')?.image.startsWith('data:image/jpeg') && added.find((d) => d.name === 'Farine de blé')?.imageUrl === 'https://images.openfoodfacts.org/francine.jpg', 'Images enregistrées avec les produits');
  log(added.length === 2 && added.every((d) => d.location === 'frigo' && d.dateKind === 'estimee' && d.expiry === iso(5)), 'Lait et farine (rangés au frigo) : date estimée ≈ 5 jours, plus « à compléter »');
  log(added.find((d) => d.name === 'Lait').count === 2 && added.find((d) => d.name === 'Lait').quantity === '1 L' && added.find((d) => d.name === 'Farine de blé').count === 2, 'Nombres et contenances repris (Lait 2 × 1 L, Farine × 2)');
  log(!docs(C0).some((d) => ['Lait', 'Farine'].includes(d.name)) && docs(C0).some((d) => d.name === 'Sel'), 'Lait et Farine retirés des courses, Sel conservé');
  log(!docs(P0).some((d) => d.name === 'Tomates'), 'Produit décoché non ajouté');

  console.log('\n— Lait du ticket : date estimée —');
  const titles = $$('h2.section').map((h) => h.childNodes[0].textContent.trim());
  log(!titles.includes('Date à compléter'), `Pas de section « Date à compléter » (${titles.join(' | ')})`);
  const laitRow = $$('.product').find((r) => r.textContent.includes('Lait'));
  log(laitRow.querySelector('.days b').textContent === '≈5' && laitRow.querySelector('.product-meta').textContent === '2 briques de 1 L, au frigo', 'Compteur « ≈5 », ligne courte « 2 briques de 1 L, au frigo »');
  log($('[data-badge="frigo"]').textContent === '1' && text().includes('1 produit à sauver'), 'Pastille et bannière : le lait (≈ 5 jours) n\'est pas à sauver');
  await click(laitRow.querySelector('.product-main'), 400);
  await click(sheet().querySelector('[data-action="quick"][data-days="7"]'));
  await click(sheet().querySelector('[data-action="save"]'), 350);
  log(docs(P0).find((d) => d.name === 'Lait').expiry === iso(7) && docs(P0).find((d) => d.name === 'Lait').dateKind === 'dlc' && $$('.product').find((r) => r.textContent.includes('Lait')).querySelector('.days b').textContent === '7', 'Date de l\'emballage : le lait passe en date limite (7 jours)');

  console.log('\n— Sans clé Claude —');
  await click('.tab[data-tab="frigo"]'); await click('[data-action="open-settings"]');
  await click('[data-action="delete-key"]');
  await click('.tab[data-tab="frigo"]');
  await click('[data-action="add-menu"]');
  log(sheet().textContent.includes('Nécessite une clé Claude'), 'Menu : « Nécessite une clé Claude »');
  await click(sheet().querySelector('[data-action="ticket"]'), 400);
  log(sheet().textContent.includes("nécessite une clé Claude : ajoutez-la dans Réglages"), 'Fiche ticket : explication claire');
  await click(sheet().querySelector('[data-action="close"]'), 350);
  console.log('\nErreurs JS :', P.errors.length ? P.errors : 'aucune');

});

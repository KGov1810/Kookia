import { PRODUCE_CATEGORIES as PRODUCE } from './categories.js';

export const PLAIN_MEASURE = 'unite';

export const MEASURE_GROUPS = [
  { id: 'fresh', measures: ['botte', 'tete', 'branche', 'grappe', 'barquette', 'sachet'] },
  { id: 'dairy', measures: ['tranche', 'plaquette', 'pot'] },
  { id: 'grocery', measures: ['boite', 'conserve', 'paquet', 'tablette', 'bocal', 'bouteille', 'brique'] },
  { id: 'meat', measures: ['filet', 'pave', 'steak', 'baguette'] }
];

export const MEASURE_IDS = [PLAIN_MEASURE, ...MEASURE_GROUPS.flatMap((group) => group.measures)];

export const GROUPED_MEASURES = ['botte', 'grappe', 'barquette', 'sachet', 'paquet', 'boite'];

export const BUNCHED_MEASURES = ['botte', 'tete'];

export const CUT_MEASURES = MEASURE_GROUPS.find((group) => group.id === 'meat').measures;

export const POURED_CATEGORIES = ['boisson', 'laitier', 'traiteur'];

export const VAGUE_WORDS = ['portion', 'portions', 'porción', 'porciones'];

export const MEASURE_SYNONYMS = {
  botte: 'bouquet bundle atado',
  tete: 'bulbe bulb bulbo',
  barquette: 'punnet charola',
  sachet: 'bolsita saquinho',
  tranche: 'loncha lonja',
  plaquette: 'motte',
  boite: 'carton',
  conserve: 'boîte tin enlatado',
  paquet: 'packet package',
  brique: 'briquette caja caixa'
};

export const PART_WORDS = {
  gousse: 'gousse caïeu clove diente dente',
  brin: 'brin tige sprig stem ramita ramo raminho',
  feuille: 'feuille leaf leaves hoja folha',
  poignee: 'poignée handful puñado punhado'
};

const DRY = ['feculents', 'legumineuses', 'patisserie', 'epicerie'];

export const FOOD_MEASURES = [
  { measure: PLAIN_MEASURE, categories: [...PRODUCE, 'sucre', 'laitier'], foods: ['Céleri-rave', 'Ail en poudre', 'Chocolat en poudre', 'Lait en poudre', 'Lait concentré sucré'] },
  {
    measure: 'botte', categories: PRODUCE, fresh: true, grams: 50, parts: { brin: 30, branche: 30, feuille: 100, poignee: 4, soupe: 10, cafe: 30 },
    foods: ['Persil', 'Coriandre', 'Ciboulette', 'Menthe', 'Basilic', 'Thym', 'Romarin', 'Laurier', 'Aneth', 'Estragon',
      'Cerfeuil', 'Sauge', 'Origan', 'Marjolaine', 'Oseille', 'Herbes fraîches']
  },
  { measure: 'botte', categories: PRODUCE, fresh: true, grams: 250, parts: { piece: 20 }, foods: ['Radis'] },
  { measure: 'botte', categories: PRODUCE, fresh: true, grams: 500, parts: { piece: 16 }, foods: ['Asperges'] },
  { measure: 'botte', categories: PRODUCE, fresh: true, grams: 300, parts: { piece: 5, brin: 5 }, foods: ['Oignons nouveaux'] },
  { measure: 'botte', categories: PRODUCE, fresh: true, grams: 600, parts: { branche: 10 }, foods: ['Céleri'] },
  { measure: 'botte', categories: PRODUCE, fresh: true, grams: 600, parts: { feuille: 8 }, foods: ['Blettes'] },
  { measure: 'botte', categories: PRODUCE, fresh: true, grams: 150, foods: [['Cresson', 'Watercress', 'Berro', 'Agrião']] },
  { measure: 'tete', categories: PRODUCE, grams: 60, parts: { gousse: 12, piece: 12 }, foods: ['Ail'] },
  { measure: 'grappe', categories: PRODUCE, fresh: true, grams: 500, foods: ['Raisin'] },
  { measure: 'barquette', categories: PRODUCE, fresh: true, grams: 250, parts: { piece: 15 }, foods: ['Fraises', 'Champignons', ['Tomates cerises', 'Cherry tomatoes', 'Tomates cherry', 'Tomate-cereja']] },
  { measure: 'barquette', categories: PRODUCE, fresh: true, grams: 125, foods: ['Framboises', 'Myrtilles', ['Mûres', 'Blackberries', 'Moras', 'Amoras'], ['Groseilles', 'Redcurrants', 'Grosellas', 'Groselhas']] },
  { measure: 'sachet', categories: [...PRODUCE, 'traiteur'], fresh: true, grams: 125, parts: { poignee: 4 }, foods: ['Mâche', 'Roquette', 'Épinards', 'Salade en sachet', 'Mesclun'] },
  { measure: 'plaquette', categories: ['laitier'], grams: 250, foods: ['Beurre', 'Beurre doux', 'Beurre demi-sel'] },
  { measure: 'pot', categories: ['laitier'], grams: 125, foods: ['Yaourt', 'Yaourt nature', 'Yaourt grec', 'Yaourt aux fruits', 'Crème dessert', 'Mousse au chocolat', 'Riz au lait'] },
  { measure: 'pot', categories: ['laitier', 'fromage', 'traiteur'], foods: ['Crème fraîche', 'Crème aigre', 'Fromage blanc', 'Skyr', 'Mascarpone', 'Ricotta', 'Fromage à tartiner', 'Houmous'] },
  { measure: 'brique', categories: ['laitier', 'boisson'], foods: ['Lait', 'Lait entier', 'Lait demi-écrémé', 'Lait écrémé', 'Lait sans lactose', "Lait d'amande", "Lait d'avoine", 'Lait de soja', 'Boisson végétale', 'Crème liquide'] },
  { measure: 'brique', categories: ['traiteur', 'conserves'], foods: ['Soupe', 'Soupe de légumes'] },
  { measure: 'sachet', categories: ['fromage', 'snacks', 'sucre'], foods: ['Fromage râpé', 'Emmental râpé', 'Chips', 'Bonbons'] },
  { measure: 'paquet', categories: ['charcuterie', 'poisson', 'fromage'], foods: ['Jambon', 'Jambon blanc', 'Jambon cru', 'Lardons', 'Bacon', 'Saumon fumé', 'Fromage en tranches'] },
  {
    measure: 'paquet', categories: [...DRY, 'sucre', 'boisson', 'boulangerie'],
    foods: ['Pâtes', 'Spaghetti', 'Penne', 'Coquillettes', 'Tagliatelles', 'Fusilli', 'Nouilles', 'Vermicelles', 'Riz', 'Riz basmati', 'Riz complet', 'Riz long', 'Riz thaï', 'Semoule', 'Quinoa',
      'Boulgour', 'Polenta', "Flocons d'avoine", 'Lentilles', 'Lentilles corail', 'Pois chiches', 'Haricots secs', 'Pois cassés', 'Farine', 'Farine complète', 'Sucre', 'Sucre en poudre', 'Sucre glace',
      'Sucre roux', 'Biscuits', 'Petits-beurre', 'Biscottes', 'Madeleines', 'Café', 'Café moulu', 'Café en grains', 'Pain de mie', 'Tortillas', 'Pains burger']
  },
  { measure: 'boite', categories: ['sucre', 'boisson', 'feculents'], foods: ['Céréales', 'Corn-flakes', 'Muesli', 'Capsules de café', 'Thé', 'Thé vert', 'Tisane'] },
  { measure: 'tablette', categories: ['sucre', 'patisserie'], foods: ['Chocolat', 'Chocolat noir', 'Chocolat au lait', 'Chocolat blanc', 'Chocolat pâtissier'] },
  { measure: 'pot', categories: ['sucre', 'condiments'], foods: ['Confiture', 'Confiture de fraises', "Confiture d'abricots", 'Miel', 'Pâte à tartiner', 'Beurre de cacahuète', 'Moutarde', 'Mayonnaise', 'Pesto', 'Sauce tomate'] },
  { measure: 'bocal', categories: ['condiments', 'conserves', 'snacks'], foods: ['Cornichons', 'Câpres', 'Olives', 'Olives vertes', 'Olives noires'] },
  {
    measure: 'bouteille', categories: ['condiments', 'boisson'],
    foods: ['Huile', "Huile d'olive", 'Huile de tournesol', 'Huile de colza', 'Huile de sésame', 'Vinaigre', 'Vinaigre balsamique', 'Vinaigre de cidre', 'Sauce soja', 'Ketchup', 'Eau', 'Eau minérale',
      'Eau gazeuse', "Jus d'orange", 'Jus de pomme', 'Jus de fruits', 'Jus de citron', 'Sirop', 'Soda', 'Cola', 'Limonade', 'Thé glacé', 'Bière', 'Vin', 'Vin rouge', 'Vin blanc', 'Vin rosé', 'Champagne', 'Cidre']
  },
  { measure: 'steak', categories: ['viande'], foods: ['Steak', 'Steaks hachés'] },
  { measure: 'filet', categories: ['poisson'], foods: ['Cabillaud', 'Merlu', ['Lieu', 'Pollock', 'Abadejo', 'Escamudo'], ['Merlan', 'Whiting', 'Merlán', 'Badejo'], ['Sole', 'Sole', 'Lenguado', 'Linguado']] },
  { measure: 'pave', categories: ['poisson'], foods: ['Saumon', 'Pavés de saumon'] },
  { measure: 'baguette', categories: ['boulangerie'], foods: ['Baguette'] }
];

export const CATEGORY_MEASURES = { conserves: 'conserve' };

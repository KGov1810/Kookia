// Kookia — Après ouverture : combien de jours un produit entamé se garde, au frigo et hors du frigo.
// Durées indicatives, d'après les étiquettes courantes (emballage bien refermé) ; la date reste modifiable dans la fiche.
//
// Chaque règle : [mots, jours au frigo, jours hors du frigo].
// - hors du frigo null : à garder au frais (sauce tomate, lait…) ; laissé dehors, il est à finir le lendemain ;
// - au frigo null : pas de date à raccourcir (miel, huile…), où qu'il soit rangé.

/**
 * Mots du nom. Le premier aliment nommé l'emporte (« Thon à l'huile » : le thon ; « Vinaigre de vin » : le vinaigre),
 * et une expression avant ses mots (« sauce soja » avant « sauce »).
 */
export const OPENED_WORDS = [
  ['lait de coco', 3, null], ['lait concentré', 7, null], ['crème de marrons', 7, null], ['pâte à tartiner', null, null],
  ['beurre de cacahuète', null, null], ['chou de bruxelles', null, null],
  ['sauce soja', 90, 90], ['fromage râpé', 5, null],
  ['lait', 4, null], ['crème', 4, null], ['yaourt', 2, null], ['beurre', 30, null], ['jus', 4, null], ['nectar', 4, null],
  ['smoothie', 2, null], ['vin', 5, 2], ['cidre', 3, 1], ['bière', 1, 1], ['soda', 3, 3], ['compote', 5, null],
  ['confiture', 30, null], ['miel', null, null], ['sirop', 90, 90], ['huile', null, null], ['vinaigre', null, null],
  ['sauce', 5, null], ['coulis', 5, null], ['pesto', 5, null], ['mayonnaise', 60, null], ['ketchup', 180, 30],
  ['moutarde', 365, 30], ['cornichon', 60, null], ['olive', 14, null], ['café', 30, 30], ['thon', 2, null],
  ['jambon', 3, null], ['lardon', 3, null], ['saumon', 2, null], ['tofu', 4, null], ['houmous', 4, null], ['mozzarella', 2, null]
];

/** Mêmes durées en anglais, espagnol et portugais (noms saisis dans la langue de l'iPhone). */
export const OPENED_WORDS_INTL = [
  ['coconut milk', 3, null], ['leche de coco', 3, null], ['leite de coco', 3, null], ['condensed milk', 7, null],
  ['leche condensada', 7, null], ['leite condensado', 7, null], ['soy sauce', 90, 90], ['salsa de soya', 90, 90],
  ['molho de soja', 90, 90], ['peanut butter', null, null], ['shredded cheese', 5, null], ['queso rallado', 5, null],
  ['queijo ralado', 5, null], ['milk', 4, null], ['leche', 4, null], ['leite', 4, null], ['cream', 4, null],
  ['crema', 4, null], ['nata', 4, null], ['yogurt', 2, null], ['yogur', 2, null], ['iogurte', 2, null],
  ['butter', 30, null], ['mantequilla', 30, null], ['manteiga', 30, null], ['juice', 4, null], ['jugo', 4, null],
  ['suco', 4, null], ['wine', 5, 2], ['vino', 5, 2], ['vinho', 5, 2], ['beer', 1, 1], ['cerveza', 1, 1], ['cerveja', 1, 1],
  ['jam', 30, null], ['mermelada', 30, null], ['geleia', 30, null], ['honey', null, null], ['mel', null, null],
  ['syrup', 90, 90], ['oil', null, null], ['aceite', null, null], ['azeite', null, null], ['vinegar', null, null],
  ['vinagre', null, null], ['salsa', 5, null], ['molho', 5, null], ['mayo', 60, null], ['mayonesa', 60, null],
  ['maionese', 60, null], ['mustard', 365, 30], ['mostaza', 365, 30], ['mostarda', 365, 30], ['pickle', 60, null],
  ['coffee', 30, 30], ['tuna', 2, null], ['atun', 2, null], ['atum', 2, null], ['ham', 3, null], ['jamon', 3, null],
  ['presunto', 3, null], ['salmon', 2, null], ['salmao', 2, null], ['hummus', 4, null]
];

/** Par catégorie, si aucun mot ne s'applique : [jours au frigo, jours hors du frigo]. */
export const OPENED_DAYS_BY_CATEGORY = {
  laitier: [4, null], fromage: [10, null], charcuterie: [3, null], viande: [2, null], volaille: [2, null],
  poisson: [1, null], traiteur: [2, null], conserves: [3, null], fruits: [3, null], legumes: [3, null],
  boisson: [5, 5], condiments: [30, 30]
};

/**
 * Fruits et légumes qu'on coupe (melon, potiron…) : entamés, ils suivent la règle de leur catégorie. Les autres se
 * prennent à la pièce (sachet de pommes de terre, filet d'oignons) : ce qui reste est entier, sa date ne change pas.
 */
export const CUT_PRODUCE_WORDS = 'melon pastèque ananas potiron potimarron courge citrouille butternut chou céleri avocat'
  + ' mangue papaye citron concombre watermelon sandia melancia pineapple piña abacaxi pumpkin calabaza abobora squash'
  + ' cabbage repollo repolho avocado aguacate abacate mango manga papaya mamao lemon limon limao cucumber pepino';

/** Un produit à garder au frais, laissé hors du frigo : à finir le lendemain. */
export const OUT_OF_FRIDGE_DAYS = 1;

/** Parts restantes proposées (« Combien en reste-t-il ? ») quand le poids d'une unité n'est pas connu. */
export const REMAINING_CHOICES = [0.75, 0.5, 0.25];

import { AISLES, AISLE_IDS } from '../../data/reference/aisles.js';

export function aisleOfCategory(category) {
  return AISLES.find((a) => a.categories.includes(category))?.id ?? 'autre';
}

export function orderedAisles(order) {
  const chosen = Array.isArray(order) ? [...new Set(order.filter((id) => AISLE_IDS.includes(id)))] : [];
  return [...chosen, ...AISLE_IDS.filter((id) => !chosen.includes(id))];
}

export function moveAisle(order, id, delta) {
  const list = orderedAisles(order);
  const from = list.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return list;
  [list[from], list[to]] = [list[to], list[from]];
  return list;
}

export function isDefaultAisleOrder(order) {
  return orderedAisles(order).every((id, i) => id === AISLE_IDS[i]);
}

export function groupByAisle(items, aisleOf, order) {
  const groups = new Map(orderedAisles(order).map((id) => [id, []]));
  items.forEach((item) => {
    const aisle = aisleOf(item);
    groups.get(AISLE_IDS.includes(aisle) ? aisle : 'autre').push(item);
  });
  return [...groups].filter(([, list]) => list.length).map(([aisle, list]) => ({ aisle, items: list }));
}

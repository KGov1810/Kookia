export const LOCATIONS = [
  { id: 'frigo', label: 'Frigo', at: 'au frigo' },
  { id: 'congelateur', label: 'Congélateur', at: 'au congélateur' },
  { id: 'placard', label: 'Placard', at: 'au placard' },
  { id: 'fruits', label: 'Fruits & légumes', at: 'avec les fruits et légumes' }
];

export function locationOf(id) {
  return LOCATIONS.find((l) => l.id === id) ?? LOCATIONS[0];
}

export const KINDS_BY_LOCATION = {
  frigo: ['dlc', 'ddm', 'estimee'],
  congelateur: ['congele', 'ddm'],
  placard: ['aucune', 'ddm', 'estimee'],
  fruits: ['estimee']
};

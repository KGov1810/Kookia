import { afterEach, describe, expect, it } from 'vitest';
import { rememberedMeasure, rememberedPlacement } from '../../src/data/store/placements.js';
import { state } from '../../src/data/store/state.js';

describe('rangement retenu', () => {
  afterEach(() => { state.placements = {}; });

  it('le code-barres passe avant le nom, qui complète ce qui manque', () => {
    state.placements = {
      'ean:123': { category: 'snacks', location: 'placard' },
      'nom:zorglub': { category: 'sucre', location: 'frigo', aisle: 'epicerie_sucree', measure: 'sachet' }
    };
    const aisle = rememberedPlacement({ name: 'Zorglub' }).aisle;
    expect(rememberedPlacement({ name: 'Zorglub', barcode: '123' })).toEqual({ category: 'snacks', location: 'placard', measure: 'sachet', ...(aisle ? { aisle } : {}) });
    expect(rememberedPlacement({ name: 'Zorglub' })).toMatchObject({ category: 'sucre', location: 'frigo', measure: 'sachet' });
  });

  it('valeur inconnue : ignorée', () => {
    state.placements = { 'nom:zorglub': { category: 'x', location: 'cave', aisle: 'y', measure: 'z' } };
    expect(rememberedPlacement({ name: 'Zorglub' })).toEqual({});
    expect(rememberedMeasure({ name: 'Zorglub' })).toBe('');
  });
});

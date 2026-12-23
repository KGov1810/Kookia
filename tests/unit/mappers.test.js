import { describe, expect, it } from 'vitest';
import { toMovement, toProduct } from '../../src/data/store/mappers.js';

const doc = (extra) => ({ name: 'Pommes', category: 'fruits', categoryVersion: 3, count: 2, location: 'fruits', dateKind: 'estimee', ...extra });

describe('produit lu dans Firestore', () => {
  it('les champs notés sont repris, les absents sont vides', () => {
    const kept = { frozenAt: '2026-12-01', lang: 'en', openedAt: '2026-12-02', barcode: '123', addedBy: 'Léa', quantity: '500 g', measure: 'sachet', expiry: '2026-12-31', image: 'a', imageUrl: 'b', createdAt: 5 };
    expect(toProduct('x', doc(kept))).toMatchObject(kept);
    expect(toProduct('x', doc({}))).toMatchObject({ frozenAt: '', lang: '', openedAt: '', barcode: '', addedBy: '', quantity: '', measure: '', expiry: '', image: '', imageUrl: '', createdAt: 0 });
  });

  it('au frais ou non : seul un vrai choix est gardé', () => {
    expect([true, false, undefined, null, 'oui'].map((cold) => toProduct('x', doc({ cold })).cold)).toEqual([true, false, null, null, null]);
  });

  it('nombre : entier, au moins 1 ; un produit vidé disparaît', () => {
    expect([1, 2.4, 0.5, undefined].map((count) => toProduct('x', doc({ count })).count)).toEqual([1, 2, 1, 1]);
    expect(toProduct('x', doc({ count: 0 }))).toBe(null);
  });

  it('fiche incomplète : réécrite en entier à la prochaine modification', () => {
    expect([{}, { count: undefined }, { location: '' }, { dateKind: '' }, { categoryVersion: 1 }].map((extra) => toProduct('x', doc(extra)).legacy)).toEqual([false, true, true, true, true]);
  });
});

describe('mouvement lu dans Firestore', () => {
  const move = (extra) => toMovement('m', { type: 'achat', name: 'Pommes', category: 'fruits', categoryVersion: 3, clientAt: 1, count: 0.5, location: 'placard', ...extra });

  it('part, lieu et valeurs manquantes', () => {
    expect(move({})).toMatchObject({ count: 0.5, location: 'placard', category: 'fruits' });
    expect(move({ count: 0, location: '', category: '' })).toMatchObject({ count: 1, location: 'frigo', category: 'autre' });
  });

  it('type inconnu ou sans date : ignoré', () => {
    expect([move({ type: 'autre' }), move({ clientAt: undefined })]).toEqual([null, null]);
  });
});

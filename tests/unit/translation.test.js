import { beforeEach, describe, expect, it } from 'vitest';
import { brandedFoodName, foodName, foodWords, isMachineTranslated } from '../../src/services/stock/food-names.js';
import { joinBrand, splitBrand } from '../../src/services/translation/brands.js';
import { setTranslationEntries, translationEntries, translationOf } from '../../src/services/translation/memory.js';
import { pendingTranslations } from '../../src/services/translation/pending.js';
import { engineFile, engineRecordsUrl, listedFiles, modelFiles, recordsUrl, translationRoute } from '../../src/services/translation/registry.js';
import { nameLanguages } from '../../src/services/translation/source-language.js';
import { cleanTranslation, prepareForTranslation } from '../../src/services/translation/text-cleanup.js';

const key = (name) => foodWords(name);

describe('mémoire des traductions du foyer', () => {
  beforeEach(() => setTranslationEntries({}));

  it('garde seulement des entrées valides', () => {
    setTranslationEntries({
      [key('Lactel milk')]: { src: 'en', fr: 'Lait Lactel', pt: '  Leite Lactel  ', es: 42, manual: { fr: true, xx: true }, ok: { pt: true } },
      'Pas une clé': { src: 'en', fr: 'x', ok: { fr: true } },
      [key('Vide')]: { src: 'fr', en: '', ok: { en: true } },
      [key('Trop long')]: { src: 'fr', en: 'x'.repeat(200), ok: { en: true } },
      [key('Langue inconnue')]: { src: 'de', fr: 'y', ok: { fr: true } },
      [key('Gardé')]: { src: 'fr', kept: { en: true, pt: true, es: 'oui' }, ok: { en: true, es: true } },
      [key('Non vérifié')]: { src: 'en', fr: 'Texte des versions 2.43.0 et 2.43.1', kept: { pt: true } },
      [key('Charabia')]: { src: 'en', fr: 'To to to to to to to', ok: { fr: true } }
    });
    expect(translationEntries()).toEqual({
      [key('Lactel milk')]: { src: 'en', fr: 'Lait Lactel', pt: 'Leite Lactel', manual: { fr: true }, ok: { pt: true } },
      [key('Vide')]: { src: 'fr' },
      [key('Trop long')]: { src: 'fr' },
      [key('Langue inconnue')]: { fr: 'y', ok: { fr: true } },
      [key('Gardé')]: { src: 'fr', kept: { en: true }, ok: { en: true } },
      [key('Non vérifié')]: { src: 'en' },
      [key('Charabia')]: { src: 'en' }
    });
  });

  it('donne la traduction dans une langue, jamais dans la langue d’origine', () => {
    setTranslationEntries({ [key('Lactel milk')]: { src: 'en', fr: 'Lait Lactel', en: 'Lactel milk (bis)', ok: { fr: true, en: true } } });
    expect([translationOf(key('Lactel milk'), 'fr'), translationOf(key('Lactel milk'), 'en'), translationOf(key('Inconnu'), 'fr')])
      .toEqual(['Lait Lactel', null, null]);
  });

  it('foodName : jamais de traduction automatique vers une langue où le nom existe déjà, sauf correction à la main', () => {
    setTranslationEntries({
      [key('Tomate grappe')]: { src: 'en', fr: 'Grappin de tomate', ok: { fr: true } },
      [key('Galettes bretonnes')]: { src: 'fr', en: 'Breton pancakes', fr: 'Galettes de Bretagne', ok: { en: true, fr: true } }
    });
    expect([foodName('Tomate grappe', 'fr'), isMachineTranslated('Tomate grappe', 'fr')]).toEqual(['Tomate grappe', false]);
    expect([foodName('Galettes bretonnes', 'en'), isMachineTranslated('Galettes bretonnes', 'en')]).toEqual(['Breton pancakes', true]);
    setTranslationEntries({ [key('Tomate grappe')]: { src: 'en', fr: 'Tomates en grappe', manual: { fr: true } } });
    expect(foodName('Tomate grappe', 'fr')).toBe('Tomates en grappe');
  });

  it('foodName : le lexique d’abord, puis la traduction du foyer, sinon le nom tel quel', () => {
    setTranslationEntries({ [key('Lactel milk')]: { src: 'en', fr: 'Lait Lactel', ok: { fr: true } }, [key('Milk')]: { src: 'en', fr: 'Lait de vache', ok: { fr: true } } });
    expect([foodName('Lactel milk', 'fr'), foodName('lactel  MILK', 'fr'), foodName('Lactel milk', 'en'), foodName('Milk', 'fr'), foodName('Danette', 'fr')])
      .toEqual(['Lait Lactel', 'Lait Lactel', 'Lactel milk', 'Lait', 'Danette']);
    expect([isMachineTranslated('Lactel milk', 'fr'), isMachineTranslated('Milk', 'fr'), isMachineTranslated('Danette', 'fr')]).toEqual([true, false, false]);
  });
});

describe('langue d’origine d’un nom', () => {
  const langs = (name) => [...(nameLanguages(name) ?? [])].sort();

  it('les langues où tous les mots connus du nom existent', () => {
    expect([langs('Lait Lactel'), langs('Lactel semi-skimmed milk'), langs('Manteiga com sal Aviação'), langs('Leche Lala')])
      .toEqual([['fr'], ['en'], ['pt'], ['es']]);
    expect(langs('Champignons de Paris blancs')).toEqual(['fr']);
    expect(langs('Tomate grappe')).toEqual(['es', 'fr', 'pt']);
  });

  it('aucune pour une marque seule ou un nom vide', () => {
    expect([nameLanguages('Danette'), nameLanguages('')]).toEqual([null, null]);
  });
});

describe('noms à traduire sur cet iPhone', () => {
  const members = { u1: { lang: 'en', name: 'Sam', at: Date.now() }, u2: { lang: 'fr', name: 'Kevin', at: Date.now() } };

  it('les noms hors lexique d’une autre langue, sans traduction connue', () => {
    const items = [
      { name: 'Heinz baked beans', lang: '', author: '' },
      { name: 'Lactel semi-skimmed milk', lang: 'en', author: 'Sam' },
      { name: 'Danette', lang: 'en', author: 'Sam' },
      { name: 'Nutella B-ready', lang: '', author: 'Sam' },
      { name: 'Galettes Bretonnes', lang: 'fr', author: 'Kevin' },
      { name: 'Milk', lang: 'en', author: 'Sam' },
      { name: 'Oreo', lang: '', author: 'Inconnu' },
      { name: 'Heinz baked beans', lang: 'en', author: 'Sam' }
    ];
    expect(pendingTranslations(items, 'fr', { members, entries: {} })).toEqual([
      { key: key('Heinz baked beans'), text: 'Heinz baked beans', from: 'en' },
      { key: key('Danette'), text: 'Danette', from: 'en' },
      { key: key('Nutella B-ready'), text: 'Nutella B-ready', from: 'en' }
    ]);
  });

  it('retente une « traduction » identique au nom d’origine, sauf si elle est corrigée à la main ou notée « gardée »', () => {
    const entries = {
      [key('Beurre gastronomique')]: { src: 'fr', en: 'Beurre gastronomique', ok: { en: true } },
      [key('Oreo double')]: { src: 'fr', kept: { en: true }, ok: { en: true } },
      [key('Galettes Bretonnes')]: { src: 'fr', en: 'Galettes Bretonnes', manual: { en: true } }
    };
    const items = ['Beurre gastronomique', 'Oreo double', 'Galettes Bretonnes'].map((name) => ({ name, lang: 'fr', author: 'Kevin' }));
    expect(pendingTranslations(items, 'en', { members, entries }).map((p) => p.text)).toEqual(['Beurre gastronomique']);
  });

  it('la langue de son propre iPhone ne dit rien de ses anciens noms ; les mots du lexique passent avant une langue déjà notée', () => {
    const now = { me: { lang: 'fr', name: 'Kevin', at: Date.now() }, sam: { lang: 'pt', name: 'Sam', at: Date.now() } };
    const items = [{ name: 'Oreo', lang: '', author: 'Kevin' }, { name: 'Bauducco', lang: '', author: 'Sam' }, { name: 'Carottes des sables', lang: '', author: 'Kevin' }];
    const entries = { [key('Carottes des sables')]: { src: 'en' } };
    expect(pendingTranslations(items, 'en', { members: now, entries, self: 'kevin' })).toEqual([
      { key: key('Bauducco'), text: 'Bauducco', from: 'pt' },
      { key: key('Carottes des sables'), text: 'Carottes des sables', from: 'fr' }
    ]);
  });

  it('jamais vers une langue où le nom existe déjà ; la langue de l’app à la saisie ne compte pas quand les mots la contredisent', () => {
    const items = [{ name: 'Tomate grappe', lang: 'en', author: 'Kevin' }, { name: 'Champignons de Paris blancs', lang: 'en', author: 'Kevin' }];
    expect(pendingTranslations(items, 'fr', { members, entries: {}, self: 'kevin' })).toEqual([]);
    expect(pendingTranslations(items, 'en', { members, entries: {}, self: 'kevin' })).toEqual([
      { key: key('Champignons de Paris blancs'), text: 'Champignons de Paris blancs', from: 'fr' }
    ]);
    const entries = { [key('Tomate grappe')]: { src: 'fr' } };
    expect(pendingTranslations(items, 'en', { members, entries, self: 'kevin' }).map((p) => [p.text, p.from])).toEqual([['Tomate grappe', 'fr'], ['Champignons de Paris blancs', 'fr']]);
    expect(pendingTranslations(items, 'fr', { members, entries: { [key('Tomate grappe')]: { src: 'pt' } }, self: 'kevin' })).toEqual([]);
  });

  it('une traduction vers la langue notée comme langue d’origine ne compte pas : le nom est retraduit', () => {
    const items = [{ name: 'Biscuits roses de Reims', lang: 'en', author: 'Kevin' }];
    const entries = { [key('Biscuits roses de Reims')]: { src: 'en', en: 'Reims pink biscuits of', ok: { en: true } } };
    expect(pendingTranslations(items, 'en', { members, entries, self: 'kevin' })).toEqual([{ key: key('Biscuits roses de Reims'), text: 'Biscuits roses de Reims', from: 'fr' }]);
  });

  it('rien quand la traduction existe déjà ou que la langue d’origine est connue du foyer', () => {
    const entries = { [key('Danette')]: { src: 'en', kept: { fr: true }, ok: { fr: true } }, [key('Kinder Bueno')]: { src: 'fr' } };
    const items = [{ name: 'Danette', lang: 'en', author: 'Sam' }, { name: 'Kinder Bueno', lang: '', author: 'Sam' }];
    expect(pendingTranslations(items, 'fr', { members, entries })).toEqual([]);
  });
});

describe('marques', () => {
  it('mises de côté : les mots en majuscule inconnus du lexique, le premier seulement si demandé', () => {
    expect(splitBrand('Lait demi-écrémé Lactel')).toEqual({ rest: 'Lait demi-écrémé', brand: 'Lactel' });
    expect(splitBrand('Lactel semi-skimmed milk')).toEqual({ rest: 'Lactel semi-skimmed milk', brand: '' });
    expect(splitBrand('Lactel semi-skimmed milk', { leading: true })).toEqual({ rest: 'semi-skimmed milk', brand: 'Lactel' });
    expect(splitBrand("Céréales Kellogg's Special K")).toEqual({ rest: 'Céréales', brand: "Kellogg's Special K" });
    expect(splitBrand('LACTEL lait')).toEqual({ rest: 'lait', brand: 'LACTEL' });
    expect(splitBrand('Oreo')).toEqual({ rest: 'Oreo', brand: '' });
    expect(splitBrand('Sirop Coca-Cola')).toEqual({ rest: 'Sirop', brand: 'Coca-Cola' });
  });

  it('jamais un mot pris au milieu du nom ; un groupe entre parenthèses est gardé tel quel', () => {
    expect(splitBrand("Parole d'éleveurs! - œufs (L'Oeuf de nos Villages)")).toEqual({ rest: "Parole d'éleveurs! - œufs", brand: "(L'Oeuf de nos Villages)" });
    expect(splitBrand('Champignons de Paris blancs')).toEqual({ rest: 'Champignons de Paris blancs', brand: '' });
    expect(splitBrand('10 Cordons bleus (Maître CoQ)')).toEqual({ rest: '10 Cordons bleus', brand: '(Maître CoQ)' });
    expect(splitBrand('Beurre gastronomique doux 82% MG PRESIDENT')).toEqual({ rest: 'Beurre gastronomique doux 82%', brand: 'MG PRESIDENT' });
    expect(splitBrand('Oreo Thins', { leading: true })).toEqual({ rest: '', brand: 'Oreo Thins' });
    expect(splitBrand('Galettes Saint Michel')).toEqual({ rest: 'Galettes', brand: 'Saint Michel' });
  });

  it('un nom de lieu après « de », « du », « of »… fait partie du nom, comme « d’Alsace »', () => {
    for (const name of ['Biscuits roses de Reims', 'Lentilles vertes du Puy', "Choucroute d'Alsace", 'Queijo da Serra', 'Jamón de Teruel']) {
      expect(splitBrand(name)).toEqual({ rest: name, brand: '' });
    }
  });

  it('un groupe entre parenthèses revient toujours à la fin, dans toutes les langues', () => {
    expect([joinBrand("Breeders' word! - eggs", "(L'Oeuf de nos Villages)", 'en'), joinBrand('Milk', 'Lactel (x6)', 'en'), joinBrand('Lait', 'Lactel (x6)', 'fr'), joinBrand('', '(Maître CoQ)', 'pt')])
      .toEqual(["Breeders' word! - eggs (L'Oeuf de nos Villages)", 'Lactel milk (x6)', 'Lait Lactel (x6)', '(Maître CoQ)']);
  });

  it('remises à leur place : devant en anglais, derrière ailleurs', () => {
    expect([joinBrand('Lait demi-écrémé', 'Lactel', 'fr'), joinBrand('Semi-skimmed milk', 'Lactel', 'en'), joinBrand('', 'Oreo', 'fr'), joinBrand('Lait', '', 'pt')])
      .toEqual(['Lait demi-écrémé Lactel', 'Lactel semi-skimmed milk', 'Oreo', 'Lait']);
  });

  it('produit du lexique + marque : traduit tout de suite, sans moteur', () => {
    expect([foodName('Lactel semi-skimmed milk', 'fr'), foodName('Lait demi-écrémé Lactel', 'pt'), foodName('Manteiga com sal Aviação', 'fr'), foodName('Yaourt nature Danone', 'en')])
      .toEqual(['Lait demi-écrémé Lactel', 'Leite semidesnatado Lactel', 'Beurre demi-sel Aviação', 'Danone plain yogurt']);
    expect([foodName('Lait demi-écrémé Lactel', 'fr'), foodName('Bouchées au chocolat', 'en'), brandedFoodName('Oreo', 'fr')])
      .toEqual(['Lait demi-écrémé Lactel', 'Bouchées au chocolat', null]);
    expect(isMachineTranslated('Lactel semi-skimmed milk', 'fr')).toBe(false);
  });
});

describe('texte envoyé au moteur et texte rendu', () => {
  it('en minuscules à l’envoi, sauf une majuscule voulue au milieu du nom (nom de lieu)', () => {
    expect(prepareForTranslation('Lait Demi-Écrémé LACTEL', 'fr')).toBe('lait demi-écrémé lactel');
    expect([prepareForTranslation('Champignons de Paris blancs', 'fr'), prepareForTranslation('Moutarde de Dijon', 'fr'), prepareForTranslation('Galettes Bretonnes', 'fr')])
      .toEqual(['champignons de Paris blancs', 'moutarde de Dijon', 'galettes bretonnes']);
  });

  it('sans article en tête, avec une majuscule, les marques gardent leurs majuscules', () => {
    expect(cleanTranslation('du lait demi-écrémé lactel.', 'fr', 'Lactel semi-skimmed milk')).toBe('Lait demi-écrémé Lactel');
    expect(cleanTranslation('the semi-skimmed milk', 'en', 'Lait demi-écrémé')).toBe('Semi-skimmed milk');
    expect(cleanTranslation('o azeite de oliva', 'pt', 'Olive oil')).toBe('Azeite de oliva');
    expect(cleanTranslation('la laitière', 'fr', 'La Laitière')).toBe('La Laitière');
  });

  it('rien d’utilisable : vide, démesuré ou mots répétés', () => {
    expect(cleanTranslation('  ', 'fr', 'Oreo')).toBe(null);
    expect(cleanTranslation('a'.repeat(200), 'fr', 'Oreo')).toBe(null);
    expect(cleanTranslation('To to to to to to to to to to', 'fr', 'Carottes des sables du Val de Loire')).toBe(null);
    expect(cleanTranslation('lait lait lait lait demi', 'fr', 'Semi-skimmed milk')).toBe(null);
    expect(cleanTranslation('Pommes de terre de four pour purée', 'fr', 'Oven mashing potatoes')).toBe('Pommes de terre de four pour purée');
  });
});

describe('modèles et moteur de Mozilla', () => {
  const record = (fileType, version, extra = {}) => ({
    sourceLanguage: 'fr', targetLanguage: 'en', version, fileType, name: `${fileType}.bin`,
    attachment: { location: `main-workspace/translations-models-v2/${fileType}-${version}.zst`, hash: 'a'.repeat(64), size: 1000 },
    decompressedHash: 'b'.repeat(64),
    ...extra
  });

  it('la dernière version 3.x, ses trois fichiers compressés avec leurs deux empreintes, sur le serveur de Mozilla', () => {
    const records = [record('model', '2.0'), record('lex', '2.0'), record('vocab', '2.0'), record('model', '3.0'), record('lex', '3.0'), record('vocab', '3.0'), record('model', '3.1'), record('lex', '3.1'), record('vocab', '3.1'), record('model', '4.0')];
    const files = modelFiles(records, 'fr', 'en');
    expect(files.version).toBe('3.1');
    expect(files.model).toEqual({ url: 'https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-models-v2/model-3.1.zst', hash: 'a'.repeat(64), size: 1000, rawHash: 'b'.repeat(64) });
    expect([files.lex.url.endsWith('lex-3.1.zst'), files.vocabs.length]).toEqual([true, 1]);
  });

  it('le réglage de calcul suit le nom du modèle, comme dans Firefox', () => {
    const set = (name) => [record('model', '3.0', { name }), record('lex', '3.0'), record('vocab', '3.0')];
    expect(modelFiles(set('model.fren.intgemm.alphas.bin'), 'fr', 'en').precision).toBe('int8shiftAlphaAll');
    expect(modelFiles(set('model.fren.intgemm8.bin'), 'fr', 'en').precision).toBe('int8shiftAll');
  });

  it('refuse un fichier douteux ou incomplet', () => {
    const bad = [record('model', '3.0', { attachment: { location: '../../evil.bin', hash: 'a'.repeat(64), size: 1000 } }), record('lex', '3.0'), record('vocab', '3.0')];
    expect(modelFiles(bad, 'fr', 'en')).toBe(null);
    expect(modelFiles([record('model', '3.0'), record('vocab', '3.0')], 'fr', 'en')).toBe(null);
    expect(modelFiles([record('model', '3.0', { attachment: { location: 'a/b.zst', hash: 'xyz', size: 1000 } }), record('lex', '3.0'), record('vocab', '3.0')], 'fr', 'en')).toBe(null);
    expect(modelFiles([record('model', '3.0', { decompressedHash: 'court' }), record('lex', '3.0'), record('vocab', '3.0')], 'fr', 'en')).toBe(null);
  });

  it('le moteur : la dernière version 4.x de bergamot-translator, celle du code de Firefox', () => {
    const wasm = (version, name = 'bergamot-translator') => ({ name, version, attachment: { location: `main-workspace/translations-wasm-v2/${version}.zst`, hash: 'c'.repeat(64), size: 1200 }, decompressedHash: 'd'.repeat(64) });
    expect(engineFile([wasm('3.0'), wasm('4.0'), wasm('4.2'), wasm('5.0'), wasm('9.9', 'fasttext-wasm')])).toEqual({
      version: '4.2', url: 'https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-wasm-v2/4.2.zst', hash: 'c'.repeat(64), size: 1200, rawHash: 'd'.repeat(64)
    });
    expect(engineFile([wasm('5.0')])).toBe(null);
  });

  it('fichiers encore utilisés d’après une liste de Mozilla gardée en cache : rien pour une liste d’une ancienne collection', () => {
    const records = [record('model', '3.0'), record('lex', '3.0'), record('vocab', '3.0'), record('model', '3.1'), record('lex', '3.1'), record('vocab', '3.1')];
    const cdn = 'https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-models-v2/';
    expect(listedFiles(recordsUrl('fr', 'en'), records)).toEqual([`${cdn}model-3.1.zst`, `${cdn}lex-3.1.zst`, `${cdn}vocab-3.1.zst`]);
    const wasm = { name: 'bergamot-translator', version: '4.0', attachment: { location: 'main-workspace/translations-wasm-v2/4.0.zst', hash: 'c'.repeat(64), size: 1200 }, decompressedHash: 'd'.repeat(64) };
    expect(listedFiles(engineRecordsUrl(), [wasm])).toEqual(['https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-wasm-v2/4.0.zst']);
    expect(listedFiles(recordsUrl('fr', 'en'), [])).toEqual([]);
    expect(listedFiles('https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models/records', records)).toBe(null);
    expect(listedFiles('https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-models/old.bin', records)).toBe(null);
  });

  it('adresses des listes et passage par l’anglais', () => {
    expect(recordsUrl('fr', 'en')).toBe('https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models-v2/records?sourceLanguage=fr&targetLanguage=en');
    expect(engineRecordsUrl()).toBe('https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-wasm-v2/records');
    expect([translationRoute('fr', 'en'), translationRoute('en', 'pt'), translationRoute('fr', 'pt')]).toEqual([[['fr', 'en']], [['en', 'pt']], [['fr', 'en'], ['en', 'pt']]]);
  });
});

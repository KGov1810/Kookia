import { BAKERY } from './bakery.js';
import { DAIRY } from './dairy.js';
import { DRINKS } from './drinks.js';
import { HOUSEHOLD } from './household.js';
import { MEAT } from './meat.js';
import { PANTRY } from './pantry.js';
import { SEASONING } from './seasoning.js';
import { SWEET } from './sweet.js';

export const GROCERIES = [...DAIRY, ...PANTRY, ...SEASONING, ...SWEET, ...BAKERY, ...MEAT, ...DRINKS, ...HOUSEHOLD];

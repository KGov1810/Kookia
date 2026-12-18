import { loadSettings } from './settings-storage.js';

export const state = {
  settings: loadSettings(),
  products: [],
  shopping: [],
  recipes: [],
  connected: false,
  reconnecting: false,
  fromCache: true,
  pending: false,
  error: null,
  historyError: null,
  movements: [],
  movementsLoaded: false,
  movementsError: null,
  purchases: [],
  prices: {},
  placements: {},
  shelfDays: {},
  shelfDaysLoaded: false,
  productsLoaded: false,
  languages: {},
  plan: null,
  translation: { phase: 'idle' },
  aisleOrder: null,
  endedPlan: null,
  lastSync: null
};

const subscribers = new Set();

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function emit(what) {
  for (const fn of subscribers) {
    try {
      fn(what);
    } catch (error) {
      console.error(error);
    }
  }
}

import { collection, disableNetwork, enableNetwork, onSnapshot } from 'firebase/firestore';
import { t } from '../../services/i18n/i18n.js';
import { db, ensureFirebase, signIn } from './connection.js';
import { errorMessage } from './errors.js';
import { estimateMissingDates } from './fridge-dates.js';
import { purgeHistory } from './history.js';
import { firebaseConfig } from './household-codes.js';
import { toProduct, toRecipe, toShoppingItem } from './mappers.js';
import { stopMovements } from './movements.js';
import { publishLanguage } from './languages.js';
import { listenPrices } from './prices.js';
import { scheduleTranslations, watchTranslations } from './translations.js';
import { removeEmptied } from './products.js';
import { stopPurchases } from './purchases.js';
import { rememberRecipeLinks } from './recipes.js';
import { partnerName } from './selectors.js';
import { emit, state } from './state.js';

let unsubscribers = [];

const meta = {};

export async function start() {
  const code = state.settings.householdCode;
  if (!code || unsubscribers.length || !ensureFirebase()) return;
  try {
    await signIn();
  } catch (error) {
    state.error = errorMessage(error);
    emit('sync');
    return;
  }
  if (unsubscribers.length) return;
  const listen = (name, key, map) => onSnapshot(
    collection(db, 'foyers', code, name),
    { includeMetadataChanges: true },
    (snapshot) => {
      const changed = !meta[key] || snapshot.docChanges().length > 0;
      if (changed) state[key] = snapshot.docs.map((d) => map(d.id, d.data())).filter(Boolean);
      meta[key] = { fromCache: snapshot.metadata.fromCache, pending: snapshot.metadata.hasPendingWrites };
      const metas = Object.values(meta);
      state.fromCache = metas.some((m) => m.fromCache);
      state.pending = metas.some((m) => m.pending);
      if (!snapshot.metadata.fromCache) {
        state.error = null;
        state.lastSync = new Date();
        if (key === 'products' || key === 'recipes') rememberRecipeLinks(state.products);
        if (key === 'products') {
          state.productsLoaded = true;
          removeEmptied(snapshot.docs);
        }
      }
      emit(changed ? key : 'sync');
      if (key === 'products') estimateMissingDates();
    },
    (error) => {
      state.error = errorMessage(error);
      stop();
      emit('sync');
    }
  );
  purgeHistory();
  unsubscribers = [
    listen('produits', 'products', toProduct),
    listen('courses', 'shopping', toShoppingItem),
    listen('recettes', 'recipes', toRecipe),
    listenPrices(code, estimateMissingDates)
  ];
  state.connected = true;
  publishLanguage();
  watchTranslations();
  scheduleTranslations();
  emit('sync');
}

export function stop() {
  unsubscribers.forEach((u) => u());
  unsubscribers = [];
  Object.keys(meta).forEach((key) => delete meta[key]);
  stopMovements();
  stopPurchases();
  state.connected = false;
}

let refreshing = null;

async function refreshConnection() {
  if (!db || refreshing) return refreshing;
  state.reconnecting = true;
  emit('sync');
  refreshing = (async () => {
    try {
      await disableNetwork(db);
      await enableNetwork(db);
    } catch (error) {
      console.warn('Reconnexion Firestore :', error);
    } finally {
      state.reconnecting = false;
      refreshing = null;
      emit('sync');
    }
  })();
  return refreshing;
}

export async function resume() {
  if (!state.connected) {
    await start();
    return;
  }
  await refreshConnection();
}

export async function reconnect() {
  stop();
  state.error = null;
  emit('sync');
  await refreshConnection();
  await start();
}

function syncState() {
  if (!firebaseConfig()) return ['sync.noFirebase'];
  if (!state.settings.householdCode) return ['sync.noHousehold'];
  if (state.error) return ['sync.error'];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return [state.pending ? 'sync.offlinePending' : 'sync.offline'];
  }
  if (state.reconnecting) return ['sync.refreshing'];
  if (!state.connected || (state.fromCache && !state.lastSync)) return ['sync.connecting'];
  if (state.fromCache) return [state.pending ? 'sync.offlinePending' : 'sync.offline'];
  if (state.pending) return ['sync.sending'];
  const partner = partnerName();
  return partner ? ['sync.okWith', { name: partner }] : ['sync.ok'];
}

export function syncLabel() {
  return t(...syncState());
}

export function isSynced() {
  return syncState()[0].startsWith('sync.ok');
}

import { state } from '../../data/store/state.js';
import { DEFAULT_STATS_PERIOD } from '../../services/stats/periods.js';

export const screen = document.getElementById('screen');

export const NO_FILTERS = Object.freeze({ difficulty: '', maxMinutes: 0, batchOnly: false, diet: '', light: false, origins: [], wish: '' });

function savedFilters() {
  const saved = state.settings.recipeFilters ?? {};
  return { ...NO_FILTERS, ...saved, origins: Array.isArray(saved.origins) ? [...saved.origins] : [], wish: '' };
}

export const ui = {
  tab: 'frigo',
  search: '',
  location: '',
  priority: new Set(),
  customPriority: false,
  filters: savedFilters(),
  recipeTab: '',
  freshIds: new Set(),
  generating: false,
  recipeNote: null,
  recipeMode: 'idees',
  week: { busy: '', note: null, slotBusy: -1, showPast: false },
  stats: { period: DEFAULT_STATS_PERIOD, month: '', what: '', location: '', person: '', table: false },
  settingsPage: '',
  editName: false,
  onboarding: { text: '', joinText: '', name: '', invite: '', message: null, busy: false }
};

export function currentFilters() {
  return { ...ui.filters, lightMax: state.settings.lightMaxKcal || 500 };
}

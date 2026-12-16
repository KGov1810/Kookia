import { toast } from '../../components/toast.js';
import { t } from '../../services/i18n/i18n.js';

const loading = new Set();

export function lazy(load, name) {
  return (...args) => {
    const pending = load().then((module) => module[name](...args), (error) => {
      console.error(error);
      toast(t('common.loadFailed'));
    });
    loading.add(pending);
    pending.finally(() => loading.delete(pending));
    return pending;
  };
}

export function lazyLoaded() {
  return Promise.all(loading);
}

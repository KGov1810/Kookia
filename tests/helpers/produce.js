import { PRODUCE } from '../../src/data/reference/produce.js';

export async function tapProduce({ $$, click }, name) {
  const sheet = () => $$('.sheet').at(-1);
  const { type } = PRODUCE.find((item) => item.name === name);
  const tab = sheet().querySelector(`[data-action="set-group"][data-value="${type}"]`);
  if (tab.getAttribute('aria-selected') !== 'true') await click(tab);
  await click([...sheet().querySelectorAll('.produce-chip')].find((chip) => chip.dataset.name === name));
}

import { expect, it } from 'vitest';
import { html, renderHTML } from '../../src/components/html.js';

it('ne remplace pas une liste dont le contenu ne change pas, pour ne pas recharger ses photos', () => {
  document.body.innerHTML = '<div id="list"></div>';
  renderHTML('#list', html`<img src="a.png" alt=""><p>${'A'}</p>`);
  const photo = document.querySelector('#list img');
  renderHTML('#list', html`<img src="a.png" alt=""><p>${'A'}</p>`);
  expect(document.querySelector('#list img')).toBe(photo);
  renderHTML('#list', html`<img src="a.png" alt=""><p>${'B'}</p>`);
  expect(document.querySelector('#list img')).not.toBe(photo);
  expect(document.querySelector('#list p').textContent).toBe('B');
});

it('redessine une liste recréée, même avec le même contenu', () => {
  document.body.innerHTML = '<div id="list"></div>';
  renderHTML('#list', html`<p>${'A'}</p>`);
  document.body.innerHTML = '<div id="list"></div>';
  renderHTML('#list', html`<p>${'A'}</p>`);
  expect(document.querySelector('#list p')?.textContent).toBe('A');
});

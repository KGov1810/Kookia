import { screen } from '../app/ui-state.js';
import { consume, consumeAll } from './stock-gestures.js';

const CONSUME_AT = 96;
const ALL_SHARE = 0.55;
const OPEN_AT = 48;
const START = 10;

let drag = null;
let openRow = null;
let swallow = null;

const buttonsWidth = (row) => row.querySelector('.swipe-buttons')?.offsetWidth || 168;

function allAt(row) {
  if (Number(row.dataset.units) <= 1) return Infinity;
  return Math.max(CONSUME_AT + 70, Math.round(row.offsetWidth * ALL_SHARE));
}

function place(row, x, animate) {
  const front = row.querySelector('.product-front');
  if (!front) return;
  front.style.transition = animate ? '' : 'none';
  front.style.transform = x ? `translateX(${x}px)` : '';
  row.classList.toggle('swipe-right', x > 0);
  row.classList.toggle('swipe-left', x < 0);
  row.classList.toggle('swipe-all', x >= allAt(row));
}

export function closeSwipedRow() {
  if (!openRow) return;
  place(openRow, 0, true);
  openRow.classList.remove('open');
  openRow = null;
}

function onDown(event) {
  const front = event.target.closest?.('.product-front');
  if (!front || event.button > 0) return;
  const row = front.closest('.product');
  if (openRow && openRow !== row) closeSwipedRow();
  drag = { row, x0: event.clientX, y0: event.clientY, x: 0, active: false, base: row === openRow ? -buttonsWidth(row) : 0 };
}

function onMove(event) {
  if (!drag) return;
  const dx = event.clientX - drag.x0;
  const dy = event.clientY - drag.y0;
  if (!drag.active) {
    if (Math.abs(dy) > START && Math.abs(dy) >= Math.abs(dx)) {
      drag = null;
      return;
    }
    if (Math.abs(dx) < START || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    drag.active = true;
    try {
      drag.row.querySelector('.product-front').setPointerCapture?.(event.pointerId);
    } catch {
    }
  }
  const max = buttonsWidth(drag.row);
  let x = drag.base + dx;
  if (drag.base < 0) x = Math.min(x, 0);
  if (x < -max) x = -max - (-max - x) / 3;
  const stop = Number.isFinite(allAt(drag.row)) ? allAt(drag.row) : CONSUME_AT;
  if (x > stop) x = stop + (x - stop) / 3;
  drag.x = x;
  place(drag.row, x, false);
}

function onUp() {
  if (!drag) return;
  const { row, x, active, base } = drag;
  drag = null;
  if (!active) return;
  swallow = { id: row.dataset.id, until: Date.now() + 450 };
  if (base === 0 && x >= allAt(row)) {
    place(row, 0, true);
    consumeAll(row.dataset.id);
  } else if (base === 0 && x >= CONSUME_AT) {
    place(row, 0, true);
    consume(row.dataset.id);
  } else if (x <= -OPEN_AT) {
    place(row, -buttonsWidth(row), true);
    row.classList.add('open');
    openRow = row;
  } else {
    place(row, 0, true);
    row.classList.remove('open');
    if (openRow === row) openRow = null;
  }
}

function onCancel() {
  if (drag?.active) place(drag.row, drag.base, true);
  drag = null;
}

export function wireSwipe() {
  screen.addEventListener('pointerdown', onDown);
  screen.addEventListener('pointermove', onMove);
  screen.addEventListener('pointerup', onUp);
  screen.addEventListener('pointercancel', onCancel);
  screen.addEventListener('click', (event) => {
    if (openRow && !openRow.isConnected) openRow = null;
    if (event.target.closest('.swipe-buttons')) return;
    const justSwiped = swallow && Date.now() < swallow.until && event.target.closest('.product')?.dataset.id === swallow.id;
    if (justSwiped) swallow = null;
    if (!justSwiped && !openRow) return;
    if (!justSwiped) closeSwipedRow();
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

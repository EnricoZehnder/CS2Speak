import type { Status } from '../../shared/types';
import { api } from '../shared/api';
import { $ } from '../shared/dom';

const button = $<HTMLButtonElement>('#bubble');
const dot = $('#dot');

let start: { x: number; y: number } | null = null;
let last = { x: 0, y: 0 };
let dragging = false;

button.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  button.setPointerCapture(e.pointerId);
  start = { x: e.screenX, y: e.screenY };
  last = { ...start };
  dragging = false;
});

button.addEventListener('pointermove', (e) => {
  if (!start) return;
  if (!dragging && Math.hypot(e.screenX - start.x, e.screenY - start.y) > 4) {
    dragging = true;
    button.classList.add('dragging');
  }
  if (dragging) {
    api.bubbleDrag(e.screenX - last.x, e.screenY - last.y);
    last = { x: e.screenX, y: e.screenY };
  }
});

button.addEventListener('pointerup', (e) => {
  if (!start) return;
  button.releasePointerCapture(e.pointerId);
  if (dragging) api.bubbleDragEnd();
  else api.bubbleClick();
  start = null;
  dragging = false;
  button.classList.remove('dragging');
});

function showStatus(s: Status): void {
  dot.className =
    s.log === 'watching' ? 'watching' : s.log === 'error' || s.translateError ? 'error' : '';
  const text =
    s.log === 'watching'
      ? 'Reading CS2 chat'
      : s.log === 'waiting'
        ? 'Waiting for CS2 to write console.log'
        : 'console.log not found, click to set up';
  button.title = `CS2Speak - ${s.translateError ?? text}`;
}

api.onStatus(showStatus);
void api.getStatus().then(showStatus);

import {selectionSample} from '../apps/vector/src/model/selectionSample.js';
import {makeSelectionRegion} from '../apps/vector/src/model/selectionRegion.js';
import {createRenderedSelectionGeometry} from '../apps/vector/src/adapters/renderedSelectionGeometry.js';

const lab = document.querySelector('.hit-lab');
const art = lab.querySelector('.hit-art');
art.insertAdjacentHTML('afterbegin', selectionSample);
const svg = art.querySelector('svg');
const overlay = art.querySelector('canvas');
const ctx = overlay.getContext('2d');
const geometry = createRenderedSelectionGeometry({canvas:svg, canSelect:() => true});
const labels = {band:'青い帯', ring:'浮き輪', sea:'海', letter:'封筒'};
const objects = [...svg.children].filter(el => Object.hasOwn(labels, el.id));
const shape = lab.querySelector('#hit-shape');
const match = lab.querySelector('#hit-match');
const radius = lab.querySelector('#hit-radius');
const distance = lab.querySelector('#hit-distance');
const result = lab.querySelector('#hit-result');
const hint = lab.querySelector('#hit-hint');
const initial = {hint:hint.textContent, result:result.textContent};
const examples = lab.querySelectorAll('[data-try]');
const download = document.querySelector('#hit-download');
download.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(selectionSample);
download.hidden = lab.hidden = false;

// Retain the gesture in drawing units. The engine measures the current screen
// coordinates, even when the viewport changes after a gesture.
const point = (x, y) => new DOMPoint(x,y);
const presets = {
  hole: [point(100,100)],
  corner: [point(238,38)],
  shadow: [point(490,154)],
  half: [point(205,20),point(300,180)],
};
const explanations = {
  hole:'浮き輪の中央は透明です。青い帯が穴の向こうにあります。',
  corner:'元の正方形の内側ですが、丸く切り抜いた海の外です。半径を広げると、円の縁に届きます。',
  shadow:'紺色の影も封筒の一部です。影まで囲むと「完全に内包」でも選べます。',
  half:'枠は海の左半分にかかっています。「完全に内包」と「触れた対象」を切り替えてみましょう。',
};
let mode = 'contain';
let gesture = null;
let drag = null;
let pending;

function controls() {
  match.disabled = shape.value === 'line';
  match.value = match.disabled ? 'cross' : mode;
  distance.value = radius.value + ' px';
  radius.setAttribute('aria-valuetext', distance.value);
  for (const button of examples) {
    button.setAttribute('aria-pressed', button.dataset.try === gesture?.preset);
  }
}

function paint(action) {
  const box = svg.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  overlay.width = Math.round(box.width * scale);
  overlay.height = Math.round(box.height * scale);
  if (!action) return;
  const matrix = svg.getScreenCTM();
  const points = action.points.map(p => p.matrixTransform(matrix));
  const start = points[0];
  const region = points.length > 1 ? makeSelectionRegion(shape.value, start, points.at(-1), points) : null;
  ctx.setTransform(scale,0,0,scale,-box.x*scale,-box.y*scale);
  ctx.beginPath();
  if (!region || region.shape === 'circle') {
    ctx.arc(start.x, start.y, region ? region.radius : Number(radius.value), 0, 2*Math.PI);
  } else {
    region.points.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
    if (region.shape !== 'line') ctx.closePath();
  }
  ctx.fillStyle = '#6643cb22';
  ctx.fill('evenodd');
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#5325a5';
  if (region) ctx.setLineDash([6,3]);
  ctx.stroke();
  if (!region) {
    ctx.beginPath();
    ctx.arc(start.x,start.y,3,0,2*Math.PI);
    ctx.fillStyle = '#5325a5';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
  return {region, start};
}

async function evaluate() {
  pending?.abort();
  controls();
  const view = paint(gesture);
  if (!view) {
    result.textContent = initial.result;
    hint.textContent = initial.hint;
    return;
  }
  hint.textContent = explanations[gesture.preset] ?? (view.region
    ? match.disabled ? '直線が通った図形を選びます。' : '範囲の判定を切り替えると、描いた枠のまま結果が変わります。'
    : '紫の点が押した場所です。半径を動かして、近くの図形に届くか試せます。');
  pending = new AbortController();
  const request = {signal:pending.signal};
  result.textContent = '判定中…';
  try {
    const items = geometry.snapshot(objects, request);
    const hits = view.region
      ? await geometry.query(items, view.region, mode, request)
      : [await geometry.pick(items, view.start, Number(radius.value), request)].filter(Boolean);
    if (!request.signal.aborted) result.textContent = hits.map(el => labels[el.id]).join('・') || '選択なし';
  } catch (error) {
    if (!request.signal.aborted) result.textContent = error.message;
  }
}

function cancelDrag() {
  const id = drag?.id;
  drag = null;
  if (id != null && art.hasPointerCapture(id)) art.releasePointerCapture(id);
}
function position(event) {
  return point(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
}
art.addEventListener('pointerdown', event => {
  if (drag || event.button !== 0 || !event.isPrimary) return;
  pending?.abort();
  art.setPointerCapture(event.pointerId);
  drag = {id:event.pointerId, points:[position(event)]};
  paint(drag);
});
function extend(event) {
  const p = position(event);
  const points = drag.points;
  const previous = points.at(-1);
  const gap = Math.hypot(p.x - previous.x, p.y - previous.y) * svg.getScreenCTM().a;
  if (gap < (points.length === 1 ? 3 : 1)) return;
  if (shape.value !== 'lasso') points[1] = p;
  else if (points.length < 8192) points.push(p);
  else points[points.length - 1] = p;
}
art.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  extend(event);
  paint(drag);
});
art.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  extend(event);
  gesture = {points:drag.points};
  cancelDrag();
  evaluate();
});
function restore() {
  if (!drag) return;
  cancelDrag();
  evaluate();
}
art.addEventListener('pointercancel', restore);
art.addEventListener('lostpointercapture', restore);
window.addEventListener('blur', restore);
window.addEventListener('keydown', event => { if (event.key === 'Escape') restore(); });
new ResizeObserver(() => { cancelDrag(); evaluate(); }).observe(svg);

for (const button of examples) button.addEventListener('click', () => {
  cancelDrag();
  const preset = button.dataset.try;
  if (preset === 'half') shape.value = 'rectangle';
  gesture = {preset, points:presets[preset]};
  evaluate();
});
shape.addEventListener('change', () => {
  cancelDrag();
  gesture = null;
  evaluate();
});
match.addEventListener('change', () => { mode = match.value; evaluate(); });
radius.addEventListener('input', evaluate);
lab.querySelector('#hit-clear').addEventListener('click', () => {
  cancelDrag();
  gesture = null;
  shape.value = 'rectangle';
  radius.value = '6';
  mode = 'contain';
  evaluate();
});
controls();

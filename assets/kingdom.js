import { runs } from './kingdom-data.js';

const panel = document.querySelector('#kingdom');
const round = panel.querySelector('#round');
const previous = panel.querySelector('#previous');
const next = panel.querySelector('#next');
const jumps = panel.querySelectorAll('[data-turn]');
const initial = new Set(runs.produce[0].land);
const points = Array.from({ length: 6 }, (_, i) => {
  const a = Math.PI / 3 * i - Math.PI / 2;
  return [Math.cos(a) * 17, Math.sin(a) * 17].join(',');
}).join(' ');

// Cube coordinates and pointy-top orientation match the map camera in Kingdom.
function drawMap(svg, row, before) {
  const land = new Set(row.land);
  const added = row.land.filter(key => !before.land.includes(key));
  const shapes = [];
  for (let r = -3; r <= 3; r++) {
    for (let q = -3; q <= 3; q++) {
      const s = -q - r;
      if (Math.abs(s) > 3) continue;
      const key = [q, r, s].join(',');
      const tile = !land.has(key) ? 'outside' : initial.has(key) ? 'home' : 'extension';
      const x = Math.sqrt(3) * 18 * (q + r / 2);
      shapes.push(`<g transform="translate(${x} ${27 * r})"><polygon class="${tile}" points="${points}"/>`);
      if (added.includes(key)) shapes.push('<path class="added" d="M-7 0H7 M0-7V7"/>');
      if (q === 0 && r === 0) {
        shapes.push('<path class="castle" d="M-10 9V-5h4v3h3v-9h6v9h3v-3h4V9H3V3h-6v6Z"/>');
      }
      shapes.push('</g>');
    }
  }
  svg.innerHTML = shapes.join('');
  svg.setAttribute('aria-label', `暁都と領土${land.size}マス。今回の獲得は${added.length}マス。`);
}

function route(id, title) {
  const root = panel.querySelector('#' + id);
  root.innerHTML = `<div class="strategy">${title}</div>
    <div class="construction"></div>
    <svg viewBox="-112 -101 224 202" role="img"></svg>
    <div class="area"></div>
    <div class="budget"></div>
    <div class="total"></div>
    <div class="meter" aria-hidden="true"></div>
    <div class="bank"></div>`;
  const path = runs[id];
  return turn => {
    const row = path[turn];
    drawMap(root.querySelector('svg'), row, path[Math.max(0, turn - 1)]);
    const show = (selector, text) => { root.querySelector(selector).textContent = text; };
    show('.construction', row.built ? '建設済み' : `生産 ${row.work} / 20`);
    show('.area', `${row.land.length}マス`);
    show('.budget', `${row.gold} Gold`);
    show('.total', `累計文化 ${row.culture}`);
    root.querySelector('.meter').style.setProperty('--fill', row.border * 10 + '%');
    show('.bank', `次の拡張へ ${row.border} / 10`);
  };
}

function compare(turn) {
  if (turn === 0) return 'どちらも領土は7マス。右は最初の指示で80 Goldを使い、モニュメントを建てました。';
  if (turn < 3) return '左は毎ターン文化が2、右は4ずつ貯まります。都市に10貯まると領土が広がります。';
  if (turn === 3) return '購入側が先に8マスへ。文化12のうち10を使い、次の拡張に2を持ち越しました。';
  if (turn === 4) return '左は生産があと4、文化があと2。次のターンを終えると両方が揃います。';
  if (turn === 5) return '左で建設が完了。元の産出だけで8マス目を獲得しました。右はすでに9マス目です。';
  if (turn === 6) return '左もモニュメントの効果で、文化が前回から4増えました。両都市の次の拡張までの進み具合が揃います。';
  if (turn === 9) return '両方の国が同時に「文字」の研究を完了しました。ここまでの科学の累計も同じです。';
  const left = runs.produce[turn], right = runs.buy[turn];
  const gain = left.land.length > runs.produce[turn - 1].land.length;
  return (gain ? '両都市が同時に1マスずつ獲得しました。' : '両都市は同じ速さで文化を蓄えています。') +
    `購入側は領土が${right.land.length - left.land.length}マス多く、国庫は${left.gold - right.gold} Gold少ないままです。`;
}

const produce = route('produce', '生産で建てる');
const buy = route('buy', '80 Goldで購入');
round.max = String(runs.produce.length - 1);
function render(value) {
  round.value = value;
  const turn = round.valueAsNumber;
  previous.disabled = turn === 0;
  next.disabled = turn === Number(round.max);
  for (const button of jumps) button.setAttribute('aria-pressed', String(button.dataset.turn === round.value));
  const label = turn ? turn + '回目' : '開始時';
  panel.querySelector('#round-value').value = label;
  round.setAttribute('aria-valuetext', label);
  produce(turn);
  buy(turn);
  panel.querySelector('#observation').textContent = compare(turn);
}
round.addEventListener('input', () => render(round.value));
previous.addEventListener('click', () => render(round.valueAsNumber - 1));
next.addEventListener('click', () => render(round.valueAsNumber + 1));
for (const button of jumps) button.addEventListener('click', () => render(button.dataset.turn));
render(round.value);
panel.hidden = false;

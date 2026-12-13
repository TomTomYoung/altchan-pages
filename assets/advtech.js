(() => {
  'use strict';
  const byId = key => document.getElementById('adv-' + key);

  function damageLab(lab) {
    const defense = byId('vit');
    const physical = byId('physical');
    const water = byId('water');
    const results = lab.querySelectorAll('.adv-results > div');
    const reset = lab.querySelector('button');
    // Physical and water weights for an ordinary strike and two uses of Water Edge.
    const shares = [[1, 0], [0.6, 0.4], [0.36, 0.64]];
    const format = value => String(Number(value.toFixed(3)));

    function compare() {
      const base = Math.max(1, 40 - Math.floor(Number(defense.value) / 2));
      byId('vit-count').value = defense.value;
      shares.forEach(([p, w], i) => {
        const dry = base * p * Number(physical.value);
        const wet = 40 * w * Number(water.value);
        const total = dry + wet;
        results[i].querySelector('strong').textContent = total > 0 ? Math.max(1, Math.floor(total)) : 0;
        results[i].querySelector('small').textContent = '物理 ' + format(dry) + ' ＋ 水 ' + format(wet);
      });
    }

    for (const field of [defense, physical, water]) field.addEventListener('input', compare);
    reset.addEventListener('click', () => {
      defense.value = '20';
      physical.value = '1';
      water.value = '1';
      compare();
    });
    compare();
    lab.querySelector('.adv-controls').hidden = reset.hidden = false;
  }

  // The generator chose these pairs of odd-coordinate cells. Each entry uses
  // the flat index 11*y+x. Recording the pairs preserves the backtracking jumps.
  const digs = [[12,14],[14,36],[36,58],[58,56],[56,34],[56,78],[78,80],[80,82],
    [82,60],[60,38],[38,40],[40,42],[42,64],[64,86],[86,84],[84,62],[42,20],[20,18],[18,16]];
  const x = cell => (cell % 11) * 40;
  const y = cell => Math.floor(cell / 11) * 40;
  const room = cell => 'M' + x(cell) + ' ' + y(cell) + 'h40v40h-40Z';

  function shortestPath(floors, start, end) {
    const queue = [start];
    const from = new Map([[start, null]]);
    for (let k = 0; k < queue.length; k++) {
      const here = queue[k];
      if (here === end) break;
      for (const step of [1, -1, 11, -11]) {
        const next = here + step;
        if (floors.has(next) && !from.has(next)) {
          from.set(next, here);
          queue.push(next);
        }
      }
    }
    if (!from.has(end)) return [];
    const path = [];
    for (let pos = end; pos !== null; pos = from.get(pos)) path.push(pos);
    return path.reverse();
  }

  function mapDemo(lab) {
    const stage = byId('stage');
    const earlier = byId('earlier');
    const later = byId('later');
    const opened = byId('open');
    const closed = byId('closed');
    const tip = byId('tip');
    const status = byId('map-status');
    let open = false;

    function draw() {
      const count = Number(stage.value);
      const finished = count === digs.length;
      const floors = new Set([12]);
      for (const [a, b] of digs.slice(0, count)) {
        floors.add((a + b) / 2);
        floors.add(b);
      }
      if (open) floors.add(59);
      byId('floors').setAttribute('d', Array.from(floors, room).join(''));
      for (const name of ['endpoints', 'hole', 'route']) {
        byId(name).setAttribute('display', finished ? 'inline' : 'none');
      }
      tip.setAttribute('display', finished ? 'none' : 'inline');
      earlier.disabled = count === 0;
      later.disabled = finished;
      closed.setAttribute('aria-pressed', String(finished && !open));
      opened.setAttribute('aria-pressed', String(finished && open));
      stage.setAttribute('aria-valuetext', count + '回目、全19回');
      if (finished) {
        const path = shortestPath(floors, 62, 12);
        byId('route').setAttribute('points', path.map(pos => (x(pos) + 20) + ',' + (y(pos) + 20)).join(' '));
        status.textContent = '床は' + floors.size + 'マス。入口から目的地まで最短' + (path.length - 1)
          + '歩です。' + (open ? '黄色い枠を通って8歩短縮できます。' : '黄色い枠は抜け道の候補です。');
      } else {
        const pos = count ? digs[count - 1][1] : 12;
        tip.setAttribute('cx', x(pos) + 20);
        tip.setAttribute('cy', y(pos) + 20);
        const jump = count > 1 && digs[count - 1][0] !== digs[count - 2][1];
        status.textContent = (count === 0 ? '掘削開始。' : '掘削' + count + '回目。') + '床は' + floors.size
          + 'マス。' + (jump ? '前の分岐に戻って別の枝を掘りました。' : '')
          + '赤い丸は（' + pos % 11 + ', ' + Math.floor(pos / 11) + '）です。';
      }
      byId('map-desc').textContent = status.textContent;
    }

    function replay(n, shortcut = false) {
      stage.value = n;
      open = shortcut && Number(stage.value) === digs.length;
      draw();
    }
    stage.addEventListener('input', () => replay(stage.value));
    earlier.addEventListener('click', () => replay(Number(stage.value) - 1));
    later.addEventListener('click', () => replay(Number(stage.value) + 1));
    closed.addEventListener('click', () => replay(digs.length));
    opened.addEventListener('click', () => replay(digs.length, true));
    replay(digs.length);
    lab.querySelector('.adv-actions').hidden = lab.querySelector('.adv-playback').hidden = false;
  }

  if (byId('damage-lab')) damageLab(byId('damage-lab'));
  if (byId('map-demo')) mapDemo(byId('map-demo'));
})();

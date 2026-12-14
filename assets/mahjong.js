(() => {
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('ja-JP');
  function node(tag, text, style = '') {
    const item = document.createElement(tag);
    item.textContent = text;
    item.className = style;
    return item;
  }

  function update() {
    const high = $('tile').value === '5';
    const reach = $('reach').checked;
    const direct = $('loser').value === '1';
    const han = 1 + (high ? 2 : 0) + (reach ? 1 : 0);
    const points = Math.ceil(30 * 2 ** (han + 2) * 4 / 100) * 100;
    const gap = 27000 + points - (32500 - (direct ? points : 0));

    const run = high ? ['三', '四', '五'] : ['二', '三', '四'];
    $('run').replaceChildren(...run.map((n, i) => {
      const face = node('span', n, i === (high ? 2 : 0) ? 'mj-win' : '');
      face.append(node('small', '索'));
      return face;
    }));
    $('roles').textContent = '平和' + (high ? '・三色同順' : '') + (reach ? '・リーチ' : '')
      + '　' + han + '翻30符';
    const scores = $('scores');
    scores.replaceChildren();
    for (const [name, before, change] of [
      ['あなた', 27000, points],
      ['椿', 32500, direct ? -points : 0],
      ['蒼井', 22000, direct ? 0 : -points],
    ]) {
      const after = before + change;
      const row = node('div', '', 'mj-seat');
      row.append(node('strong', name), node('span', fmt(before)), node('span', '→'),
        node('b', fmt(after)), node('small', change === 0 ? '変化なし' :
          (change > 0 ? '＋' : '−') + fmt(points), change < 0 ? 'mj-loss' : 'mj-gain'));
      scores.append(row);
    }
    const opponent = direct ? '椿' : '蒼井';
    $('score-out').textContent = opponent + 'から' + fmt(points) + '点のロン。'
      + (direct ? '椿との差が' + fmt(points * 2) + '点縮まり、' : '椿の点は変わらず、')
      + fmt(Math.abs(gap)) + (gap > 0 ? '点差で逆転します。' : '点届かず2位です。');
    $('play-hand').href = 'https://tomtomyoung.github.io/Mahjong6/?practice='
      + (high ? 'high' : 'low') + (direct ? '-direct' : '') + '&reach=' + Number(reach);
  }
  $('mahjong-lab').addEventListener('input', update);
  $('swap').addEventListener('click', () => {
    $('loser').value = $('loser').value === '1' ? '0' : '1';
    update();
  });
  window.addEventListener('pageshow', update);
  update();
  $('mahjong-lab').hidden = false;
})();

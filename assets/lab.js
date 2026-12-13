(() => {
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('ja-JP');
  const svgNS = 'http://www.w3.org/2000/svg';
  function start(id, update) {
    const panel = $(id);
    if (!panel) return;
    panel.addEventListener('input', update);
    update();
    panel.hidden = false;
  }
  start('mahjong-lab', () => {
    const high = $('tile').value === '5', reach = $('reach').checked;
    const han = 1 + (high ? 2 : 0) + (reach ? 1 : 0);
    const points = Math.ceil(30 * 2 ** (han + 2) * 4 / 100) * 100;
    const mine = 27000 + points;
    const top = 32500 - (Number($('loser').value) ? points : 0);
    $('score-out').textContent = '平和' + (high ? '・三色同順' : '') + (reach ? '・リーチ' : '')
      + 'で' + han + '翻30符、' + fmt(points) + '点。自分は' + fmt(mine) + '点、もとの首位は'
      + fmt(top) + '点。' + fmt(Math.abs(mine - top)) + (mine > top ? '点差で逆転！' : '点届かず2位。');
  });
  start('city-lab', () => {
    const n = Number($('meadows').value);
    $('hex-count').textContent = n;
    const hexes = $('hexes');
    hexes.replaceChildren();
    for (const group of [0,1]) for (let i=0; i<7; i++) {
      const angle = (i-1)*Math.PI/3;
      const x = 132 + 272*group + (i ? 54*Math.cos(angle) : 0);
      const y = 92 + (i ? 54*Math.sin(angle) : 0);
      const grass = group && i<n;
      const poly = document.createElementNS(svgNS,'polygon');
      poly.setAttribute('points',Array.from({length:6},(_,k)=>{
        const a = Math.PI/6 + k*Math.PI/3;
        return (x+29*Math.cos(a))+','+(y+29*Math.sin(a));
      }).join(' '));
      poly.setAttribute('fill',grass ? '#92c875':'#efcc87');
      const label = document.createElementNS(svgNS,'text');
      label.setAttribute('x',x);
      label.setAttribute('y',y+6);
      label.textContent = grass ? '8' : '7';
      hexes.append(poly,label);
    }
    $('city-out').textContent = 'A は41点、B は' + (37+n) + '点。'
      + (n===4 ? '同点なので、移動費用の小さいAを選びます。' : (n>4 ? 'B' : 'A') + 'のほうが' + Math.abs(n-4) + '点高くなります。');
  });
  start('impact-lab', () => {
    const angle = Number($('impact-angle').value);
    const rad = angle*Math.PI/180;
    const vx = 500*Math.sin(rad), down = 500*Math.cos(rad);
    const up = down < 45 ? 0 : down*.62;
    const speed = Math.hypot(vx,up);
    $('angle-label').textContent = angle+'°';
    $('impact-out').textContent = '右へ ' + vx.toFixed(1) + '、下へ ' + down.toFixed(1)
      + ' で衝突。' + (up===0 ? '垂直成分は0になり、壁に沿って進みます。' : '横はそのまま、縦は上向きに ' + up.toFixed(1) + ' になります。');
    $('in-ray').setAttribute('d','M'+(267-vx*.3)+' '+(172-down*.3)+'L267 172');
    $('out-ray').setAttribute('d','M267 172L'+(267+vx*.3)+' '+(172-up*.3));
    $('out-speed').textContent = '緑　反射 '+speed.toFixed(1);
  });
})();

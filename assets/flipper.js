import { replay } from './pinball-replay.js';

const get = id => document.getElementById(id);
const timeline = get('timeline');
const end = Math.max(...replay.runs.map(run => run.frames.length));
timeline.max = end;
const colors = ['#62e8ff','#ffbf59','#ebafff'];

function draw(parent, name, attributes) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) s.setAttribute(key, value);
    get(parent).append(s);
    return s;
}

const bumpers = [];
for (const piece of replay.layout) {
    const { x, y, width, height } = piece;
    if (piece.type === 'bumper') {
        bumpers.push(draw('pieces','circle',{cx:x,cy:y,r:piece.radius,stroke:'#a6e7ca','stroke-width':7}));
    } else if (piece.type === 'wall' || !piece.isLeft) {
        const rail = piece.type === 'wall';
        draw('pieces','rect',{x:rail ? -width/2 : -width,y:-height/2,width,height,rx:10,
            fill:rail ? '#86a2b0' : '#ff7882',transform:`translate(${x} ${y}) rotate(${piece.angle ?? piece.restAngle})`});
    }
}

const pivot = replay.layout.find(o => o.isLeft);
const tracks = replay.runs.map(({ press, frames }, i) => {
    const color = colors[i];
    const button = document.querySelector(`[data-run="${i}"]`);
    const total = document.createElement('div');
    const label = document.createElement('span');
    const value = document.createElement('strong');
    label.textContent = button.textContent;
    total.append(label,value);
    get('totals').append(total);
    for (const item of [button,total]) item.style.setProperty('--ink',color);
    const trail = draw('paths','polyline',{stroke:color,fill:'none','stroke-width':6,'stroke-linejoin':'round',opacity:.84,
        'stroke-dasharray':['none','16 9','5 10'][i]});
    const paddle = draw('paddles','rect',{x:0,y:-pivot.height/2,width:pivot.width,height:pivot.height,rx:10,
        stroke:color,'stroke-width':6,fill:color,'fill-opacity':.4});
    const ball = draw('balls','circle',{r:[19,13,9][i],fill:i ? color : 'none',stroke:color,'stroke-width':6});
    return { button, total, value, trail, ball, paddle, press, frames };
});

function render() {
    const n = Number(timeline.value);
    const selected = tracks.filter(t => t.button.getAttribute('aria-pressed') === 'true');
    let hits = 0;
    get('moment').textContent = (n / replay.fps).toFixed(3) + ' 秒';
    get('frame').textContent = n + ' / ' + end + ' コマ';
    get('prev').disabled = n === 0;
    get('next').disabled = n === end;
    for (const t of tracks) {
        const visible = selected.includes(t);
        const done = n >= t.frames.length;
        for (const s of [t.ball,t.paddle,t.trail]) s.style.display = visible && !done ? '' : 'none';
        t.total.style.display = visible ? '' : 'none';
        if (!visible) continue;
        const [x,y,angle,score,mask] = t.frames[Math.min(n,t.frames.length-1)];
        const holding = t.press !== null && n >= t.press && n < t.press + replay.hold;
        t.value.textContent = (done ? '落球　' : holding ? '押下中　' : '') + score.toLocaleString('ja-JP') + '点';
        hits |= mask;
        if (done) continue;
        t.ball.setAttribute('cx', x);
        t.ball.setAttribute('cy', y);
        t.paddle.setAttribute('transform',`translate(${pivot.x} ${pivot.y}) rotate(${angle/10})`);
        t.trail.setAttribute('points',t.frames.slice(Math.max(0,n-54),n+1).map(([a,b])=>a+','+b).join(' '));
    }
    bumpers.forEach((b,i) => b.setAttribute('fill', (hits & (1<<i)) ? '#53bb83' : '#1a4251'));
    get('caption').textContent =
        n < 67 ? '左向きに発射。まだどの球も同じ軌道です。' :
        n < 124 ? 'まず左上の的に当たり、100点。左下の坂から板の根元へ向かいます。' :
        n < 128 ? '板が動き始めます。水色は124回目、黄橙色は125回目から15コマずつ左を押します。' :
        n < 232 ? '水色の球が先に右へ進みます。紫色の「打たない」も重ねてみてください。' :
        n < 319 ? '黄橙色の球が右上の的に当たって210点。次は中央へ向かいます。' :
        n < 331 ? '黄橙色は中央の的で3基がそろい、追加で1,000点。さらに連続で的に当たります。' :
        '黄橙色は1,610点、水色は110点、打たない場合は100点。上のボタンで各軌道の表示を切り替えられます。';
}

let request = null;
function stop() {
    cancelAnimationFrame(request);
    request = null;
    get('playback').textContent = '再生';
}
function seek(n) {
    stop();
    timeline.value = n;
    render();
}
for (const t of tracks) t.button.onclick = () => {
    const shown = t.button.getAttribute('aria-pressed') === 'true';
    if (shown && tracks.every(other => t === other || other.button.getAttribute('aria-pressed') !== 'true')) return;
    t.button.setAttribute('aria-pressed', !shown);
    render();
};
get('prev').onclick = () => seek(Number(timeline.value)-1);
get('next').onclick = () => seek(Number(timeline.value)+1);
timeline.oninput = () => seek(timeline.value);
for (const b of document.querySelectorAll('[data-tick]')) b.onclick = () => seek(b.dataset.tick);
get('playback').onclick = () => {
    if (request !== null) return stop();
    if (Number(timeline.value) === end) timeline.value = 0;
    let pos = Number(timeline.value);
    let last = performance.now();
    function loop(now) {
        pos += Math.max(0,now-last) * replay.fps / 1000 * Number(get('rate').value);
        last = now;
        timeline.value = Math.floor(pos);
        render();
        if (pos >= end) stop();
        else request = requestAnimationFrame(loop);
    }
    get('playback').textContent = '停止';
    request = requestAnimationFrame(loop);
};
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
render();

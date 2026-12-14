import {pianoStudy} from '../apps/AIMusic/src/study.mjs';
import {selectTake} from '../apps/AIMusic/src/recorded-samples.mjs';
import {renderProjectPCM} from '../apps/AIMusic/src/audio.mjs';

const $ = id => document.getElementById(id);
const message = text => { $('listen-status').textContent = text; };
const clips = {};
let context, current, request = 0, version = 0, frame, timer;
const strength = () => Number($('strength').value);

async function prepare(velocity) {
  const project = pianoStudy(velocity);
  const t = project.tracks[0];
  const take = selectTake(t.instrument,t.notes[0]);
  const pcm = await renderProjectPCM(project, {mode:'tail', sampleRate:44100});
  return {velocity, pcm, name:take.id.endsWith('-soft') ? '弱打' : '強打'};
}

function stop() {
  request++;
  cancelAnimationFrame(frame);
  if (current) {
    current.onended = null;
    current.stop();
    current.disconnect();
    current = null;
  }
  for (const key of ['a','b']) {
    $('play-'+key).classList.remove('playing');
    $('wave-'+key).parentElement.style.removeProperty('--cursor');
  }
  $('stop').disabled = true;
}

function plot(key, scale) {
  const clip = clips[key];
  clip.scale = scale;
  const canvas = $('wave-'+key), ctx = canvas.getContext('2d');
  const {width:w, height:h} = canvas;
  const samples = clip.pcm.left;
  const center = h/2;
  const step = samples.length/w;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = '#c3d8c9';
  ctx.fillRect(0,center,w,1);
  ctx.fillStyle = key === 'a' ? '#107253' : '#b94920';
  for (let i=0; i<w; i++) {
    let lo = 0, hi = 0;
    for (let j=Math.floor(i*step); j<Math.floor((i+1)*step); j++) {
      lo = Math.min(lo,samples[j]);
      hi = Math.max(hi,samples[j]);
    }
    ctx.fillRect(i,center-hi*scale*center,1,Math.max(1,(hi-lo)*scale*center));
  }
  const rms = clip.pcm.report.rms*scale;
  $('take-'+key).textContent = clip.name+'　RMS '+rms.toFixed(4);
  canvas.setAttribute('aria-label','強さ'+clip.velocity+'の波形、'+$('take-'+key).textContent);
  $('play-'+key).disabled = false;
}

function show() {
  const {a,b} = clips;
  // One scale for the two plots and playback. Keep headroom on both clips.
  const relative = $('match').checked ? a.pcm.report.rms/b.pcm.report.rms : 1;
  const base = Math.min(16,0.8/Math.max(a.pcm.report.peak,b.pcm.report.peak*relative));
  plot('a',base);
  plot('b',base*relative);
  message(a.name===b.name ? 'A と B は同じ録音です。' : 'A は弱打、B は強打の録音です。');
}

function update() {
  stop();
  clearTimeout(timer);
  const token = ++version;
  const value = strength();
  $('value').textContent = value;
  $('edit').href = 'apps/AIMusic/?demo=piano&velocity='+value;
  $('play-b').textContent = '▶ B　'+value;
  for (const b of document.querySelectorAll('[data-strength]')) {
    b.setAttribute('aria-pressed',String(Number(b.dataset.strength)===value));
  }
  $('play-a').disabled = $('play-b').disabled = true;
  message('試聴用の音を準備しています。');
  timer = setTimeout(async () => {
    try {
      const a = clips.a || await prepare(79);
      const b = value===79 ? {...a} : await prepare(value);
      if (token!==version) return;
      Object.assign(clips,{a,b});
      show();
    } catch {
      if (token===version) message('録音を読み込めませんでした。接続を確認して強さを選び直してください。');
    }
  },70);
}

async function play(key) {
  stop();
  const token = request;
  const {pcm, scale, velocity} = clips[key];
  try {
    context ??= new AudioContext();
    $('stop').disabled = false;
    await context.resume();
    if (token!==request) return;
    const buffer = context.createBuffer(2,pcm.left.length,pcm.sampleRate);
    buffer.copyToChannel(pcm.left,0);
    buffer.copyToChannel(pcm.right,1);
    const node = context.createBufferSource();
    node.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = scale;
    node.connect(gain).connect(context.destination);
    current = node;
    const start = context.currentTime;
    const label = key.toUpperCase()+'（強さ '+velocity+'）';
    node.onended = () => { stop(); message(label+' の再生が終わりました。'); };
    node.start();
    $('play-'+key).classList.add('playing');
    message(label+' を再生中です。');
    const plot = $('wave-'+key).parentElement;
    const tick = () => {
      const progress = (context.currentTime-start) / buffer.duration;
      plot.style.setProperty('--cursor',Math.min(progress*100,100)+'%');
      frame = requestAnimationFrame(tick);
    };
    tick();
  } catch {
    if (token===request) { stop(); message('再生できませんでした。もう一度ボタンを押してください。'); }
  }
}

for (const key of ['a','b']) $('play-'+key).onclick = () => play(key);
$('stop').onclick = () => { stop(); message('停止しました。'); };
$('strength').oninput = update;
$('match').onchange = () => { stop(); if (!$('play-a').disabled) show(); };
for (const b of document.querySelectorAll('[data-strength]')) {
  b.onclick = () => { $('strength').value = b.dataset.strength; update(); };
}
window.addEventListener('pagehide',stop);
update();

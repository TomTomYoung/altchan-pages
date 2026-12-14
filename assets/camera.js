import {frameMetrics,studyLens} from '../apps/D3/src/framing.js';

const lab=document.querySelector('.lens');
const get=id=>document.getElementById(id);
const angle=get('lens-angle'),height=get('lens-height');
const presets=lab.querySelectorAll('[data-angle]');
const preview=lab.querySelector('iframe');
const message=get('lens-message');
const hand=lab.querySelector('.lens-hand'),face=lab.querySelector('.lens-face');
const format=n=>String(Number(n.toFixed(1)));
let ortho=false,ready=false;

function update(){
  const lens=studyLens({fov:angle.value,span:height.value,ortho});
  const m=frameMetrics(lens,4/3);
  const factor=ortho?1:m.distance/(m.distance-50);
  const rear=1200*10/m.height,front=rear*factor;
  angle.disabled=ortho;
  for(const button of presets){
    button.setAttribute('aria-pressed',button.dataset.angle===(ortho?'ortho':angle.value));
  }
  get('lens-deg').value=ortho?'平行':angle.value+'°';
  get('lens-cm').value=height.value+' cm';
  get('lens-distance').textContent=ortho?'平行投影':format(m.distance)+' cm';
  get('lens-factor').textContent=factor.toFixed(2)+' 倍';
  get('hand-px').textContent=format(front)+' px';
  get('face-px').textContent=format(rear)+' px';
  hand.style.setProperty('--length',front/12+'%');
  face.style.setProperty('--length',rear/12+'%');
  const params=new URLSearchParams({example:'reach',fov:lens.fov,span:lens.span,ortho:ortho?'1':'0'});
  get('lens-edit').href='/D3/?'+params;
  if(ready)preview.contentWindow.postMessage({type:'d3-lens',...lens},location.origin);
}

for(const button of presets)button.addEventListener('click',()=>{
  ortho=button.dataset.angle==='ortho';
  if(!ortho)angle.value=button.dataset.angle;
  update();
});
for(const slider of [angle,height])slider.addEventListener('input',update);
get('lens-reset').addEventListener('click',()=>{
  ortho=false;
  angle.value=angle.defaultValue;
  height.value=height.defaultValue;
  update();
});

// Even without WebGL the two projected rulers and all controls stay usable.
function fallback(){
  if(!ready)message.textContent='3D表示を利用できないため、物差しで比べます。';
}
const timeout=setTimeout(fallback,9000);
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==preview.contentWindow||event.data?.type!=='d3-camera')return;
  clearTimeout(timeout);
  ready=event.data.stage==='ready';
  preview.classList.toggle('ready',ready);
  message.hidden=ready;
  if(ready)update();
  else fallback();
});
lab.hidden=false;
update();
preview.src='/D3/?example=reach&preview=1';

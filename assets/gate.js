import {directions,goals,torches,start,move,guide} from './gate-route.mjs';

const get=id=>document.getElementById('gate-'+id);
const lab=document.querySelector('.gate-lab');
const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',Enter:'check'};
const names={forward:'前へ',back:'後退',right:'右を向く',left:'左を向く'};
const xy=p=>`（${p.x}, ${p.y}）`;
const center=p=>`${p.x*40+20},${p.y*40+20}`;

function setup(map){
  const lesson=get('start'),hints=get('hints'),board=lab.querySelector('.gate-board');
  const steps=lab.querySelectorAll('[data-step]');
  const undo=[];
  let state=start(map);
  const cells=[];
  map.tiles.forEach((row,y)=>[...row].forEach((tile,x)=>{
    if(tile==='.')cells.push(`M${x*40} ${y*40}h40v40h-40Z`);
  }));
  get('rooms').setAttribute('d',cells.join(''));
  for(const x of torches){
    const mark=document.createElementNS('http://www.w3.org/2000/svg','path');
    mark.setAttribute('d',`M${x*40+11} 15l4 12h10l4-12Zm9 12v11`);
    get('torches').append(mark);
  }
  function draw(){
    const goal=goals[state.phase],position=xy(state)+'　'+directions[state.dir]+'向き';
    const {command,path}=guide(map,state);
    const next=goal?'次は'+goal.name+xy(goal):'練習完了';
    get('position').textContent=position;
    get('steps').textContent=state.steps+' 歩';
    get('party').setAttribute('transform',`translate(${center(state)}) rotate(${state.dir*90})`);
    get('target').setAttribute('display',goal?'inline':'none');
    if(goal)get('target').setAttribute('transform','translate('+center(goal)+')');
    get('way').setAttribute('points',hints.checked?path.map(center).join(' '):'');
    get('floor-desc').textContent=position+'。'+next;
    get('goal').textContent=next;
    get('news').textContent=state.message;
    get('undo').disabled=!undo.length;
    for(const button of steps){
      button.disabled=!goal;
      button.classList.toggle('suggested',hints.checked&&button.dataset.step===command);
    }
    const minimum={start:28,corner:16,return:14}[lesson.value];
    get('tip').textContent=!goal?`今回 ${state.steps}歩 ／ 最短 ${minimum}歩`:
      hints.checked?`次は「${names[command]}」　あと${path.length-1}歩`:'向きを変えても歩数は増えません。';
  }
  function act(command){
    const changed=move(map,state,command);
    if(changed===state)return;
    undo.push(state);
    if(undo.length>200)undo.shift();
    state=changed;
    draw();
    if(!goals[state.phase])board.focus({preventScroll:true});
  }
  function reset(){
    state=start(map,lesson.value);
    undo.length=0;
    draw();
  }
  for(const button of steps)button.addEventListener('click',()=>act(button.dataset.step));
  board.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!Object.hasOwn(keys,e.key))return;
    if(e.key==='Enter'&&e.target!==board)return;
    e.preventDefault();
    if(!e.repeat)act(keys[e.key]);
  });
  get('floor').addEventListener('click',()=>board.focus({preventScroll:true}));
  hints.addEventListener('change',draw);
  get('reset').addEventListener('click',reset);
  lesson.addEventListener('change',reset);
  get('undo').addEventListener('click',()=>{if(undo.length){state=undo.pop();draw();}});
  draw();
  lab.hidden=false;
}
fetch(new URL('../apps/adv/data/maps/kagaribi_f1.json',import.meta.url))
  .then(r=>{if(!r.ok)throw Error('map');return r.json();})
  .then(setup)
  .catch(()=>{get('detail').textContent='練習用の地図を読み込めませんでした。下の地図と道順で確認できます。';});

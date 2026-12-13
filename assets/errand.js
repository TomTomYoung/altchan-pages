import {trace} from './errand-data.js';

const get=id=>document.getElementById(id);
const slider=get('moment');
const routes=document.querySelectorAll('#errand [data-route]');
const frames={
  silent:trace.frames.concat(trace.silent),
  report:trace.frames.concat(trace.report)
};
const points={
  received:trace.frames.find(frame=>frame.received).t,
  return:trace.split,
  heard:trace.report.find(frame=>frame.mabel).t,
  result:trace.report.find(frame=>frame.closed).t
};
let route='silent',timer=null;
slider.max=trace.end;
slider.value=points.result;
function explain(f,t){
  if(f.closed)return '店じまいが終わりました。上の「黙って待つ」に切り替えると、同じ時刻の店を比べられます。';
  if(f.closing)return '報告を聞いたメイベルが店じまいを始めました。仕事を終えるのは2秒後です。';
  if(f.speaking)return 'あなたはメイベルに、ノラが包みを受け取ったことを伝えています。';
  if(t>=trace.split){
    if(route==='silent')return '同じ店にいても、黙っていると配達の結果は伝わりません。まだメイベルは受け取りを確認できていません。';
    return t===trace.split?'店に着きました。ここからメイベルに受け取りを伝えます。':'話し終えました。次の0.1秒でメイベルの認識に反映されます。';
  }
  if(f.meal)return '小鍋の料理ができました。メイベルのいる食品店からは201号室の出来事は見えません。';
  if(f.player)return 'その場にいた二人は受け取りを確認しました。店主のメイベルは食品店にいます。';
  if(f.received)return '包みはノラの手に移りました。この時点ではまだ三人の認識に反映されていません。';
  return '201号室で包みを手渡すところです。野菜はまだあなたが持っています。';
}
function render(){
  const t=Number(slider.value);
  const f=frames[route].findLast(frame=>frame.t<=t);
  const seconds=(t*trace.tickMs/1000).toFixed(1);
  slider.setAttribute('aria-valuetext',seconds+'秒');
  get('seconds').textContent=seconds+' 秒';
  get('where').textContent=f.place;
  get('position').textContent=t>=trace.split?'食品店':f.place===trace.frames[0].place?'201号室':'帰り道';
  for(const person of ['nora','player','mabel']){
    const label=get(person);
    label.textContent=f[person]?'確認済み':'未確認';
    label.classList.toggle('known',f[person]);
  }
  get('parcel').textContent=f.received?'野菜は届いた':'野菜は配達中';
  get('meal').textContent=f.meal?'料理は完成':'料理はまだ';
  get('sign').textContent=f.closed?'閉店':f.closing?'店じまい中':'営業中';
  get('sign').classList.toggle('closed',f.closed);
  const caption=explain(f,t);
  if(get('explain').textContent!==caption)get('explain').textContent=caption;
  get('back').disabled=t===0;get('forward').disabled=t===trace.end;
  get('play').textContent=timer!==null?'一時停止':t===0||t>=points.result?'最初から再生':'続きから再生';
  for(const b of routes)b.setAttribute('aria-pressed',String(b.dataset.route===route));
}
function pause(){clearInterval(timer);timer=null;}
function seek(t){pause();slider.value=t;render();}
for(const button of routes)button.onclick=()=>{route=button.dataset.route;seek(slider.value);};
for(const b of document.querySelectorAll('#errand [data-event]'))b.onclick=()=>seek(points[b.dataset.event]);
get('back').onclick=()=>seek(Number(slider.value)-1);
get('forward').onclick=()=>seek(Number(slider.value)+1);
slider.oninput=()=>seek(slider.value);
get('play').onclick=()=>{
  if(timer!==null){pause();render();return;}
  if(Number(slider.value)>=points.result)slider.value=0;
  timer=setInterval(()=>{
    slider.value=Number(slider.value)+1;
    if(Number(slider.value)===trace.end)pause();
    render();
  },trace.tickMs);
  render();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();render();}});
render();

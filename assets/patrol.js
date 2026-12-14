import {patrolOrder,timeLabel,clockTime,shiftMinute} from '../apps/saw/src/core/patrol.js';

// The locations and times here never reveal the route in the game.
const rounds = [
  [
    {id:'desk',place:'受付',time:'00:32'},
    {id:'post',place:'郵便室',relative:'yard',offset:18},
    {id:'yard',place:'中庭',time:'23:44'},
    {id:'shop',place:'売店',relative:'desk',offset:-15}
  ],
  [
    {id:'dock',place:'搬入口',relative:'gate',offset:32},
    {id:'hall',place:'講堂',relative:'shed',offset:-23},
    {id:'gate',place:'正門',time:'23:39'},
    {id:'shed',place:'車庫',time:'00:18'}
  ],
  [
    {id:'cafe',place:'食堂',time:'00:08'},
    {id:'stairs',place:'階段',relative:'roof',offset:17},
    {id:'roof',place:'屋上',time:'23:54'},
    {id:'lift',place:'昇降機',relative:'cafe',offset:-9}
  ]
];
const $=id=>document.getElementById(id);
let index=0, picks=[], solved=false;
const current=()=>rounds[index];
const byId=id=>current().find(c=>c.id===id);
function el(tag,text) {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}
function update() {
  $('slots').replaceChildren(...current().map((_,i)=>{
    const label=el('span',picks[i]?byId(picks[i]).place:(i+1)+'番');
    if (picks[i]) label.classList.add('chosen');
    return label;
  }));
  for (const b of $('tickets').children) {
    const n=picks.indexOf(b.dataset.id);
    b.disabled=solved || n>=0;
    b.lastElementChild.textContent=n>=0?n+1:'';
  }
  $('undo').disabled=solved || !picks.length;
  $('reset').disabled=!picks.length;
  $('check').disabled=solved || picks.length!==4;
  $('result').hidden=!solved;
  $('feedback').textContent=solved?'照合完了。四枚とも正しい順番です。':
    picks.length===4?'四枚そろいました。照合してみましょう。':'';
}
function start() {
  picks=[];
  solved=false;
  $('round').textContent='練習 '+(index+1)+' / '+rounds.length;
  $('tickets').replaceChildren(...current().map(card=>{
    const b=el('button','');
    b.dataset.id=card.id;
    b.append(el('strong',card.place),el('span',timeLabel(current(),card)),el('b',''));
    b.onclick=()=>{picks.push(card.id);update();};
    return b;
  }));
  $('hint').setAttribute('aria-expanded','false');
  $('advice').hidden=true;
  const example=current().find(c=>c.relative);
  const minutes=patrolOrder(current()).find(c=>c.id===example.id).minute;
  $('advice').textContent=example.place+'は'+timeLabel(current(),example)+'。'+
    byId(example.relative).time+'から数えると'+clockTime(minutes)+'です。';
  $('next').textContent=index===rounds.length-1?'最初の問題から遊ぶ':'次の巡回へ';
  update();
}
$('hint').onclick=()=>{
  $('advice').hidden=!$('advice').hidden;
  $('hint').setAttribute('aria-expanded',String(!$('advice').hidden));
};
$('undo').onclick=()=>{picks.pop();update();};
$('reset').onclick=start;
$('check').onclick=()=>{
  const times=patrolOrder(current());
  const ordered=picks.map(id=>times.find(c=>c.id===id));
  const error=ordered.findIndex((c,i)=>i && c.minute<ordered[i-1].minute);
  if (error>0) {
    const a=ordered[error-1], b=ordered[error];
    $('feedback').textContent=b.place+'に着いたのは、'+a.place+'より'+(a.minute-b.minute)+'分前です。二枚の位置を確かめましょう。';
    return;
  }
  solved=true;
  update();
  $('minutes').replaceChildren(...times.map(c=>{
    const row=el('div','');
    row.style.setProperty('--at',100*(c.minute-shiftMinute('23:00'))/120+'%');
    row.append(el('span',c.place),el('time',clockTime(c.minute)));
    return row;
  }));
  $('explain').textContent='最初の'+times[0].place+'から最後の'+times[3].place+'まで、'+(times[3].minute-times[0].minute)+'分かかりました。';
  $('next').focus({preventScroll:true});
  $('result').scrollIntoView({block:'nearest'});
};
$('next').onclick=()=>{
  index=(index+1)%rounds.length;
  start();
  $('patrol').scrollIntoView({block:'start'});
  $('tickets').firstElementChild.focus({preventScroll:true});
};
start();
$('patrol').hidden=false;

// q001 (edition 2) inherits its route from authoring/story-q001.mjs.
// Rehearse movement alone. A conversation or encounter advances the lesson
// immediately, without simulating the choices, rewards or battle.
export const directions=['北','東','南','西'];
const vectors=[[0,-1],[1,0],[0,1],[-1,0]];
export const goals=[
  {x:2,y:1,name:'見習い',message:'見習いに会いました。東へまっすぐ、油受けまで進みます。'},
  {x:9,y:1,name:'油受け',message:'油受けを確認。東の端で右を向き、南の支道へ。'},
  {x:13,y:3,name:'老灯番',message:'老灯番に会いました。北に2歩戻り、角で西を向きます。南を向いていれば後退できます。'},
  {x:9,y:1,name:'帰りの合流地点',message:'合流地点です。練習では戦闘を省きます。見習いのいた場所に戻りましょう。'},
  {x:2,y:1,name:'入口の灯',message:'入口の灯まで戻りました。西にあと1歩で階段です。'},
  {x:1,y:1,name:'階段',message:'階段に到着。往復の練習はここまでです。本編では町へ出て灯番詰所に報告します。'},
];
export const torches=[8,11];
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const next=(pos,dir)=>({x:pos.x+vectors[dir][0],y:pos.y+vectors[dir][1]});
const floor=(map,pos)=>map.tiles[pos.y]?.[pos.x]==='.';
export function start(map,lesson='start'){
  const {x,y,facing}=map.entrance;
  const state={x,y,dir:['north','east','south','west'].indexOf(facing),phase:0,steps:0,
    message:'入口です。隊は東向き。まず「前へ」で右隣の見習いに会いましょう。'};
  if(lesson==='corner')return {...state,x:13,y:1,phase:2,message:'東の突き当たりです。南へ曲がって老灯番を捜しましょう。'};
  if(lesson==='return')return {...state,x:13,y:3,phase:3,dir:2,message:goals[2].message};
  return state;
}

export function move(map,state,command){
  const {x,y,dir,phase}=state;
  if(phase===goals.length)return state;
  if(command==='left'||command==='right'){
    const facing=(dir+(command==='left'?3:1))%4;
    return {...state,dir:facing,message:directions[facing]+'を向きました。位置は変わりません。'};
  }
  if(command==='check'){
    let message='ここでは道を確認できます。目的地には歩いて入りましょう。';
    if(y===1&&torches.includes(x))message=dir===0
      ?'北の壁に消えた松明。油受けの会話は（9, 1）に入ると始まります。'
      :'北の壁に松明があります。北を向いてもう一度調べてください。';
    if(same(state,map.entrance))message='町へ戻る階段です。東隣は見習いのいた場所です。';
    if(x===3&&y===1)message='灯番の巡回記録があります。依頼の進行には通り過ぎても大丈夫です。';
    return {...state,message};
  }
  if(command!=='forward'&&command!=='back')return state;
  const to=next(state,command==='forward'?dir:(dir+2)%4);
  if(!floor(map,to))return {...state,message:'壁です。位置と歩数は変わりません。向きを確かめてください。'};
  const result={...state,...to,steps:state.steps+1,message:command==='forward'?'1歩進みました。':'向きを保って1歩後退しました。'};
  // q001_return_south is a second possible trigger on the way back.
  if(same(to,goals[phase])||(phase===3&&same(to,{x:13,y:5}))){
    result.phase++;
    result.message=goals[phase].message;
  }else if(phase===2&&same(to,{x:13,y:1})){
    result.message='曲がり角です。南を向いて2歩進むと老灯番に会えます。';
  }else if(phase===0&&dir===2&&same(to,{x:1,y:2})){
    result.message='南の道に入りました。南を向いたまま後退し、左を向くと東です。';
  }
  return result;
}

// The map never rotates. A shortest path in cells is converted back to a
// relative command, including a backward step if the next cell is behind.
export function guide(map,state){
  const goal=goals[state.phase];
  if(!goal)return {path:[],command:null};
  const queue=[[state]],seen=new Set([state.x+','+state.y]);
  for(const path of queue){
    const last=path.at(-1);
    if(same(last,goal)){
      const direction=vectors.findIndex((_,d)=>same(next(state,d),path[1]));
      return {path,command:['forward','right','back','left'][(direction-state.dir+4)%4]};
    }
    for(const d of [0,1,2,3]){
      const cell=next(last,d),key=cell.x+','+cell.y;
      if(!floor(map,cell)||seen.has(key))continue;
      seen.add(key);
      queue.push([...path,cell]);
    }
  }
  throw new Error('目的地へ続く通路がありません。');
}

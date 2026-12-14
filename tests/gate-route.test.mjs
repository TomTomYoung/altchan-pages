import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {goals,guide,move,start} from '../assets/gate-route.mjs';
const map=JSON.parse(readFileSync(new URL('../apps/adv/data/maps/kagaribi_f1.json',import.meta.url)));
const walk=(s,...keys)=>keys.reduce((p,k)=>move(map,p,k),s);
const forward=n=>Array(n).fill('forward');

test('The full walk visits all six milestones in order, with turns costing no steps',()=>{
  const s=start(map);
  assert.deepEqual([s.x,s.y,s.dir],[1,1,1]);
  const a=walk(s,'forward');
  assert.equal(a.phase,1);
  const b=walk(a,...forward(7));
  assert.equal(b.phase,2);
  const c=walk(b,...forward(4),'right','forward','forward');
  assert.deepEqual([c.x,c.y,c.steps,c.phase],[13,3,14,3]);
  assert.equal(guide(map,c).command,'back');
  const d=walk(c,'back','back','right',...forward(4));
  assert.equal(d.phase,4);
  const e=walk(d,...forward(7));
  assert.equal(e.phase,5);
  const end=walk(e,'forward');
  assert.deepEqual([end.x,end.y,end.steps,end.phase],[1,1,28,6]);
  assert.equal(guide(map,end).command,null);
  assert.equal(walk(end,'left'),end);
});

test('Wrong turns, walls and visits out of order cannot skip a milestone',()=>{
  const south=walk(start(map),'right','forward');
  const bump=walk(south,'left','forward');
  assert.deepEqual([bump.x,bump.y,bump.steps,bump.phase],[1,2,1,0]);
  assert.equal(walk(south,'back','left','forward').phase,1);
  assert.equal(walk(start(map,'corner'),'right','forward','forward','forward','forward').phase,4);
  assert.equal(walk({...south,x:13,y:2},'forward').phase,0);
});

test('Inspecting the extinguished lights is optional and does not trigger the oil tray conversation',()=>{
  for(const x of [8,11]){
    const s=walk(start(map),...forward(x-1));
    const lit=walk(s,'left','check');
    assert.match(lit.message,/消えた松明/);
    assert.equal(lit.steps,s.steps);
    assert.equal(lit.phase,s.phase);
    assert.equal(walk(lit,'right','forward').phase,2);
  }
});

test('Hints reach the stairs from every direction, including on side paths',()=>{
  for(const [y,row] of map.tiles.entries())for(const [x,tile] of [...row].entries()){
    if(tile!=='.')continue;
    for(let dir=0;dir<4;dir++){
      let s={...start(map),x,y,dir};
      if(x===2&&y===1)s.phase=1;
      for(let i=0;i<90&&s.phase<goals.length;i++){
        const {command}=guide(map,s);
        s=move(map,s,command);
      }
      assert.equal(s.phase,goals.length,[x,y,dir].join(','));
    }
  }
});

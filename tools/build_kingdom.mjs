import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

// node tools/build_kingdom.mjs ../kingdom [--check]
const root = resolve(process.argv[2] || '../kingdom');
const source = file => import(pathToFileURL(resolve(root,file)));
const here = fileURLToPath(new URL('../assets/', import.meta.url));
function publish(name, value) {
  const path = resolve(here,name);
  if (process.argv.includes('--check')) assert.equal(readFileSync(path,'utf8'),value,name);
  else writeFileSync(path,value);
}
const { createKingdomGame } = await source('src/core/continent.js');
const { enableLand } = await source('src/systems/land-system.js');
const { command } = await source('src/core/commands.js');
const { executeAiStep,AI_TURN_COMMAND_LIMIT } = await source('src/core/ai-controller.js');
const { HumanController } = await source('src/core/human-controller.js');
const { getCityTerritoryTiles } = await source('src/systems/city-territory.js');
const { RuleSystem } = await source('src/core/rule-system.js');
const { enableTurnFlow, pendingTurnTasks } = await source('src/core/turn-tasks.js');

const player = new HumanController('kingdom-1');
const initial = enableLand(enableTurnFlow(createKingdomGame(117)));
function trace(buy) {
  let state = structuredClone(initial);
  const run = command => {
    const result = RuleSystem.execute(state, command);
    assert.ok(result.ok, result.reason);
    state = result.state;
  };
  run(player.startTurn(state));
  run(buy ? player.purchaseItem(state, 'city-1', 'monument') : player.setProduction(state, 'city-1', 'monument'));
  run(command('Study','kingdom-1',1,{track:'T',goal:'文字'},'first-study'));
  const rows = [];
  for (let turn = 0; turn <= 12; turn++) {
    if (turn) {
      for (const task of pendingTurnTasks(state)) run(player.skipTurnAction(state, task.id));
      run(player.endTurn(state));
      let n=0;
      while(state.activePlayerId!=='kingdom-1'){
        const id=state.activePlayerId;
        assert.equal(state.gameResult, null);
        const r=executeAiStep(state,{forceEnd:n>=AI_TURN_COMMAND_LIMIT});
        assert.ok(r.ok,r.reason);
        state=r.state;n=id===state.activePlayerId?n+1:0;
      }
      assert.equal(state.lastSettledTurn, turn);
    }
    const city = state.cities['city-1'], realm = state.kingdoms['kingdom-1'];
    rows.push({
      turn, built: city.buildings.includes('monument'), gold: realm.stockpiles.gold,
      work: city.production.progressByItem.monument ?? 0, population: city.population,
      culture: realm.progress.culture, border: city.localCultureProgress,
      land: getCityTerritoryTiles(state, city).map(tile => tile.key),
      science: realm.progress.science, writing: state.chronicle.completed.includes('文字')
    });
  }
  return rows;
}
const runs = { produce: trace(false), buy: trace(true) };

const {knowledge, route} = await source('src/core/chronicle.js');
const {climates, waters} = await source('src/world/land.js');
const {bridgePrice} = await source('src/core/naval-data.js');
const {eras, discover, items, vessels} = JSON.parse(execFileSync(process.execPath, ['tools/build-reference.mjs','--json'], {cwd:root,encoding:'utf8'}));
assert.equal(discover.length,90);
assert.equal(items.length,339);
const ships = Object.entries(vessels).map(([name,v])=>{
  const needs=[...new Set(['測量と造船',v.tech])];
  const path=new Set(needs.flatMap(n=>route(n)));
  const total=['T','M','C'].map(track=>[...path].map(x=>knowledge.get(x))
    .reduce((n,k)=>n+(k.track===track?k.cost:0),0)).join(' / ');
  return {kind:'海軍',name,...v,needs:needs.join('・'),total};
});
assert.deepEqual(ships.map(s=>s.total),['104 / 0 / 0','218 / 0 / 0','564 / 0 / 0']);
const terrain = Object.entries({...climates,...waters}).map(([key,v])=>{
  const row={kind:'気候・水域',name:v.name,note:v.note,zone:climates[key]?'気候':'水域'};
  if(key==='bridge') Object.assign(row,{needs:'工学',rule:'「橋・海軍」で架橋。金貨'+bridgePrice+'を支払い、作業部隊の行動を終えます。'});
  if(key==='sea') Object.assign(row,{needs:'測量と造船',rule:'輸送船で渡海。乗船と上陸は各2、海上の移動は1。輸送中は攻撃・反撃できません。'});
  if(key==='tundra') row.rule='移動力は平地などで1、丘陵・山地で2。';
  return row;
});
assert.equal(terrain.length,7);
const {doctrines}=await source('src/systems/faith.js');
const names={gold:'金貨',food:'食料',production:'生産',science:'科学',culture:'文化',mana:'魔力',support:'人心',magic:'攻撃魔法',melee:'近接',ranged:'遠隔',defense:'防御'};
const effects=values=>Object.entries(values).map(([k,n])=>names[k]+(n>0?'＋':'−')+Math.abs(n)).join('・');
const beliefs=Object.values(doctrines).map(d=>({
  kind:'宗教',zone:'教義・信仰',name:d.name,
  city:effects({...d.income,...(d.support?{support:d.support}:{})}),army:effects(d.army)
}));
assert.equal(beliefs.length,8);
const {items:catalog,describe}=await source('src/systems/items.js');
const equipment=Object.entries(catalog).map(([key,d])=>({
  kind:'アイテム',name:d.name,zone:d.unique?'ユニーク・世界に1点':'汎用品',
  obtain:d.source??'購入　金'+d.price,
  wear:d.life?'耐久'+d.life+'（対応する攻撃1回で−1）':'耐久制限なし',
  unit:d.stat?describe({[d.stat]:d.amount}):d.form==='art'?'配置不可':'携行のみ',
  exhibit:d.output?describe(d.output):'配置不可',
  venues:d.venues?[...new Set(d.venues.map(x=>({library:'図書館',monument:'モニュメント'})[x]??x))].join('・'):'',
  requirement:({collar:'狩猟犬専用',arrows:'遠隔攻撃が必要',staff:'魔力が必要'})[key]??''
}));
assert.equal(equipment.length,28);
publish('kingdom-reference.js', '// Generated with node tools/build-reference.mjs --json in TomTomYoung/kingdom.\nwindow.kingdomReference = '+JSON.stringify({eras,discover,items,ships,terrain,beliefs,equipment})+';\n');
publish('kingdom-data.js','export const runs = '+JSON.stringify(runs,null,2)+';\n');

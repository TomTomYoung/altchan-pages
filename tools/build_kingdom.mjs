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

const {eras, discover, items} = JSON.parse(execFileSync(process.execPath, ['tools/build-reference.mjs','--json'], {cwd:root,encoding:'utf8'}));
assert.equal(discover.length,90);
assert.equal(items.length,338);
publish('kingdom-reference.js', '// Generated with node tools/build-reference.mjs --json in TomTomYoung/kingdom.\nwindow.kingdomReference = '+JSON.stringify({eras,discover,items})+';\n');
publish('kingdom-data.js','export const runs = '+JSON.stringify(runs,null,2)+';\n');

'use strict';

function validateProject(data) {
  const fail = reason => { throw new Error(reason); };
  const str = v => typeof v==='string';
  const strings = v => Array.isArray(v) && v.every(str);
  const number = n => Number.isFinite(n) && Math.abs(n)<=100000;
  const point = v => v && number(v.x) && number(v.y);
  const vector = v => point(v) && number(v.z);
  const list = rows => Array.isArray(rows) && rows.every(o=>o && str(o.id) && o.id) &&
    new Set(rows.map(o=>o.id)).size===rows.length;
  if (!list(data?.scenes) || !data.scenes.length || !list(data.characters)) fail('シーンまたは人物の一覧が不正です。');
  if (data.world && (!strings(data.world.genreTags) || !strings(data.world.visualAtmosphereTags))) fail('世界設定を確認してください。');
  for (const ch of data.characters) {
    const v=ch.visual;
    if (!str(ch.name) || !v || typeof v!=='object' || Array.isArray(v) ||
        !strings(v.clothingTags??[]) || !strings(v.accessoryTags??[]) ||
        !['gender','ageApprox','build','eyeColor','hairColor','hairStyle'].every(k=>v[k]==null || str(v[k]))) {
      fail('人物の外見を確認してください。');
    }
  }
  for (const scene of data.scenes) {
    const g=scene.geometry, cam=g?.camera, nodes=scene.narrativeGraph?.nodes;
    if (!str(scene.name) || !str(scene.description??'') || !list(nodes) || !nodes.every(n=>str(n.label) && strings(n.tags??[])) ||
        (scene.focusNodeId!=null && !nodes.some(n=>n.id===scene.focusNodeId)) ||
        !scene.prompt || !str(scene.prompt.id)) fail('出来事とシーンの対応を確認してください。');
    if (!cam || ![cam.eye,cam.target,cam.up].every(vector) || !['perspective','orthographic'].includes(cam.projection) ||
        (cam.fovDeg!=null && (!number(cam.fovDeg) || cam.fovDeg<=0 || cam.fovDeg>=180))) fail('カメラの設定が不正です。');
    if (!list(g.objects) || !g.objects.every(o=>['character','prop','background','effect'].includes(o.type) &&
        [o.position,o.rotation,o.scale].every(vector) && str(o.label) &&
        (o.poseHint==null || (typeof o.poseHint==='object' && !Array.isArray(o.poseHint) && str(o.poseHint.action??''))) &&
        (o.type!=='character' || o.refId==null || data.characters.some(ch=>ch.id===o.refId)))) fail('配置された物体または人物が不正です。');
    if (!list(g.guides) || !g.guides.every(g=> (vector(g.p1) && vector(g.p2)) ||
        (point(g.p1) && point(g.p2) && g.p1.z===undefined && g.p2.z===undefined))) fail('補助線の座標が不正です。');
    updatePromptFromScene(scene,data);
  }
  return data;
}

const $ = id=>document.getElementById(id);
const tags = value=>value.split(/[,、，]/).map(s=>s.trim()).filter(Boolean);
const round = n=>Math.round(n*100)/100;
const board = new GeometryBoard($('geomCanvas'),selectHandle,moveHandle,commit);
let project=copyData(window.defaultProject);
let scene=project.scenes[0], selected=0, analysis;
const past=[],future=[];
let baseline;
const actors = ()=>scene.geometry.objects.filter(o=>o.type==='character');
const actor = ()=>actors()[selected];
const camera = ()=>scene.geometry.camera;
const subject = ()=>actor()?.position || camera()[selected];
const character = ()=>project.characters.find(ch=>ch.id===actor()?.refId);
const focusNode = ()=>scene.narrativeGraph.nodes.find(node=>node.id===scene.focusNodeId);

function snapshot() {
  return {data:JSON.stringify(project),sceneId:scene.id,selected};
}
function historyButtons() {
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
}
function remember(before) {
  past.push(before);
  if (past.length>40) past.shift();
  future.length=0;
  historyButtons();
}
function commit() {
  const next=snapshot();
  if (baseline && baseline.data!==next.data) {
    remember(baseline);
  }
  baseline=next;
  historyButtons();
}
function restore(from,to) {
  if (!from.length) return;
  to.push(snapshot());
  const saved=from.pop();
  project=JSON.parse(saved.data);
  selected=saved.selected;
  loadScene(saved.sceneId);
}
function fill(id,items,value) {
  $(id).replaceChildren(...items.map(([id,label])=>new Option(label,id)));
  $(id).value=value;
}
function loadScene(id) {
  scene=project.scenes.find(s=>s.id===id);
  fill('sceneSelect',project.scenes.map(s=>[s.id,s.name]),id);
  const events=scene.narrativeGraph.nodes.map(n=>[n.id,n.label]);
  if (!focusNode()) events.unshift(['','出来事なし']);
  fill('event',events,scene.focusNodeId ?? '');
  $('sceneName').value=scene.name;
  $('sceneDescription').value=scene.description || '';
  $('worldTags').value=(project.world?.visualAtmosphereTags || []).join(', ');
  $('genre').value=(project.world?.genreTags || []).join(', ');
  $('status').textContent='';
  setupBoard();
  baseline=snapshot();
  historyButtons();
}
function setupBoard() {
  const node=focusNode();
  $('sceneTags').disabled=!node;
  $('sceneTags').value=(node?.tags || []).join(', ');
  $('btnUsePreset').disabled=!node?.compositionPreset || node.compositionPreset==='none';
  if (typeof selected==='number' && !actor()) selected=actors().length?0:'eye';
  const handles=actors().map((o,i)=>[i,(i+1)+'　'+o.label]);
  handles.push(['eye','C　カメラ'],['target','＋　注視点']);
  fill('handle',handles,selected);
  const cast=$('cast');
  cast.replaceChildren();
  actors().forEach((o,i)=>{
    const button=document.createElement('button');
    const badge=document.createElement('span');
    badge.textContent=i+1;
    badge.style.background=colorOf(i);
    button.append(badge,document.createTextNode(''));
    button.onclick=()=>selectHandle(i);
    cast.append(button);
  });
  board.fit(scene.geometry);
  selectHandle(selected);
}
function selectHandle(key) {
  selected=key;
  $('handle').value=key;
  $('actor').hidden=!actor();
  $('appearance').hidden=!character();
  $('action').value=actor()?.poseHint?.action || '';
  if (character()) {
    const v=character().visual;
    for (const k of ['hairColor','hairStyle']) $(k).value=v[k] || '';
    for (const k of ['clothingTags','accessoryTags']) $(k).value=(v[k] || []).join(', ');
  }
  syncPosition();
  render();
}
function syncPosition() {
  for (const axis of ['x','y','z']) $(axis).value=round(subject()[axis]);
  $('yaw').value=actor() ? ((actor().rotation.y%360+540)%360)-180 : 0;
  $('projection').value=camera().projection;
  $('fov').value=camera().fovDeg??45;
}
function render() {
  analysis=analyzeScene(scene.geometry);
  board.draw(scene.geometry,selected);
  drawPreview($('preview'),scene.geometry,analysis,$('guides').checked);
  scene.prompt=updatePromptFromScene(scene,project,analysis);
  const {rawPrompt,...summary}=scene.prompt;
  $('promptRaw').value=rawPrompt;
  $('promptTags').textContent=JSON.stringify(summary,null,2);
  $('geomDebug').textContent=JSON.stringify(scene.geometry,null,2);
  $('copied').textContent='';
  $('copy').disabled=$('png').disabled=!analysis.frame;
  $('fov').disabled=camera().projection==='orthographic';
  $('fovText').textContent=$('fov').disabled?'固定':(camera().fovDeg??45)+'°';
  $('yawText').textContent=$('yaw').value+'°';
  const {composition,tilt}=classifyAngle(camera());
  const angles={'overhead shot':'真上','high-angle shot':'俯瞰','low-angle shot':'あおり','eye-level shot':'水平付近'};
  $('angle').textContent=analysis.frame ? angles[composition[0]]+'　'+Math.abs(Math.round(tilt))+'°' : '視点未設定';
  const total=analysis.actors.length;
  const inFrame=analysis.actors.filter(a=>a.visible).length;
  $('framing').textContent='画面内 '+inFrame+' / '+total+' 人';
  const warnings=[];
  analysis.actors.forEach((item,i)=>{
    const state=!item.visible?'画面外':item.cropped?'一部が画面外':'';
    const button=$('cast').children[i];
    button.lastChild.textContent=item.actor.label+(state?'　'+state:'');
    button.setAttribute('aria-pressed',selected===i);
    if (state) warnings.push((i+1)+' は'+state);
  });
  $('warning').textContent=analysis.frame ? warnings.join('、') : 'カメラと注視点を離してください。';
}
function moveHandle(key,x,z) {
  if (key!==selected) return;
  Object.assign(subject(),{x:round(clamp(x,-100000,100000)),z:round(clamp(z,-100000,100000))});
  syncPosition();
  render();
}
function applyPreset() {
  scene.geometry=updateGeometryFromNarrative(scene,project);
  selected=0;
  setupBoard();
  commit();
}
function setCameraPreset(mode) {
  const cam=camera(), p=cam.target;
  const dx=cam.eye.x-p.x, dz=cam.eye.z-p.z, radius=Math.hypot(dx,dz);
  const nx=radius>.01?dx/radius:0, nz=radius>.01?dz/radius:1;
  let distance=radius>.01?radius:5;
  cam.up={x:0,y:1,z:0};
  if (mode==='reverse') {
    cam.eye.x=p.x-nx*distance;
    cam.eye.z=p.z-nz*distance;
  } else {
    if (mode==='overhead') {
      cam.up={x:0,y:0,z:-1};
      distance=0;
    }
    if (mode==='low' || mode==='high') distance=5;
    const height={low:-1.15,eyelevel:0,high:4,overhead:8}[mode];
    cam.target.y=mode==='overhead'?0:mode==='low'?1.35:1;
    cam.eye={x:p.x+nx*distance,y:p.y+height,z:p.z+nz*distance};
  }
  board.fit(scene.geometry);
  syncPosition();
  render();
  commit();
}

$('duplicate').onclick=()=>{
  const before=snapshot();
  const duplicate=copyData(scene);
  duplicate.name+=' のコピー';
  let suffix=project.scenes.length+1;
  while (project.scenes.some(s=>s.id==='scene-'+suffix || s.prompt.id==='prompt-'+suffix)) suffix++;
  duplicate.id='scene-'+suffix;
  duplicate.prompt.id='prompt-'+suffix;
  project.scenes.push(duplicate);
  loadScene(duplicate.id);
  remember(before);
  $('editScene').open=true;
  $('sceneName').select();
};
$('undo').onclick=()=>restore(past,future);
$('redo').onclick=()=>restore(future,past);
$('sceneSelect').onchange=e=>{selected=0;loadScene(e.target.value);};
$('event').onchange=e=>{scene.focusNodeId=e.target.value;applyPreset();};
$('btnUsePreset').onclick=applyPreset;
$('handle').onchange=e=>selectHandle(['eye','target'].includes(e.target.value)?e.target.value:Number(e.target.value));
$('guides').onchange=render;
$('fit').onclick=()=>{board.fit(scene.geometry);render();};
for (const b of document.querySelectorAll('[data-camera]')) b.onclick=()=>setCameraPreset(b.dataset.camera);
for (const axis of ['x','y','z']) {
  $(axis).oninput=e=>{
    const n=e.target.valueAsNumber;
    if (!Number.isFinite(n) || Math.abs(n)>100000) return;
    subject()[axis]=n;
    board.fit(scene.geometry);
    render();
  };
  $(axis).onchange=()=>{syncPosition();commit();};
}
function bind(id,update) {
  $(id).oninput=()=>{update($(id).value);render();};
  $(id).onchange=commit;
}
bind('sceneName',value=>{
  scene.name=value.trim() || '無題';
  $('sceneSelect').selectedOptions[0].text=scene.name;
});
bind('sceneDescription',value=>{scene.description=value;});
bind('projection',value=>{camera().projection=value;});
bind('yaw',value=>{actor().rotation.y=Number(value);});
bind('fov',value=>{camera().fovDeg=Number(value);});
bind('action',value=>{actor().poseHint={...actor().poseHint,action:value.trim()};});
bind('sceneTags',value=>{focusNode().tags=tags(value);});
for (const key of ['hairColor','hairStyle','clothingTags','accessoryTags']) {
  bind(key,value=>{character().visual[key]=key.endsWith('Tags')?tags(value):value.trim();});
}
for (const [id,key] of [['worldTags','visualAtmosphereTags'],['genre','genreTags']]) {
  bind(id,value=>{
    if (!project.world) project.world={id:'world',name:'World',genreTags:[],visualAtmosphereTags:[]};
    project.world[key]=tags(value);
  });
}

function download(blob,name) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
$('save').onclick=()=>{
  const data=copyData(project);
  for (const s of data.scenes) s.prompt=updatePromptFromScene(s,data);
  download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'scenes.json');
};
$('png').onclick=()=>{
  const canvas=document.createElement('canvas');
  canvas.width=1280;
  canvas.height=720;
  drawPreview(canvas,scene.geometry,analysis,false);
  canvas.toBlob(blob=>download(blob,'composition.png'));
};
$('open').onclick=()=>$('projectFile').click();
$('projectFile').onchange=async e=>{
  const file=e.target.files[0];
  if (!file) return;
  e.target.value='';
  try {
    const data=validateProject(JSON.parse(await file.text()));
    const before=snapshot();
    selected=0;
    project=data;
    loadScene(project.scenes[0].id);
    remember(before);
    $('status').textContent='読み込みました。元に戻すと直前の編集に戻れます。';
  } catch (err) {
    $('status').textContent='読み込めませんでした。'+(err instanceof SyntaxError?'JSONの書式を確認してください。':err.message);
  }
};
$('copy').onclick=async()=>{
  try {
    await navigator.clipboard.writeText($('promptRaw').value);
    $('copied').textContent='コピーしました。';
  } catch {
    $('promptRaw').select();
    $('copied').textContent='選択した文章をコピーしてください。';
  }
};
loadScene(scene.id);

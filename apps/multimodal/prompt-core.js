'use strict';

// World coordinates are Y up. Screen coordinates use the top left as (0, 0).
const minus = (a,b) => ({x:a.x-b.x, y:a.y-b.y, z:a.z-b.z});
const dot = (a,b) => a.x*b.x + a.y*b.y + a.z*b.z;
const cross = (a,b) => ({x:a.y*b.z-a.z*b.y, y:a.z*b.x-a.x*b.z, z:a.x*b.y-a.y*b.x});
const length3 = v => Math.hypot(v.x,v.y,v.z);
const unit = v => {
  const d = length3(v);
  return {x:v.x/d, y:v.y/d, z:v.z/d};
};
const angleRad = degrees => degrees * Math.PI/180;
const aspect = 16/9;
const nearPlane = 0.03;

function cameraFrame(camera) {
  const axis = minus(camera.target,camera.eye);
  if (length3(axis) < nearPlane) return null;
  const forward = unit(axis);
  let horizontal = cross(forward,camera.up);
  if (length3(horizontal) < 1e-6) {
    // At the zenith use the far side of the floor as the top of the frame.
    const fallback = Math.abs(forward.y) > .99 ? {x:0,y:0,z:-1} : {x:0,y:1,z:0};
    horizontal = cross(forward,fallback);
  }
  const right = unit(horizontal);
  const up = cross(right,forward);
  const tangent = Math.tan(angleRad(camera.fovDeg ?? 45)/2);
  const ortho = camera.projection === 'orthographic';
  function project(position) {
    const offset = minus(position,camera.eye);
    const depth = dot(offset,forward);
    if (depth < nearPlane) return null;
    const height = ortho ? 6 : 2*tangent*depth;
    return {x:.5 + dot(offset,right)/(height*aspect), y:.5 - dot(offset,up)/height, depth};
  }
  return {project,forward,right,up,tangent,orthoHeight:ortho ? 6 : null};
}

function projectToScreen(position,camera) {
  return cameraFrame(camera)?.project(position) ?? null;
}

function classifyAngle(camera) {
  const {x,y,z} = minus(camera.eye,camera.target);
  const tilt = Math.atan2(y, Math.hypot(x,z))*180/Math.PI;
  const view = tilt >= 80 ? 'overhead shot' : tilt > 10 ? 'high-angle shot' :
    tilt < -10 ? 'low-angle shot' : 'eye-level shot';
  const fov = camera.fovDeg ?? 45;
  const lens = camera.projection === 'orthographic' ? 'orthographic view' :
    fov >= 60 ? 'wide-angle lens' : fov <= 28 ? 'telephoto lens' : 'standard lens';
  return { composition:[view], camera:[lens], tilt };
}

// The same projected joints drive the preview, crop warnings and subject tags.
function posePoints(actor, frame) {
  const yaw = angleRad(actor.rotation.y);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const action = actor.poseHint?.action;
  const run = ['rush_forward','escape','run'].includes(action);
  const stride = run ? .44 : action === 'walk_away' ? .23 : .04;
  const joints = {};
  function joint(key,x,y,z) {
    const p = actor.position, scale = actor.scale;
    x *= scale.x;
    z *= scale.z;
    joints[key] = frame.project({x:p.x+c*x+s*z, y:p.y+y*scale.y, z:p.z-s*x+c*z});
  }
  const lean = run ? .19 : 0;
  joint('head',0,1.61,lean);
  joint('nose',0,1.58,lean+.16);
  joint('chest',0,1.28,lean*.7);
  joint('hips',0,.87,0);
  for (const i of [-1,1]) {
    joint('shoulder'+i,.21*i,1.36,lean*.8);
    joint('elbow'+i,.27*i,1.08,lean-stride*i*.6);
    joint('hand'+i,.26*i,run ? 1.22 : .84,lean+.12-stride*i);
    joint('knee'+i,.15*i,.47+stride*i*.25,.07+stride*i*.58);
    joint('foot'+i,.19*i,i<0 && run ? .22 : .045,stride*i);
  }
  // Estimate the projected head radius using a screen-parallel segment.
  const depth = joints.head?.depth;
  const height = frame.orthoHeight ?? (2*frame.tangent*depth);
  const radius = depth ? .148*actor.scale.y/height : 0;
  const points = Object.values(joints).filter(Boolean);
  if (!points.length) return {actor,visible:false};
  const xs = points.map(p=>p.x), ys = points.map(p=>p.y);
  const left = Math.min(...xs)-radius/aspect, right = Math.max(...xs)+radius/aspect;
  const top = Math.min(...ys)-radius, bottom = Math.max(...ys)+radius*.35;
  const center = joints.chest || points[0];
  const visible = right>=0 && bottom>=0 && left<=1 && top<=1;
  const cropped = left<0 || right>1 || top<0 || bottom>1 || points.length!==Object.keys(joints).length;
  const facing = s*frame.forward.x+c*frame.forward.z;
  const orientation = Math.abs(frame.forward.y)>.98 ? '' :
    facing>.6 ? 'back view' : facing<-.6 ? 'front view' : 'side view';
  return {actor,joints,center,radius,visible,cropped,orientation,height:bottom-top};
}

function analyzeScene(geometry) {
  const frame = cameraFrame(geometry.camera);
  if (!frame) return {frame:null,actors:[]};
  const actors = geometry.objects.filter(o=>o.type==='character').map(o=>posePoints(o,frame));
  return {frame,actors};
}

function deriveCompositionTagsFromGeometry(geometry,project,analysis=analyzeScene(geometry)) {
  const tags = [];
  const visible = analysis.actors.filter(a=>a.visible);
  if (visible.length === 2) {
    const [a,b] = visible.map(p=>p.center);
    const dx = Math.abs(a.x-b.x)*aspect, dy = Math.abs(a.y-b.y);
    tags.push(dx < .07 ? 'layered two-shot' :
      dy > dx*.35 ? 'diagonal two-shot' : 'two-shot');
  } else if (visible.length>2) tags.push('group of '+visible.length+' people');
  for (const guide of geometry.guides) {
    if (guide.type === 'diagonal') tags.push('diagonal leading lines');
    if (guide.type === 'horizon') tags.push('clear horizon line');
  }
  return tags;
}

function buildMainSubjectFromCharacter(character) {
  const v = character?.visual || {};
  const hair = [v.hairStyle,v.hairColor].filter(Boolean).join(' ');
  const gender = v.gender==='unknown' ? '' : v.gender;
  return [gender,v.ageApprox,v.build,hair && hair+' hair',v.eyeColor && v.eyeColor+' eyes',
    ...(v.clothingTags || []),...(v.accessoryTags || [])].filter(Boolean).join(', ');
}

function describeActor(item,project) {
  const obj = item.actor;
  const character = project.characters.find(c=>c.id===obj.refId);
  const side = item.center.x < .42 ? 'on the left' : item.center.x > .58 ? 'on the right' : 'in the center';
  const name = obj.label || character?.name || 'person';
  const appearance = buildMainSubjectFromCharacter(character);
  const action = obj.poseHint?.action;
  const actions = new Map([['rush_forward','rushing forward'],['escape','fleeing'],['contemplate','contemplating the skyline'],
    ['walk_away','walking away'],['draw_sword','drawing a sword'],['ready_to_attack','poised for action'],
    ['walk','walking'],['run','running'],['stand','standing still']]);
  return {
    subject:[name+' '+side,appearance,item.orientation].filter(Boolean).join(', '),
    action:action ? name+' '+(actions.get(action) || action.replace(/_/g,' ')) : ''
  };
}

function buildRawPrompt(spec) {
  return [spec.mainSubject,...spec.actionTags,...spec.compositionTags,...spec.cameraTags,
    ...spec.environmentTags,...spec.styleTags].filter(Boolean).join(', ');
}

function updatePromptFromScene(scene,project,analysis=analyzeScene(scene.geometry)) {
  const angle = classifyAngle(scene.geometry.camera);
  const visible = analysis.actors.filter(item=>item.visible);
  const descriptions = visible.filter(item=>item.actor.refId || visible.length<=3 || item.actor.poseHint?.action)
    .map(item=>describeActor(item,project));
  const node = scene.narrativeGraph.nodes.find(n=>n.id===scene.focusNodeId);
  const largest = Math.max(0,...visible.map(a=>a.height));
  const spec = {
    ...scene.prompt,
    mainSubject:descriptions.map(d=>d.subject).join('. '),
    actionTags:descriptions.map(d=>d.action).filter(Boolean),
    compositionTags:[...angle.composition,...deriveCompositionTagsFromGeometry(scene.geometry,project,analysis)],
    cameraTags:[...angle.camera,largest>1.4?'close-up':largest>.65?'medium shot':'wide shot'],
    environmentTags:[...new Set([...(project.world?.visualAtmosphereTags || []),...(node?.tags || [])])],
    styleTags:project.world?.genreTags?.slice() || [],
    extraNegativeTags:scene.prompt.extraNegativeTags || []
  };
  spec.rawPrompt = analysis.frame ? buildRawPrompt(spec) : '';
  return spec;
}

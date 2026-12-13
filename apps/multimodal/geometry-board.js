'use strict';

const actorColors = ['#64d7ef','#ff9976','#c9abf8','#7be0b5'];
const colorOf = i => actorColors[i%actorColors.length];
const clamp = (value,low,high) => Math.max(low,Math.min(high,value));
function line(ctx,a,b,color,width=1) {
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  ctx.lineTo(b.x,b.y);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}
function circle(ctx,p,r,color) {
  ctx.beginPath();
  ctx.arc(p.x,p.y,r,0,Math.PI*2);
  ctx.fillStyle=color;
  ctx.fill();
}
function textAt(ctx,label,p,color,size=20) {
  ctx.fillStyle=color;
  ctx.font='bold '+size+'px system-ui, sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(label,p.x,p.y);
}

function drawMannequin(ctx,item,color) {
  const p = {};
  for (const [id,joint] of Object.entries(item.joints)) {
    if (joint) p[id]={x:joint.x*ctx.canvas.width,y:joint.y*ctx.canvas.height};
  }
  const r = clamp(item.radius*ctx.canvas.height,2,ctx.canvas.width);
  ctx.lineCap='round';
  function bone(a,b,weight,tint=color) {
    if (p[a] && p[b]) line(ctx,p[a],p[b],tint,r*weight);
  }
  const sides = [-1,1].sort((a,b)=>(item.joints['shoulder'+b]?.depth||0)-(item.joints['shoulder'+a]?.depth||0));
  for (const i of sides) {
    bone('hips','knee'+i,.99,color+'dc');
    bone('knee'+i,'foot'+i,.73,color+'bf');
  }
  bone('chest','hips',1.95);
  bone('shoulder-1','shoulder1',1.1);
  for (const i of sides) {
    bone('shoulder'+i,'elbow'+i,.83,color+'ec');
    bone('elbow'+i,'hand'+i,.65);
    if (p['hand'+i]) circle(ctx,p['hand'+i],.34*r,color);
  }
  bone('head','chest',.72);
  if (p.head) {
    circle(ctx,p.head,r*1.14,'#122639');
    circle(ctx,p.head,r,color);
    if (p.nose && item.orientation!=='back view') {
      circle(ctx,p.nose,r*.18,'#123248');
    }
  }
}

function drawPreview(canvas,geometry,analysis,overlay) {
  const ctx=canvas.getContext('2d');
  const w=canvas.width, h=canvas.height;
  const backdrop=ctx.createLinearGradient(0,0,0,h);
  backdrop.addColorStop(0,'#162436');
  backdrop.addColorStop(1,'#415168');
  ctx.fillStyle=backdrop;
  ctx.fillRect(0,0,w,h);
  const frame=analysis.frame;
  if (!frame) {
    textAt(ctx,'カメラと注視点を離してください',{x:w/2,y:h/2},'#fff',34);
    return;
  }
  const px = p => p && {x:p.x*w,y:p.y*h};
  function segment(a,b,color) {
    // Clip the ground grid against the near plane before perspective division.
    const depth = p=>dot(minus(p,geometry.camera.eye),frame.forward);
    const da=depth(a),db=depth(b);
    const near=nearPlane+.001;
    if (da<near && db<near) return;
    const t=(near-da)/(db-da);
    if (da<near || db<near) {
      const clip={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)};
      if (da<near) a=clip; else b=clip;
    }
    const from=px(frame.project(a)),to=px(frame.project(b));
    if (from && to) line(ctx,from,to,color,1.7);
  }
  const tx=Math.round(geometry.camera.target.x), tz=Math.round(geometry.camera.target.z);
  for (let i=-18;i<=18;i++) {
    const color=i%4===0?'#a7bed347':'#b6d6ed22';
    segment({x:tx+i,y:0,z:tz-18},{x:tx+i,y:0,z:tz+18},color);
    segment({x:tx-18,y:0,z:tz+i},{x:tx+18,y:0,z:tz+i},color);
  }
  const drawList=analysis.actors.map((item,i)=>({item,i})).filter(r=>r.item.visible);
  drawList.sort((a,b)=>b.item.center.depth-a.item.center.depth || a.item.actor.layer-b.item.actor.layer);
  for (const {item,i} of drawList) drawMannequin(ctx,item,colorOf(i));
  if (!overlay) return;
  for (const ratio of [1/3,2/3]) {
    line(ctx,{x:w*ratio,y:0},{x:w*ratio,y:h},'#ffffff42',1.6);
    line(ctx,{x:0,y:h*ratio},{x:w,y:h*ratio},'#ffffff42',1.6);
  }
  ctx.setLineDash([12,10]);
  for (const {p1,p2} of geometry.guides) {
    if (p1.z===undefined) line(ctx,px(p1),px(p2),'#ffdd88',3);
    else segment(p1,p2,'#ffdd88');
  }
  ctx.setLineDash([]);
}

class GeometryBoard {
  constructor(canvas,onSelect,onMove,onCommit) {
    this.canvas=canvas;
    this.onSelect=onSelect;
    this.onMove=onMove;
    this.onCommit=onCommit;
    this.drag=null;
    canvas.onpointerdown=e=>this.start(e);
    canvas.onpointermove=e=>this.move(e);
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if (this.drag && this.drag.pointer===e.pointerId) {
        this.drag=null;
        this.onCommit();
      }
    };
  }

  // Keep the transform fixed for an entire gesture, even when dragging the camera.
  fit(geometry) {
    this.drag=null;
    const points=[geometry.camera.eye,geometry.camera.target,...geometry.objects.filter(o=>o.type==='character').map(o=>o.position)];
    const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
    const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...zs),bottom=Math.max(...zs);
    this.scale=Math.min((this.canvas.width-132)/Math.max(9,right-left),(this.canvas.height-112)/Math.max(5,bottom-top));
    this.cx=this.canvas.width/2-(left+right)*this.scale/2;
    this.cy=this.canvas.height/2-(top+bottom)*this.scale/2;
  }

  worldToCanvas(p) {
    return {x:this.cx+p.x*this.scale,y:this.cy+p.z*this.scale};
  }

  local(e) {
    const r=this.canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*this.canvas.width/r.width,y:(e.clientY-r.top)*this.canvas.height/r.height};
  }

  start(e) {
    if (this.drag || e.button!==0) return;
    const p=this.local(e);
    const hit=Math.max(27,19*this.canvas.width/this.canvas.clientWidth);
    const handles=this.handles.map(h=>({...h,d:Math.hypot(h.x-p.x,h.y-p.y)}));
    const handle=handles.filter(h=>h.d<hit).sort((a,b)=>a.d-b.d || Number(b.key===this.selected)-Number(a.key===this.selected))[0];
    if (!handle) return;
    this.onSelect(handle.key);
    this.drag={pointer:e.pointerId,dx:p.x-handle.x,dy:p.y-handle.y,key:handle.key};
    this.canvas.setPointerCapture(e.pointerId);
  }

  move(e) {
    if (!this.drag || e.pointerId!==this.drag.pointer) return;
    const p=this.local(e);
    const x=clamp(p.x-this.drag.dx,29,this.canvas.width-29);
    const y=clamp(p.y-this.drag.dy,29,this.canvas.height-29);
    this.onMove(this.drag.key,(x-this.cx)/this.scale,(y-this.cy)/this.scale);
  }

  draw(geometry,selected) {
    const ctx=this.canvas.getContext('2d'), w=this.canvas.width, h=this.canvas.height;
    ctx.fillStyle='#15222f';
    ctx.fillRect(0,0,w,h);
    const step=this.scale*Math.max(1,Math.ceil(24/this.scale));
    for (let x=this.cx%step;x<w;x+=step) line(ctx,{x,y:0},{x,y:h},'#273745',1.7);
    for (let y=this.cy%step;y<h;y+=step) line(ctx,{x:0,y},{x:w,y},'#273745',1.7);
    const cam=geometry.camera;
    const eye=this.worldToCanvas(cam.eye),target=this.worldToCanvas(cam.target);
    const axis=Math.atan2(target.y-eye.y,target.x-eye.x);
    const distance=Math.hypot(target.x-eye.x,target.y-eye.y);
    if (distance>2 && cam.projection==='perspective') {
      const half=Math.atan(Math.tan(angleRad(cam.fovDeg??45)/2)*aspect);
      ctx.beginPath();
      ctx.moveTo(eye.x,eye.y);
      for (const angle of [axis-half,axis+half]) {
        const reach=(distance+this.scale*2)/Math.cos(half);
        ctx.lineTo(eye.x+Math.cos(angle)*reach,eye.y+Math.sin(angle)*reach);
      }
      ctx.closePath();
      ctx.fillStyle='#ffd79714';
      ctx.fill();
      ctx.strokeStyle='#ffd79766';
      ctx.stroke();
    }
    ctx.setLineDash([10,8]);
    line(ctx,eye,target,'#f6d69399',3);
    for (const g of geometry.guides) {
      if (g.p1.z!==undefined) line(ctx,this.worldToCanvas(g.p1),this.worldToCanvas(g.p2),'#8dd1b2',3);
    }
    ctx.setLineDash([]);
    this.handles=[];
    this.selected=selected;
    const mark=(p,key,label,color,yaw)=>{
      this.handles.push({...p,key});
      if (key===selected) circle(ctx,p,30,'#ffffff');
      circle(ctx,p,26,'#13202d');
      circle(ctx,p,22,color);
      if (yaw!==undefined) {
        const a=angleRad(yaw);
        line(ctx,{x:p.x+Math.sin(a)*25,y:p.y+Math.cos(a)*25},
          {x:p.x+Math.sin(a)*42,y:p.y+Math.cos(a)*42},color,6);
      }
      textAt(ctx,label,p,'#112638',25);
    };
    mark(target,'target','＋','#d2e0ec');
    mark(eye,'eye','C','#ffd28a');
    geometry.objects.filter(o=>o.type==='character').forEach((o,i)=>{
      mark(this.worldToCanvas(o.position),i,String(i+1),colorOf(i),o.rotation.y);
    });
  }
}
window.GeometryBoard=GeometryBoard;

import { intersections, point, format } from '../apps/GeoMaster/src/geometry.js';
import { frameAt, presets } from '../apps/p5geometry/src/patterns.js';

const get=id=>document.getElementById(id);
function triangle() {
  const radius=get('radius').valueAsNumber;
  const [a,b]=[-75,75].map(x=>({type:'circle',center:point(x,0),radius}));
  const hits=intersections(a,b);
  const height=hits[0]?.y ?? 0;
  get('length').value=radius;
  get('leftCircle').setAttribute('r',radius);
  get('rightCircle').setAttribute('r',radius);
  get('edges').setAttribute('points',[-75,0,0,-height,75,0].join(' '));
  get('topPoint').setAttribute('transform','translate(0 '+(-height)+')');
  get('lowerPoint').setAttribute('cy',height);
  get('lowerPoint').style.display=hits.length===2?'':'none';
  get('topPoint').style.display=hits.length?'':'none';
  get('result').textContent=hits.length===0?'円が離れています。交点はありません。':
    hits.length===1?'交点は1個。2つの円がABの中点で接し、三角形の高さは0です。':
    '交点は2個。上の点Cの高さは '+format(height)+' です。'+
    (radius===150?' 3辺とも150なので正三角形です。':' ACとBCはともに '+radius+'、底辺ABは150です。');
}
function pattern() {
  const count=get('copies').valueAsNumber;
  const project=structuredClone(presets['星の織り目']);
  const layer=project.layers[1];
  layer.count=count;
  project.layers=[layer];
  const items=frameAt(project,0);
  const marks=items.map(({geometry:{bounds}},i)=>{
    const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
    circle.setAttribute('cx',(bounds.min.x+bounds.max.x)/2);
    circle.setAttribute('cy',(bounds.min.y+bounds.max.y)/2);
    circle.setAttribute('r',layer.size);
    if (i===0) {
      circle.setAttribute('stroke','#ffbf75');
      circle.setAttribute('stroke-width','5');
    }
    return circle;
  });
  get('motif').replaceChildren(...marks.slice(1),marks[0]);
  get('quantity').value=count;
  const degrees=n=>(+format(n)===n?'':'約')+format(n)+'°';
  get('turn').textContent='隣の円までの角度は'+degrees(360/count)+'。最後の円は'+degrees(360*(count-1)/count)+'の位置です。';
}
for (const [id,draw] of [['radius',triangle],['copies',pattern]]) {
  get(id).oninput=draw;
  get(id+'Reset').onclick=()=>{get(id).value=get(id).defaultValue;draw();};
  draw();
}

import { executeJob } from '../apps/AIPaint/src/agent.js';
import { nightCat, scarfCommand } from '../apps/AIPaint/src/samples.js';

const lab = document.querySelector('#scarf');
const choice = { patch:'neck', color:'mint' };
const original = executeJob(nightCat()).core.readLayer('scarf');
function draw(method, label) {
  const params = new URLSearchParams({ sample:'cat', ...choice, method });
  const { core } = executeJob(nightCat());
  const command = scarfCommand(params);
  const start = scarfCommand(new URLSearchParams({ ...choice, method:'fill' }));
  core.applyBatch({ documentId:core.getState().documentId, expectedRevision:1, batchId:'compare', commands:[command] });
  const scarf = core.readLayer('scarf');
  let count = 0;
  for (let i = 0; i < scarf.data.length; i += 4) {
    if (scarf.data.subarray(i, i+4).some((v,j) => original.data[i+j] !== v)) count++;
  }
  const panel = document.getElementById(method);
  const [whole, detail] = panel.querySelectorAll('canvas');
  whole.getContext('2d').putImageData(new ImageData(core.composite().data,40,40),0,0);
  // Draw only the isolated 20 × 10 crop enlarged to leave room for the marker.
  const ctx = detail.getContext('2d');
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = 40;
  buffer.getContext('2d').putImageData(new ImageData(scarf.data,40,40),0,0);
  detail.width = 320;
  detail.height = 160;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buffer,6,22,20,10,0,0,320,160);
  const x = 16 * (start.x-6), y = 16 * (start.y-22);
  ctx.strokeStyle = '#142536'; ctx.lineWidth = 6;
  ctx.strokeRect(x,y,16,16);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.strokeRect(x,y,16,16);
  panel.querySelector('strong').textContent = count + 'ドット';
  const link = panel.querySelector('a');
  link.href = 'apps/AIPaint/?' + params;
  link.setAttribute('aria-label', label + 'の絵を編集');
  return count;
}
function update() {
  for (const b of lab.querySelectorAll('button')) {
    const key = b.hasAttribute('data-patch') ? 'patch' : 'color';
    b.setAttribute('aria-pressed', String(b.dataset[key] === choice[key]));
  }
  const fill = draw('fill', 'バケツ'), all = draw('replace', '色替え');
  lab.querySelector('#scarf-summary').textContent =
    `白枠から塗ると、バケツは${fill}ドット、色替えは${all}ドット。離れた場所にある${all - fill}ドットが差になります。`;
}
for (const b of lab.querySelectorAll('button')) {
  b.addEventListener('click', () => {
    if (b.dataset.patch) choice.patch = b.dataset.patch;
    else choice.color = b.dataset.color;
    update();
  });
}
update();
lab.hidden = false;

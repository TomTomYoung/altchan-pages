import { download, saveJson } from './workshop-file.js';

const get = id => document.getElementById(id);
const preview = get('coast');
const { width, height } = preview;
const ctx = preview.getContext('2d');
const layers = [];

function makeLayer(name, paint, opacity = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const label = document.createElement('label');
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = true;
  toggle.onchange = render;
  label.append(toggle, name);
  get('visible').append(label);
  layers.push({ canvas, name, toggle, opacity });
}

function path(c, color, d) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
function disc(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function wash(c, y, end, colors) {
  const gradient = c.createLinearGradient(0, y, 0, end);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = gradient;
  c.fillRect(0, y, width, end - y);
}
// Seeded stars and ripples keep exports identical between visits.
let seed = 1903;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}

makeLayer('夕空', c => {
  wash(c, 0, height, ['#162853','#525788','#b0789a','#fc946b','#ffd58d','#ffb476','#cf6a64']);
  for (let i = 0; i < 90; i++) {
    disc(c, random()*width, random()*185, random()*1.35 + .35,'#fffce0ba');
  }
  for (const [x,y] of [[304,92],[600,59],[164,127],[812,64]]) {
    c.save();
    c.translate(x,y);
    path(c,'#fffacf','M0 -7L1 -1L6 0L1 1L0 7L-1 1L-6 0L-1 -1Z');
    c.restore();
  }
  disc(c,248,305,59,'#ffd18155');
  disc(c,248,305,49,'#fff0ab');
  path(c,'#fbae83','M85 277L141 271L213 271L266 277Z M230 294L273 290L306 290L329 294Z');
  path(c,'#ffcc8a','M362 282L422 275L478 278L484 282Z M14 247L79 241L120 247Z');
  path(c,'#e99c89','M820 239L877 229L906 234L960 234V240Z');
  path(c,'#795478','M0 289L61 295L108 311L146 317L192 343H0Z M299 342L374 323L418 320L483 297L552 310L582 308L678 340V356H299Z');
  path(c,'#493f69','M0 304L46 309L98 331L161 340V365H0Z M344 347L412 333L510 325L552 306L611 288L660 302L786 341V358Z');
  for (const [x,y,k] of [[402,245,1],[433,230,.7],[466,249,.55]]) {
    c.save();
    c.translate(x,y);
    c.scale(k,k);
    path(c,'#302b52','M-16 -5Q-5 -6 0 1Q7 -6 16 -4Q6 -3 0 5Q-6 -3 -16 -5');
    c.restore();
  }
});
makeLayer('海', c => {
  wash(c,343,height,['#cc7d81','#715d88','#343f71','#17294a']);
  for (let i=0;i<340;i++) {
    c.fillStyle = i%2 ? '#2d34584a' : '#ffa68944';
    c.fillRect(random()*width,343+random()*200, 3+random()*52,1+random()*2);
  }
  for (let i=0;i<74;i++) {
    const t = random();
    c.fillStyle = t < .25 ? '#fff1ad' : t < .6 ? '#ffab76' : '#e68c77';
    c.fillRect(245+(random()-.5)*(60+t*126)-15,344+180*t,5+random()*42,1+random()*2);
  }
  path(c,'#202946','M82 385H151L142 393H94Z M118 333V380H87Z M122 350V380H139Z');
  path(c,'#d88477','M116 343V378H94Z');
});
makeLayer('岬と灯台', c => {
  path(c,'#262642','M385 540L421 498L483 472L511 427L567 412L601 366L646 353L657 334L743 318L798 326L827 353L902 351L960 328V540Z');
  path(c,'#111d39','M458 540L520 518L562 449L641 410L667 367L780 341L878 380L960 364V540Z');
  path(c,'#594366','M422 498L484 470L511 427L567 412L601 366L646 353L657 334L743 318L696 348L652 365L619 381L568 434L528 448L501 481Z');
  path(c,'#312341','M679 331L710 174H760L780 330Z');
  path(c,'#e7b68d','M685 328L714 173H754L768 328Z');
  path(c,'#885670','M739 175L754 175L768 328H745Z');
  path(c,'#b34f50','M706 217H743L745 250H700Z M694 282H744L745 310H689Z');
  path(c,'#302840','M695 163H774V177H695Z M704 126H764V166H704Z M692 128L734 100L776 128Z M731 87H737V103H731Z M722 193H730V205H722Z M719 258H727V271H719Z');
  path(c,'#ffda81','M708 132H725V160H708Z M729 132H748V160H729Z M752 132H760V160H752Z');
  disc(c,733,146,9,'#fffddd');
  path(c,'#352b47','M772 298L808 268L846 298V332H772Z');
  path(c,'#ad635f','M770 298L804 267H820L787 298Z');
  path(c,'#ffb773','M793 302H804V315H793Z M819 302H830V315H819Z');
  path(c,'#272844','M605 364L631 343L689 334L769 316L844 327L899 346L841 345L765 333L713 339Z');
});
makeLayer('光の帯', c => {
  const beam = c.createLinearGradient(60,0,730,0);
  beam.addColorStop(0,'#fff4b000');
  beam.addColorStop(.72,'#ffed9ebd');
  beam.addColorStop(1,'#fff5bd');
  path(c,beam,'M715 134L60 51V251L715 158Z');
  const glow = c.createRadialGradient(730,146,5,730,146,85);
  glow.addColorStop(0,'#fff7b4');
  glow.addColorStop(1,'#ffb64100');
  disc(c,730,146,85,glow);
}, .55);

function render() {
  const strength = Number(get('alpha').value);
  get('percent').value = strength + '%';
  layers[3].opacity = strength / 100;
  ctx.clearRect(0,0,width,height);
  for (const layer of layers) {
    if (!layer.toggle.checked) continue;
    ctx.globalAlpha = layer.opacity;
    ctx.drawImage(layer.canvas,0,0);
  }
  ctx.globalAlpha = 1;
}
get('alpha').oninput = render;
get('restore').onclick = () => {
  for (const layer of layers) layer.toggle.checked = true;
  get('alpha').value = 55;
  render();
};
get('art').onclick = () => {
  saveJson('cape.simplepaint', {
    format:'SimplePaint', version:2, width, height, activeLayer:3,
    layers:layers.map(({ name, canvas, toggle, opacity }, index) => ({
      id:'cape-' + index, name, type:'raster', visible:toggle.checked, opacity,
      mode:'source-over', clip:false, dataURL:canvas.toDataURL('image/png')
    }))
  });
};
get('flat').onclick = () => preview.toBlob(blob => download('cape.png',blob));
render();

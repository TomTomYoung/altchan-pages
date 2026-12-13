(() => {
  'use strict';
  const all = (parent, selector) => Array.from(parent.querySelectorAll(selector));
  const finder = document.querySelector('.finder');
  if (finder) {
    const input = finder.querySelector('input');
    const output = finder.querySelector('output');
    const examples = document.querySelector('#examples');
    const normalize = value => value.normalize('NFKC').toLowerCase()
      .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
    const terms = all(document, '.term').map(a => {
      const shelf = a.closest('.shelf');
      const group = a.closest('.slice').querySelector('h3 a').textContent;
      return {a, key:normalize([shelf.id, shelf.dataset.tags, shelf.querySelector('h2').textContent,
        group, a.dataset.tags, a.textContent].join(' ')), lab:!!a.querySelector('small')};
    });
    const slices = all(document, '.slice');
    const shelves = all(document, '.shelf');
    const onlyLabs = () => examples.getAttribute('aria-pressed') === 'true';
    function filter() {
      const words = normalize(input.value).trim().split(/\s+/);
      const labs = onlyLabs();
      let found = 0;
      for (const {a,key,lab} of terms) {
        a.hidden = (labs && !lab) || !words.every(word => key.includes(word));
        if (!a.hidden) found++;
      }
      for (const section of slices) section.hidden = !section.querySelector('.term:not([hidden])');
      for (const shelf of shelves) {
        shelf.hidden = !shelf.querySelector('.slice:not([hidden])');
        shelf.querySelector('.groups').hidden = labs || !!words[0];
      }
      output.textContent = found ? found+' 件 ／ 全'+terms.length+'項目' : '該当なし。別の語をお試しください。';
      examples.textContent = labs ? '実験の絞り込みを解除' : '実験だけを表示';
    }
    function clear() {
      input.value = '';
      examples.setAttribute('aria-pressed','false');
      filter();
    }
    finder.hidden = false;
    examples.setAttribute('aria-pressed','false');
    examples.addEventListener('click', () => {
      examples.setAttribute('aria-pressed',String(!onlyLabs()));
      filter();
    });
    finder.querySelector('.query button').addEventListener('click', () => { clear(); input.focus(); });
    all(document, '.shelves a').forEach(a => a.addEventListener('click',clear));
    input.addEventListener('input',filter);
    window.addEventListener('pageshow',filter);
    filter();
  }
  const ink = '#173956', green = '#087354', blue = '#2066a6', amber = '#b34311';
  const svg = (name,attrs,child='') => '<'+name+' '+Object.entries(attrs)
    .map(([k,v]) => k+'="'+v+'"').join(' ')+'>'+child+'</'+name+'>';
  const rect = (x,y,width,height,fill,opacity=1,stroke='none') =>
    svg('rect',{x,y,width,height,fill,opacity,stroke});
  const dot = (cx,cy,r,fill,stroke='none') => svg('circle',{cx,cy,r,fill,stroke});
  const line = (x1,y1,x2,y2,stroke=ink,w=1.5) =>
    svg('line',{x1,y1,x2,y2,stroke,'stroke-width':w});
  const label = (x,y,msg,fill=ink) => svg('text',{x,y,fill,'text-anchor':'middle'},msg);
  const f = v => Number(v.toFixed(3));
  const pct = v => f(100*v)+'%';
  const labs = {
    pixels(rise,x) {
      let g = label(92,19,'Bresenham')+label(268,19,'Wu');
      for (let a=0;a<2;a++) {
        for(let i=0;i<=11;i++) {
          const y=i*rise/11;
          for(let j=0;j<=7;j++) {
            const alpha = a ? Math.max(0,1-Math.abs(y-j)) : Number(j===Math.round(y));
            const X=14+a*176+i*13, Y=123-j*13;
            g+=rect(X,Y,12,12,'#edf1f3')+rect(X,Y,12,12,blue,alpha);
          }
          if (i===x) g+=rect(13+a*176+i*13,30,14,108,'none',1,amber);
        }
      }
      const y=x*rise/11, j=Math.floor(y);
      return [g,'列 '+x+' の高さは '+f(y)+'。左は行 '+Math.round(y)+'、右は行 '+j+' に '+pct(1-y+j)+'、行 '+(j+1)+' に '+pct(y-j)+'。行番号は下から0、1、2…です。'];
    },
    paint(percent,n) {
      const a=percent/100, b=1-(1-a)**n;
      let g='';
      for(let j=0;j<12;j++) for(let i=0;i<30;i++)
        g+=rect(12+i*11.2,4+j*10,11.3,10.1,(i+j)%2?'#e5ebeb':'#fafafa');
      g+=svg('g',{opacity:a},dot(90,64,53,green))+svg('g',{opacity:b},dot(270,64,53,green));
      return [g+label(90,145,'1回')+label(270,145,n+'回'),'不透明度は '+pct(a)+' から '+pct(b)+' へ。透明な割合は '+pct(1-b)+' 残ります。'];
    },
    tiles(tiles,n) {
      const mib=f(tiles*n/64);
      let g=label(180,25,'全体を保存　'+4*n+' MiB')+rect(20,34,320,22,blue);
      g+=label(180,93,'タイルを保存　'+mib+' MiB')+rect(20,102,320,22,'#edf1f3')+rect(20,102,320*tiles/256,22,green);
      return [g,'1枚16 KiB × '+tiles+'枚 × '+n+'手。画素データは全体保存の '+pct(tiles/256)+' です。'];
    },
    curve(percent,h) {
      const t=percent/100, m=4*t, y=2*h*t*(1-t);
      const px=x=>34+73*x, py=y=>137-20*y;
      const ax=px(2*t), ay=py(h*t), bx=px(2+2*t), by=py(h*(1-t));
      const g=line(34,137,180,py(h),'#7c91aa')+line(180,py(h),326,137,'#7c91aa')+
        svg('path',{d:'M34 137 Q180 '+py(h)+' 326 137',fill:'none',stroke:blue,'stroke-width':3})+
        line(ax,ay,bx,by,green,2)+dot(ax,ay,4,green)+dot(bx,by,4,green)+dot(px(m),py(y),5,amber,'white')+
        label(34,153,'P₀')+label(326,153,'P₂')+label(180,py(h)-5,'P₁');
      return [g,'緑の線分を '+percent+'% 進むと、曲線上の点は ('+f(m)+', '+f(y)+')。頂点の高さは '+h/2+' です。'];
    },
    ring(r) {
      const g=svg('circle',{cx:180,cy:78,r:45,fill:'none',stroke:green,'stroke-width':18})+
        svg('circle',{cx:180,cy:78,r:4.5*r,fill:blue,'fill-opacity':0.18,stroke:blue,'stroke-width':2})+
        dot(180,78,2,ink)+label(56,74,'内側 8')+label(301,74,'外側 12');
      return [g,'接触は'+(r>=8?'成立':'不成立')+'、完全包含は'+(r>=12?'成立':'不成立')+'。'+(r<8?'選択円はまだ穴の中です。':r<12?'輪の一部は選択円の外に残ります。':'外縁まで収まります。')];
    },
    charge(n) {
      const c=1-Math.abs(n/40-1), x=28+3.8*n, y=125-100*c;
      const g=line(28,125,332,125)+line(28,125,180,25,green,3)+line(180,25,332,125,blue,3)+
        label(28,145,'0')+label(180,145,'40')+label(332,145,'80')+label(180,16,'満量')+
        line(x,125,x,y,amber,2)+dot(x,y,5,amber,'white');
      return [g, f(n/60)+'秒で充填率 '+pct(c)+'。初速は ('+f(-1.8-1.2*c)+', '+f(-8-10*c)+')。'+(n===40?'頂点です。':n<40||n===80?'次の刻みで増えます。':'次の刻みで減ります。')];
    },
    timing(err) {
      const z=err/80;
      const q=[Math.max(0,1-Math.abs(z)),Math.max(0,1-z*z),Math.exp(-2*z*z)];
      const g=q.map((v,i)=>label(45,35+45*i,['直線','放物線','ガウス'][i])+rect(92,19+45*i,200,20,'#edf1f3')+
        rect(92,19+45*i,200*v,20,[blue,green,amber][i])+label(326,35+45*i,f(v))).join('');
      return [g,'段階評価は'+(Math.abs(err)<=30?'最上位':Math.abs(err)<=80?'次点':'失敗')+'。直線 '+f(q[0])+'、放物線 '+f(q[1])+'、ガウス '+f(q[2])+'。'];
    },
    grid(a,x,y) {
      const s=Math.sin(a*Math.PI/180), c=Math.cos(a*Math.PI/180);
      const lx=(x-300)*c+(y-180)*s, ly=(y-180)*c-(x-300)*s;
      // Keep exact multiples of a right angle on the mathematical cell boundary.
      const snap=v=>Math.abs(v-Math.round(v))<1e-10 ? Math.round(v) : v;
      const col=Math.floor(snap(lx/20+2.5)), row=Math.floor(snap(ly/20+1.5));
      let cells='';
      for(let r=0;r<3;r++) for(let k=0;k<5;k++) {
        const X=k*22-55,Y=r*22-33;
        cells+=rect(X,Y,22,22,r===row&&k===col?'#ffdb82':'#dceeff',1,blue);
        if(!r) cells+=label(X+11,Y-4,k);
        if(!k) cells+=label(X-10,Y+15,r);
      }
      const g=line(90,78,270,78,'#d5dde1')+line(180,6,180,150,'#d5dde1')+
        svg('g',{transform:'translate(180 78) rotate('+a+')'},cells)+dot(180,78,2,ink)+
        dot(180+1.1*(x-300),78+1.1*(y-180),5,amber,'white')+label(44,75,'列 0〜4')+label(314,75,'行 0〜2');
      const hit=col>=0&&col<5&&row>=0&&row<3;
      return [g,'局所座標 ('+f(lx)+', '+f(ly)+')。'+(hit?'列 '+col+'・行 '+row+' に命中。':'格子の外です。')+'番号は0から数えます。'];
    }
  };
  for (const lab of all(document,'.try')) {
    const inputs=all(lab,'input');
    function refresh() {
      const values=inputs.map(input=>{
        input.parentElement.querySelector('b').textContent=input.value;
        return input.valueAsNumber;
      });
      const [graph, result]=labs[lab.dataset.experiment](...values);
      lab.querySelector('svg').innerHTML=graph;
      lab.querySelector('output').textContent=result;
    }
    lab.addEventListener('input',refresh);
    lab.querySelector('button').addEventListener('click',()=>{
      inputs.forEach(input=>{input.value=input.defaultValue;});
      refresh();
    });
    refresh();
    lab.hidden=false;
  }
})();

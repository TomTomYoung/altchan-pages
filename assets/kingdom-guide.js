(() => {
  const { eras, discover, items, ships, terrain, beliefs, equipment } = window.kingdomReference;
  const $ = id => document.getElementById(id);
  const query = $('keywords'), kind = $('kind'), era = $('era'), expedition = $('expedition');
  const groups = [
    ['研究', 'science'], ['魔力', 'mana'], ['文化', 'culture'], ['兵種', 'gate'],
    ['アイテム','medal'], ['宗教','religion'], ['海軍','gate'], ['気候・水域','relief'], ['開拓者', 'food'], ['区画', 'production'], ['都市施設', 'gold'], ['区画内施設', 'academy']
  ];
  const entries = [...discover, ...items, ...ships, ...terrain, ...beliefs, ...equipment];
  const normalize = value => value.normalize('NFKC').toLowerCase().trim();
  const searchable = new Map(entries.map(r => [r,normalize([...Object.values(r),eras[r.era-1],
    r.kind==='海軍' ? '軍艦 造船 進水 港湾区 軍港区' : '', r.range ? '射程'+r.range : '', r.effect ? '効果' : ''].join(' '))]));
  const byName = new Map(entries.map(r => [r.name, r]));
  const size = 24;
  let count = size;
  for (const [name] of groups) {
    kind.add(new Option(name+'　'+entries.filter(r=>r.kind===name).length, name));
  }
  eras.forEach((name,i) => era.add(new Option((i+1)+'　'+name, i+1)));
  function element(tag, value, cls) {
    const node = document.createElement(tag);
    if (value != null) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  }
  function card(r) {
    const li = element('li');
    li.dataset.name = r.name;
    li.append(element('p',r.zone || '第'+r.era+'世代　'+eras[r.era-1],'period'), element('h3',r.name));
    function line(label, text) {
      if (text == null || text === '') return;
      const p = element('p');
      p.append(element('strong',label+'　'), String(text));
      li.append(p);
    }
    function related(label, terms) {
      if (!terms || terms==='なし') return;
      const p = element('p');
      p.append(element('strong',label+'　'));
      for (const name of terms.split('・')) {
        const a = element('a',name);
        a.href = '?q='+encodeURIComponent(name)+'#lookup';
        a.title = (byName.get(name)?.kind || '')+'「'+name+'」で検索';
        p.append(a,'　');
      }
      li.append(p);
    }
    if(r.kind==='アイテム'){
      line('入手',r.obtain);
      line('ユニット',r.unit);
      line('条件',r.requirement);
      line('施設',r.exhibit);
      line('展示先',r.venues);
      line('使用',r.wear);
      const a=element('a','配置と交換のルールを見る');
      a.href='#items';
      li.append(a);
      return li;
    }
    if(r.kind==='宗教'){
      line('都市の主流',r.city);
      line('国教',r.army);
      const a=element('a','創始・布教の費用と支持率を見る');
      a.href='#faith';
      li.append(a);
      return li;
    }
    if(r.name==='狩猟犬')line('探索','視界4マス。放浪者への与ダメージ1.5倍。2マス以内でネズミの食害を防ぎます。');
    if (r.zone) {
      line('地図',r.note);
      related('研究',r.needs);
      line('操作',r.rule);
      const a=element('a','地形と渡海の手引きへ');
      a.href='#waters';
      li.append(a);
      return li;
    }
    if (r.needs==='なし') line('前提','なし');
    else related('前提',r.needs);
    if (r.district && !r.needs.split('・').includes(r.district)) related('所属区画',r.district);
    if (r.cost) line('単価',({研究:'科学',魔力:'魔力',文化:'文化'})[r.kind]+r.cost);
    if (r.price) line('生産 / 金貨', r.price);
    const [science,mana,culture] = r.total.split(' / ').map(Number);
    line('累計',[science && '科学'+science,mana && '魔力'+mana,culture && '文化'+culture].filter(Boolean).join('・') || '研究不要');
    if (r.kind==='海軍') {
      line('用途',r.role);
      line('建造費','金貨'+r.gold+'（港湾区 '+(r.gold-10)+'、軍港区 '+(r.gold-20)+'）');
      line('移動 / 射程',r.speed+' / '+r.range);
      line('遠隔 / 防御 / 装甲',r.attack+' / '+r.defense+' / '+r.armor);
      line('HP',r.hp);
      const a=element('a','海岸の選び方と進水の手順');
      a.href='#shipyard';
      li.append(a);
      return li;
    }
    if (r.attack) {
      line('近接 / 遠隔 / 魔法',r.attack);
      line('防御 / 装甲 / 抵抗',r.defense);
      line('射程',r.range || '攻撃不可');
      line('能力',r.ability);
    }
    line(r.name==='城壁'?'耐久':'基本産出',r.yield);
    line('条件・隣接',r.rule);
    line(r.cost?'関連効果':'遠征',r.effect);
    related('次の項目',r.next);
    if (r.cost) related('建造できる艦',ships.filter(ship=>ship.tech===r.name).map(s=>s.name).join('・'));
    return li;
  }
  function render() {
    const terms = normalize(query.value).split(/\s+/);
    const match = entries.filter(r => (!kind.value || kind.value===r.kind)
      && (!era.value || +era.value===r.era)
      && (expedition.getAttribute('aria-pressed')!=='true' || (!r.cost && r.effect))
      && terms.every(t=>searchable.get(r).includes(t)));
    const exact = match.find(x=>x.name===query.value.trim());
    const shown = exact ? [exact,...match.filter(x=>x!==exact)] : match;
    const root = document.createDocumentFragment();
    const visible = shown.slice(0,count);
    for (const name of new Set(visible.map(r=>r.kind))) {
      const section = element('section',null,'collection');
      section.dataset.kind = name;
      const heading = element('h2'), icon = element('img');
      icon.alt='';
      icon.src = '/kingdom/assets/graphics/icon-'+groups.find(g=>g[0]===name)[1]+'/v001/image.png';
      heading.append(icon,name,element('span',match.filter(r=>r.kind===name).length+'件'));
      const ul = element('ul',null,'entries');
      for (const row of visible.filter(r=>r.kind===name)) ul.append(card(row));
      section.append(heading,ul);
      root.append(section);
    }
    $('listings').replaceChildren(root);
    $('empty').hidden = match.length>0;
    $('result').textContent = match.length+'件中 '+visible.length+'件を表示';
    $('more').hidden = match.length<=count;
    $('more').textContent = '次の'+Math.max(0,Math.min(size,match.length-count))+'件を見る';
  }
  function refresh() {
    count = size;
    const url = new URL(location.href);
    for (const [key,val] of Object.entries({q:query.value, kind:kind.value, era:era.value,
        expedition:expedition.getAttribute('aria-pressed')==='true'?'1':''})) {
      if (val) url.searchParams.set(key,val);
      else url.searchParams.delete(key);
    }
    history.replaceState(null,'',url);
    render();
  }
  function reset(value) {
    const category=['気候・水域','海軍','宗教','アイテム'].includes(value);
    query.value=category?'':value;
    kind.value=category?value:'';
    era.value='';
    expedition.setAttribute('aria-pressed','false');
    refresh();
  }
  const params = new URLSearchParams(location.search);
  query.value=params.get('q')||'';
  kind.value=params.get('kind')||'';
  era.value=params.get('era')||'';
  expedition.setAttribute('aria-pressed',String(params.get('expedition')==='1'));
  document.querySelectorAll('[data-search]').forEach(b=>b.addEventListener('click',()=>reset(b.dataset.search)));
  expedition.addEventListener('click',()=>{
    expedition.setAttribute('aria-pressed',String(expedition.getAttribute('aria-pressed')!=='true'));
    refresh();
  });
  query.addEventListener('input',refresh);
  kind.addEventListener('change',refresh);
  era.addEventListener('change',refresh);
  $('clear').addEventListener('click',()=>{reset('');query.focus();});
  $('more').addEventListener('click',()=>{
    const old = new Set([...document.querySelectorAll('[data-name]')].map(n=>n.dataset.name));
    count+=size;
    render();
    const next = [...document.querySelectorAll('[data-name]')].find(n=>!old.has(n.dataset.name));
    if(next) { next.tabIndex=-1; next.focus({preventScroll:true}); next.scrollIntoView({block:'start'}); }
  });
  $('lookup').hidden=false;
  render();
})();

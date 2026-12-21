// All entries remain readable without JavaScript.
(() => {
  const root = document.querySelector('.atlas');
  const edition = root.querySelector('#edition');
  const query = root.querySelector('#keywords');
  const filters = [...root.querySelectorAll('[data-kind]')];
  const normalize = value => value.normalize('NFKC').toLowerCase().trim();
  const sections = [...root.querySelectorAll('.collection')].map(node => ({
    node,
    entries: [...node.querySelectorAll('li')].map(item => ({
      item,
      added: Boolean(item.querySelector('.badge')),
      terms: normalize(item.textContent + ' ' + node.querySelector('h2').textContent)
    }))
  }));
  let kind = 'all';

  function render() {
    const words = normalize(query.value).split(/\s+/);
    let total = 0;
    for (const {node, entries} of sections) {
      let visible = 0;
      for (const {item, added, terms} of entries) {
        const inEdition = edition.value === 'plus' || (edition.value === 'new') === added;
        const show = inEdition && (kind === 'all' || kind === node.id)
          && words.every(word => terms.includes(word));
        item.hidden = !show;
        if (added) item.querySelector('.badge').hidden = edition.value !== 'new';
        if (show) visible++;
      }
      node.hidden = !visible;
      node.querySelector('h2 span').textContent = visible + '件';
      total += visible;
    }
    for (const filter of filters) {
      filter.setAttribute('aria-pressed', String(filter.dataset.kind === kind));
    }
    root.querySelector('#result').textContent = total + '件表示';
    root.querySelector('#empty').hidden = total > 0;
    root.querySelector('#tip').textContent = edition.value === 'main'
      ? '初出の自由都市・自然遺産・世界遺産を各6件に絞っています。'
      : edition.value === 'new'
        ? '後から加わった各12件を表示しています。すべてゲーム本編で利用できます。'
        : '標準の対局には各18件が登場します。複数の語を空白で区切ると、すべてに当てはまる項目を探せます。';
  }

  filters.forEach(button => button.addEventListener('click', () => {
    kind = button.dataset.kind;
    render();
  }));
  edition.addEventListener('change', render);
  query.addEventListener('input', render);
  root.querySelector('#clear').addEventListener('click', () => {
    kind = 'all';
    edition.value = 'plus';
    query.value = '';
    render();
    query.focus();
  });
  render();
  root.querySelector('.tools').hidden = false;
})();

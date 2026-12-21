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
      ? '公開版は各6件。収録範囲を切り替えると、開発版の追加36件も検索できます。'
      : '「開発版」の印は追加36件です。このページの対局リンクは公開版を開きます。';
  }

  filters.forEach(button => button.addEventListener('click', () => {
    kind = button.dataset.kind;
    render();
  }));
  edition.addEventListener('change', render);
  query.addEventListener('input', render);
  root.querySelector('#clear').addEventListener('click', () => {
    kind = 'all';
    query.value = '';
    render();
    query.focus();
  });
  render();
  root.querySelector('.tools').hidden = false;
})();

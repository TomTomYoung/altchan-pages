// The complete catalog is in the HTML. Reveal controls only if they work.
(() => {
  const form = document.querySelector('#filters');
  const cards = Array.from(document.querySelectorAll('.work'));
  const tabs = Array.from(form.querySelectorAll('[data-filter]'));
  const query = form.querySelector('input[type=search]');
  const live = form.querySelector('input[type=checkbox]');
  const count = form.querySelector('output');
  const reset = form.querySelector('.clear');
  const normalize = s => s.normalize('NFKC').toLowerCase();
  const names = cards.map(card => normalize(card.textContent + ' ' + card.dataset.group));
  let group = '';
  function filter() {
    const words = normalize(query.value).trim().split(/\s+/);
    let found = 0;
    cards.forEach((card,i) => {
      card.hidden = (group && card.dataset.group !== group)
        || (live.checked && !card.hasAttribute('data-live'))
        || !words.every(word => names[i].includes(word));
      if (!card.hidden) found++;
    });
    count.textContent = found ? found + ' 件を表示' : '該当する作品がありません';
    reset.hidden = found === cards.length;
    tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.filter === group)));
  }
  form.addEventListener('submit', event => event.preventDefault());
  query.addEventListener('input', filter);
  live.addEventListener('change', filter);
  tabs.forEach(tab => tab.addEventListener('click', () => {
    group = tab.dataset.filter;
    filter();
  }));
  reset.addEventListener('click', () => {
    group = '';
    form.reset();
    filter();
    query.focus();
  });
  filter();
  form.hidden = false;
})();

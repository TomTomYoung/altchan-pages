// The complete catalog is in the HTML. Reveal controls only if they work.
(() => {
  const form = document.querySelector('#filters');
  const cards = Array.from(document.querySelectorAll('.work'));
  const tabs = Array.from(form.querySelectorAll('[data-filter]'));
  const query = form.querySelector('input[type=search]');
  const live = form.querySelector('input[type=checkbox]');
  const count = form.querySelector('output');
  const reset = form.querySelector('.clear');
  const normalize = s => s.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  const names = cards.map(card => normalize([card.textContent, card.id.slice(5), card.dataset.keywords].join(' ')));
  let group = '';
  function filter() {
    // Keep the search on this history entry, without putting typed text in URLs.
    try {
      history.replaceState({ ...history.state, catalog: { group, live: live.checked, q: query.value } }, '');
    } catch { /* History access can be limited by browser settings. */ }
    const words = normalize(query.value).trim().split(/\s+/);
    let found = 0;
    cards.forEach((card,i) => {
      card.hidden = (group && card.dataset.group !== group)
        || (live.checked && !card.hasAttribute('data-live'))
        || !words.every(word => names[i].includes(word));
      if (!card.hidden) found++;
    });
    count.textContent = found ? found + ' 件を表示' : '該当する作品がありません';
    reset.hidden = !group && !live.checked && !query.value;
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
  const saved = history.state?.catalog;
  if (saved && tabs.some(tab => tab.dataset.filter === saved.group)) {
    group = saved.group;
    live.checked = saved.live;
    query.value = saved.q;
  }
  function revealTarget() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches('.work[hidden]')) {
      group = '';
      form.reset();
      filter();
      target.scrollIntoView();
    }
  }
  filter();
  revealTarget();
  window.addEventListener('hashchange', revealTarget);
  form.hidden = false;
})();

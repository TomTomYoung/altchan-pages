(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const github = 'https://github.com/TomTomYoung/altchan-pages/issues';
  const api = 'https://api.github.com/repos/TomTomYoung/altchan-pages/issues';
  const prefix = '【掲示板】';
  const date = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function el(tag, text = '', style = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    if (style) node.className = style;
    return node;
  }
  function link(label, href) {
    const a = el('a', label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function textBlock(body) {
    // Posts are untrusted. Never render GitHub HTML, Markdown, links or embeds.
    const max = 2400;
    const text = String(body || '');
    return el('p', text.slice(0, max) + (text.length > max ? '…（続きは GitHub で）' : ''), 'post-body');
  }
  const form = $('post-form');
  const subject = $('subject'), body = $('body-text');
  form.hidden = false;
  for (const input of [subject, body]) input.addEventListener('input', () => {
    input.setCustomValidity('');
    $('length').value = body.value.length + ' / 400';
  });
  let draft;
  form.addEventListener('submit', event => {
    event.preventDefault();
    for (const input of [subject, body]) {
      if (!input.value.trim()) {
        input.setCustomValidity('文字を入力してください。');
        input.reportValidity();
        return;
      }
    }
    draft = {title: prefix + subject.value.trim(), body: body.value.trim()};
    $('draft').replaceChildren(el('strong', draft.title), textBlock(draft.body));
    form.hidden = true;
    $('preview').hidden = false;
    $('preview-title').focus();
  });
  $('edit').onclick = () => {
    $('preview').hidden = true;
    form.hidden = false;
    body.focus();
  };
  $('send').onclick = () => {
    const url = new URL(github + '/new');
    url.search = new URLSearchParams(draft);
    window.open(url.href, '_blank', 'noopener,noreferrer');
  };

  async function fetchPage(url) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, {
        headers: {Accept: 'application/vnd.github+json'},
        referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store', signal: controller.signal
      });
      if (!res.ok) throw Error('issues unavailable');
      const rows = await res.json();
      if (!Array.isArray(rows)) throw Error('unsupported response');
      return {rows, more: (res.headers.get('Link') || '').includes('rel="next"')};
    } finally { clearTimeout(timer); }
  }

  function byline(item) {
    return el('div', (item.user?.login || '退会した利用者') + '　' + date.format(new Date(item.created_at)) + '（日本時間）', 'post-info');
  }
  function thread(issue) {
    const id = issue.number, href = github + '/' + id;
    const card = el('article', '', 'thread');
    const title = issue.title.slice(prefix.length).trim().slice(0, 90) || '無題';
    card.append(el('h3', 'No.' + id + '　' + title), byline(issue));
    const block = el(title.includes('ネタバレ') ? 'details' : 'div');
    if (block.tagName === 'DETAILS') block.append(el('summary', 'ネタバレを含む本文を表示'));
    const toolbar = el('div', '', 'pair'), comments = el('div', '', 'replies');
    block.append(textBlock(issue.body), comments, toolbar);
    if (issue.comments > 0) {
      let page = 1;
      const button = el('button', '返信を読む（' + issue.comments + '）', 'plain');
      button.type = 'button';
      button.onclick = async () => {
        button.disabled = true;
        button.textContent = '返信を読み込み中…';
        try {
          const {rows, more} = await fetchPage(api + '/' + id + '/comments?per_page=30&page=' + page);
          for (const row of rows) {
            const reply = el('div', '', 'reply');
            reply.append(byline(row), textBlock(row.body));
            comments.append(reply);
          }
          page++;
          button.textContent = '続きの返信を読む';
          button.hidden = !more;
        } catch { button.textContent = '返信の読み込みを再試行'; }
        finally { button.disabled = false; }
      };
      toolbar.append(button);
    }
    toolbar.append(link(issue.locked ? 'GitHub で読む ↗' : '返信する ↗', href + (issue.locked ? '' : '#issuecomment-new')));
    card.append(block);
    return card;
  }

  const list = $('threads'), reload = $('reload'), older = $('older');
  const status = $('board-status');
  const seen = new Set();
  let page = 1;
  async function refresh(reset) {
    reload.disabled = older.disabled = true;
    status.textContent = '書き込みを読み込んでいます…';
    try {
      const next = reset ? 1 : page;
      const {rows, more} = await fetchPage(api + '?state=open&sort=created&direction=desc&per_page=50&page=' + next);
      if (reset) { list.replaceChildren(); seen.clear(); }
      for (const item of rows) {
        if (item.pull_request || item.state !== 'open' || !item.title?.startsWith(prefix)
          || !Number.isSafeInteger(item.number) || item.number < 1 || seen.has(item.number)) continue;
        list.append(thread(item));
        seen.add(item.number);
      }
      status.textContent = seen.size ? seen.size + ' 件の話題を表示中'
        : more ? 'このページに書き込みはありません。' : 'まだ書き込みはありません。最初の足あとをどうぞ。';
      page = next + 1;
      older.hidden = !more;
    } catch {
      status.textContent = '読み込めませんでした。少し待って再読み込みするか、下の GitHub からご覧ください。';
    } finally { reload.disabled = older.disabled = false; }
  }
  reload.hidden = false;
  reload.onclick = () => refresh(true);
  older.onclick = () => refresh(false);
  refresh(true);
})();

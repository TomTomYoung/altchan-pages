(() => {
  'use strict';
  const meter = document.getElementById('visitor-number');
  const line = document.getElementById('visitor-line');
  const message = document.getElementById('visitor-message');
  if (!meter || !line || !message) return;
  line.hidden = false;

  // Reuse the original counter and the last-visit timestamp after the move.
  const key = 'altchan.home.lastSeen.v1';
  const endpoint = 'https://abacus.jasoncameron.dev/';
  const path = '/tomtomyoung.github.io/altchan-pages-942339185';
  const idle = 30 * 60 * 1000;
  function lastSeen() {
    try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
  }
  async function read(verb) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint + verb + path, {
        mode: 'cors', credentials: 'omit', cache: 'no-store',
        referrerPolicy: 'no-referrer', signal: controller.signal
      });
      if (!response.ok) throw Error('counter offline');
      const { value } = await response.json();
      if (!Number.isSafeInteger(value) || value < 1) throw Error('counter invalid');
      return value;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function visit() {
    const now = Date.now(), age = now - lastSeen();
    let fresh = age >= idle || age < 0;
    let value;
    try {
      value = await read(fresh ? 'hit' : 'get');
    } catch {
      // A dropped response may still have incremented the counter. Never retry a hit.
      if (!fresh) throw Error('counter offline');
      value = await read('get');
      fresh = false;
    }
    try { localStorage.setItem(key, String(Date.now())); } catch { /* storage is optional */ }
    line.firstElementChild.textContent = fresh ? 'あなたは' : 'これまでに';
    line.lastElementChild.textContent = fresh ? '番目のお客様です' : '回のご来訪';
    meter.textContent = String(value).padStart(7, '0');
    if (fresh && value % 100 === 0) {
      message.classList.add('milestone');
      message.textContent = 'キリ番おめでとうございます！';
    }
  }

  async function show() {
    try {
      if (navigator.locks) await navigator.locks.request(key, visit);
      else await visit();
    } catch {
      line.textContent = 'ただいまカウンターお休み中';
      message.hidden = true;
    }
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', show, {once: true});
  else show();
})();

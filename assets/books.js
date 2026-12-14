import { books } from './books-data.js';

const $ = id => document.getElementById(id);
const normal = value => value.normalize('NFKC').trim().toLowerCase();
const url = new URL(location.href);
const current = url.searchParams.get('book');
let selection = books.find(book => book.id === current) || books[0];
let matches = [];

function show(book) {
  selection = book;
  const position = matches.indexOf(book);
  $('pick').value = book.id;
  $('matches').textContent = `${position + 1} / ${matches.length} 作`;
  $('spine').textContent = book.id;
  $('cover').alt = book.alt;
  $('cover').src = '/GAMEBOOK/' + book.cover;
  $('genre').textContent = (book.medium ? '中編' : '短編') + '　' + book.genre;
  $('story-name').textContent = book.title;
  $('hook').textContent = book.hook;
  $('start').href = '/GAMEBOOK/?book=' + book.id;
  $('start').setAttribute('aria-label', book.title + 'の本編を開く');
  $('opening').textContent = book.excerpt.replace(/\n+/g, '\n');
  const longest = book.distances.at(-1);
  $('distances').replaceChildren(...book.distances.map(turns => {
    const row = document.createElement('li');
    const bar = document.createElement('span');
    bar.style.width = (100 * turns / longest) + '%';
    row.append(bar, turns + '手');
    return row;
  }));
  $('endings').textContent = `全${book.distances.length}結末 · 1本の棒が1つの結末`;
  if (url.searchParams.get('book') !== book.id) {
    url.searchParams.set('book', book.id);
    history.replaceState(history.state, '', url);
  }
}

function filter() {
  const terms = normal($('query').value).split(/\s+/);
  const length = $('length').value;
  matches = books.filter(book => {
    if (length === 'quick' && book.distances[0] > 3) return false;
    if (length === 'short' && book.medium || length === 'medium' && !book.medium) return false;
    const words = normal([book.id, book.title, book.genre, book.hook].join(' '));
    return terms.every(term => words.includes(term));
  });
  $('pick').replaceChildren(...matches.map(book => new Option(book.id + '　' + book.title, book.id)));
  $('sample').hidden = !matches.length;
  $('empty').hidden = Boolean(matches.length);
  $('pick').disabled = !matches.length;
  for (const id of ['prev-book', 'next-book', 'draw']) $(id).disabled = matches.length < 2;
  if (matches.length) show(matches.includes(selection) ? selection : matches[0]);
  else $('matches').textContent = '0 作';
}

function move(offset) {
  show(matches[(matches.indexOf(selection) + offset + matches.length) % matches.length]);
}

$('prev-book').onclick = () => move(-1);
$('next-book').onclick = () => move(1);
$('draw').onclick = () => move(1 + Math.floor(Math.random() * (matches.length - 1)));
$('pick').onchange = () => show(matches[$('pick').selectedIndex]);
$('length').onchange = filter;
$('query').oninput = filter;
$('reset').onclick = () => {
  $('query').value = '';
  $('length').value = 'all';
  filter();
  $('query').focus();
};
filter();
$('finder').hidden = false;

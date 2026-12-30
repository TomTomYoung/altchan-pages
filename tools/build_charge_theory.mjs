// npm --prefix tools ci && npm --prefix tools run charge
// The Markdown is the source of the complete article. Math is rendered at build
// time to native MathML, so reading the published article needs no math CDN.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import { Marked } from 'marked';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const sourcePath = 'docs/charge-theory-v2.md';
const destination = 'charge-theory-v2.html';
const canonical = 'https://tomtomyoung.github.io/altchan-pages/' + destination;
const date = '2026-12-16';
const esc = text => String(text).replace(/[&<>\"]/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
}[char]));

const source = read(sourcePath).replace(/\r\n/g, '\n');
assert(!/(?:notion\.so|page:\/\/|chatgpt\.com\/(?:g|c|library)\/)/i.test(source),
  'Only public references belong in the public article source.');
const firstHeading = source.match(/^# ([^\n]+)\n/);
assert(firstHeading, 'Start the source with one level-one article title.');
const title = firstHeading[1].replace(/\s+\{#[\w-]+\}\s*$/, '');
const articleSource = source.slice(firstHeading[0].length).trim();
const description = '入力・蓄積・境界・解放を分け、連打、残量、往復ゲージ、過充填、タイミング判定を一つのモデルで扱うチャージ理論 Ver.2。数式の導出と操作できる実験を掲載。';
const example = source.match(/```javascript\n([\s\S]+?)\n```/)?.[1];
assert(example?.includes('class ChargeLauncher'), 'The runnable class example is missing.');
const examplePath = 'assets/charge-launcher-v2.js';
const exampleSource = `// Generated from ${sourcePath} by tools/build_charge_theory.mjs.\n${example}\n\nif (typeof module !== 'undefined' && module.exports) {\n  module.exports = { ChargeLauncher };\n}\n`;

let mathCount = 0;
function math(text, displayMode) {
  mathCount++;
  const result = katex.renderToString(text.trim(), {
    output: 'mathml', displayMode, throwOnError: true,
    strict: 'error', trust: false
  });
  return displayMode ? `<div class="math-block" tabindex="0">${result}</div>\n` : result;
}

const parser = new Marked({ gfm: true, breaks: false });
parser.use({ extensions: [
  {
    name: 'displayMath', level: 'block',
    start: src => src.indexOf('$$'),
    tokenizer(src) {
      const match = /^\$\$[ \t]*\n([\s\S]+?)\n\$\$[ \t]*(?:\n|$)/.exec(src)
        || /^\$\$([^\n]+?)\$\$[ \t]*(?:\n|$)/.exec(src);
      if (match) return { type: 'displayMath', raw: match[0], text: match[1] };
    },
    renderer: token => math(token.text, true)
  },
  {
    name: 'inlineMath', level: 'inline',
    start: src => src.indexOf('$'),
    tokenizer(src) {
      const match = /^\$\$([^\n]+?)\$\$(?!\$)/.exec(src)
        || /^\$([^\n$]+?)\$(?!\$)/.exec(src);
      if (match) return { type: 'inlineMath', raw: match[0], text: match[1] };
    },
    renderer: token => math(token.text, false)
  }
] });

const toc = [];
const ids = new Set();
let sectionNumber = 0;
let subheadingNumber = 0;
parser.use({ renderer: {
  heading(token) {
    assert(token.depth > 1, 'Only the article title may be a level-one heading.');
    const explicit = token.text.match(/\s+\{#([\w-]+)\}\s*$/);
    const label = token.text.replace(/\s+\{#[\w-]+\}\s*$/, '');
    if (token.depth === 2) { sectionNumber++; subheadingNumber = 0; }
    else subheadingNumber++;
    const automatic = 'section-' + String(sectionNumber).padStart(2, '0')
      + (token.depth === 2 ? '' : '-' + subheadingNumber);
    const id = explicit?.[1] || automatic;
    assert(!ids.has(id), 'Duplicate heading id: ' + id);
    ids.add(id);
    if (token.depth === 2) toc.push({ id, label });
    const rendered = this.parser.parseInline(parser.lexer(label)[0]?.tokens || token.tokens);
    return `<h${token.depth} id="${id}">${rendered}</h${token.depth}>\n`;
  }
} });

const body = parser.parse(articleSource);
assert(mathCount > 0, 'The theory article must contain rendered equations.');
assert(toc.length > 0, 'The theory article must contain a table of contents.');
const page = read('dict-pinball-01.html');
const mast = page.match(/<header class="mast">[\s\S]*?<\/header>/)?.[0];
const footer = page.match(/<div class="stamp-line">[\s\S]*?<\/footer>/)?.[0]
  .replace(/サイト更新日　<time datetime="[^"]+">[^<]+<\/time>/,
    `サイト更新日　<time datetime="${date}">2026年12月16日</time>`);
assert(mast && footer, 'Shared site header and footer are missing.');

const html = `<!doctype html>
<!-- Generated from ${sourcePath} by tools/build_charge_theory.mjs. -->
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}｜Altchan</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="Altchan">
  <link rel="canonical" href="${canonical}">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(title)}｜Altchan">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="https://tomtomyoung.github.io/altchan-pages/assets/coast.png">
  <link rel="icon" type="image/png" href="assets/cat.png">
  <link rel="stylesheet" href="assets/site.css">
  <link rel="stylesheet" href="assets/retro.css">
  <link rel="stylesheet" href="assets/dictionary.css">
  <link rel="stylesheet" href="assets/charge-theory-v2.css">
  <script defer src="assets/charge-theory-v2.js"></script>
<!-- READING-AD:STYLE --><link rel="stylesheet" href="/assets/reading-ads.css?v=20261230-2"><style data-reading-ad-size>body aside.reading-ad[data-reading-ad] > ins.reading-ad__unit{display:block;width:100%;height:100px}@media(min-width:800px){body aside.reading-ad[data-reading-ad] > ins.reading-ad__unit{height:90px}}</style><!-- /READING-AD:STYLE --></head>
<body>
<a href="#main" class="skip">本文へ移動</a>
${mast}
<main id="main" class="read wrap narrow chapter theme-pinball theory">
<div class="crumb"><a href="/library/">資料室</a>　/　<a href="/dictionary/#pinball">Pinball</a>　/　チャージ理論 Ver.2</div>
<div class="chapter-no">設計ノート　Ver.2</div>
<h1>${esc(title)}</h1>
<div class="byline">Altchan　<time datetime="${date}">2026年12月16日</time></div>
<p class="guide">入力から発射までの状態と、蓄積量の変化を扱う設計ノートの全文です。<a href="#charge-v2-lab">操作できる実験</a>と<a href="dict-pinball-01.html#pb-charge-flow">辞典の解説</a>を行き来できます。</p>
<nav class="toc" id="toc" aria-label="この設計ノートの目次"><strong>この設計ノートの目次</strong><ol>
${toc.map(item => `<li><a href="#${item.id}">${esc(item.label.replace(/^\d+\s+/, '').replace(/\*\*/g, ''))}</a></li>`).join('\n')}
<li><a href="#charge-v2-lab">チャージ曲線と入力を試す</a></li>
</ol></nav>
<article class="theory-copy">
${body}
</article>
<section class="entry" id="charge-v2-lab" aria-labelledby="charge-lab-title">
<span id="charge-lab" aria-hidden="true"></span>
<h2 id="charge-lab-title">チャージ曲線と入力を試す</h2>
<p>保持時間、蓄積のしかた、表示と出力への変換を選び、内部量C・表示G・出力Hの三つの曲線を比較できます。解放・取消・残量の処理は本文の状態モデルとJavaScript例で扱います。</p>
<p><a class="old-button" href="charge-v2-lab.html">実験を広い画面で開く</a></p>
<iframe class="charge-lab-frame" src="charge-v2-lab.html" title="チャージ理論 Ver.2 の実験" loading="lazy"></iframe>
</section>
<nav class="chapter-links" aria-label="関連ページ"><a href="ui-api-composition-theory.html">APIの合成によるUI構成理論へ</a><a href="dict-pinball-01.html#pb-plunger">プランジャーとチャージ曲線へ</a><a href="dict-pinball-02.html#pb-timing-combine">チャージと精度の合成へ</a><a href="dict-pinball-04.html#pb-launcher18">公開版の第18台の充填へ</a><a href="/dictionary/#pinball">Pinball の全項目</a><a href="docs/charge-theory-v2.md">この設計ノートの Markdown 原稿</a><a href="${examplePath}" download>第13章の実装例（charge-launcher-v2.js）</a></nav>
</main>
<!-- READING-AD:START -->
<aside class="reading-ad" data-reading-ad hidden aria-label="広告">
  <p class="reading-ad__label">広告</p>
  <ins class="adsbygoogle reading-ad__unit"></ins>
</aside>
<script defer src="/assets/reading-ads-config.js?v=20261230-2"></script>
<script defer src="/assets/reading-ads.js?v=20261230-2"></script>
<!-- READING-AD:END -->
${footer}
</body>
</html>
`;

const output = new URL(destination, root);
if (process.argv.includes('--check')) {
  assert.equal(read(destination), html);
  assert.equal(read(examplePath), exampleSource);
} else {
  fs.writeFileSync(output, html);
  fs.writeFileSync(new URL(examplePath, root), exampleSource);
}
console.log(`${destination}: ${toc.length} sections, ${mathCount} rendered equations`);
console.log(fileURLToPath(output));

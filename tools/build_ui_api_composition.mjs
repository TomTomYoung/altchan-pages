// npm --prefix tools ci && npm --prefix tools run ui-theory
// Full Markdown source, native MathML, and accessible SVG diagrams. No client
// script or external renderer is needed to read this article.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import { Marked } from 'marked';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const sourcePath = 'docs/ui-api-composition-theory.md';
const destination = 'ui-api-composition-theory.html';
const canonical = 'https://tomtomyoung.github.io/altchan-pages/' + destination;
const date = '2026-12-16';
const esc = text => String(text).replace(/[&<>\"]/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
}[char]));
const source = read(sourcePath).replace(/\r\n/g, '\n');
assert(!/(?:https?:\/\/(?:[^/]+\.)?notion\.(?:so|com)\/|page:\/\/|https?:\/\/chatgpt\.com\/(?:g|c|library|space)(?:\/|\?))/i.test(source),
  'Only public references belong in the public article source.');
const firstHeading = source.match(/^# ([^\n]+)\n/);
assert(firstHeading, 'Start the source with one level-one article title.');
const title = firstHeading[1];
const articleSource = source.slice(firstHeading[0].length).trim();
const description = '押下・解放・位置・値を最小単位に、状態と時間から操作を組み立てるUI構成理論。既成API、チャージ、ゲームの公式操作例、編集UIや非同期APIへの応用を6章で解説。';

// The source diagrams are deliberately matched in full: changing an edge in
// Markdown must update its SVG and text alternative, never silently keep a
// diagram that describes an earlier manuscript.
const diagramSources = [
  `flowchart TD
  E["入力イベントと状態の取得"] --> N["入力元と単位をそろえる"]
  N --> R["状態と履歴から操作を認識"]
  T["時計とゲーム内の条件"] --> R
  R --> M["対象の状態を更新"]
  M --> V["描画 音 操作意味を提示"]
  M --> X["外部APIへの要求"]
  X --> F["完了 失敗の通知"]
  F --> M`,
  `stateDiagram-v2
  [*] --> Idle
  state "待機" as Idle
  state "チャージ中" as Charging
  state "上限到達" as Full
  Idle --> Charging: 押下を受理
  Charging --> Charging: 時間に応じて量を更新
  Charging --> Full: 上限へ到達
  Charging --> Idle: 解放して出力
  Full --> Idle: 解放して出力
  Charging --> Idle: 取消
  Full --> Idle: 取消`
];
const normalizeDiagram = value => value.trim().split('\n').map(line => line.trim()).join('\n');
function svgStart(id, name, description, width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${id}-title ${id}-desc">
<title id="${id}-title">${esc(name)}</title><desc id="${id}-desc">${esc(description)}</desc>
<defs><marker id="${id}-arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L10 4 L0 8 Z" fill="#315b61"/></marker><marker id="${id}-cancel" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L10 4 L0 8 Z" fill="#95521d"/></marker></defs>`;
}
function node(x, y, width, height, labels, kind = '') {
  return `<g class="diagram-node ${kind}"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8"/><text x="${x + width / 2}" y="${y + height / 2 - (labels.length - 1) * 12 + 6}" text-anchor="middle">${labels.map((label, index) => `<tspan x="${x + width / 2}" dy="${index ? 24 : 0}">${esc(label)}</tspan>`).join('')}</text></g>`;
}
function edge(id, path, cancel = false) {
  return `<path class="diagram-edge${cancel ? ' diagram-cancel' : ''}" d="${path}" marker-end="url(#${id}-${cancel ? 'cancel' : 'arrow'})"/>`;
}
const text = (x, y, label, anchor = 'start', extra = '') => `<text class="diagram-label ${extra}" x="${x}" y="${y}" text-anchor="${anchor}">${esc(label)}</text>`;
function figure(id, svg, caption, relationships) {
  return `<figure class="ui-diagram" id="${id}"><div class="diagram-scroll" tabindex="0" role="region" aria-label="${esc(caption)}。狭い画面では横にスクロールできます。">${svg}</div><figcaption>${esc(caption)}</figcaption><details class="diagram-text"><summary>図の関係をテキストで読む</summary><ul>${relationships.map(line => `<li>${esc(line)}</li>`).join('')}</ul></details></figure>\n`;
}
function compositionDiagram() {
  const id = 'ui-composition-flow';
  let svg = svgStart(id, '入力から操作・表示への構成', '入力イベントと状態の取得から、正規化、操作の認識、対象の更新へ進む。時計とゲーム内の条件も認識へ入る。更新結果は表示や外部APIへ渡り、その完了・失敗の通知が対象の更新へ戻る。', 760, 660);
  svg += edge(id, 'M370 79 V110') + edge(id, 'M370 164 V210')
    + edge(id, 'M165 180 H180 V237 H200')
    + edge(id, 'M370 264 V310')
    + edge(id, 'M370 364 V394 H160 V425')
    + edge(id, 'M370 364 V394 H550 V425')
    + edge(id, 'M550 489 V555')
    + edge(id, 'M700 587 H730 V337 H540');
  svg += node(200, 25, 340, 54, ['入力イベントと状態の取得'])
    + node(200, 110, 340, 54, ['入力元と単位をそろえる'])
    + node(200, 210, 340, 54, ['状態と履歴から操作を認識'])
    + node(15, 135, 150, 90, ['時計と', 'ゲーム内の条件'], 'diagram-condition')
    + node(200, 310, 340, 54, ['対象の状態を更新'])
    + node(10, 425, 300, 64, ['描画 音 操作意味を提示'])
    + node(400, 425, 300, 64, ['外部APIへの要求'])
    + node(400, 555, 300, 64, ['完了 失敗の通知']) + '</svg>';
  return figure(id, svg, '図1　基本入力をそろえ、状態・履歴・時間から操作を作る。外部APIの結果も状態更新へ戻る。', [
    '入力イベントと状態の取得 → 入力元と単位をそろえる → 状態と履歴から操作を認識。',
    '時計とゲーム内の条件 → 状態と履歴から操作を認識。',
    '状態と履歴から操作を認識 → 対象の状態を更新。',
    '対象の状態を更新 → 描画・音・操作意味を提示。',
    '対象の状態を更新 → 外部APIへの要求 → 完了・失敗の通知 → 対象の状態を更新。'
  ]);
}
function chargeDiagram() {
  const id = 'ui-charge-states';
  let svg = svgStart(id, 'チャージの状態遷移', '待機から押下を受理してチャージ中へ進み、時間に応じて量を更新する。上限へ達すると上限到達状態へ進む。どちらの状態からも解放時には出力して待機へ戻り、取消時には出力せずに待機へ戻る。', 760, 580);
  svg += '<circle class="diagram-initial" cx="380" cy="18" r="7"/>'
    + edge(id, 'M380 25 V60')
    + edge(id, 'M380 120 V230')
    + edge(id, 'M380 290 V480')
    + edge(id, 'M280 280 H235 V330 H320 V290')
    + edge(id, 'M280 260 H180 V90 H280')
    + edge(id, 'M280 510 H110 V90 H280')
    + edge(id, 'M480 260 H580 V90 H480', true)
    + edge(id, 'M480 510 H650 V90 H480', true);
  svg += node(280, 60, 200, 60, ['待機'])
    + node(280, 230, 200, 60, ['チャージ中'])
    + node(280, 480, 200, 60, ['上限到達'])
    + text(395, 179, '押下を受理')
    + text(395, 395, '上限へ到達')
    + text(365, 357, '時間に応じて量を更新', 'end')
    + text(195, 198, '解放して出力')
    + text(125, 425, '解放して出力')
    + text(592, 198, '取消', 'start', 'cancel-label')
    + text(663, 425, '取消', 'start', 'cancel-label') + '</svg>';
  return figure(id, svg, '図2　解放時だけ出力するチャージ。上限に達しても解放を待ち、取消（破線）では出力しない。', [
    '初期状態は待機。待機 → 押下を受理 → チャージ中。',
    'チャージ中 → 時間に応じて量を更新 → チャージ中。',
    'チャージ中 → 上限へ到達 → 上限到達。',
    'チャージ中 → 解放して出力 → 待機。',
    '上限到達 → 解放して出力 → 待機。',
    'チャージ中 → 取消（出力しない）→ 待機。',
    '上限到達 → 取消（出力しない）→ 待機。'
  ]);
}
let mathCount = 0;
let diagramCount = 0;
function math(value, displayMode) {
  mathCount++;
  const rendered = katex.renderToString(value.trim(), {
    output: 'mathml', displayMode, throwOnError: true,
    strict: 'error', trust: false
  });
  return displayMode ? `<div class="math-block" tabindex="0">${rendered}</div>\n` : rendered;
}
const parser = new Marked({ gfm: true, breaks: false });
const toc = [];
const ids = new Set();
let sectionNumber = 0;
let subheadingNumber = 0;
parser.use({ renderer: {
  code(token) {
    const language = token.lang?.trim().split(/\s+/)[0] || '';
    if (language === 'math') return math(token.text, true);
    if (language === 'mermaid') {
      const index = diagramSources.findIndex(item => normalizeDiagram(item) === normalizeDiagram(token.text));
      assert(index >= 0, 'Update the static SVG and text alternative after changing a source diagram.');
      diagramCount++;
      return index === 0 ? compositionDiagram() : chargeDiagram();
    }
    return `<pre><code${language ? ` class="language-${esc(language)}"` : ''}>${esc(token.text)}\n</code></pre>\n`;
  },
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
assert.equal(toc.length, 6, 'The complete manuscript has six chapters.');
assert.equal(ids.size, 47, 'The complete manuscript has six chapters and 41 sections.');
assert.equal(mathCount, 7, 'All seven source equations must be rendered.');
assert.equal(diagramCount, 2, 'Both source diagrams must be rendered.');
const template = read('dict-pinball-01.html');
const mast = template.match(/<header class="mast">[\s\S]*?<\/header>/)?.[0];
const footer = template.match(/<div class="stamp-line">[\s\S]*?<\/footer>/)?.[0]
  .replace(/サイト更新日　<time datetime="[^"]+">[^<]+<\/time>/,
    `サイト更新日　<time datetime="${date}">2026年12月16日</time>`);
assert(mast && footer, 'Shared site header and footer are missing.');
const html = `<!doctype html>
<!-- Generated from ${sourcePath} by tools/build_ui_api_composition.mjs. -->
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
  <link rel="stylesheet" href="assets/ui-api-composition-theory.css">
<!-- READING-AD:STYLE --><link rel="stylesheet" href="/assets/reading-ads.css?v=20261230-2"><style data-reading-ad-size>body aside.reading-ad[data-reading-ad] > ins.reading-ad__unit{display:block;width:100%;height:100px}@media(min-width:800px){body aside.reading-ad[data-reading-ad] > ins.reading-ad__unit{height:90px}}</style><!-- /READING-AD:STYLE --></head>
<body>
<a href="#main" class="skip">本文へ移動</a>
${mast}
<main id="main" class="read wrap narrow chapter theme-pinball theory ui-theory">
<div class="crumb"><a href="/library/">資料室</a>　/　<a href="/notes/">制作ノート</a>　/　UI構成理論</div>
<div class="chapter-no">設計ノート　第1版</div>
<h1>${esc(title)}</h1>
<div class="byline">Altchan　<time datetime="${date}">2026年12月16日</time></div>
<p class="guide">入力の最小単位から、既成API、チャージ、ゲームの実例、応用までをたどる本稿です。<a href="charge-theory-v2.html">チャージ理論 ver2</a>の入力と状態の分解を、UI全体の構成へ広げます。</p>
<nav class="toc" id="toc" aria-label="この設計ノートの目次"><strong>この設計ノートの目次</strong><ol>
${toc.map(item => `<li><a href="#${item.id}">${esc(item.label.replace(/^\d+\s+/, ''))}</a></li>`).join('\n')}
</ol></nav>
<article class="theory-copy">
${body}
</article>
<nav class="chapter-links" aria-label="関連ページ"><a href="ability-event-api-theory.html">イベントとAPIの合成による異能構成理論</a><a href="charge-theory-v2.html">チャージ理論 ver2</a><a href="dict-pinball-01.html#pb-plunger">プランジャーとチャージ曲線</a><a href="/library/#tech">資料室の技術ノート</a><a href="/notes/">制作ノート</a><a href="${sourcePath}">この設計ノートの Markdown 原稿</a></nav>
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
if (process.argv.includes('--check')) assert.equal(read(destination), html);
else fs.writeFileSync(output, html);
console.log(`${destination}: ${toc.length} chapters, ${ids.size - toc.length} sections, ${mathCount} equations, ${diagramCount} diagrams`);
console.log(fileURLToPath(output));

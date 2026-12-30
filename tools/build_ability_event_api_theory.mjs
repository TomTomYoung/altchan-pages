// npm --prefix tools ci && npm --prefix tools run ability-theory
// Full Markdown source, native MathML, and accessible SVG diagrams. No client
// script or external renderer is needed to read this article.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import { Marked } from 'marked';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const sourcePath = 'docs/ability-event-api-theory.md';
const destination = 'ability-event-api-theory.html';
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
const description = 'イベントとAPIの合成から異能の発動・持続・解除・相互干渉を設計する創作理論。観測と権限、無効化・領域・時間操作、独自能力8例と模擬戦を全12章で解説。';

// The original diagram is matched in full: a manuscript change must update
// the static SVG and its text alternative before this article can be built.
const diagramSource = "flowchart TD\n  Q[\"能力の発動要求\"] --> G[\"型 権限 条件を確認\"]\n  G -->|受理| P[\"効果の候補\"]\n  G -->|不受理| F[\"失敗と支払いを処理\"]\n  P --> I[\"介入と競合を裁定\"]\n  I --> R[\"変更後の条件と権限を再確認\"]\n  R -->|成立| W[\"世界状態へ反映\"]\n  R -->|不成立| F\n  I -->|阻止| F\n  W --> E[\"結果イベントと痕跡\"]\n  F --> E\n  E --> O[\"各人物や能力に届く観測\"]\n  O --> M[\"認識と記憶の更新\"]\n  M --> Q";
const normalizeDiagram = value => value.trim().split('\n').map(line => line.trim()).join('\n');
function node(id, x, y, width, height, labels, kind = '') {
  return '<g id="ability-flow-' + id + '" data-node="' + id + '" class="diagram-node ' + kind + '">'
    + '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" rx="8"/>'
    + '<text x="' + (x + width / 2) + '" y="' + (y + height / 2 - (labels.length - 1) * 12 + 6) + '" text-anchor="middle">'
    + labels.map((label, index) => '<tspan x="' + (x + width / 2) + '" dy="' + (index ? 24 : 0) + '">' + esc(label) + '</tspan>').join('')
    + '</text></g>';
}
function edge(from, to, path, failure = false) {
  return '<path data-from="' + from + '" data-to="' + to + '" class="diagram-edge'
    + (failure ? ' diagram-cancel' : '') + '" d="' + path
    + '" marker-end="url(#ability-flow-' + (failure ? 'failure' : 'arrow') + ')"/>';
}
function label(x, y, value, failure = false) {
  return '<text class="diagram-label' + (failure ? ' cancel-label' : '') + '" x="' + x + '" y="' + y + '">' + esc(value) + '</text>';
}
function abilityDiagram() {
  const id = 'ability-resolution-flow';
  const name = '異能の要求から確定と観測まで';
  const description = '能力の発動要求を受け、型・権限・条件を確認する。受理した効果候補に介入と競合を適用し、変更後の条件と権限を再確認して世界状態へ反映する。不受理、阻止、不成立では失敗と支払いを処理する。どちらの結果もイベントと痕跡を生み、観測の規則に従って各人物や能力へ届き、認識と記憶の更新から次の要求へつながる。';
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 1100" role="img" aria-labelledby="' + id + '-title ' + id + '-desc">'
    + '<title id="' + id + '-title">' + esc(name) + '</title><desc id="' + id + '-desc">' + esc(description) + '</desc>'
    + '<defs><marker id="ability-flow-arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L10 4 L0 8 Z" fill="#315b61"/></marker>'
    + '<marker id="ability-flow-failure" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L10 4 L0 8 Z" fill="#95521d"/></marker></defs>';
  svg += edge('Q', 'G', 'M280 79 V135')
    + edge('G', 'P', 'M280 189 V245')
    + edge('G', 'F', 'M460 162 H650 V685', true)
    + edge('P', 'I', 'M280 299 V355')
    + edge('I', 'R', 'M280 409 V465')
    + edge('R', 'W', 'M280 519 V575')
    + edge('R', 'F', 'M460 492 H520 V720 H535', true)
    + edge('I', 'F', 'M460 382 H585 V685', true)
    + edge('W', 'E', 'M280 629 V795')
    + edge('F', 'E', 'M635 755 V822 H460')
    + edge('E', 'O', 'M280 849 V905')
    + edge('O', 'M', 'M280 959 V1015')
    + edge('M', 'Q', 'M100 1042 H40 V52 H100');
  svg += node('Q', 100, 25, 360, 54, ['能力の発動要求'])
    + node('G', 100, 135, 360, 54, ['型 権限 条件を確認'], 'diagram-condition')
    + node('P', 100, 245, 360, 54, ['効果の候補'])
    + node('I', 100, 355, 360, 54, ['介入と競合を裁定'])
    + node('R', 100, 465, 360, 54, ['変更後の条件と権限を再確認'], 'diagram-condition')
    + node('W', 100, 575, 360, 54, ['世界状態へ反映'])
    + node('F', 535, 685, 200, 70, ['失敗と支払いを', '処理'], 'diagram-condition')
    + node('E', 100, 795, 360, 54, ['結果イベントと痕跡'])
    + node('O', 100, 905, 360, 54, ['各人物や能力に届く観測'])
    + node('M', 100, 1015, 360, 54, ['認識と記憶の更新'])
    + label(295, 224, '受理')
    + label(547, 148, '不受理', true)
    + label(485, 368, '阻止', true)
    + label(473, 478, '不成立', true)
    + label(295, 554, '成立')
    + '</svg>';
  const caption = '図1　要求を裁定し、結果を次の認識へ戻す。変更された要求は確定前に条件と権限を再確認する。破線は要求が成立しない経路。';
  const relationships = [
    '能力の発動要求 → 型・権限・条件を確認。受理した場合は効果の候補へ進み、不受理なら失敗と支払いを処理する。',
    '効果の候補 → 介入と競合を裁定。阻止された場合は失敗と支払いを処理する。',
    '介入と競合を裁定 → 変更後の条件と権限を再確認。成立すれば世界状態へ反映し、不成立なら失敗と支払いを処理する。',
    '世界状態への反映、または失敗と支払いの処理 → 結果イベントと痕跡。',
    '結果イベントと痕跡 → 各人物や能力に届く観測 → 認識と記憶の更新 → 次の能力の発動要求。'
  ];
  return '<figure class="ui-diagram" id="' + id + '"><div class="diagram-scroll" tabindex="0" role="region" aria-label="'
    + esc(caption) + '狭い画面では図の中を横にスクロールできます。">' + svg
    + '</div><figcaption>' + esc(caption) + '</figcaption><details class="diagram-text"><summary>図の関係をテキストで読む</summary><ul>'
    + relationships.map(line => '<li>' + esc(line) + '</li>').join('')
    + '</ul></details></figure>\n';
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
      assert.equal(normalizeDiagram(token.text), normalizeDiagram(diagramSource),
        'Update the static SVG and text alternative after changing the source diagram.');
      diagramCount++;
      return abilityDiagram();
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
assert.equal(toc.length, 12, 'The complete manuscript has twelve chapters.');
assert.equal(ids.size, 75, 'The complete manuscript has twelve chapters and 63 sections.');
assert.equal(mathCount, 5, 'All five source equations must be rendered.');
assert.equal(diagramCount, 1, 'The source resolution diagram must be rendered.');
const template = read('dict-pinball-01.html');
const mast = template.match(/<header class="mast">[\s\S]*?<\/header>/)?.[0];
const footer = template.match(/<div class="stamp-line">[\s\S]*?<\/footer>/)?.[0]
  .replace(/サイト更新日　<time datetime="[^"]+">[^<]+<\/time>/,
    `サイト更新日　<time datetime="${date}">2026年12月16日</time>`);
assert(mast && footer, 'Shared site header and footer are missing.');
const html = `<!doctype html>
<!-- Generated from ${sourcePath} by tools/build_ability_event_api_theory.mjs. -->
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
<main id="main" class="read wrap narrow chapter theme-pinball theory ui-theory ability-theory">
<div class="crumb"><a href="/library/">資料室</a>　/　<a href="/notes/">制作ノート</a>　/　異能構成理論</div>
<div class="chapter-no">創作設計　第1版</div>
<h1>${esc(title)}</h1>
<div class="byline">Altchan　<time datetime="${date}">2026年12月16日</time></div>
<p class="guide">イベントとAPIの合成から、異能の発動・持続・解除・相互干渉を設計する本稿です。<a href="ui-api-composition-theory.html">UI構成理論</a>を土台に、独自能力8例と模擬戦を通して、応用と攻略を同じ規則から考えます。</p>
<nav class="toc" id="toc" aria-label="この創作設計ノートの目次"><strong>この創作設計ノートの目次</strong><ol>
${toc.map(item => `<li><a href="#${item.id}">${esc(item.label.replace(/^\d+\s+/, ''))}</a></li>`).join('\n')}
</ol></nav>
<article class="theory-copy">
${body}
</article>
<nav class="chapter-links" aria-label="関連ページ"><a href="ui-api-composition-theory.html">APIの合成によるUI構成理論</a><a href="charge-theory-v2.html">チャージ理論 ver2</a><a href="/library/#tech">資料室の技術ノート</a><a href="/notes/">制作ノート</a><a href="${sourcePath}">この創作設計ノートの Markdown 原稿</a></nav>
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

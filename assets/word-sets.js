import { saveJson } from './workshop-file.js';

const get = id => document.getElementById(id);
const input = id => new Set(get(id).value.split(/\r?\n/).map(word => word.normalize('NFKC').trim()).filter(Boolean));
const minus = (a,b) => [...a].filter(word => !b.has(word));

function evaluate() {
  const a = input('draftA');
  const b = input('draftB');
  const tests = {
    added: () => minus(b, a),
    lost: () => minus(a, b),
    common: () => [...a].filter(word => b.has(word)),
    changed: () => [...minus(a, b), ...minus(b, a)],
    all: () => [...new Set([...a, ...b])]
  };
  const result = tests[get('compare').value]();
  get('totals').textContent = '重複を除いた地名　A ' + a.size + ' 件 ／ B ' + b.size + ' 件';
  const matches = get('matches');
  matches.replaceChildren(result.length + ' 件');
  for (const word of result.slice(0, 200)) {
    const tag = document.createElement('span');
    tag.textContent = word;
    matches.append(tag);
  }
  if (result.length > 200) matches.append('先頭200件を表示しています。保存は全件です。');
  const save = (filename, name, items) => () => saveJson(filename, { name, items: [...items] });
  get('saveA').onclick = save('places-a.json', 'A 初稿', a);
  get('saveB').onclick = save('places-b.json', 'B 第2稿', b);
  get('saveResult').onclick = save('places-result.json', get('compare').selectedOptions[0].text, result);
}

for (const id of ['draftA', 'draftB', 'compare']) get(id).oninput = evaluate;
get('reset').onclick = () => {
  for (const id of ['draftA', 'draftB']) get(id).value = get(id).defaultValue;
  get('compare').selectedIndex = 0;
  evaluate();
};
evaluate();

const get = id => document.getElementById(id);
const examples = {
    '111': 'AとBで1本、AとBとCでも1本です。Cには旗が立ちません。右端の1を満たすにはBが必要です。',
    '121': '左の1と中央の2の差は1です。中央だけが数えるCに1本。右側から同じように比べるとAにも1本です。',
    '1221': '左から2つの数字を比べるとCに1本。右から2つの数字を比べるとBに1本。両端の1はこれで満たせます。'
};
let pattern;
const letter = i => 'ABCD'[i];

function check() {
    const flags = [...get('flags').children].map(b=>b.getAttribute('aria-pressed')==='true');
    let matched = 0;
    for (let i=0; i<pattern.length; i++) {
        const count = flags.slice(Math.max(0,i-1),i+2).filter(Boolean).length;
        const target = Number(pattern[i]);
        const cell = get('numbers').children[i];
        cell.className = count===target ? 'match' : count>target ? 'excess' : '';
        cell.lastElementChild.textContent = '旗 '+count+'本';
        if (count===target) matched++;
    }
    const all = matched===pattern.length;
    get('feedback').textContent = all ?
        '正解です。'+flags.map((flag,i)=>flag?letter(i):'').filter(Boolean).join('と')+'の旗で、すべての数字が合いました。' :
        pattern.length+'か所のうち'+matched+'か所が一致。数字と同じ本数になると緑色に変わります。';
}

function puzzle(next) {
    pattern = next;
    for (const button of document.querySelectorAll('[data-pattern]')) {
        button.setAttribute('aria-pressed',button.dataset.pattern===pattern);
    }
    get('reason').textContent = examples[pattern];
    get('reason').hidden = true;
    get('explain').setAttribute('aria-expanded',false);
    get('explain').textContent = '考え方を見る';
    get('mini-board').style.setProperty('--cols',pattern.length);
    get('flags').replaceChildren();
    get('numbers').replaceChildren();
    Array.from(pattern).forEach((n,i)=>{
        const button = document.createElement('button');
        button.textContent = letter(i);
        button.setAttribute('aria-label',letter(i)+' の旗');
        button.setAttribute('aria-pressed',false);
        button.onclick = () => {
            const on = button.getAttribute('aria-pressed')!=='true';
            button.setAttribute('aria-pressed',on);
            button.textContent = (on?'⚑ ':'')+letter(i);
            check();
        };
        get('flags').append(button);
        const cell = document.createElement('div');
        const digit = document.createElement('b');
        digit.textContent = n;
        cell.append(digit,document.createElement('small'));
        get('numbers').append(cell);
    });
    check();
}

for (const button of document.querySelectorAll('[data-pattern]')) {
    button.onclick = () => puzzle(button.dataset.pattern);
}
get('clear').onclick = () => puzzle(pattern);
get('explain').onclick = () => {
    const explanation = get('reason');
    explanation.hidden = !explanation.hidden;
    get('explain').setAttribute('aria-expanded',!explanation.hidden);
    get('explain').textContent = explanation.hidden ? '考え方を見る' : '考え方を閉じる';
};
puzzle('111');

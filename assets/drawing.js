(() => {
  'use strict';

  const examples = [
    [
      'a = 3 // [1,12,1]',
      'b = 2 // [1,12,1]',
      "parametric('240*cos(a*t)', '240*sin(b*t)', 0, 2*PI)",
      "point(240*cos(a*time), 240*sin(b*time), '#d54c26', 10)"
    ],
    [
      'r = 180 // [10,320,10]',
      'circle(0, 0, r)',
      "rect(-r/2, -r/2, r, r, '#d54c26', false, 4)",
      'line(-r, -r, r, r)',
      "arrow(0, 0, 0, r, '#514092', 4)",
      "point(0, 0, '#514092', 7)",
      "text(12, r/2, '半径 r', '#514092', 22)"
    ],
    [
      'A = 100 // [10,260,10]',
      'B = 60 // [15,120,1]',
      "plot('A*sin(x/B)', -450, 450)",
      "plot('A*cos(x/B)', -450, 450, '#c44c27', 3)",
      "plot('A*tan(x/B)', -450, 450, '#514092', 2)",
      "text(-440, 290, 'sin', '#146847', 25)",
      "text(-350, 290, 'cos', '#c44c27', 25)",
      "text(-260, 290, 'tan', '#514092', 25)"
    ],
    [
      '// 分割を繰り返す回数を0〜7で指定',
      'n = 5 // [0,7,1]',
      'sierpinski(-340, -294, 680, n)'
    ],
    [
      '// 糸の長さと振れ角の近似式',
      'L = 340 // [60,500,10]',
      's = 0.7 // [0.1,1.4,0.1]',
      'angle = s*cos(2*time)',
      'x = L*sin(angle)',
      'y = 210-L*cos(angle)',
      "parametric('L*sin(t)', '210-L*cos(t)', -s, s, '#9bd1bb', 4)",
      'line(0, 210, x, y)',
      "point(0, 210, '#1c2226', 7)",
      "circle(x, y, 22, '#d54c26', true)"
    ],
    [
      '// 実部を横、虚部を縦に取る',
      'a = 200 // [-240,240,5]',
      'b = 60 // [-170,170,5]',
      'c = -70 // [-240,240,5]',
      'd = 170 // [-170,170,5]',
      'arrow(0, 0, a, b)',
      "arrow(0, 0, c, d, '#514092', 3)",
      "arrow(a, b, a+c, b+d, '#514092', 2)",
      "arrow(0, 0, a+c, b+d, '#d54c26', 4)",
      "text(a+10, b, 'z1', '#146847', 26)",
      "text(c-42, d, 'z2', '#514092', 26)",
      "text(a+c+10, b+d, 'z1 + z2', '#d54c26', 26)"
    ],
    [
      'n = 5 // [1,12,1]',
      'r = 260 // [40,310,10]',
      "parametric('r*cos(n*t)*cos(t)', 'r*cos(n*t)*sin(t)', 0, 2*PI, '#9a3263', 4)",
      "point(r*cos(n*time)*cos(time), r*cos(n*time)*sin(time), '#183850', 10)"
    ],
    [
      '// 大円と小円の半径の比を k とする',
      'k = 5 // [2,12,1]',
      'd = 80 // [0,110,5]',
      'r = 240/k',
      'a = 240-r',
      'x = a*cos(time)',
      'y = a*sin(time)',
      "circle(0, 0, 240, '#a8bfba', false, 2)",
      "circle(x, y, r, '#7594ad', false, 2)",
      "parametric('a*cos(t)+d*cos((k-1)*t)', 'a*sin(t)-d*sin((k-1)*t)', 0, 2*PI, '#514092', 4)",
      'u = x+d*cos((k-1)*time)',
      'v = y-d*sin((k-1)*time)',
      "line(x, y, u, v, '#7594ad', 2)",
      "point(u, v, '#d54c26', 10)"
    ]
  ];

  const byId = id => document.getElementById(id);
  const canvas = byId('canvas');
  const input = byId('commandInput');
  const { width, height } = canvas;
  const visible = canvas.getContext('2d');
  // Render into a second buffer so a bad line never leaves a half-drawn image.
  const buffer = document.createElement('canvas');
  buffer.width = width;
  buffer.height = height;
  const ctx = buffer.getContext('2d');
  const view = { x: width / 2, y: height / 2, scale: 1 };
  const X = x => view.x + x * view.scale;
  const Y = y => view.y - y * view.scale;
  let program = [];
  let time = 0;
  let frame = null;
  let lastTick = 0;

  function report(message, error = false) {
    byId('status').textContent = message;
    byId('status').classList.toggle('error', error);
  }

  // The expression language supports numbers, variables and a fixed set of
  // functions. Each node is evaluated with the current frame's variable map.
  const functions = new Map([
    'sin', 'cos', 'tan', 'sqrt', 'abs', 'exp', 'log', 'pow', 'floor', 'ceil', 'round'
  ].map(name => [name, Math[name]]));
  const operators = new Map([
    ['+', [1, (a, b) => a + b]], ['-', [1, (a, b) => a - b]],
    ['*', [2, (a, b) => a * b]], ['/', [2, (a, b) => a / b]],
    ['%', [2, (a, b) => a % b]], ['^', [3, Math.pow]], ['**', [3, Math.pow]]
  ]);
  const identifier = /^[A-Za-z_]\w*$/;
  const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  const quoted = /^(['"])(.*)\1$/;

  function tokenize(source) {
    const pattern = /\s*(\/\/.*|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|'[^']*'|"[^"]*"|\*\*|[+\-*/%^(),=])/y;
    const tokens = [];
    source = source.trim();
    while (pattern.lastIndex < source.length) {
      const match = pattern.exec(source);
      if (!match) throw Error('記号または引用符を確認してください。');
      if (match[1].startsWith('//')) break;
      tokens.push(match[1]);
    }
    return tokens;
  }

  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.index = 0;
    }

    take(token) {
      if (this.tokens[this.index] !== token) return false;
      this.index++;
      return true;
    }

    expect(token) {
      if (!this.take(token)) throw Error('「' + token + '」が必要です。');
    }

    end() {
      if (this.index !== this.tokens.length) throw Error('式の末尾を確認してください。');
    }

    expression(min = 1) {
      const token = this.tokens[this.index++];
      let left;
      if (token === '(') {
        left = this.expression();
        this.expect(')');
      } else if (token === '-' || token === '+') {
        const operand = this.expression(3);
        left = token === '-' ? vars => -operand(vars) : operand;
      } else if (number.test(token)) {
        const value = Number(token);
        left = () => value;
      } else if (token && identifier.test(token)) {
        if (this.take('(')) {
          const fn = functions.get(token);
          if (!fn) throw Error('使えない関数です。' + token);
          const arg = this.expression();
          if (token === 'pow') {
            this.expect(',');
            const exponent = this.expression();
            left = vars => fn(arg(vars), exponent(vars));
          } else {
            left = vars => fn(arg(vars));
          }
          this.expect(')');
        } else {
          left = vars => {
            if (!vars.has(token)) throw Error('変数「' + token + '」が未定義です。');
            return vars.get(token);
          };
        }
      } else {
        throw Error('数値または式が必要です。');
      }
      while (operators.has(this.tokens[this.index])) {
        const [precedence, apply] = operators.get(this.tokens[this.index]);
        if (precedence < min) break;
        this.index++;
        const previous = left;
        const right = this.expression(precedence === 3 ? 3 : precedence + 1);
        left = vars => apply(previous(vars), right(vars));
      }
      return left;
    }

    argument(type) {
      if (type === 'n') {
        const expr = this.expression();
        return vars => {
          const value = expr(vars);
          if (!Number.isFinite(value)) throw Error('計算結果が数値の範囲を超えました。');
          return value;
        };
      }
      const token = this.tokens[this.index++];
      if (type === 'b') {
        if (token !== 'true' && token !== 'false') throw Error('塗りには true または false を使います。');
        return () => token === 'true';
      }
      const literal = quoted.exec(token);
      if (!literal) throw Error('文字、色、曲線の式は引用符で囲んでください。');
      const value = literal[2];
      if (type === 'f') {
        const curve = new Parser(tokenize(value));
        const expr = curve.expression();
        curve.end();
        return () => expr;
      }
      if (type === 'c' && !CSS.supports('color', value)) throw Error('色の指定を確認してください。');
      return () => value;
    }
  }

  // Required and optional arguments. n number, c color, b boolean, f curve, s string.
  const commands = new Map([
    ['line', ['nnnn', 'cn']], ['arrow', ['nnnn', 'cn']],
    ['rect', ['nnnn', 'cbn']], ['circle', ['nnn', 'cbn']],
    ['point', ['nn', 'cn']], ['text', ['nns', 'cn']],
    ['plot', ['fnn', 'cnn']], ['parametric', ['ffnn', 'cnn']],
    ['sierpinski', ['nnnn', 'c']]
  ]);

  function compile(tokens) {
    const parser = new Parser(tokens);
    const name = tokens[parser.index++];
    if (!identifier.test(name)) throw Error('行の先頭にコマンドか変数名を書きます。');
    if (parser.take('=')) {
      if (['PI', 'E', 't', 'time', 'true', 'false'].includes(name)) {
        throw Error('「' + name + '」は変数名に使えません。');
      }
      const value = parser.argument('n');
      parser.end();
      return vars => vars.set(name, value(vars));
    }
    if (!commands.has(name)) throw Error('不明なコマンドです。' + name);
    parser.expect('(');
    const [required, optional] = commands.get(name);
    const args = [];
    for (const type of required + optional) {
      if (args.length && !parser.take(',')) break;
      args.push(parser.argument(type));
    }
    if (args.length < required.length) throw Error(name + ' の引数が不足しています。');
    parser.expect(')');
    parser.end();
    return vars => draw(name, args.map(arg => arg(vars)), vars);
  }

  function withLine(line, action) {
    try {
      return action();
    } catch (error) {
      throw Error(line + '行目　' + error.message);
    }
  }

  function parseProgram(source) {
    if (source.length > 24000) throw Error('入力は24,000文字以内に収めてください。');
    const result = [];
    source.split('\n').forEach((row, i) => withLine(i + 1, () => {
      if (row.length > 512) throw Error('1行は512文字以内に収めてください。');
      const tokens = tokenize(row);
      if (tokens.length) result.push({ line: i + 1, run: compile(tokens) });
    }));
    if (!result.length) throw Error('式を入力するか、作例を読み込んでください。');
    if (result.length > 150) throw Error('コマンドと代入は合わせて150行までです。');
    return result;
  }

  function segment(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function setPen(color = byId('colorPicker').value, size = Number(byId('lineWidth').value)) {
    if (size <= 0 || size > 1000) throw Error('線幅は0より大きく、1,000以下にします。');
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = size;
  }

  let remaining;
  function curve(fx, fy, start, end, variable, vars, steps = 1000) {
    if (!Number.isInteger(steps) || steps < 1 || steps > 5000) {
      throw Error('分割数は1〜5,000の整数にします。');
    }
    remaining -= steps;
    if (remaining < 0) throw Error('曲線の分割数の合計を減らしてください。');
    const local = new Map(vars);
    let previousY = null;
    let found = false;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const value = start + (end - start) * i / steps;
      local.set(variable, value);
      const x = X(fx ? fx(local) : value);
      const y = Y(fy(local));
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        previousY = null;
        continue;
      }
      found = true;
      // Break the line at likely vertical asymptotes such as tan(x).
      if (previousY === null || (!fx && Math.abs(y - previousY) > height * 2)) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      previousY = y;
    }
    if (!found) throw Error('この区間では曲線の座標が定まりません。');
    ctx.stroke();
  }

  function triangle(x, y, size, depth) {
    const h = size * Math.sqrt(3) / 2;
    if (depth === 0) {
      ctx.moveTo(X(x), Y(y));
      ctx.lineTo(X(x + size), Y(y));
      ctx.lineTo(X(x + size / 2), Y(y + h));
      ctx.closePath();
      return;
    }
    triangle(x, y, size / 2, depth - 1);
    triangle(x + size / 2, y, size / 2, depth - 1);
    triangle(x + size / 4, y + h / 2, size / 2, depth - 1);
  }

  function draw(name, args, vars) {
    const [a, b, c, d, e, f, g] = args;
    switch (name) {
      case 'line':
      case 'arrow': {
        setPen(e, f);
        segment(X(a), Y(b), X(c), Y(d));
        if (name === 'arrow') {
          const angle = Math.atan2(b - d, c - a);
          for (const offset of [-Math.PI / 6, Math.PI / 6]) {
            segment(X(c), Y(d), X(c) - 16 * Math.cos(angle + offset), Y(d) - 16 * Math.sin(angle + offset));
          }
        }
        break;
      }
      case 'rect':
        setPen(e, g);
        ctx.beginPath();
        ctx.rect(X(a), Y(b), c * view.scale, -d * view.scale);
        if (f) ctx.fill();
        else ctx.stroke();
        break;
      case 'point':
      case 'circle': {
        const point = name === 'point';
        const radius = point ? (d ?? 4) : c * view.scale;
        if (radius < 0) throw Error('半径は0以上にします。');
        setPen(point ? c : d, f);
        ctx.beginPath();
        ctx.arc(X(a), Y(b), radius, 0, 2 * Math.PI);
        if (point || e) ctx.fill();
        else ctx.stroke();
        break;
      }
      case 'text':
        if (e !== undefined && (e <= 0 || e > 1000)) throw Error('文字サイズを確認してください。');
        setPen(d);
        ctx.font = (e ?? 20) + 'px sans-serif';
        ctx.fillText(c, X(a), Y(b));
        break;
      case 'plot':
        setPen(d, e);
        curve(null, a, b, c, 'x', vars, f);
        break;
      case 'parametric':
        setPen(e, f);
        curve(a, b, c, d, 't', vars, g);
        break;
      case 'sierpinski':
        if (!Number.isInteger(d) || d < 0 || d > 7) throw Error('分割を繰り返す回数は0〜7の整数にします。');
        remaining -= 3 ** d;
        if (remaining < 0) throw Error('三角形の分割数を減らしてください。');
        setPen(e);
        ctx.beginPath();
        triangle(a, b, c, d);
        ctx.stroke();
        break;
    }
  }

  function background() {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    const grid = byId('grid').checked;
    const axes = byId('axes').checked;
    if (!grid && !axes) return;
    // Clamp small inputs and low zoom to avoid drawing unbounded grid lines.
    const size = Math.max(1, Math.min(1000, Math.round(Number(byId('gridSize').value)) || 50));
    const step = size * view.scale;
    // Keep the axis labels legible when the 1000 px canvas fits a phone.
    const fontSize = Math.max(17, Math.min(40, Math.round(11000 / canvas.clientWidth)));
    const labelStep = Math.max(1, Math.ceil(fontSize * 4 / step));
    ctx.lineWidth = 1;
    ctx.font = fontSize + 'px sans-serif';
    ctx.fillStyle = '#68756c';
    ctx.strokeStyle = '#e4eae3';
    for (let i = Math.ceil(-view.x / step); i <= Math.floor((width - view.x) / step); i++) {
      const x = view.x + i * step;
      if (grid && step >= 4) segment(x, 0, x, height);
      if (axes && i && i % labelStep === 0 && x + fontSize * 2.5 < width) {
        ctx.fillText(String(i * size), x + 3, view.y + fontSize + 4);
      }
    }
    for (let i = Math.ceil((view.y - height) / step); i <= Math.floor(view.y / step); i++) {
      const y = view.y - i * step;
      if (grid && step >= 4) segment(0, y, width, y);
      if (axes && i && i % labelStep === 0 && y > fontSize + 4) {
        ctx.fillText(String(i * size), view.x + 5, y - 4);
      }
    }
    if (axes) {
      ctx.strokeStyle = '#859189';
      ctx.lineWidth = 1.6;
      segment(view.x, 0, view.x, height);
      segment(0, view.y, width, view.y);
    }
  }

  function render() {
    const vars = new Map([['PI', Math.PI], ['E', Math.E], ['time', time], ['t', time]]);
    remaining = 30000;
    try {
      background();
      for (const instruction of program) {
        withLine(instruction.line, () => instruction.run(vars));
      }
    } catch (error) {
      pause();
      report(error.message, true);
      return false;
    }
    visible.drawImage(buffer, 0, 0);
    byId('time').textContent = time.toFixed(1) + ' 秒';
    byId('scale').textContent = Math.round(view.scale * 100) + '%';
    byId('variables').textContent = [...vars].slice(4)
      .map(([name, value]) => name + ' = ' + Number(value.toPrecision(5))).join('　');
    return true;
  }

  function run(interactive = false) {
    if (!interactive) pause();
    const previous = program;
    try {
      program = parseProgram(input.value);
    } catch (error) {
      pause();
      report(error.message, true);
      return false;
    }
    if (!render()) {
      program = previous;
      return false;
    }
    if (!interactive) buildControls();
    report(frame === null ? '描画しました。' : '再生中です。');
    return true;
  }

  function pause() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    byId('play').textContent = '再生';
  }

  function tick(now) {
    time += Math.max(0, Math.min(now - lastTick, 100)) / 1000 * Number(byId('animSpeed').value);
    lastTick = now;
    if (render()) frame = requestAnimationFrame(tick);
  }

  function resetView() {
    Object.assign(view, { x: width / 2, y: height / 2, scale: 1 });
  }

  function zoom(factor, cx = width / 2, cy = height / 2) {
    const next = Math.max(.1, Math.min(view.scale * factor, 20));
    view.x = cx + (view.x - cx) * next / view.scale;
    view.y = cy + (view.y - cy) * next / view.scale;
    view.scale = next;
    render();
  }

  function loadExample() {
    replaceSource(examples[byId('example').value].join('\n'));
    time = 0;
    resetView();
    run();
  }

  function showResult() {
    if (canvas.getBoundingClientRect().top < 0) canvas.scrollIntoView({ block: 'center' });
  }

  byId('load').onclick = () => { loadExample(); showResult(); };
  byId('run').onclick = () => { if (run()) showResult(); };
  byId('play').onclick = () => {
    if (frame !== null) {
      pause();
      report('一時停止しました。');
    } else if (run()) {
      byId('play').textContent = '一時停止';
      lastTick = performance.now();
      frame = requestAnimationFrame(tick);
      report('再生中です。');
    }
  };
  byId('resetTime').onclick = () => {
    pause();
    time = 0;
    if (run()) report('0秒に戻しました。');
  };
  byId('clear').onclick = () => {
    pause();
    program = [];
    time = 0;
    render();
    report('図を消しました。描画で再表示できます。');
  };
  byId('save').onclick = () => {
    const link = document.createElement('a');
    link.download = 'drawing.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };
  byId('zoomIn').onclick = () => zoom(1.25);
  byId('zoomOut').onclick = () => zoom(.8);
  byId('center').onclick = () => { resetView(); render(); };
  byId('lineWidth').oninput = event => {
    byId('lineWidthValue').textContent = event.target.value + 'px';
    render();
  };
  byId('animSpeed').oninput = event => {
    byId('speed').textContent = Number(event.target.value).toFixed(1) + '倍';
  };
  byId('gridSize').onchange = event => {
    if (!event.target.validity.valid || !event.target.value) event.target.value = '50';
    render();
  };
  for (const name of ['colorPicker', 'grid', 'axes']) byId(name).oninput = render;
  input.onkeydown = event => {
    if (event.isComposing || !(event.ctrlKey || event.metaKey)) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (run()) showResult();
    } else if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      byId('save').click();
    }
  };

  function canvasPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * width / bounds.width,
      y: (event.clientY - bounds.top) * height / bounds.height
    };
  }

  // A complete gesture is a single undo step, including sliders and IME input.
  const past = [], future = [];
  const controls = byId('knobs');
  let saved = null;
  function updateHistory() {
    byId('back').disabled = !past.length && saved === input.value;
    byId('forward').disabled = !future.length || saved !== input.value;
  }
  function checkpoint() {
    if (saved === null) return;
    if (saved !== input.value) {
      past.push(saved);
      if (past.length > 50) past.shift();
      saved = input.value;
      future.length = 0;
    }
    updateHistory();
  }
  function replaceSource(source) {
    checkpoint();
    input.value = source;
    if (saved === null) saved = input.value;
    checkpoint();
    controls.hidden = true;
  }
  function travel(from, to) {
    checkpoint();
    if (!from.length) return;
    to.push(saved);
    input.value = saved = from.pop();
    controls.hidden = true;
    time = 0;
    resetView();
    run();
    updateHistory();
  }
  byId('back').onclick = () => travel(past, future);
  byId('forward').onclick = () => travel(future, past);
  input.oninput = () => {
    pause();
    controls.hidden = true;
    updateHistory();
    report('編集中です。「描画」で反映します。');
  };
  input.onchange = checkpoint;

  // The range annotation is a comment, so the same text still runs in older versions.
  const parameter = /^(\s*([a-zA-Z_]\w*)\s*=\s*)([+-]?(?:\d+\.?\d*|\.\d+))(\s*\/\/\s*\[([^\]]+)\]\s*)$/;
  function buildControls() {
    checkpoint();
    controls.replaceChildren();
    input.value.split('\n').forEach((row, index) => {
      const match = parameter.exec(row);
      if (!match) return;
      const [, prefix, name, literal, comment, bounds] = match;
      const range = bounds.split(',').map(n => Number(n.trim() || NaN));
      const [min, max, step] = range;
      const value = Number(literal);
      if (range.length !== 3 || !range.every(Number.isFinite) || !(min < max)
          || step <= 0 || value < min || value > max || (max - min) / step > 100000) return;
      const label = document.createElement('label');
      const slider = document.createElement('input');
      const output = document.createElement('output');
      Object.assign(slider, { type: 'range', min, max, step, value });
      if (slider.valueAsNumber !== value) return;
      slider.setAttribute('aria-label', name);
      output.textContent = literal;
      label.append(name, slider, output);
      controls.append(label);
      slider.oninput = () => {
        const rows = input.value.split('\n');
        rows[index] = prefix + slider.value + comment;
        input.value = rows.join('\n');
        output.textContent = slider.value;
        updateHistory();
        run(true);
      };
      slider.onchange = checkpoint;
    });
    controls.hidden = !controls.childElementCount;
  }

  byId('exportSource').onclick = () => {
    const link = document.createElement('a');
    link.download = 'drawing.txt';
    link.href = URL.createObjectURL(new Blob([input.value], { type: 'text/plain;charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  const file = byId('sourceFile');
  byId('importSource').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0], before = input.value;
    file.value = '';
    if (!selected) return;
    try {
      if (selected.size > 96000) throw Error('ファイルが大きすぎます。24,000文字までの式を選んでください。');
      const source = await selected.text();
      if (input.value !== before) return;
      parseProgram(source);
      replaceSource(source);
      time = 0;
      resetView();
      if (run()) showResult();
    } catch (error) {
      report('読み込めませんでした。' + error.message, true);
    }
  };

  const pointers = new Map();
  function gesture() {
    const [a, b] = pointers.values();
    if (!b) return a;
    return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, distance: Math.hypot(a.x-b.x, a.y-b.y) };
  }
  canvas.onpointerdown = event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    pointers.set(event.pointerId, canvasPosition(event));
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    const before = gesture();
    pointers.set(event.pointerId, canvasPosition(event));
    const after = gesture();
    view.x += after.x - before.x;
    view.y += after.y - before.y;
    if (before.distance > 1 && after.distance > 1) zoom(after.distance / before.distance, after.x, after.y);
    else render();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture =
    event => pointers.delete(event.pointerId);
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const point = canvasPosition(event);
    zoom(event.deltaY < 0 ? 1.1 : 1 / 1.1, point.x, point.y);
  }, { passive: false });

  window.addEventListener('resize', render);
  loadExample();
})();

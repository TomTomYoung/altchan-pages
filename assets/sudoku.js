(() => {
  const panel = document.querySelector('#sudoku-example');
  if (!panel) return;
  const controls = panel.querySelector('.sdk-nav');
  const choices = controls.querySelectorAll('button');
  const caption = panel.querySelector('figcaption');
  const board = panel.querySelector('tbody');
  const square = (row, col) => board.rows[row - 1].cells[col];

  // Coordinates follow the printed row and column numbers, beginning at 1.
  const steps = [
    { text: '右中央の薄緑のブロックに9が入る場所を探してください。「1手目」を押すと答えと手がかりが出ます。' },
    { answer: [5, 9, 9], clues: [[4, 1], [3, 7]],
      text: '下線の9と同じ行か列にある四つのマス（×）には、9を置けません。残る5行9列に9が入ります。' },
    { answer: [7, 9, 2], clues: [[7, 1], [7, 6]],
      text: '右端の列で足りないのは2、6、8。下線の6と8が同じ行にあるため、7行9列は2に決まります。' },
    { answer: [3, 9, 8], clues: [[3, 8]],
      text: '右端の列で足りないのは6と8。すぐ左に下線の6があるため、3行9列には8が入ります。' }
  ];
  const excluded = [[4, 7], [4, 8], [4, 9], [5, 7]];
  function show(index) {
    choices.forEach((button, n) => button.setAttribute('aria-pressed', String(n === index)));
    for (let row = 1; row <= 9; row++) {
      for (let col = 1; col <= 9; col++) {
        const zone = index <= 1 ? row >= 4 && row <= 6 && col >= 7 : col === 9;
        square(row, col).className = zone ? 'sdk-zone' : '';
      }
    }
    for (const [row, col] of excluded) {
      const cell = square(row, col);
      cell.textContent = index === 1 ? '×' : '';
      if (index === 1) cell.classList.add('sdk-out');
    }
    steps.forEach(({ answer }, n) => {
      if (!answer) return;
      const [row, col, value] = answer;
      const cell = square(row, col);
      cell.textContent = n <= index ? value : '';
      if (n <= index) cell.classList.add(n === index ? 'sdk-now' : 'sdk-done');
    });
    for (const [row, col] of steps[index].clues || []) {
      square(row, col).classList.add('sdk-clue');
    }
    caption.textContent = steps[index].text;
  }
  choices.forEach((button, index) => button.addEventListener('click', () => show(index)));
  show(0);
  controls.hidden = false;
})();

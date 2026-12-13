// Keep a selectable copy even if permission to write to the clipboard is denied.
const statusLine = document.querySelector('#sample-status');
const data = document.querySelector('#sample-json');
let lastRequest = 0;
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const request = ++lastRequest;
    const link = button.nextElementSibling;
    statusLine.textContent = '読み込み中…';
    data.hidden = true;
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error();
      const sample = JSON.stringify(await response.json());
      if (request !== lastRequest) return;
      try {
        await navigator.clipboard.writeText(sample);
        statusLine.textContent = button.dataset.copy + 'のデータをコピーしました。エディタの「JSONを入力」欄に貼り付けてください。';
      } catch {
        data.value = sample;
        data.hidden = false;
        data.select();
        statusLine.textContent = '選択した文字をコピーしてください。';
      }
    } catch {
      statusLine.textContent = '読み込めませんでした。下の保存リンクからファイルを開いてください。';
    }
  });
}

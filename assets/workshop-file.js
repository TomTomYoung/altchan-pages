export function download(name, blob) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

export function saveJson(name, data) {
  download(name, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
}

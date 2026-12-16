(() => {
  'use strict';
  const frame = document.querySelector('.charge-lab-frame');
  if (!frame) return;
  let observer;
  function measure() {
    const child = frame.contentDocument;
    if (!child?.body) return;
    // Use body content bounds, not the viewport's current height, so a resize
    // can also make the embedded document shorter.
    const content = child.querySelector('main') || child.body;
    const bounds = content.getBoundingClientRect();
    const style = frame.contentWindow.getComputedStyle(child.body);
    const height = Math.ceil(bounds.bottom + parseFloat(style.marginBottom || 0) + 24);
    frame.style.minHeight = '0';
    frame.style.height = Math.max(480, height) + 'px';
  }
  frame.addEventListener('load', () => {
    observer?.disconnect();
    const child = frame.contentDocument;
    if (!child?.body) return;
    observer = new ResizeObserver(measure);
    observer.observe(child.body);
    measure();
  });
  window.addEventListener('resize', measure);
})();

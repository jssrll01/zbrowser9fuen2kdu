document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest && e.target.closest('.rip');
  if (!el || el.disabled) return;
  const r = el.getBoundingClientRect();
  const s = Math.max(r.width, r.height) * 2;
  const d = document.createElement('span');
  d.className = 'ripple';
  d.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
  el.appendChild(d);
  d.addEventListener('animationend', () => d.remove(), { once: true });
}, { passive: true });

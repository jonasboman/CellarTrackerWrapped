import { bottlePath, summaryRows } from './cards.js';
import { L, persona } from './i18n.js';

// Resolves to how the image was delivered: shared, downloaded or cancelled.
export async function saveImage(stats, withSpend) {
  await Promise.all([document.fonts.load('600 100px Lora'), document.fonts.load('500 40px Figtree')]);
  const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), c = canvas.getContext('2d');
  const bg = c.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, '#74303a'); bg.addColorStop(1, '#2f1219');
  c.fillStyle = bg; c.fillRect(0, 0, 1080, 1920);

  c.save(); c.translate(100, 170); c.scale(2.4, 2.4);
  [['#f3b5a5', 0, 0, 300], ['#94505a', 34, 40, 236]].forEach(([fill, x, y, L]) => {
    c.save(); c.translate(x, y); c.fillStyle = fill; c.fill(new Path2D(bottlePath(L, 24))); c.restore();
  });
  c.restore();

  c.fillStyle = '#f3b5a5'; c.font = '500 44px Figtree'; c.fillText(L.share.title(stats.year), 100, 480);
  c.fillStyle = '#faf9f6';
  let y = wrap(c, persona(stats.persona)[0], 100, 600, 880, 104) + 110;
  const rows = summaryRows(stats, withSpend), step = Math.min(160, (1740 - y) / rows.length);
  for (const [k, v] of rows) {
    c.fillStyle = '#ffffff33'; c.fillRect(100, y - 62, 880, 2);
    c.fillStyle = '#e2d3cf'; c.font = '500 42px Figtree'; c.fillText(k, 100, y + 20);
    c.fillStyle = '#faf9f6'; fit(c, v, 560, 54); c.textAlign = 'right'; c.fillText(v, 980, y + 20); c.textAlign = 'left';
    y += step;
  }
  c.fillStyle = '#e2d3cf'; c.font = '500 34px Figtree'; c.fillText(L.brand, 100, 1830);

  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], `${L.share.file}-${stats.year}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return 'downloaded';
}

function fit(c, text, width, size) { do c.font = `600 ${size}px Lora`; while (c.measureText(text).width > width && (size -= 2) > 20); }
function wrap(c, text, x, y, width, size) {
  const words = text.replace(/-/g, '-\u200b').split(/(?<=[\s\u200b])/);
  c.font = `600 ${size}px Lora`;
  while (Math.max(...words.map(w => c.measureText(w).width)) > width && size > 40) c.font = `600 ${size -= 4}px Lora`;
  let line = '';
  for (const w of words) { if (line && c.measureText(line + w).width > width) { c.fillText(line, x, y); y += size * 1.15; line = ''; } line += w; }
  c.fillText(line, x, y);
  return y;
}

const $ = id => document.getElementById(id);
const strip = $('strip'), ctx = strip.getContext('2d');
const looks = { 'Cherry Kiss': ['#b3132b', '#fff4e6'], 'Pearl Cream': ['#fff4e6', '#3b0d18'], 'Film Noir': ['#111111', '#fff4e6'] };
let photos = [], stickers = [], picked = null, dragging = false, busy = false;

function filtered(src) {
  const c = document.createElement('canvas'); c.width = 540; c.height = 360;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0);
  const f = $('filter').value;
  if (f === 'None') return c;
  const img = x.getImageData(0, 0, 540, 360), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]], y = .3 * r + .59 * g + .11 * b;
    const out = f === 'Sepia' ? [y + 40, y + 18, y - 12] : f === 'Rosy' ? [r + 25, g, b + 12] : [y, y, y];
    d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
  }
  x.putImageData(img, 0, 0);
  return c;
}
function render() {
  const n = +$('num').value, [bg, ink] = looks[$('tpl').value];
  strip.width = 600; strip.height = 30 + n * 380 + 100;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 600, strip.height);
  for (let i = 0; i < n; i++) {
    const y = 30 + i * 380;
    if (photos[i]) ctx.drawImage(filtered(photos[i]), 30, y);
    else { ctx.fillStyle = '#f4c2c2'; ctx.fillRect(30, y, 540, 360); }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ink; ctx.font = '700 56px Caveat'; ctx.fillText('vanity booth', 300, strip.height - 50);
  stickers.forEach(s => { ctx.font = s.size + 'px serif'; ctx.fillStyle = '#000'; ctx.fillText(s.icon, s.x, s.y); });
}
function add(source, w, h, mirror) {
  const c = document.createElement('canvas'); c.width = 540; c.height = 360;
  const x = c.getContext('2d'), k = Math.max(540 / w, 360 / h);
  if (mirror) { x.translate(540, 0); x.scale(-1, 1); }
  x.drawImage(source, (540 - w * k) / 2, (360 - h * k) / 2, w * k, h * k);
  const n = +$('num').value;
  if (photos.length >= n) photos = photos.slice(0, n - 1);
  photos.push(c); render();
}
const wait = ms => new Promise(r => setTimeout(r, ms));
$('snap').onclick = async () => {
  const v = $('cam');
  if (busy || !v.videoWidth) return;
  busy = true; photos = [];
  for (let i = 0; i < +$('num').value; i++) {
    for (let t = 3; t; t--) { $('count').textContent = t; await wait(800); }
    if ($('booth').hidden) break;
    add(v, v.videoWidth, v.videoHeight, true);
  }
  $('count').textContent = ''; busy = false;
};
$('file').onchange = async e => {
  for (const f of [...e.target.files].slice(0, +$('num').value)) {
    const img = await createImageBitmap(f); add(img, img.width, img.height);
  }
  e.target.value = '';
};
const point = e => { const r = strip.getBoundingClientRect(); return { x: (e.clientX - r.left) * strip.width / r.width, y: (e.clientY - r.top) * strip.height / r.height }; };
const hit = p => [...stickers].reverse().find(s => Math.hypot(s.x - p.x, s.y - p.y) < s.size / 2);
[...$('stickers').children].forEach(b => b.onclick = () => { picked = { icon: b.textContent, x: 300, y: 200, size: +$('size').value }; stickers.push(picked); render(); });
strip.onpointerdown = e => { picked = hit(point(e)); dragging = !!picked; strip.setPointerCapture(e.pointerId); };
strip.onpointermove = e => { if (dragging) { Object.assign(picked, point(e)); render(); } };
strip.onpointerup = strip.onpointercancel = () => dragging = false;
strip.ondblclick = e => { const s = hit(point(e)); stickers = stickers.filter(a => a !== s); render(); };
$('size').oninput = () => { if (picked) { picked.size = +$('size').value; render(); } };
$('num').onchange = () => { photos = photos.slice(0, +$('num').value); render(); };
$('tpl').onchange = $('filter').onchange = render;
$('clearB').onclick = () => { photos = []; stickers = []; picked = null; render(); };
$('saveB').onclick = () => { const a = document.createElement('a'); a.href = strip.toDataURL(); a.download = 'vanity-strip.png'; a.click(); };
document.fonts.load('700 56px Caveat').finally(render);

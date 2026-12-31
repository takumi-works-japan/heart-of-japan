// Releases Pinterest pins: renders tall images and records them in pins/released.json.
// build.mjs turns released.json into docs/pins/signs.xml (RSS 2.0), which Pinterest's own
// "auto-publish from RSS" reads. Nothing is posted by this script.
// Usage: node scripts/pins.mjs [how many to release, default 3] | --redo (re-render released images)
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'pins');
const BROWSER = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => existsSync(p));
if (!BROWSER) throw new Error('No Edge/Chrome found for rendering images');
const read = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
const signs = Object.fromEntries(read('src/data/signs.json').map(s => [s.slug, s]));
const pins = read('src/data/pins.json');
for (const p of pins) if (!signs[p.slug]) throw new Error('pins.json: unknown slug ' + p.slug);
mkdirSync(DIR, { recursive: true });
const file = join(DIR, 'released.json');
const released = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const THEMES = [['#1f3a5f', '#f7f3ea', '#e9b8a8'], ['#f7f3ea', '#2b2a27', '#b5452f'], ['#24503f', '#f7f3ea', '#e8cf9a']];

function html(p, i) {
  const s = signs[p.slug], [bg, fg, ac] = THEMES[i % 3];
  const lines = (p.lines || [s.jp]), longest = Math.max(...lines.map(l => [...l].length));
  if (lines.join('') !== s.jp) throw new Error('pins.json: lines do not match the sign: ' + p.slug);
  const size = Math.min(170, Math.floor(770 / (longest * 1.06)));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Noto+Serif:wght@400;600&family=Noto+Sans:wght@400;600&family=Noto+Sans+JP:wght@500;800&display=block" rel="stylesheet"><style>
*{box-sizing:border-box}html,body{margin:0}body{width:1000px;height:1500px;overflow:hidden;background:${bg};color:${fg};font-family:"Noto Serif","Noto Sans JP",serif;padding:80px 76px 70px;display:flex;flex-direction:column}
h1{font-size:82px;line-height:1.14;font-weight:600;margin:0;text-wrap:balance}
.sign{background:#fff;border:6px solid #2b2a27;border-radius:10px;margin:64px 0 18px;padding:44px 24px;text-align:center;font:800 ${size}px/1.25 "Noto Sans JP";color:#b5452f;letter-spacing:.06em;white-space:nowrap}
.r{font-size:34px;opacity:.85;margin-bottom:56px}
ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:38px}li{display:grid;grid-template-columns:70px 1fr;font-size:50px;line-height:1.28;text-wrap:balance}li b{color:${ac};font-weight:600}
.f{margin-top:auto;font:30px "Noto Sans";display:flex;justify-content:space-between;color:${ac}}
</style></head><body><h1>${esc(p.q)}</h1><div class="sign">${lines.map(esc).join('<br>')}</div><div class="r">${esc(s.romaji)}</div><ol>${p.points.map((t, k) => `<li><b>${k + 1}</b><span>${esc(t)}</span></li>`).join('')}</ol><div class="f"><span>The Heart of Japan</span><span>See the reason why</span></div></body></html>`;
}
const render = (p, i) => new Promise((ok, no) => {
  const tmp = join(tmpdir(), `hoj-pin-${p.slug}.html`), out = join(DIR, `${p.slug}.png`);
  writeFileSync(tmp, html(p, i));
  execFile(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=15000', `--user-data-dir=${join(tmpdir(), 'hoj-pin-profile-' + (i % 3))}`, '--window-size=1000,1500', `--screenshot=${out}`, pathToFileURL(tmp).href], () => {
    rmSync(tmp, { force: true });
    existsSync(out) ? ok() : no(new Error('Render failed: ' + out));
  });
});

const arg = process.argv[2] || '3';
const done = new Set(released.map(r => r.slug));
const todo = arg === '--redo' ? pins.filter(p => done.has(p.slug)) : pins.filter(p => !done.has(p.slug)).slice(0, Number(arg));
for (let k = 0; k < todo.length; k += 3) await Promise.all(todo.slice(k, k + 3).map(p => render(p, pins.indexOf(p))));
if (arg !== '--redo') {
  const now = Date.now();
  todo.forEach((p, k) => released.push({ slug: p.slug, date: new Date(now + k * 1000).toISOString() }));
  writeFileSync(file, JSON.stringify(released, null, 2) + '\n');
}
console.log(`${arg === '--redo' ? 'Re-rendered' : 'Released'}: ${todo.map(p => p.slug).join(', ') || 'nothing'}. Not yet released: ${pins.length - released.length}`);

// Generates daily Instagram post packages (image + caption) for 7 days.
// Usage: node scripts/social.mjs [YYYY-MM-DD start date, default: tomorrow in Japan time]
// Output: social/<date>/image.png, social/<date>/caption.txt, social/feed.json, social/history.json
// build.mjs copies social/ into docs/social/ so the packages are served at
//   https://takumi-works-japan.github.io/heart-of-japan/social/...
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOCIAL = join(ROOT, 'social');
const SITE = 'https://takumi-works-japan.github.io/heart-of-japan';
const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
const BROWSER = EDGE_CANDIDATES.find(p => existsSync(p));
if (!BROWSER) throw new Error('No Edge/Chrome found for rendering images');

const signs = JSON.parse(readFileSync(join(ROOT, 'src/data/signs.json'), 'utf8'));
const seasons = JSON.parse(readFileSync(join(ROOT, 'src/data/seasons.json'), 'utf8'));
const kanji = JSON.parse(readFileSync(join(ROOT, 'src/data/kanji-social.json'), 'utf8'));
const GUMROAD_NOTE = 'Our printable workbook "Kanji of the Japanese Heart" has 20 kanji like this, with their stories and calligraphy practice pages. Link in bio.';

mkdirSync(SOCIAL, { recursive: true });
const histFile = join(SOCIAL, 'history.json');
const history = existsSync(histFile) ? JSON.parse(readFileSync(histFile, 'utf8')) : { signs: {}, kanji: {} };

// ---------- microseason math (same as the site's seasons.js) ----------
const DEG = Math.PI / 180;
function sunLongitude(date) {
  const jd = date.getTime() / 86400000 + 2440587.5, t = (jd - 2451545.0) / 36525;
  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
  const m = (357.52911 + 35999.05029 * t - 0.0001537 * t * t) * DEG;
  const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m) + (0.019993 - 0.000101 * t) * Math.sin(2 * m) + 0.000289 * Math.sin(3 * m);
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * t) * DEG);
  return ((lambda % 360) + 360) % 360;
}
const koIndex = d => Math.floor((((sunLongitude(d) - 315) % 360 + 360) % 360) / 5);
const jstMidnight = ymd => new Date(ymd + 'T00:00:00+09:00');
const addDays = (ymd, n) => { const d = jstMidnight(ymd); d.setUTCDate(d.getUTCDate() + n); return new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 10); };
const fmtJST = d => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric' }).format(d);
function koStartingOn(ymd) {
  const a = koIndex(jstMidnight(ymd)), b = koIndex(jstMidnight(addDays(ymd, 1)));
  return a === b ? null : b;
}
function koEndDate(idx, fromYmd) {
  let d = fromYmd;
  for (let i = 0; i < 10; i++) { const next = addDays(d, 1); if (koIndex(jstMidnight(addDays(next, 1))) !== idx) return d; d = next; }
  return d;
}

// ---------- helpers ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sentences = s => s.match(/[^.!?]+[.!?]+(\s|$)/g)?.map(x => x.trim()) || [s];
const firstSentence = s => { const p = sentences(s); return (p[0].length < 70 && p[1] && (p[0] + ' ' + p[1]).length <= 190) ? p[0] + ' ' + p[1] : p[0]; };
const cjk = s => [...new Set([...s].filter(ch => /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/.test(ch)))].join('');
const leastRecent = (items, key, map) => [...items].sort((x, y) => (map[key(x)] || '0').localeCompare(map[key(y)] || '0'))[0];

function render(html, outPng) {
  const tmp = join(tmpdir(), `hoj-social-${process.pid}-${Date.now()}.html`);
  writeFileSync(tmp, html);
  execFileSync(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=15000',
    `--user-data-dir=${join(tmpdir(), 'hoj-social-profile')}`, '--window-size=1080,1350', `--screenshot=${outPng}`, pathToFileURL(tmp).href],
    { stdio: 'ignore' });
  rmSync(tmp, { force: true });
  if (!existsSync(outPng)) throw new Error('Render failed: ' + outPng);
}

function page(body, jpText) {
  const sub = encodeURIComponent(cjk(jpText) || '和');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Yuji+Syuku&text=${sub}&display=block" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@800&text=${sub}&display=block" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@400&text=${sub}&display=block" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,600;1,400&family=Noto+Sans:wght@400;600&display=block" rel="stylesheet">
<style>
html,body{margin:0}
body{width:1080px;height:1350px;overflow:hidden;font-family:"Noto Serif","Noto Serif JP",serif}
.wrap{box-sizing:border-box;width:1080px;height:1350px;padding:90px 90px 80px;display:flex;flex-direction:column}
.paper{background:#f7f3ea;color:#2b2a27}.ai{background:#1f3a5f;color:#f7f3ea}
.label{font-family:"Noto Sans",sans-serif;font-size:30px;letter-spacing:.22em;text-transform:uppercase;color:#b5452f}
.ai .label{color:#e9b8a8}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font-family:"Noto Sans",sans-serif;font-size:28px;letter-spacing:.08em;opacity:.75}
.foot b{font-family:"Noto Serif",serif;font-weight:600;letter-spacing:.02em;font-size:34px;opacity:1}
.plaque{align-self:flex-start;margin:70px 0 40px;background:#fff;border:6px solid #2b2a27;border-radius:8px;padding:34px 50px;font-family:"Noto Sans JP",sans-serif;font-weight:800;color:#b5452f;letter-spacing:.12em;box-shadow:14px 14px 0 #e6dccb;line-height:1.25}
.romaji{font-size:40px;color:#5d5a53;margin-bottom:18px}
.en{font-size:62px;font-weight:600;line-height:1.2;margin-bottom:34px}
.why{font-size:38px;line-height:1.5;border-left:8px solid #b5452f;padding-left:30px;color:#3d3b36}
.big{font-family:"Yuji Syuku",serif;line-height:1}
.kana{font-family:"Noto Serif JP",serif;font-size:40px;opacity:.85;margin-top:24px}
.ten{font-size:60px;font-weight:600;line-height:1.2;margin:40px 0 24px}
.meta{font-family:"Noto Sans",sans-serif;font-size:32px;opacity:.85;line-height:1.5}
.hook{font-size:40px;line-height:1.5;opacity:.95}
</style></head><body>${body}</body></html>`;
}

// ---------- post builders ----------
function signPost(s) {
  const len = [...s.jp].length;
  const size = len <= 4 ? 150 : len <= 6 ? 112 : len <= 9 ? 84 : 62;
  const why = firstSentence(s.why[0]);
  const html = page(`<div class="wrap paper">
  <div class="label">Sign of the day · Japan</div>
  <div class="plaque" style="font-size:${size}px">${esc(s.jp)}</div>
  <div class="romaji">${esc(s.romaji)}</div>
  <div class="en">${esc(s.en)}</div>
  <div class="why">${esc(why)}</div>
  <div class="foot"><b>The Heart of Japan</b><span>Why it's there · What to do</span></div>
</div>`, s.jp);
  const caption = [
    `${s.jp} (${s.romaji}) — ${s.en}`,
    '',
    s.meaning,
    '',
    `Why? ${s.why[0]}`,
    '',
    `What to do: ${s.todo[0]}`,
    '',
    'The full guide — what it means, why it is there, and what a thoughtful guest does — is on our site. Link in bio.',
    '',
    '#japantravel #japantips #visitjapan #japaneseculture #japanesesigns #learnjapanese #japan #japanetiquette',
  ].join('\n');
  const alt = `A Japanese sign reading ${s.jp} (${s.romaji}), meaning "${s.en}".`;
  return { type: 'sign', ref: s.slug, html, caption, alt, link: `${SITE}/signs/${s.slug}/` };
}

function seasonPost(idx, ymd) {
  const ko = seasons.ko[idx], sekki = seasons.sekki[Math.floor(idx / 3)];
  const end = koEndDate(idx, ymd);
  const range = `${fmtJST(jstMidnight(ymd))} – ${fmtJST(jstMidnight(end))}`;
  const html = page(`<div class="wrap ai">
  <div class="label">Microseason ${idx + 1} of 72 · Japan</div>
  <div class="big" style="font-size:${[...ko.jp].length > 3 ? 190 : 230}px;margin-top:90px;letter-spacing:.06em">${esc(ko.jp)}</div>
  <div class="kana">${esc(ko.kana)}</div>
  <div class="ten">${esc(ko.en)}</div>
  <div class="meta">${esc(sekki.jp)} ${esc(sekki.romaji)} · ${esc(sekki.en)}<br>${esc(range)}</div>
  <div class="foot"><b>The Heart of Japan</b><span>The 72 seasons of Japan</span></div>
</div>`, ko.jp + ko.kana + sekki.jp);
  const caption = [
    `A new season begins in Japan today: ${ko.jp} (${ko.kana}) — "${ko.en}".`,
    '',
    `The old Japanese calendar divides the year into 72 microseasons of about five days each, each named after a small change in nature. This is microseason ${idx + 1} of 72, within ${sekki.romaji} (${sekki.jp}, "${sekki.en}"). It lasts until about ${fmtJST(jstMidnight(end))}.`,
    '',
    'See today\'s season any time on our site. Link in bio.',
    '',
    '#72seasons #microseasons #japaneseseasons #japaneseculture #shichijuniko #japan #seasonalliving #mindfulness',
  ].join('\n');
  const alt = `The Japanese characters ${ko.jp}, the name of microseason ${idx + 1} of 72: "${ko.en}".`;
  return { type: 'microseason', ref: String(idx + 1), html, caption, alt, link: `${SITE}/seasons/` };
}

function kanjiPost(x, withProduct) {
  const html = page(`<div class="wrap ai" style="align-items:center;text-align:center">
  <div class="label">Kanji of the Japanese heart</div>
  <div class="big" style="font-size:420px;margin-top:70px">${esc(x.k)}</div>
  <div class="ten" style="margin-top:30px">${esc(x.name)} — ${esc(x.title)}</div>
  <div class="hook">${esc(x.hook)}</div>
  <div class="foot" style="width:100%"><b>The Heart of Japan</b><span>和の心</span></div>
</div>`, x.k + x.hook + '和の心');
  const caption = [
    `${x.k} (${x.name}) — ${x.title}`,
    '',
    x.hook,
    '',
    withProduct ? GUMROAD_NOTE : 'More words and customs, explained with the reasons behind them, on our site. Link in bio.',
    '',
    '#kanji #japanesecalligraphy #shodo #learnjapanese #japaneselanguage #japaneseculture #wabisabi #japan',
  ].join('\n');
  const alt = `The kanji ${x.k} (${x.name}) written in brush calligraphy, meaning "${x.title}".`;
  return { type: 'kanji', ref: x.k, html, caption, alt, link: withProduct ? 'https://takumiworksjapan.gumroad.com/l/kanji-heart-vol1' : SITE + '/' };
}

// ---------- plan the week ----------
const tomorrowJST = addDays(new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), 1);
const start = process.argv[2] || tomorrowJST;
let kanjiCount = Object.keys(history.kanji).length;
const made = [];
for (let i = 0; i < 7; i++) {
  const ymd = addDays(start, i);
  const dow = new Date(ymd + 'T12:00:00+09:00').getUTCDay(); // 0=Sun..6=Sat in Japan
  const koIdx = koStartingOn(ymd);
  let post;
  if (koIdx !== null) post = seasonPost(koIdx, ymd);
  else if (dow === 3 || dow === 6) {
    const x = leastRecent(kanji, k => k.k, history.kanji);
    post = kanjiPost(x, kanjiCount % 2 === 0);
    history.kanji[x.k] = ymd; kanjiCount++;
  } else {
    const s = leastRecent(signs, s => s.slug, history.signs);
    post = signPost(s);
    history.signs[s.slug] = ymd;
  }
  const dir = join(SOCIAL, ymd);
  mkdirSync(dir, { recursive: true });
  render(post.html, join(dir, 'image.png'));
  writeFileSync(join(dir, 'caption.txt'), post.caption + '\n');
  writeFileSync(join(dir, 'alt.txt'), post.alt + '\n');
  made.push({ date: ymd, type: post.type, ref: post.ref, link: post.link });
  console.log(ymd, post.type, post.ref);
}

// ---------- feed (keep 14 days back and everything upcoming) ----------
const cutoff = addDays(start, -14);
for (const d of readdirSync(SOCIAL)) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d < cutoff) rmSync(join(SOCIAL, d), { recursive: true, force: true });
}
const old = existsSync(join(SOCIAL, 'feed.json')) ? JSON.parse(readFileSync(join(SOCIAL, 'feed.json'), 'utf8')).posts : [];
const byDate = Object.fromEntries(old.filter(p => p.date >= cutoff).map(p => [p.date, p]));
for (const m of made) {
  byDate[m.date] = {
    date: m.date,
    post_time_jst: '20:00',
    type: m.type,
    image_url: `${SITE}/social/${m.date}/image.png`,
    caption_url: `${SITE}/social/${m.date}/caption.txt`,
    alt_text_url: `${SITE}/social/${m.date}/alt.txt`,
    caption: readFileSync(join(SOCIAL, m.date, 'caption.txt'), 'utf8').trim(),
    alt_text: readFileSync(join(SOCIAL, m.date, 'alt.txt'), 'utf8').trim(),
    link_for_bio: m.link,
  };
}
const posts = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
writeFileSync(join(SOCIAL, 'feed.json'), JSON.stringify({
  account: 'The Heart of Japan (English Instagram)',
  note: 'One post per day. Post the entry whose date is today (Japan time). Image is 1080x1350 PNG. Do not edit captions except to fix obvious errors.',
  updated: new Date().toISOString(),
  posts,
}, null, 2) + '\n');
writeFileSync(histFile, JSON.stringify(history, null, 2) + '\n');
console.log(`Made ${made.length} posts from ${start}`);

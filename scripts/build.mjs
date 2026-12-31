// Builds the static site from src/ into docs/ (served by GitHub Pages).
// Usage: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const OUT = join(ROOT, 'docs');
const SITE = 'https://takumi-works-japan.github.io/heart-of-japan';
const BRAND = 'The Heart of Japan';
const GUMROAD = 'https://takumiworksjapan.gumroad.com/l/kanji-heart-vol1';
const GUIDE = 'https://takumiworksjapan.gumroad.com/l/japan-signs-guide';
const BUNDLE = 'https://takumiworksjapan.gumroad.com/l/japan-starter-set';
// Set to true again when the Instagram account is restored (suspended since 2026-12-26).
const SHOW_INSTAGRAM = false;
// Code from Pinterest's "Add HTML tag" (the content="..." value) when the founder claims the site.
const PINTEREST_VERIFY = '44a24f4722c87b969682ce42ead1d84f';

const signs = JSON.parse(readFileSync(join(SRC, 'data/signs.json'), 'utf8'));
const seasons = JSON.parse(readFileSync(join(SRC, 'data/seasons.json'), 'utf8'));
const bySlug = Object.fromEntries(signs.map(s => [s.slug, s]));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pages = [];

// Pinterest pins made by scripts/pins.mjs
const pinFile = join(ROOT, 'pins/released.json');
const releasedPins = existsSync(pinFile) ? JSON.parse(readFileSync(pinFile, 'utf8')) : [];
const pinText = Object.fromEntries(JSON.parse(readFileSync(join(SRC, 'data/pins.json'), 'utf8')).map(p => [p.slug, p]));
const pinned = new Set(releasedPins.map(p => p.slug));

function page({ path, title, description, body, depth, image }) {
  const root = depth === 0 ? '.' : Array(depth).fill('..').join('/');
  const url = SITE + '/' + path;
  const html = `<!DOCTYPE html>
<html lang="en" data-root="${root}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="google-site-verification" content="DuBEfl_9alKYj-VsSGOoDERyS-2CcVRvjrc2zuIpphc" />
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
${image ? `<meta property="og:image" content="${image}">\n` : ''}${PINTEREST_VERIFY ? `<meta name="p:domain_verify" content="${PINTEREST_VERIFY}">\n` : ''}<link rel="alternate" type="application/rss+xml" title="${BRAND}" href="${SITE}/pins/signs.xml">
<link rel="stylesheet" href="${root}/assets/style.css">
<script src="${root}/assets/seasons.js" defer></script>
<script data-goatcounter="https://heartofjapan.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</head>
<body>
<header class="site-head"><div class="wrap">
  <a class="brand" href="${root}/"><span>和</span>${BRAND}</a>
  <nav class="nav">
    <a href="${root}/signs/">Signs &amp; Manners</a>
    <a href="${root}/seasons/">72 Seasons</a>
    <a href="${root}/about/">About</a>
  </nav>
</div></header>
<main class="wrap">
${body}
</main>
<footer class="site-foot"><div class="wrap">
  <p><b>${BRAND}</b> — understanding Japan, one sign, one season, one word at a time.</p>
  <p>We share the reasons behind Japanese customs, so you can enjoy Japan the way its people cherish it.</p>
${SHOW_INSTAGRAM ? `  <p>A new sign, season or kanji every day on Instagram: <a href="https://www.instagram.com/the.heart.of.japan/" rel="me">@the.heart.of.japan</a></p>
` : ''}  <p>© 2026 TAKUMI WORKS JAPAN · Japanese Craftsmanship for Everyday Life.</p>
</div></footer>
</body>
</html>
`;
  const file = join(OUT, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  pages.push(url);
}

const seasonWidget = `<div class="season" data-season aria-live="polite">
  <div class="num" data-f="num"></div>
  <div class="jp" data-f="jp"></div>
  <div class="kana" data-f="kana"></div>
  <div class="en" data-f="en"></div>
  <div class="meta" data-f="sekki"></div>
  <div class="meta" data-f="dates"></div>
</div>`;

const signCard = (s, root) => `<a class="card" href="${root}/signs/${s.slug}/" data-search="${esc([s.jp, s.kana, s.romaji, s.en, s.category, s.literal].join(' ').toLowerCase())}">
  <div class="cat">${esc(s.category)}</div>
  <div class="k">${esc(s.jp)}</div>
  <div class="r">${esc(s.romaji)}</div>
  <div class="e">${esc(s.en)}</div>
</a>`;

const JOURNAL = 'https://takumiworksjapan.gumroad.com/l/72-seasons-journal';
const journalBox = `<div class="soon"><h3>A Year in 72 Seasons</h3><p>A printable journal with a page for each of the 72 microseasons: its name in Japanese, a short note, a question to think about, and room to write or draw. Start on any day, and use it any year. 104 pages, A4 and US Letter.</p><p><a href="${JOURNAL}" data-goatcounter-click="buy-72-journal">Get the printable journal — $9 →</a></p></div>`;
const bundleBox = `<div class="soon"><h3>Japan Starter Set</h3><p>The Japan Signs Pocket Guide and the Kanji of the Japanese Heart workbook together, for $3 less than buying them one by one.</p><p><a href="${BUNDLE}" data-goatcounter-click="buy-starter-set">Get both PDFs — $12 →</a></p></div>`;
const guideBox = root => `<div class="soon"><h3>Japan Signs Pocket Guide</h3><p>Going to Japan? Take 30 signs with you, each with its meaning, the reason behind it and what to do, plus 40 more short signs and 30 phrases you can show on your screen. A PDF for your phone that works offline, with A4 and US Letter versions to print.</p><p><a href="${GUIDE}" data-goatcounter-click="buy-guide">Get the pocket guide — $6 →</a></p><p><a href="${root}/assets/japan-signs-free-sample.pdf" data-goatcounter-click="free-sample-pdf">Try the free 8-page sample (PDF) →</a></p></div>`;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(SRC, 'assets'), join(OUT, 'assets'), { recursive: true });
writeFileSync(join(OUT, 'assets/seasons.json'), JSON.stringify({ sekki: seasons.sekki, ko: seasons.ko }));
writeFileSync(join(OUT, '.nojekyll'), '');
// Instagram post packages made by scripts/social.mjs
if (existsSync(join(ROOT, 'social'))) cpSync(join(ROOT, 'social'), join(OUT, 'social'), { recursive: true, filter: s => !s.endsWith('history.json') });

// Home
page({
  path: '', depth: 0,
  title: `${BRAND} — Japanese signs, manners and seasons, explained`,
  description: 'Understand the signs you see in Japan, the reasons behind Japanese manners, and the 72 microseasons of the traditional calendar. Written with care by a Japanese team.',
  body: `<section class="hero">
  <div class="jp">和の心</div>
  <h1>Understand Japan, not just translate it.</h1>
  <p class="lead">A translation app can tell you what a sign says. We tell you <em>why</em> it is there, and what a thoughtful guest would do. Because when you know the reason, a rule becomes a kindness you can share.</p>
</section>

<p class="eyebrow">Right now in Japan</p>
<h2>Today's microseason</h2>
<p>The old Japanese calendar divides the year into 72 seasons of about five days each, each named after a small change in nature.</p>
${seasonWidget}
<p><a href="./seasons/">See all 72 microseasons →</a></p>
${journalBox}

<p class="eyebrow">Signs &amp; manners</p>
<h2>Signs you will see in Japan</h2>
<div class="grid">${signs.slice(0, 6).map(s => signCard(s, '.')).join('\n')}</div>
<p><a href="./signs/">Search all signs →</a></p>
${guideBox('.')}

<p class="eyebrow">Printable workbook</p>
<div class="soon"><h3>Kanji of the Japanese Heart, Vol. 1</h3><p>Twenty characters that hold the Japanese way of thinking: 和 (harmony), 間 (the space between), 縁 (the ties that bind us), 侘 and 寂 (wabi-sabi) and more. Each with its story, everyday words, and calligraphy practice grids. 24 pages, US Letter and A4.</p><p><a href="${GUMROAD}" data-goatcounter-click="buy-kanji-vol1">Get the PDF workbook — $9 →</a></p></div>
${bundleBox}

<p class="eyebrow">Coming soon</p>
<div class="soon"><h3>47 Prefectures × Seasons × Craft</h3><p>One page for every prefecture: its master crafts, local customs and the best moment of each season to visit. For your second trip, and your third.</p></div>`
});

// Signs index (search tool)
page({
  path: 'signs/', depth: 1,
  title: `Japanese Signs & Manners Guide — what they mean and why | ${BRAND}`,
  description: 'Type the Japanese characters you see, or a word in English, to find what a sign in Japan means, the reason behind it, and what to do.',
  body: `<p class="crumbs"><a href="../">Home</a> › Signs &amp; Manners</p>
<h1>Japanese Signs &amp; Manners</h1>
<p class="lead">Type what you see on the sign, in Japanese or in English. Each page explains the meaning, the reason behind it, and what to do.</p>
<input class="search" id="q" type="search" placeholder="e.g. 土足, shoes, closed, train…" autocomplete="off" aria-label="Search signs">
<div class="grid" id="list">${signs.map(s => signCard(s, '..')).join('\n')}</div>
<p class="empty" id="empty">No sign found yet. We add new signs every week.</p>
${guideBox('..')}
${bundleBox}
<script>
const q = document.getElementById('q'), cards = [...document.querySelectorAll('#list .card')], empty = document.getElementById('empty');
q.addEventListener('input', () => {
  const v = q.value.trim().toLowerCase(); let n = 0;
  cards.forEach(c => { const ok = !v || c.dataset.search.includes(v); c.style.display = ok ? '' : 'none'; if (ok) n++; });
  empty.style.display = n ? 'none' : 'block';
});
</script>`
});

// Sign pages
for (const s of signs) {
  const related = (s.related || []).map(r => bySlug[r]).filter(Boolean);
  page({
    path: `signs/${s.slug}/`, depth: 2, image: pinned.has(s.slug) ? `${SITE}/pins/${s.slug}.png` : '',
    title: `${s.jp} (${s.romaji}) — what this Japanese sign means | ${BRAND}`,
    description: `${s.jp} means "${s.en}". Why this sign is used in Japan, and what to do when you see it.`,
    body: `<p class="crumbs"><a href="../../">Home</a> › <a href="../">Signs &amp; Manners</a> › ${esc(s.jp)}</p>
<div class="plaque" lang="ja">${esc(s.jp)}</div>
<p class="reading"><b>${esc(s.romaji)}</b> · <span lang="ja">${esc(s.kana)}</span></p>
<h1>${esc(s.jp)}: ${esc(s.en)}</h1>
<p class="answer">${esc(s.meaning)}</p>
<dl class="facts">
  <dt>Literally</dt><dd>${esc(s.literal)}</dd>
  <dt>Where you'll see it</dt><dd>${esc(s.where)}</dd>
</dl>
<h2>Why this sign is there</h2>
<div class="heart">${s.why.map(p => `<p>${esc(p)}</p>`).join('')}</div>
<h2>What to do</h2>
<ol class="steps">${s.todo.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
${s.tip ? `<p class="tip"><b>Good to know:</b> ${esc(s.tip)}</p>` : ''}
${guideBox('../..')}
${related.length ? `<h2>Related signs</h2><div class="grid">${related.map(r => signCard(r, '../..')).join('')}</div>` : ''}`
  });
}

// Seasons page
let rows = '';
seasons.ko.forEach((k, i) => {
  if (i % 3 === 0) {
    const sk = seasons.sekki[i / 3];
    rows += `<tr class="sekki"><td colspan="3">${esc(sk.jp)} ${esc(sk.romaji)} — ${esc(sk.en)}</td></tr>`;
  }
  rows += `<tr id="ko-${i + 1}"><td>${i + 1}</td><td class="k" lang="ja">${esc(k.jp)}<div class="small">${esc(k.kana)}</div></td><td>${esc(k.en)}</td></tr>`;
});
page({
  path: 'seasons/', depth: 1,
  title: `The 72 Microseasons of Japan (七十二候) — today's season | ${BRAND}`,
  description: "Find today's microseason in Japan. All 72 seasons of the traditional Japanese calendar, with their names, readings and English meanings.",
  body: `<p class="crumbs"><a href="../">Home</a> › 72 Seasons</p>
<h1>The 72 Microseasons of Japan</h1>
<p class="lead">Long ago, Japan followed a calendar that divided the year into 24 seasons (sekki) and 72 microseasons (kō) of about five days each. Their names are tiny poems: the first frost, the return of the swallows, fish rising through the ice.</p>
${seasonWidget}
<h2>Why five-day seasons?</h2>
<div class="heart"><p>The calendar came from China, and in 1685 the astronomer Shibukawa Harumi reworked it to fit Japan's own climate and nature. The names used today come from a version published in 1874.</p><p>Few people live by it now, but it lives on in letters, tea ceremony, Japanese sweets and seasonal food. It is a way of noticing that the world is always changing, a little, every few days.</p></div>
${journalBox}
<h2>All 72 microseasons</h2>
<p class="small">Each season starts when the sun reaches a set point in the sky, so dates shift by a day or so each year. Today's season is highlighted.</p>
<table class="ko"><thead><tr><th>#</th><th>Name</th><th>Meaning</th></tr></thead><tbody>${rows}</tbody></table>`
});

// About
page({
  path: 'about/', depth: 1,
  title: `About | ${BRAND}`,
  description: 'Why we write The Heart of Japan, and how we check what we publish.',
  body: `<h1>About ${BRAND}</h1>
<p class="lead">Japan welcomes millions of visitors every year. Many of them leave puzzled by rules that seem strict or strange. We believe most of that puzzlement disappears once you know the reason behind a custom.</p>
<h2>What we do</h2>
<p>We explain the signs, manners, seasons and words of Japan, always with the <em>why</em>. Not to scold, but to invite you in: to help you enjoy Japan the way the people who live here cherish it, and to make you want to come back.</p>
<h2>How we check what we write</h2>
<ul>
<li>Customs differ by region, company and place. Where rules vary, we say so.</li>
<li>Where there are competing stories about the origin of a word or custom, we tell you which is established and which is a popular legend.</li>
<li>If something is wrong or out of date, we fix it.</li>
</ul>
<h2>Who we are</h2>
<p>${BRAND} is made by <b>TAKUMI WORKS JAPAN</b>, a small Japanese studio. Our motto: <em>Japanese Craftsmanship for Everyday Life.</em> We write with the help of AI tools, and review everything with care.</p>
<h2>Visitor numbers</h2>
<p>We use <a href="https://www.goatcounter.com/">GoatCounter</a> to count page views and clicks on our product links, so that we know which pages help people. According to GoatCounter, it works without cookies and does not track you with a unique identifier.</p>`
});

// RSS feed for Pinterest's auto-publish: one item per released pin
mkdirSync(join(OUT, 'pins'), { recursive: true });
const items = releasedPins.map(r => {
  const s = bySlug[r.slug], p = pinText[r.slug], link = `${SITE}/signs/${r.slug}/`, png = join(ROOT, 'pins', r.slug + '.png');
  cpSync(png, join(OUT, 'pins', r.slug + '.png'));
  return `<item>
<title>${esc(p.q.replace(/\u2011/g, '-'))}</title>
<link>${link}</link>
<guid isPermaLink="true">${link}</guid>
<pubDate>${new Date(r.date).toUTCString()}</pubDate>
<description>${esc(`${s.jp} (${s.romaji}) means "${s.en}". ${s.meaning} Read the reason behind it and what to do.`)}</description>
<enclosure url="${SITE}/pins/${r.slug}.png" length="${statSync(png).size}" type="image/png"/>
</item>`;
}).join('\n');
writeFileSync(join(OUT, 'pins/signs.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${BRAND}: signs and manners</title>
<link>${SITE}/</link>
<description>Japanese signs and manners, and the reasons behind them.</description>
<language>en</language>
${items}
</channel></rss>
`);

// 404, robots, sitemap
writeFileSync(join(OUT, '404.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | ${BRAND}</title><link rel="stylesheet" href="/heart-of-japan/assets/style.css"></head><body><main class="wrap"><h1>迷子 — lost?</h1><p>This page does not exist. <a href="/heart-of-japan/">Return to the home page</a>.</p></main></body></html>`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);

console.log(`Built ${pages.length} pages into docs/`);

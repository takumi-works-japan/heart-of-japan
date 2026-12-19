// Finds the current Japanese microseason (ko) from the sun's apparent ecliptic longitude.
// Low-precision solar position (Meeus, ch. 25): accurate to about 0.01 degrees.
(function () {
  const DEG = Math.PI / 180;

  function sunLongitude(date) {
    const jd = date.getTime() / 86400000 + 2440587.5;
    const t = (jd - 2451545.0) / 36525;
    const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
    const m = (357.52911 + 35999.05029 * t - 0.0001537 * t * t) * DEG;
    const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m)
      + (0.019993 - 0.000101 * t) * Math.sin(2 * m)
      + 0.000289 * Math.sin(3 * m);
    const omega = (125.04 - 1934.136 * t) * DEG;
    const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega);
    return ((lambda % 360) + 360) % 360;
  }

  function koIndex(date) {
    return Math.floor((((sunLongitude(date) - 315) % 360 + 360) % 360) / 5);
  }

  // Walk in one-hour steps to find when the current ko began and when the next begins.
  function bounds(date) {
    const idx = koIndex(date);
    const hour = 3600000;
    let start = date.getTime();
    while (koIndex(new Date(start - hour)) === idx) start -= hour;
    let end = date.getTime();
    while (koIndex(new Date(end + hour)) === idx) end += hour;
    return { idx, start: new Date(start), next: new Date(end + hour) };
  }

  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric' });

  async function render() {
    const nodes = document.querySelectorAll('[data-season]');
    if (!nodes.length) return;
    const base = document.documentElement.dataset.root || '.';
    const data = await fetch(base + '/assets/seasons.json').then(r => r.json());
    const now = new Date();
    const b = bounds(now);
    const ko = data.ko[b.idx];
    const sekki = data.sekki[Math.floor(b.idx / 3)];
    const part = ['Early', 'Middle', 'Late'][b.idx % 3];
    nodes.forEach(n => {
      n.querySelector('[data-f=num]').textContent = 'Microseason ' + (b.idx + 1) + ' of 72';
      n.querySelector('[data-f=jp]').textContent = ko.jp;
      n.querySelector('[data-f=kana]').textContent = ko.kana;
      n.querySelector('[data-f=en]').textContent = ko.en;
      n.querySelector('[data-f=sekki]').textContent =
        part + ' ' + sekki.romaji + ' ' + sekki.jp + ' · ' + sekki.en;
      n.querySelector('[data-f=dates]').textContent =
        fmt.format(b.start) + ' – ' + fmt.format(new Date(b.next.getTime() - 86400000)) + ' (Japan time)';
      n.classList.add('ready');
    });
    const row = document.getElementById('ko-' + (b.idx + 1));
    if (row) row.classList.add('current');
  }

  document.addEventListener('DOMContentLoaded', render);
})();

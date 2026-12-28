// Source: npm downloads/range/last-year/aether-colony, ending 2026-12-27.
let counts = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,311,316,25,5,5,95,99,427,213,142,54,11,102,95,32,106,4,180,167,13,13,6,8,2,36,3,10,8,1,5,2,20,16,3,0,0,1,1,0,3,1,1,6,2,6,2,0,0,0,114,97,288,37,123,12,11,105,38,6,9,6,5,2,2,16,0,1,0,1,2,0,1,196,58,134,147,16,44,3,3,1,3,21,23,1,5,1,0,1,1,16,4,0,4,31,3,2,1,2,1,28,7,4,2,40,0,28,2,0,1,1,1,2,2,0,20,3,12,10,15,2,3,1,0,40,1,0,0,0,4,1,0,1,1,0,1,6,78,0,11,18,3,1,2,4,49,5,0,3,4,3,6,2,1,1,1,1,2,2,0,11,1,0,3,1,0,1,27,0,0,2,1,0,0,1,3,0,0,1,0,36,0,0,0,27,0,0,27,6,1,0,0,0,1,4,2,2,0,0,2,2,1,0,9,0,28,2,0,3,0,29,1,2,1,1,1,31,0,0,1,0,3,0,0,0,0,0,4,0,0,2,6,0,0,0,27,1,0,0,1,1,1,0,0,1,1,0,1,0,0,11,0,0,0,1,1,3,0,1,2,1,11,28,3,6,0,11,0,0,0,0,1,6,5,1,0,0,0,29,0,4,1,0,0,0,0,0,28,0,0,1,5,1,0,0,0,2,26,59,4,10,3,1,0,1,8,0,34,108,27,1,49,33,38,1,1,0,3,0,10,5,1,517];
let end = '2026-12-27';
let days = matchMedia('(max-width: 720px)').matches ? 7 : 30;
const get = id => document.getElementById(id);
const number = n => n.toLocaleString('en-US');
const valid = n => Number.isSafeInteger(n) && n >= 0;
const date = offset => new Date(Date.parse(end) + offset * 86400000)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function display(snapshot) {
  get('period').textContent = (snapshot ? 'Saved npm data' : 'npm') + ' · through ' + date(0);
  document.querySelectorAll('.ranges button').forEach((button, index) => {
    const n = Number(button.dataset.days);
    document.querySelectorAll('.metrics dd')[index].textContent = number(counts.slice(-n).reduce((a, b) => a + b, 0));
    button.setAttribute('aria-pressed', String(n === days));
    button.onclick = () => { days = n; display(snapshot); };
  });
  const values = counts.slice(-days);
  const points = [];
  const groups = days === 365 ? 13 : days;
  for (let k = 0; k < groups; k++) {
    const i = Math.floor(k * days / groups);
    const group = values.slice(i, Math.floor((k + 1) * days / groups));
    const first = i - days + 1;
    const label = date(first) + (group.length > 1 ? ' – ' + date(first + group.length - 1) : '');
    points.push({ label, value: group.reduce((a, b) => a + b, 0) });
  }
  const peak = Math.max(1, ...points.map(p => p.value));
  const bars = get('bars');
  bars.replaceChildren();
  for (const point of points) {
    const button = document.createElement('button');
    button.type = 'button';
    const label = point.label + ' · ' + number(point.value) + (point.value === 1 ? ' download' : ' downloads');
    button.setAttribute('aria-label', label);
    const fill = document.createElement('span');
    fill.style.height = (100 * point.value / peak) + '%';
    button.append(fill);
    const read = () => {
      get('reading').textContent = label;
      bars.querySelector('[aria-current]')?.removeAttribute('aria-current');
      button.setAttribute('aria-current', 'true');
    };
    button.onclick = button.onfocus = button.onpointerenter = read;
    bars.append(button);
  }
  bars.lastElementChild.click();
  get('dates').replaceChildren(...[date(1 - days), date(0)].map(text => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  }));
  document.querySelector('.ranges').hidden = get('plot').hidden = get('chart-help').hidden = false;
  bars.scrollLeft = bars.scrollWidth;
}

async function update(url, render) {
  try {
    const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (response.ok) render(await response.json());
  } catch {
    // Keep the dated snapshot if offline or rate-limited.
  }
}

display(true);
update('https://api.npmjs.org/downloads/range/last-year/aether-colony', data => {
  if (data.package !== 'aether-colony' || !Array.isArray(data.downloads) || data.downloads.length !== 365 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.end) || data.end < end ||
      !data.downloads.every((row, i) => valid(row.downloads) &&
        Date.parse(row.day) === Date.parse(data.end) - (364 - i) * 86400000)) return;
  end = data.end;
  counts = data.downloads.map(row => row.downloads);
  display(false);
});
update('https://api.github.com/repos/calcosmic/Aether', repo => {
  const stats = [repo.stargazers_count, repo.forks_count, repo.subscribers_count, repo.open_issues_count];
  if (repo.full_name !== 'calcosmic/Aether' || !stats.every(valid)) return;
  document.querySelectorAll('#repository ~ dl dd').forEach((dd, i) => { dd.textContent = number(stats[i]); });
  get('github-date').textContent = 'GitHub · retrieved ' + new Date().toLocaleDateString('en-GB');
});
update('https://registry.npmjs.org/aether-colony/latest', pkg => {
  if (pkg.name === 'aether-colony' && /^\d+\.\d+\.\d+$/.test(pkg.version)) {
    get('version').textContent = 'Latest npm release · aether-colony ' + pkg.version;
  }
});

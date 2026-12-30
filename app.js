const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const OLD_KEY = 'fc-h2h';
let db, matches = [], editing = null, showAll = false;

/* Storage: IndexedDB, one record per match */
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function write(put = [], remove = []) {
  const tx = db.transaction('matches', 'readwrite'), s = tx.objectStore('matches');
  put.forEach(m => s.put(m)); remove.forEach(id => s.delete(id));
  await done(tx);
}
async function load() {
  matches = await ask(db.transaction('matches').objectStore('matches').getAll());
  matches.sort((a, b) => a.t - b.t); render();
}
async function start() {
  const open = indexedDB.open('fc-h2h', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('matches', { keyPath: 'id' });
  db = await ask(open);
  if (!localStorage.getItem('fc-h2h-moved')) { // bring over matches from the earlier version, once
    await write(JSON.parse(localStorage.getItem(OLD_KEY) || '[]'));
    localStorage.setItem('fc-h2h-moved', '1');
  }
  await load();
  $('save').disabled = false;
  const kept = navigator.storage?.persist && await navigator.storage.persist();
  $('where').textContent = (kept ? 'Saved on this phone, protected from automatic cleanup.' : 'Saved in this browser.') + ' Back up regularly.';
}

/* Stats */
function parse(text) {
  return text.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(.*?)\s*(?:[x×]\s*)?(\d+)?$/i);
    return { n: m[1].trim(), c: +(m[2] || 1) };
  }).filter(p => p.n && p.c > 0);
}
function leaders(list) {
  const t = {};
  list.forEach(p => { const k = p.n.toLowerCase(); (t[k] ||= { n: p.n, c: 0 }).c += p.c; });
  return Object.values(t).sort((a, b) => b.c - a.c);
}
const res = m => m.gf > m.ga ? 'W' : m.gf < m.ga ? 'L' : 'D';
const rows = list => list.map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('');
function board(id, list) {
  const top = leaders(list).slice(0, 10);
  $(id).innerHTML = top.length ? rows(top.map((p, i) => [`${i + 1}. ${esc(p.n)}`, p.c])) : '<small>Nothing logged yet.</small>';
}
const legend = '<small><b style="color:var(--for)">■ Scored</b> <b style="color:var(--against)">■ Conceded</b> · ';
const svg = (body, max) => `<svg viewBox="0 0 320 150"><text x="0" y="10" font-size="10" fill="var(--mute)">${max}</text><line x1="0" x2="320" y1="140" y2="140" stroke="var(--line)"/>${body}</svg>`;

function render() {
  const m = matches, n = m.length;
  const gf = m.reduce((s, x) => s + x.gf, 0), ga = m.reduce((s, x) => s + x.ga, 0);
  const count = r => m.filter(x => res(x) === r).length;
  $('score').textContent = `${gf} – ${ga}`;
  $('record').innerHTML = [['Wins', 'W'], ['Draws', 'D'], ['Losses', 'L']].map(([l, r]) => `<div><b class="num">${count(r)}</b>${l}</div>`).join('');

  let run = 0, best = 0, unbeaten = 0, bestUn = 0;
  m.forEach(x => {
    run = res(x) === 'W' ? run + 1 : 0; best = Math.max(best, run);
    unbeaten = res(x) !== 'L' ? unbeaten + 1 : 0; bestUn = Math.max(bestUn, unbeaten);
  });
  const big = m.filter(x => x.gf > x.ga).sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)[0];
  const per = v => n ? (v / n).toFixed(2) : '–';
  $('deep').innerHTML = rows([
    ['Matches played', n], ['Win rate', n ? Math.round(count('W') / n * 100) + '%' : '–'],
    ['Goal difference', (gf > ga ? '+' : '') + (gf - ga)], ['Scored per match', per(gf)], ['Conceded per match', per(ga)],
    ['Clean sheets', m.filter(x => !x.ga).length], ['Current / best win streak', `${run} / ${best}`],
    ['Current / best unbeaten run', `${unbeaten} / ${bestUn}`], ['Biggest win', big ? `${big.gf} – ${big.ga}` : '–'],
    ['Last 10, newest right', m.slice(-10).map(res).join(' ') || '–']]);

  if (!n) $('bars').innerHTML = $('lines').innerHTML = '<small>Charts appear after the first match.</small>';
  else {
    const last = m.slice(-15), max = Math.max(1, ...last.flatMap(x => [x.gf, x.ga]));
    $('bars').innerHTML = svg(last.map((x, i) => [x.gf, x.ga].map((v, j) => `<rect x="${i * 320 / 15 + 3 + j * 8}" y="${140 - v / max * 122}" width="7" height="${v / max * 122}" fill="var(--${j ? 'against' : 'for'})"/>`).join('')).join(''), max) + legend + 'last 15 matches</small>';
    const top = Math.max(1, gf, ga);
    const path = (k, c) => { let s = 0; const pts = m.map((x, i) => { s += x[k]; return `${(i + 1) / n * 316},${140 - s / top * 122}`; }); return `<polyline fill="none" stroke="var(--${c})" stroke-width="3" points="0,140 ${pts.join(' ')}"/>`; };
    $('lines').innerHTML = svg(path('gf', 'for') + path('ga', 'against'), top) + legend + 'running totals</small>';
  }

  const sc = m.flatMap(x => x.sc), as = m.flatMap(x => x.as);
  board('tg', sc); board('ta', as); board('tc', [...sc, ...as]);
  board('tp', m.filter(x => x.potm).map(x => ({ n: x.potm, c: 1 })));
  $('players').innerHTML = leaders([...sc, ...as]).map(p => `<option value="${esc(p.n)}">`).join('');

  const foes = {};
  m.filter(x => x.opp).forEach(x => {
    const f = foes[x.opp.toLowerCase()] ||= { n: x.opp, P: 0, W: 0, D: 0, L: 0, f: 0, a: 0 };
    f.P++; f[res(x)]++; f.f += x.gf; f.a += x.ga;
  });
  $('foes').innerHTML = rows(Object.values(foes).sort((a, b) => b.P - a.P).slice(0, 10).map(f => [`${esc(f.n)}<br><small>${f.W}W ${f.D}D ${f.L}L</small>`, `${f.f} – ${f.a}`])) || '<small>Add opponent names to see head-to-head records.</small>';

  const q = $('find').value.trim().toLowerCase();
  const found = [...m].reverse().filter(x => !q || [x.opp, x.potm, ...[...x.sc, ...x.as].map(p => p.n)].join(' ').toLowerCase().includes(q));
  const list = ps => ps.map(p => `${esc(p.n)}${p.c > 1 ? ' ×' + p.c : ''}`).join(', ');
  $('hist').innerHTML = found.slice(0, showAll ? found.length : 20).map(x => `<div class="card"><div class="row"><span><b>${res(x)} ${+x.gf} – ${+x.ga}</b> ${x.opp ? 'vs ' + esc(x.opp) : ''}</span><small>${new Date(x.t).toLocaleDateString()}</small></div><small>${x.sc.length ? 'Goals: ' + list(x.sc) + '<br>' : ''}${x.as.length ? 'Assists: ' + list(x.as) + '<br>' : ''}${x.potm ? 'POTM: ' + esc(x.potm) : ''}</small><div><button class="del" data-edit="${esc(x.id)}">Edit</button><button class="del" data-del="${esc(x.id)}">Delete</button></div></div>`).join('') || '<small>No matches found.</small>';
  $('more').hidden = showAll || found.length <= 20;
}

/* Actions */
const day = t => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
$('f').addEventListener('reset', () => { editing = null; $('save').textContent = 'Save match'; });
$('f').onsubmit = async e => {
  e.preventDefault();
  const d = $('date').value;
  const t = editing && (!d || d === day(editing.t)) ? editing.t : d && d !== day(Date.now()) ? new Date(d + 'T12:00').getTime() : Date.now();
  const x = { id: editing?.id || 'm' + Date.now(), t, gf: +$('gf').value, ga: +$('ga').value, opp: $('opp').value.trim(), sc: parse($('sc').value), as: parse($('as').value), potm: $('potm').value.trim() };
  const sum = l => l.reduce((s, p) => s + p.c, 0);
  if (sum(x.sc) > x.gf || sum(x.as) > x.gf) { $('msg').textContent = 'Scorers or assists add up to more than your goals.'; return; }
  try { await write([x]); $('msg').textContent = ''; $('f').reset(); await load(); }
  catch { $('msg').textContent = 'Couldn’t save. Check the phone’s free storage.'; }
};
$('hist').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit) {
    const x = matches.find(m => m.id === b.dataset.edit);
    $('f').reset(); editing = x;
    for (const k of ['gf', 'ga', 'opp', 'potm']) $(k).value = x[k];
    for (const k of ['sc', 'as']) $(k).value = x[k].map(p => `${p.n} ${p.c}`).join(', ');
    $('date').value = day(x.t); $('save').textContent = 'Update match';
    $('f').scrollIntoView();
  } else if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; }
  else { await write([], [b.dataset.del]); await load(); }
};
$('find').oninput = render;
$('more').onclick = () => { showAll = true; render(); };
$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(matches)], { type: 'application/json' }));
  a.download = `fc-h2h-backup-${day(Date.now())}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('import').onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    const players = l => Array.isArray(l) && l.every(p => typeof p.n === 'string' && Number.isInteger(p.c));
    if (!data.every(x => x.id && Number.isFinite(x.t) && Number.isInteger(x.gf) && Number.isInteger(x.ga) && players(x.sc) && players(x.as))) throw 0;
    await write(data); await load();
    $('backup').textContent = `Restored ${data.length} matches.`;
  } catch { $('backup').textContent = 'That file isn’t a valid backup.'; }
  e.target.value = '';
};
render();
start().catch(() => { $('where').textContent = 'Storage is blocked. Open in normal Chrome, not incognito.'; });

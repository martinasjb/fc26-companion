/* FC26 Co-op Career Companion: single-page app, no build step. All data stays in this browser (localStorage) plus export files. */
(() => {
'use strict';
const D = window.FC26_DATA;
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rint(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/* ---------- storage ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
let saves = LS.get('fc26cc.saves', {});
let S = null;
const home = { n: 2, name: '' };

function save() {
  if (!S) return;
  S.updated = Date.now();
  poolMemo = null;
  saves[S.id] = S;
  const ok = LS.set('fc26cc.saves', saves);
  LS.set('fc26cc.current', S.id);
  $('#saveState').textContent = ok ? 'Saved in this browser' : 'Could not save, export a backup';
}

/* ---------- money + player maths ---------- */
const roundM = v => v >= 10 ? Math.round(v * 2) / 2 : v >= 1 ? Math.round(v * 10) / 10 : Math.max(0.05, Math.round(v * 20) / 20);
const money = v => { const n = Number(v) || 0; const a = Math.abs(n); const s = n < 0 ? '-' : ''; return a >= 1 ? `${s}€${(Math.round(a * 10) / 10).toLocaleString('en-IE')}m` : `${s}€${Math.round(a * 1000)}k`; };
const GROUP = { GK: 'GK', CB: 'DEF', LB: 'DEF', RB: 'DEF', LWB: 'DEF', RWB: 'DEF', CDM: 'MID', CM: 'MID', CAM: 'MID', LM: 'MID', RM: 'MID', ST: 'ATT', CF: 'ATT', LW: 'ATT', RW: 'ATT' };
const group = p => GROUP[p] || 'MID';
function value(p) {
  const base = 12 * Math.exp(0.161 * (p.o - 75));
  const a = p.a;
  const am = a <= 20 ? 1.6 : a <= 23 ? 1.3 : a <= 27 ? 1 : a <= 29 ? 0.85 : a <= 31 ? 0.65 : a <= 33 ? 0.45 : 0.3;
  const g = group(p.p);
  const pm = g === 'GK' ? 0.7 : g === 'DEF' ? 0.9 : g === 'MID' ? (['CAM', 'LM', 'RM'].includes(p.p) ? 1.05 : 1) : 1.15;
  return roundM(base * am * pm);
}
const ovrClass = o => o >= 75 ? 'g' : o >= 65 ? 's' : 'b';
const ovr = o => `<span class="ovr ${ovrClass(o)}">${o}</span>`;
const allPlayers = () => Object.values(S.players).filter(p => S.teams.includes(p.t));
const squad = t => Object.values(S.players).filter(p => p.t === t).sort((a, b) => b.o - a.o);
const squadValue = t => squad(t).reduce((s, p) => s + value(p), 0);
function rating(t) { const sq = squad(t).slice(0, 16); return sq.length ? Math.round(sq.reduce((s, p) => s + p.o, 0) / sq.length * 10) / 10 : 0; }
function budgetFor(t) { const b = 25 * Math.exp(0.17 * (rating(t) - 75)) * (S.settings.budgetScale || 1); return Math.max(3, b >= 20 ? Math.round(b / 5) * 5 : Math.round(b)); }
const humanOf = t => S.humans.find(h => h.team === t);
const isHuman = t => !!humanOf(t);

/* ---------- state ---------- */
function newState(n, name) {
  return {
    id: 'c' + Date.now(), name: name || 'Our career', created: Date.now(), updated: Date.now(),
    step: 1, season: 1,
    humans: Array.from({ length: n }, (_, i) => ({ name: `Player ${i + 1}`, team: '' })),
    format: null, custom: false, source: null, leagueKey: null, teamMode: 'fc26',
    teams: [], size: 16,
    settings: { cpuMax: 2, offersMin: 2, offersMax: 5, budgetScale: 1, prizeTop: null, prizeBottom: null, award: [10, 5, 2.5], relegate: null, squadLabel: D.databaseLabel },
    realMoves: [], customPlayers: [], players: {}, loaded: [], missing: [], movesApplied: false,
    budgets: {}, lastPrize: {}, log: [], cpuDone: 0, offers: null, results: null, history: []
  };
}

/* ---------- API ---------- */
const CACHE_V = 'fc26cc.team.v1.';
async function fetchTeam(name) {
  const cached = LS.get(CACHE_V + name, null);
  if (cached) return { list: cached, cached: true };
  const r = await fetch(`${D.api}/team/${encodeURIComponent(name)}/M`);
  if (r.status === 429) throw Object.assign(new Error('rate'), { rate: true });
  if (r.status === 404) return { list: null };
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const arr = Array.isArray(j) ? j : [];
  const list = arr.filter(p => (p.GENDER || 'M') === 'M').map(slim);
  LS.set(CACHE_V + name, list);
  return { list };
}
function slim(p) { return { id: 'p' + p.ID, n: p.Name, o: +p.OVR || 50, p: p.Position || 'CM', a: +p.Age || 25, nat: p.Nation || '', team0: p.Team || '' }; }
const CACHE_N = 'fc26cc.nation.v1.';
async function fetchNation(n) {
  const r = await fetch(`${D.api}/nation/${encodeURIComponent(n)}/M`);
  if (r.status === 429) throw Object.assign(new Error('rate'), { rate: true });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const min = D.eliteMin || 75;
  const list = (Array.isArray(j) ? j : []).filter(p => (p.GENDER || 'M') === 'M' && (+p.OVR || 0) >= min && p.Team && !/icon|hero/i.test(p.Team + ' ' + (p.League || ''))).map(slim);
  LS.set(CACHE_N + n, list);
  return list;
}
async function searchName(q) {
  const r = await fetch(`${D.api}/player/name/${encodeURIComponent(q)}`);
  if (r.status === 429) throw Object.assign(new Error('rate'), { rate: true });
  if (!r.ok) return [];
  const j = await r.json();
  const arr = Array.isArray(j) ? j : j && j.ID ? [j] : [];
  return arr.filter(p => (p.GENDER || 'M') === 'M' && !/icon|hero/i.test(p.Team || '')).map(slim);
}

async function loadSquads(onProgress) {
  const todo = S.teams.filter(t => !S.loaded.includes(t));
  let i = 0;
  for (const t of todo) {
    onProgress(i, todo.length, t);
    const { list, cached } = await fetchTeam(t);
    if (!list) { if (!S.missing.includes(t)) S.missing.push(t); }
    else {
      S.missing = S.missing.filter(x => x !== t);
      for (const p of list) if (!S.players[p.id]) S.players[p.id] = { ...p, t };
      S.loaded.push(t);
    }
    i++;
    save();
    if (!cached) await sleep(450);
  }
  onProgress(todo.length, todo.length, '');
  if (S.teamMode === 'updated' && !S.movesApplied) { applyMoves(); S.movesApplied = true; }
  for (const c of S.customPlayers) if (!S.players[c.id]) S.players[c.id] = { ...c };
  for (const t of S.teams) if (S.loaded.includes(t) && S.budgets[t] == null) S.budgets[t] = budgetFor(t);
  if (S.settings.prizeTop == null) {
    const b = S.teams.map(t => S.budgets[t]).filter(v => v != null);
    const avg = b.reduce((s, v) => s + v, 0) / (b.length || 1);
    S.settings.prizeTop = Math.round(avg * 1.5 / 5) * 5 || 50;
    S.settings.prizeBottom = Math.max(1, Math.round(avg * 0.15));
  }
  save();
}
function applyMoves() {
  const res = [];
  for (const m of S.realMoves) {
    const q = norm(m.name);
    const ps = Object.values(S.players);
    const p = ps.find(x => norm(x.n) === q) || ps.find(x => norm(x.n).includes(q));
    if (!p) { res.push(`${m.name}: not in this competition's squads`); continue; }
    p.t = S.teams.includes(m.to) ? m.to : '__out';
    res.push(`${p.n} → ${S.teams.includes(m.to) ? m.to : m.to + ' (outside this competition)'}`);
  }
  return res;
}

/* ---------- transfers ---------- */
function move(p, to, fee) {
  const from = p.t;
  if (S.teams.includes(to)) S.budgets[to] = roundM((S.budgets[to] || 0) - fee);
  if (S.teams.includes(from)) S.budgets[from] = roundM((S.budgets[from] || 0) + fee);
  p.t = to;
  return from;
}
function logTx(kind, p, from, to, fee) {
  const e = { id: 't' + Date.now() + Math.random().toString(36).slice(2, 6), season: S.season, kind, pid: p.id, name: p.n, o: p.o, pos: p.p, age: p.a, from, to, fee, done: false };
  S.log.push(e);
  return e;
}
function undoTx(e) {
  const p = S.players[e.pid];
  if (p && p.t === e.to) {
    if (S.teams.includes(e.to)) S.budgets[e.to] = roundM((S.budgets[e.to] || 0) + e.fee);
    if (S.teams.includes(e.from)) S.budgets[e.from] = roundM((S.budgets[e.from] || 0) - e.fee);
    if (e.fromOutside) delete S.players[e.pid]; else p.t = e.from;
  }
  S.log = S.log.filter(x => x !== e);
}
function weakestGroup(t) {
  const sq = squad(t), r = rating(t);
  const need = { GK: 1, DEF: 4, MID: 3, ATT: 3 };
  if (Math.random() < 0.3) return shuffle(Object.keys(need))[0];
  let worst = 'MID', gap = -99;
  for (const g in need) {
    const best = sq.filter(p => group(p.p) === g).slice(0, need[g]);
    const avg = best.length ? best.reduce((s, p) => s + p.o, 0) / need[g] : 40;
    if (r - avg > gap) { gap = r - avg; worst = g; }
  }
  return worst;
}
function genCpu() {
  const cpu = S.teams.filter(t => !isHuman(t) && S.loaded.includes(t));
  const max = +S.settings.cpuMax;
  if (max <= 0) return;
  const taken = new Set();
  const pp = poolPlayers(), pr = poolMemo.ratings;
  for (const buyer of shuffle(cpu)) {
    const k = rint(1, max);
    for (let i = 0; i < k; i++) {
      const r = rating(buyer), need = weakestGroup(buyer);
      const R = {}, N = {};
      S.teams.forEach(t => { R[t] = rating(t); N[t] = squad(t).length; });
      const fit = p => !taken.has(p.id) && group(p.p) === need && p.o >= r - 2 && p.o <= r + 6;
      const inLeague = allPlayers().filter(p => p.t !== buyer && !isHuman(p.t) && R[p.t] <= r + 3 && N[p.t] > 18 && fit(p));
      const outside = pp.filter(p => (pr[p.t] || 0) <= r + 4 && fit(p));
      const cands = [...inLeague, ...outside]
        .map(p => ({ p, fee: roundM(value(p) * rnd(0.95, 1.25)) }))
        .filter(c => c.fee <= (S.budgets[buyer] || 0))
        .sort((a, b) => b.p.o - a.p.o);
      if (!cands.length) continue;
      const c = cands[rint(0, Math.min(12, cands.length) - 1)];
      taken.add(c.p.id);
      let p = c.p;
      if (p.pool) { const { pool, ...rest } = p; S.players[p.id] = rest; p = S.players[p.id]; }
      const from = move(p, buyer, c.fee);
      const e = logTx('cpu', p, from, buyer, c.fee);
      if (c.p.pool) e.fromOutside = true;
    }
  }
  poolMemo = null;
}
function genOffers() {
  S.offers = {};
  const cpu = S.teams.filter(t => !isHuman(t));
  poolPlayers();
  const pr = poolMemo.ratings;
  for (const h of S.humans) {
    const n = rint(+S.settings.offersMin, +S.settings.offersMax);
    const list = [];
    for (const p of shuffle(squad(h.team)).slice(0, n)) {
      const fee = roundM(value(p) * rnd(0.85, 1.35));
      const outside = Object.keys(pr).filter(c => pr[c] >= p.o - 5 && pr[c] <= p.o + 8);
      const buyers = cpu.filter(t => (S.budgets[t] || 0) >= fee);
      const pickOutside = outside.length && (!buyers.length || Math.random() < 0.4);
      if (!pickOutside && !buyers.length) continue;
      list.push({ id: 'o' + p.id, pid: p.id, buyer: shuffle(pickOutside ? outside : buyers)[0], fee, status: 'open' });
    }
    S.offers[h.team] = list;
  }
}

/* ---------- transfer pool: clubs outside the competition ---------- */
const BAD_K = 'fc26cc.badclubs';
const hasCache = (t, k = CACHE_V) => { try { return localStorage.getItem(k + t) !== null; } catch (e) { return false; } };
const BADN_K = 'fc26cc.badnations';
const poolClubs = () => [...new Set([...Object.values(D.leagues).flatMap(l => l.teams), ...D.presets.superleague.teams, ...(D.poolExtra || []), ...(S.settings.poolAdd || [])])].filter(t => !S.teams.includes(t));
let poolMemo = null;
function poolPlayers() {
  if (poolMemo) return poolMemo.list;
  const list = [], ratings = {};
  for (const club of poolClubs()) {
    const c = LS.get(CACHE_V + club, null);
    if (!c || !c.length) continue;
    const top = [...c].sort((a, b) => b.o - a.o).slice(0, 16);
    ratings[club] = Math.round(top.reduce((s, p) => s + p.o, 0) / top.length * 10) / 10;
    for (const p of c) if (!S.players[p.id]) list.push({ ...p, t: club, pool: true });
  }
  const seen = new Set(list.map(p => p.id));
  for (const n of D.nations || []) {
    const c = LS.get(CACHE_N + n, null);
    if (!c) continue;
    for (const p of c) if (!seen.has(p.id) && !S.players[p.id] && !S.teams.includes(p.team0)) { seen.add(p.id); list.push({ ...p, t: p.team0, pool: true }); }
  }
  poolMemo = { list, ratings };
  return list;
}
const pool = { running: false, pausedUntil: 0 };
function poolStatus() {
  const bad = LS.get(BAD_K, []), badN = LS.get(BADN_K, []), c = poolClubs(), n = D.nations || [];
  const nd = n.filter(x => hasCache(x, CACHE_N) || badN.includes(x)).length, cd = c.filter(t => hasCache(t) || bad.includes(t)).length;
  return { done: nd + cd, total: n.length + c.length, nd, nt: n.length, cd, ct: c.length };
}
function poolText() {
  const s = poolStatus();
  return `Transfer pool: ${s.nd} of ${s.nt} countries checked for ${D.eliteMin || 75}+ players, ${s.cd} of ${s.ct} full club squads loaded` + (Date.now() < pool.pausedUntil ? '. The database is busy, so it carries on in a few minutes.' : pool.running ? ', loading more…' : s.done < s.total ? '.' : ', all loaded.');
}
async function runPool() {
  if (pool.running || !S || Date.now() < pool.pausedUntil || loading) return;
  pool.running = true; notifyPool();
  try {
    for (const n of D.nations || []) {
      if (!S || loading) return;
      if (hasCache(n, CACHE_N) || LS.get(BADN_K, []).includes(n)) continue;
      try { const list = await fetchNation(n); if (!list) LS.set(BADN_K, [...LS.get(BADN_K, []), n]); }
      catch (e) { if (e.rate) { pool.pausedUntil = Date.now() + 5 * 60e3; setTimeout(runPool, 5 * 60e3 + 3000); } return; }
      poolMemo = null; notifyPool();
      await sleep(1500);
    }
    for (const t of poolClubs()) {
      if (!S || loading) break;
      if (hasCache(t) || LS.get(BAD_K, []).includes(t)) continue;
      try { const { list } = await fetchTeam(t); if (!list) LS.set(BAD_K, [...LS.get(BAD_K, []), t]); }
      catch (e) { if (e.rate) { pool.pausedUntil = Date.now() + 5 * 60e3; setTimeout(runPool, 5 * 60e3 + 3000); } break; }
      poolMemo = null; notifyPool();
      await sleep(1200);
    }
  } finally { pool.running = false; poolMemo = null; notifyPool(); }
}
function notifyPool() {
  const el = document.getElementById('poolStat');
  if (el) el.textContent = poolText();
}

/* ---------- UI helpers ---------- */
const STEPS = ['Home', 'Format', 'Competition', 'Teams', 'Your clubs', 'Budgets', 'CPU transfers', 'Your transfers', 'Season', 'Review'];
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
let nav = {};
function setNav(o) {
  nav = o;
  $('#actions').hidden = !!o.hide;
  $('#backBtn').hidden = !o.back;
  $('#nextBtn').textContent = o.label || 'Continue';
  $('#nextBtn').disabled = !!o.disabled;
  $('#nextBtn').hidden = !o.next;
  $('#hint').textContent = o.hint || '';
}
$('#backBtn').onclick = () => nav.back && nav.back();
$('#nextBtn').onclick = () => nav.next && !$('#nextBtn').disabled && nav.next();
function go(step) { S.step = step; save(); render(); window.scrollTo(0, 0); }
function openModal(html, bind) { $('#sheet').innerHTML = html; $('#modal').hidden = false; bind && bind($('#sheet')); }
function closeModal() { $('#modal').hidden = true; $('#sheet').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
function stepsBar() {
  const cur = S ? S.step : 0;
  $('#steps').innerHTML = STEPS.map((s, i) => `<span class="${i === cur ? 'on' : i < cur ? 'done' : ''}">${i}. ${s}</span>`).join('');
  $('#steps').hidden = !S;
  const on = $('#steps .on'); on && on.scrollIntoView({ inline: 'center', block: 'nearest' });
}
const fmtName = () => ({ league: 'League', knockout: 'Knockout', leagueko: 'League & Knockout' }[S.format] || '');
const compName = () => S.source === 'real' ? D.leagues[S.leagueKey].name : (S.compName || 'Custom competition');
const hasTable = () => S.format === 'league' || S.format === 'leagueko';
const hasKO = () => S.format === 'knockout' || S.format === 'leagueko';
const relegateCount = () => S.settings.relegate != null ? +S.settings.relegate : S.source === 'real' && S.format === 'league' ? D.leagues[S.leagueKey].relegate : 0;

function render() {
  stepsBar();
  if (!S) return renderHome();
  [renderHome, renderFormat, renderComp, renderTeams, renderClubs, renderBudgets, renderCpu, renderMine, renderSeason, renderReview][S.step]();
}

/* ---------- 0 Home ---------- */
function renderHome() {
  const list = Object.values(saves).sort((a, b) => b.updated - a.updated);
  app.innerHTML = `
  <section class="hero">
    <svg class="lines" viewBox="0 0 600 400" fill="none" stroke="#fff" stroke-width="4" aria-hidden="true"><rect x="10" y="10" width="580" height="380"/><line x1="300" y1="10" x2="300" y2="390"/><circle cx="300" cy="200" r="60"/><rect x="10" y="110" width="90" height="180"/><rect x="500" y="110" width="90" height="180"/></svg>
    <h1>FC26 Co-op Career Companion</h1>
    <p>FC26 has no shared career mode, so this runs one alongside the game. Set up a custom tournament in FC26, and this site handles the bits the game can't: club budgets, player values, CPU transfers, offers for your players, prize money and promotion, season after season.</p>
    <div class="how">
      <div><b>1. Set up</b>Pick a format and a league, or build your own, and who controls which club.</div>
      <div><b>2. Transfer window</b>Budgets from club reputation, values from rating, age and position. CPU clubs make moves too.</div>
      <div><b>3. Play it in FC26</b>Copy the transfers into Edit Teams, then play your season in Custom Tournament.</div>
      <div><b>4. Cash in</b>Enter the table and top scorers. Prize money, award bonuses and relegation feed next season.</div>
    </div>
    <div class="start">
      <label>How many players?<select id="hn">${[1,2,3,4,5,6,7,8].map(n => `<option${n === home.n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="grow">Career name<input id="hname" placeholder="e.g. Brothers League" value="${esc(home.name)}"></label>
      <button class="go" id="startBtn">Get started</button>
    </div>
  </section>
  ${list.length ? `<section style="margin-top:28px"><h2>Saved careers</h2><div class="saves">${list.map(c => `
    <div class="save"><div><b>${esc(c.name)}</b><div class="small mute">${c.source ? esc(c.source === 'real' ? D.leagues[c.leagueKey]?.name : (c.compName || 'Custom')) + ', ' : ''}season ${c.season}, ${c.humans.map(h => esc(h.name) + (h.team ? ' (' + esc(h.team) + ')' : '')).join(', ')}</div></div>
    <div class="row"><button class="go sm" data-open="${c.id}">Continue</button><button class="sm" data-exp="${c.id}">Export</button><button class="danger sm" data-del="${c.id}">Delete</button></div></div>`).join('')}</div></section>` : ''}
  <section style="margin-top:20px" class="row"><label class="ghost">Import a save file<input type="file" id="imp" accept=".json,application/json"></label></section>`;
  setNav({ hide: true });
  $('#hn').onchange = e => home.n = +e.target.value;
  $('#hname').oninput = e => home.name = e.target.value;
  $('#startBtn').onclick = () => { S = newState(home.n, home.name.trim()); save(); go(1); };
  app.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { S = saves[b.dataset.open]; render(); });
  app.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportSave(saves[b.dataset.exp]));
  app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (b.dataset.sure) { delete saves[b.dataset.del]; LS.set('fc26cc.saves', saves); renderHome(); toast('Career deleted'); }
    else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; }
  });
  $('#imp').onchange = e => importSave(e.target.files[0]);
}
function exportSave(c) {
  const blob = new Blob([JSON.stringify(c, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(c.name || 'career').replace(/[^\w -]+/g, '').trim() || 'career'} season ${c.season}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importSave(file) {
  if (!file) return;
  file.text().then(t => {
    const c = JSON.parse(t);
    if (!c || !c.id || !c.humans) throw new Error('bad');
    saves[c.id] = c; LS.set('fc26cc.saves', saves); toast('Save imported'); S = null; renderHome();
  }).catch(() => toast('That file is not a career save'));
}

/* ---------- 1 Format ---------- */
function renderFormat() {
  const F = [
    ['league', 'League', 'Everyone plays everyone, home and away. Most realistic for a long career.'],
    ['knockout', 'Knockout', 'Straight cup draw, 4 to 64 teams. Short seasons, big upsets.'],
    ['leagueko', 'League & Knockout', 'Group stage into a knockout, like the Champions League.']
  ];
  const card = (k, t, d, custom) => `<button class="card" data-f="${k}" data-c="${custom ? 1 : 0}" aria-pressed="${S.format === k && !!S.custom === custom}"><span class="tag">${custom ? 'Custom' : 'Standard'}</span><h3>${custom ? 'Custom ' + t.toLowerCase() : t}</h3><span class="mute">${custom ? 'Your own size, prize money and relegation rules. ' : ''}${d}</span></button>`;
  app.innerHTML = `<h2>Choose your tournament style</h2>
  <p class="lead">These match the formats in FC26's Custom Tournament mode. Standard uses normal rules for the league you pick; custom lets you change team count, prize money and relegation.</p>
  <div class="rowlabel">Standard</div><div class="cards">${F.map(f => card(...f, false)).join('')}</div>
  <div class="rowlabel">Custom</div><div class="cards">${F.map(f => card(...f, true)).join('')}</div>`;
  app.querySelectorAll('.card').forEach(b => b.onclick = () => { S.format = b.dataset.f; S.custom = b.dataset.c === '1'; save(); renderFormat(); });
  setNav({ back: () => { S = null; render(); }, next: () => go(2), disabled: !S.format || S.season > 1, hint: S.season > 1 ? 'Format is locked once a career has started' : S.format ? `${S.custom ? 'Custom ' : ''}${fmtName()}` : 'Pick a style' });
}

/* ---------- 2 Competition ---------- */
function renderComp() {
  const L = D.leagues;
  app.innerHTML = `<h2>Real league or custom?</h2>
  <p class="lead">A real league starts with the actual clubs from that division. Custom lets you build any line-up of FC26 clubs.</p>
  <div class="cards">
    <button class="card" id="srcReal" aria-pressed="${S.source === 'real'}"><h3>Real league</h3><span class="mute">Premier League, Championship, LaLiga, Serie A, Bundesliga or Ligue 1.</span></button>
    <button class="card" id="srcCustom" aria-pressed="${S.source === 'custom'}"><h3>Custom</h3><span class="mute">Pick clubs from anywhere, or start from the European Super League preset.</span></button>
  </div>
  ${S.source === 'real' ? `<div class="rowlabel">Pick the league</div><div class="cards">${Object.entries(L).map(([k, l]) => `<button class="card" data-l="${k}" aria-pressed="${S.leagueKey === k}"><span class="tag">${esc(l.country)}</span><h3>${esc(l.name)}</h3><span class="mute">${l.teams.length} clubs${S.leagueKey === k ? ', ' + { fc26: 'FC26 squads', updated: 'updated squads', custom: 'custom teams' }[S.teamMode] : ''}</span></button>`).join('')}</div>` : ''}
  ${S.source === 'custom' ? `<div class="panel" style="margin-top:18px"><div class="row"><label class="grow">Competition name<input id="cname" value="${esc(S.compName || '')}" placeholder="e.g. Brothers Super League"></label><button id="presetESL">Load European Super League preset</button></div><p class="small mute">You can add and remove clubs on the next page.</p></div>` : ''}`;
  $('#srcReal').onclick = () => { S.source = 'real'; save(); renderComp(); };
  $('#srcCustom').onclick = () => { if (S.source !== 'custom') { S.source = 'custom'; S.leagueKey = null; S.teamMode = 'custom'; S.teams = []; } save(); renderComp(); };
  app.querySelectorAll('[data-l]').forEach(b => b.onclick = () => teamModeModal(b.dataset.l));
  if ($('#cname')) $('#cname').oninput = e => { S.compName = e.target.value; save(); };
  if ($('#presetESL')) $('#presetESL').onclick = () => { S.teams = [...D.presets.superleague.teams]; S.compName = S.compName || D.presets.superleague.name; save(); toast('20 clubs loaded'); renderComp(); };
  const ok = S.source === 'real' ? !!S.leagueKey : S.source === 'custom';
  setNav({ back: () => go(1), next: () => go(3), disabled: !ok || S.season > 1, hint: S.source === 'real' && S.leagueKey ? L[S.leagueKey].name : S.source === 'custom' ? `${S.teams.length} clubs so far` : '' });
}
function teamModeModal(k) {
  const l = D.leagues[k];
  openModal(`<h3>${esc(l.name)}: which squads?</h3>
  <div class="cards" style="grid-template-columns:1fr">
    <button class="card" data-m="fc26"><h3>FC26 teams</h3><span class="mute">Squads exactly as they are in the game's database (${esc(S.settings.squadLabel)}).</span></button>
    <button class="card" data-m="updated"><h3>Updated current teams</h3><span class="mute">Same clubs, but players you list under Squads &amp; settings → Real-life moves switch to their current real club.</span></button>
    <button class="card" data-m="custom"><h3>Custom teams</h3><span class="mute">Start with this league and add or swap any FC26 clubs you want.</span></button>
  </div><div class="row" style="justify-content:flex-end;margin-top:14px"><button class="ghost" id="mClose">Cancel</button></div>`, el => {
    el.querySelector('#mClose').onclick = closeModal;
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      S.leagueKey = k; S.teamMode = b.dataset.m; S.teams = [...l.teams];
      S.loaded = []; S.players = {}; S.budgets = {}; S.missing = []; S.movesApplied = false;
      closeModal(); save(); renderComp();
      if (S.teamMode === 'updated' && !S.realMoves.length) toast('Add real-life moves under Squads & settings');
    });
  });
}

/* ---------- 3 Teams ---------- */
const KO_SIZES = [4, 8, 16, 32, 64];
function needCount() {
  if (S.format === 'league') return S.source === 'real' && !S.custom ? D.leagues[S.leagueKey].teams.length : null;
  return S.size;
}
function renderTeams() {
  const locked = S.format === 'league' && S.source === 'real' && S.teamMode !== 'custom' && !S.custom;
  const need = needCount();
  if (hasKO() && !KO_SIZES.includes(S.size)) S.size = 16;
  const known = [...new Set(Object.values(D.leagues).flatMap(l => l.teams).concat(D.presets.superleague.teams))].sort();
  const n = S.teams.length;
  const humanTeamsOk = S.humans.every(h => h.team && S.teams.includes(h.team)) && new Set(S.humans.map(h => h.team)).size === S.humans.length;
  const countOk = need ? n === need : n >= 4 && n <= 24;
  app.innerHTML = `<h2>Confirm the clubs</h2>
  <p class="lead">${locked ? 'These are the clubs in the real league.' : 'Add or remove clubs. Use the exact FC26 club name; anything the database can’t find gets flagged on the next page.'}</p>
  <div class="row" style="margin-top:10px">
    ${hasKO() ? `<label>Teams in the ${S.format === 'knockout' ? 'draw' : 'tournament'}<select id="size">${KO_SIZES.map(s => `<option${s === S.size ? ' selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
    <span class="pill${countOk ? ' h' : ''}">${n}${need ? ' / ' + need : ''} clubs</span>
  </div>
  <div class="panel" style="margin-top:14px">
    <h3>Who's playing as who</h3>
    ${S.humans.map((h, i) => `<div class="row" style="margin-top:10px"><label class="grow">Player ${i + 1} name<input data-hn="${i}" value="${esc(h.name)}"></label><label class="grow">Club<select data-ht="${i}"><option value="">Choose a club…</option>${S.teams.map(t => `<option${h.team === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>`).join('')}
    ${!humanTeamsOk ? '<p class="small red" style="margin-top:10px">Each player needs a different club from the list.</p>' : ''}
  </div>
  ${locked ? '' : `<div class="panel" style="margin-top:14px"><div class="row"><label class="grow">Add a club<input id="addT" list="known" placeholder="Type an FC26 club name"></label><datalist id="known">${known.map(t => `<option value="${esc(t)}">`).join('')}</datalist><button id="addBtn">Add</button>${S.source === 'real' ? `<button id="fillL">Reset to ${esc(D.leagues[S.leagueKey].name)}</button>` : ''}</div></div>`}
  <div class="panel" style="margin-top:14px"><table class="stack"><thead><tr><th>#</th><th>Club</th><th>Controlled by</th><th></th></tr></thead><tbody>
  ${S.teams.map((t, i) => `<tr class="${isHuman(t) ? 'human' : ''}"><td>${i + 1}</td><td>${esc(t)}${S.missing.includes(t) ? ' <span class="pill" style="color:var(--red)">not found</span>' : ''}</td><td>${isHuman(t) ? `<span class="pill h">${esc(humanOf(t).name)}</span>` : '<span class="mute">CPU</span>'}</td><td class="r">${locked ? '' : `<button class="sm ghost" data-rm="${i}" aria-label="Remove ${esc(t)}">Remove</button>`}</td></tr>`).join('')}
  </tbody></table>${!n ? '<p class="mute">No clubs yet.</p>' : ''}</div>`;
  app.querySelectorAll('[data-hn]').forEach(el => el.oninput = () => { S.humans[+el.dataset.hn].name = el.value; save(); });
  app.querySelectorAll('[data-ht]').forEach(el => el.onchange = () => { S.humans[+el.dataset.ht].team = el.value; save(); renderTeams(); });
  if ($('#size')) $('#size').onchange = e => { S.size = +e.target.value; save(); renderTeams(); };
  const add = () => { const v = $('#addT').value.trim(); if (!v) return; if (S.teams.includes(v)) return toast('Already in'); S.teams.push(v); save(); renderTeams(); $('#addT') && $('#addT').focus(); };
  if ($('#addBtn')) { $('#addBtn').onclick = add; $('#addT').onkeydown = e => { if (e.key === 'Enter') add(); }; }
  if ($('#fillL')) $('#fillL').onclick = () => { S.teams = [...D.leagues[S.leagueKey].teams]; save(); renderTeams(); };
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const t = S.teams[+b.dataset.rm]; S.teams.splice(+b.dataset.rm, 1); S.humans.forEach(h => { if (h.team === t) h.team = ''; }); save(); renderTeams(); });
  setNav({ back: () => go(2), next: () => go(4), disabled: !(countOk && humanTeamsOk) || S.season > 1, hint: !countOk ? (need ? `Need exactly ${need} clubs` : 'Need 4 to 24 clubs') : !humanTeamsOk ? 'Assign each player a club' : '' });
}

/* ---------- 4 Your clubs (loads squads) ---------- */
let loading = false;
function renderClubs() {
  const pending = S.teams.filter(t => !S.loaded.includes(t) && !S.missing.includes(t));
  if (pending.length) {
    app.innerHTML = `<h2>Loading FC26 squads</h2><p class="lead">Pulling each club from the FC26 player database, one at a time so the database doesn't block us. Clubs are cached, so this is quick next time.</p>
    <div class="progress"><i id="bar"></i></div><p id="ptxt" class="mute"></p><div id="perr"></div>`;
    setNav({ back: S.season === 1 ? () => go(3) : null, next: null, hint: 'Loading…' });
    if (!loading) {
      loading = true;
      loadSquads((i, n, t) => { if ($('#bar')) { $('#bar').style.width = (n ? i / n * 100 : 100) + '%'; $('#ptxt').textContent = t ? `${i + 1} of ${n}: ${t}` : 'Done'; } })
        .then(() => { loading = false; renderClubs(); })
        .catch(e => {
          loading = false;
          if (!$('#perr')) return;
          $('#perr').innerHTML = `<div class="panel"><p class="red"><b>${e.rate ? 'The database is rate-limiting us.' : 'Couldn’t reach the player database.'}</b></p><p class="mute">${e.rate ? 'Wait about 5 minutes, then retry. Clubs already loaded are saved.' : 'Check your connection and retry.'}</p><button class="go" id="retry">Retry</button></div>`;
          $('#retry').onclick = renderClubs;
        });
    }
    return;
  }
  const missing = S.teams.filter(t => S.missing.includes(t));
  setTimeout(runPool, 500);
  app.innerHTML = `<h2>Your clubs</h2>
  <p class="lead">Starting budgets come from club reputation (average of the best 16 players). Player values use rating, age and position.</p>
  ${missing.length ? `<div class="panel" style="border-color:var(--red)"><p><b class="red">Not found in the FC26 database:</b> ${missing.map(esc).join(', ')}</p><p class="small mute">Go back to Teams, remove them and add them with the exact FC26 name, or retry if it was a connection problem.</p><button id="retryMissing" class="sm">Retry these</button></div>` : ''}
  <div class="clubs">${S.humans.map(h => clubCard(h)).join('')}</div>
  <p class="small mute" style="margin-top:14px">Squads: ${esc(S.settings.squadLabel)}${S.teamMode === 'updated' ? `, plus ${S.realMoves.length} real-life move${S.realMoves.length === 1 ? '' : 's'}` : ''}.</p>`;
  if ($('#retryMissing')) $('#retryMissing').onclick = () => { S.missing = []; save(); renderClubs(); };
  setNav({ back: S.season === 1 ? () => go(3) : null, next: () => go(5), disabled: !!missing.length, hint: missing.length ? 'Fix the missing clubs first' : '' });
}
function clubCard(h) {
  const t = h.team, sq = squad(t);
  return `<div class="club"><div class="owner">${esc(h.name)}</div><div class="name">${esc(t)}</div>
  <div class="num big">${money(S.budgets[t])}</div>
  <div class="stats"><span>Squad value ${money(squadValue(t))}</span><span>Rating ${rating(t)}</span><span>${sq.length} players</span></div>
  <ol>${sq.slice(0, 5).map(p => `<li>${esc(p.n)}, ${p.p}, ${p.o} OVR, ${money(value(p))}</li>`).join('')}</ol></div>`;
}

/* ---------- 5 Budgets ---------- */
function renderBudgets() {
  const rows = [...S.teams].sort((a, b) => rating(b) - rating(a));
  app.innerHTML = `<h2>Club budgets</h2>
  <p class="lead">${S.season === 1 ? 'Every club gets a transfer budget from its reputation. Change any figure, or scale them all.' : `Season ${S.season} budgets: last season's money plus prize money. New clubs start from reputation.`}</p>
  <div class="row" style="margin-top:8px"><label>Scale all budgets<select id="scale">${[0.5, 0.75, 1, 1.5, 2, 3].map(v => `<option value="${v}"${+S.settings.budgetScale === v ? ' selected' : ''}>×${v}</option>`).join('')}</select></label>${S.season === 1 ? '<button id="recalc">Recalculate from reputation</button>' : ''}</div>
  <div class="panel scroll" style="margin-top:14px"><table class="stack"><thead><tr><th>Club</th><th class="r">Rating</th><th class="r">Squad value</th>${S.season > 1 ? '<th class="r">Prize last season</th>' : ''}<th class="r">Budget (€m)</th></tr></thead><tbody>
  ${rows.map(t => `<tr class="${isHuman(t) ? 'human' : ''}"><td>${esc(t)} ${isHuman(t) ? `<span class="pill h">${esc(humanOf(t).name)}</span>` : ''}</td><td class="r">${rating(t)}</td><td class="r">${money(squadValue(t))}</td>${S.season > 1 ? `<td class="r money">${S.lastPrize[t] != null ? money(S.lastPrize[t]) : 'New'}</td>` : ''}<td class="r"><input type="number" step="0.5" style="width:110px;text-align:right" data-b="${esc(t)}" value="${S.budgets[t] ?? 0}" inputmode="decimal"></td></tr>`).join('')}
  </tbody></table></div>`;
  app.querySelectorAll('[data-b]').forEach(el => el.onchange = () => { S.budgets[el.dataset.b] = roundM(+el.value || 0); save(); });
  $('#scale').onchange = e => {
    const nv = +e.target.value, old = +S.settings.budgetScale || 1;
    S.teams.forEach(t => S.budgets[t] = roundM((S.budgets[t] || 0) * nv / old));
    S.settings.budgetScale = nv; save(); renderBudgets();
  };
  if ($('#recalc')) $('#recalc').onclick = () => { S.teams.forEach(t => S.budgets[t] = budgetFor(t)); save(); renderBudgets(); toast('Budgets recalculated'); };
  setNav({ back: () => go(4), next: () => go(6), label: 'Confirm budgets' });
}

/* ---------- 6 CPU transfers ---------- */
function renderCpu() {
  runPool();
  if (S.cpuDone !== S.season) {
    const s = poolStatus();
    app.innerHTML = `<h2>CPU transfers</h2>
    <p class="lead">CPU clubs can sign players from their own competition, from every man rated ${D.eliteMin || 75}+ anywhere in FC26, and from full squads at clubs across the top European leagues, Portugal, the Netherlands, Scotland, Turkey, Belgium, Saudi Arabia and MLS. Women's players and Icons are never included.</p>
    <div class="panel"><p id="poolStat">${esc(poolText())}</p><div class="progress"><i style="width:${s.total ? s.done / s.total * 100 : 100}%"></i></div>
    <p class="small mute">The pool builds in the background and is saved in this browser, so it only loads once. You can open the window now with what's loaded, or wait for more clubs.</p>
    <div class="row" style="margin-top:10px"><button class="go" id="genNow">Open the CPU transfer window</button><button id="refresh">Refresh</button></div></div>`;
    $('#genNow').onclick = () => { genCpu(); S.cpuDone = S.season; save(); renderCpu(); };
    $('#refresh').onclick = renderCpu;
    return setNav({ back: () => go(5), next: null, hint: 'Open the window first' });
  }
  const tx = S.log.filter(e => e.season === S.season && e.kind === 'cpu');
  const fromOut = tx.filter(e => e.fromOutside).length;
  app.innerHTML = `<h2>CPU transfers</h2>
  <p class="lead">The CPU clubs have done their business${tx.length ? `: ${tx.length} signings, ${fromOut} from clubs outside your competition` : ''}. Make each move in FC26 under Customise → Edit Teams → Transfer Players, and tick it off.</p>
  <div class="row"><label>Max signings per CPU club<select id="cmax">${[0, 1, 2, 3].map(v => `<option${+S.settings.cpuMax === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label><button id="reroll">Redo CPU transfers</button></div>
  <p class="small mute" id="poolStat" style="margin-top:8px">${esc(poolText())}</p>
  <div class="panel" style="margin-top:10px">${tx.length ? tx.map(txRow).join('') : '<p class="mute">No CPU transfers this window.</p>'}</div>`;
  bindTxRows();
  const redo = () => { tx.forEach(undoTx); poolMemo = null; genCpu(); save(); renderCpu(); toast('New CPU window generated'); };
  $('#reroll').onclick = redo;
  $('#cmax').onchange = e => { S.settings.cpuMax = +e.target.value; redo(); };
  setNav({ back: () => go(5), next: () => go(7), hint: `${tx.filter(e => e.done).length} of ${tx.length} done in FC26` });
}
function txRow(e) {
  const verb = { cpu: 'signs', buy: 'signs', sell: 'sold to', offer: 'sold to' }[e.kind];
  const main = e.kind === 'cpu' || e.kind === 'buy'
    ? `<b>${esc(e.to)}</b> ${verb} <b>${esc(e.name)}</b> <span class="mute">${e.pos}, ${e.o}, age ${e.age}</span> <span class="arrow">from ${esc(e.from)}</span>`
    : `<b>${esc(e.name)}</b> <span class="mute">${e.pos}, ${e.o}</span> ${verb} <b>${esc(e.to)}</b> <span class="arrow">from ${esc(e.from)}</span>`;
  return `<div class="tx${e.done ? ' done' : ''}"><input type="checkbox" data-done="${e.id}" ${e.done ? 'checked' : ''} aria-label="Done in FC26"><div class="who">${main}</div><span class="money">${money(e.fee)}</span>${e.kind !== 'cpu' && S.step === 7 ? `<button class="sm ghost" data-undo="${e.id}">Undo</button>` : ''}</div>`;
}
function bindTxRows(rerender) {
  app.querySelectorAll('[data-done]').forEach(c => c.onchange = () => { const e = S.log.find(x => x.id === c.dataset.done); e.done = c.checked; c.closest('.tx').classList.toggle('done', c.checked); save(); });
  app.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => { const e = S.log.find(x => x.id === b.dataset.undo); if (e) { if (e.offer && S.offers) { const o = (S.offers[e.from] || []).find(o => o.id === e.offer); if (o) o.status = 'open'; } undoTx(e); } save(); (rerender || render)(); });
}

/* ---------- 7 Your transfers ---------- */
let mine = { h: 0, q: '', pos: '', min: '', ext: [] };
function renderMine() {
  if (!S.offers) { genOffers(); save(); }
  if (mine.h >= S.humans.length) mine.h = 0;
  const h = S.humans[mine.h], t = h.team, b = S.budgets[t] || 0;
  const offers = (S.offers[t] || []).filter(o => o.status === 'open' && S.players[o.pid] && S.players[o.pid].t === t);
  const mineLog = S.log.filter(e => e.season === S.season && e.kind !== 'cpu' && (e.to === t || e.from === t));
  const q = norm(mine.q);
  runPool();
  const res = (mine.q || mine.pos || mine.min) ? [...allPlayers(), ...poolPlayers()].filter(p => p.t !== t && (!q || norm(p.n).includes(q) || norm(p.t).includes(q)) && (!mine.pos || group(p.p) === mine.pos) && (!mine.min || p.o >= +mine.min)).sort((a, b) => b.o - a.o).slice(0, 60) : [];
  app.innerHTML = `<h2>Your transfers</h2>
  ${S.humans.length > 1 ? `<div class="row" role="tablist">${S.humans.map((x, i) => `<button class="${i === mine.h ? 'go' : ''}" data-tab="${i}">${esc(x.name)}</button>`).join('')}</div>` : ''}
  <div class="clubs">${clubCard(h)}</div>
  <div class="panel" style="margin-top:16px"><h3>Offers for your players</h3><p class="small mute">CPU clubs have bid for ${S.offers[t]?.length || 0} of your players. Accept to cash in, or turn them down.</p>
  ${offers.length ? offers.map(o => { const p = S.players[o.pid]; return `<div class="offer"><div>${ovr(p.o)} <b>${esc(p.n)}</b> <span class="mute">${p.p}, age ${p.a}, value ${money(value(p))}</span><div class="small"><b>${esc(o.buyer)}</b> offer <span class="money">${money(o.fee)}</span></div></div><div class="row"><button class="go sm" data-acc="${o.id}">Accept</button><button class="sm" data-dec="${o.id}">Reject</button></div></div>`; }).join('') : '<p class="mute">No open offers.</p>'}</div>
  <div class="panel" style="margin-top:16px"><h3>Sign players</h3><p class="small mute" id="poolStat">${esc(poolText())}</p>
    <div class="row" style="margin-top:8px"><label class="grow">Search by player or club<input id="q" value="${esc(mine.q)}" placeholder="e.g. Saka, or Brighton"></label>
    <label>Position<select id="pos"><option value="">Any</option>${['GK', 'DEF', 'MID', 'ATT'].map(g => `<option${mine.pos === g ? ' selected' : ''}>${g}</option>`).join('')}</select></label>
    <label>Min OVR<input id="min" type="number" style="width:90px" value="${esc(mine.min)}" inputmode="numeric"></label></div>
    <div class="results">${res.length ? res.map(p => playerRow(p, 'buy')).join('') : `<p class="mute" style="padding:12px">${mine.q || mine.pos || mine.min ? 'No players in this competition match.' : 'Search the clubs in your competition.'}</p>`}</div>
    <div class="row" style="margin-top:12px"><button id="ext">Search all of FC26 for "${esc(mine.q || '…')}"</button><span class="small mute">Finds players at clubs outside your competition. Type his full name as in FC26, e.g. "Bukayo Saka".</span></div>
    ${mine.ext.length ? `<div class="results">${mine.ext.map(p => playerRow(p, 'ext')).join('')}</div>` : ''}
  </div>
  <div class="panel" style="margin-top:16px"><h3>Your squad</h3><p class="small mute">Sell a player to a CPU club for 85% of his value.</p><div class="results">${squad(t).map(p => playerRow(p, 'sell')).join('')}</div></div>
  <div class="panel" style="margin-top:16px"><h3>This window</h3>${mineLog.length ? mineLog.map(txRow).join('') : '<p class="mute">No deals yet.</p>'}</div>`;
  app.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { mine.h = +x.dataset.tab; mine.ext = []; renderMine(); });
  let deb;
  $('#q').oninput = e => { mine.q = e.target.value; clearTimeout(deb); deb = setTimeout(() => { renderMine(); const i = $('#q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
  $('#pos').onchange = e => { mine.pos = e.target.value; renderMine(); };
  $('#min').onchange = e => { mine.min = e.target.value; renderMine(); };
  $('#ext').onclick = async () => {
    if (mine.q.trim().length < 3) return toast('Type at least 3 letters of a name');
    $('#ext').disabled = true; $('#ext').textContent = 'Searching…';
    try { mine.ext = (await searchName(mine.q.trim())).filter(p => !S.players[p.id] || S.players[p.id].t !== t); if (!mine.ext.length) toast('No one found by that name'); }
    catch (e) { toast(e.rate ? 'Database busy, try again in 5 minutes' : 'Search failed'); }
    renderMine();
  };
  app.querySelectorAll('[data-acc]').forEach(x => x.onclick = () => {
    const o = (S.offers[t] || []).find(o => o.id === x.dataset.acc); const p = S.players[o.pid];
    const from = move(p, o.buyer, o.fee); const e = logTx('offer', p, from, o.buyer, o.fee); e.offer = o.id; o.status = 'accepted';
    save(); renderMine(); toast(`${p.n} sold for ${money(o.fee)}`);
  });
  app.querySelectorAll('[data-dec]').forEach(x => x.onclick = () => { (S.offers[t] || []).find(o => o.id === x.dataset.dec).status = 'rejected'; save(); renderMine(); });
  app.querySelectorAll('[data-act]').forEach(x => x.onclick = () => playerAction(x.dataset.act, x.dataset.pid, t));
  bindTxRows(renderMine);
  setNav({ back: () => go(6), next: () => go(8), label: 'Done, play the season' });
}
function playerRow(p, mode) {
  const v = value(p);
  const ask = roundM(v * 1.1);
  const btn = mode === 'sell' ? `<button class="sm" data-act="sell" data-pid="${p.id}">Sell ${money(roundM(v * 0.85))}</button>`
    : `<button class="sm go" data-act="${mode}" data-pid="${p.id}">Buy ${money(ask)}</button>`;
  return `<div class="res"><div>${ovr(p.o)} <b>${esc(p.n)}</b> <span class="mute small">${p.p}, age ${p.a}, ${esc(mode === 'ext' ? p.team0 : p.t)}</span></div><div class="row"><span class="money">${money(v)}</span>${btn}</div></div>`;
}
function playerAction(act, pid, t) {
  let added = false;
  if (act === 'ext') {
    const p = mine.ext.find(x => x.id === pid);
    if (!S.players[pid]) { S.players[pid] = { ...p, t: '__out' }; added = true; }
  } else if (!S.players[pid]) {
    const pp = poolPlayers().find(x => x.id === pid);
    if (pp) { const { pool, ...rest } = pp; S.players[pid] = rest; added = true; }
  }
  const p = S.players[pid];
  if (!p) return;
  const v = value(p);
  if (act === 'sell') {
    const fee = roundM(v * 0.85);
    const buyers = S.teams.filter(x => !isHuman(x) && (S.budgets[x] || 0) >= fee);
    if (!buyers.length) return toast('No CPU club can afford him');
    const to = shuffle(buyers)[0]; const from = move(p, to, fee); logTx('sell', p, from, to, fee);
    save(); renderMine(); return toast(`${p.n} sold to ${to}`);
  }
  const ask = roundM(v * 1.1);
  const outside = !S.teams.includes(p.t);
  openModal(`<h3>Sign ${esc(p.n)}</h3><p class="mute">${p.p}, ${p.o} OVR, age ${p.a}, ${esc(p.t === '__out' ? (p.team0 || 'outside club') : p.t)}${outside ? ' (outside your competition)' : ''}. Value ${money(v)}.</p>
  <div class="row"><label>Agreed fee (€m)<input id="fee" type="number" step="0.5" value="${ask}" inputmode="decimal"></label><span class="mute">Budget ${money(S.budgets[t])}</span></div>
  <p class="small mute">Asking price is value + 10%. Haggle with each other if you like.</p>
  <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="ghost" id="mx">Cancel</button><button class="go" id="mok">Sign him</button></div>`, el => {
    el.querySelector('#mx').onclick = () => { if (added && !S.log.some(e => e.pid === p.id)) delete S.players[p.id]; closeModal(); };
    el.querySelector('#mok').onclick = () => {
      const fee = roundM(Math.max(0, +el.querySelector('#fee').value || 0));
      if (fee > (S.budgets[t] || 0)) return toast('Not enough budget');
      const fromName = p.t === '__out' ? (p.team0 || 'Outside club') : p.t;
      move(p, t, fee);
      const e = logTx('buy', p, fromName, t, fee); if (outside) e.fromOutside = true;
      closeModal(); save(); renderMine(); toast(`${p.n} signed`);
    };
  });
}

/* ---------- 8 Season ---------- */
function defaultResults() {
  const order = [...S.teams].sort((a, b) => rating(b) - rating(a));
  const blank = () => [0, 1, 2].map(() => ({ t: '', pid: '', n: 0 }));
  return { order, pts: {}, ko: { winner: '', runner: '', stage: {} }, awards: { scorer: blank(), assists: blank(), gg: blank() } };
}
const AWARDS = [['scorer', 'Top scorer', 'Goals'], ['assists', 'Assist king', 'Assists'], ['gg', 'Golden glove', 'Clean sheets']];
const STAGES = ['Winner', 'Runner-up', 'Semi-final', 'Quarter-final', 'Round of 16', 'Earlier'];
function renderSeason() {
  if (!S.results) { S.results = defaultResults(); save(); }
  const R = S.results;
  const pend = S.log.filter(e => e.season === S.season);
  app.innerHTML = `<h2>Season ${S.season}: play it in FC26</h2>
  <div class="panel"><h3>Set it up</h3><ol class="mute">
    <li>Apply every transfer below in Customise → Edit Teams → Transfer Players.</li>
    <li>Play Modes → Tournaments → Custom Tournament → <b>${esc(fmtName())}</b>${hasKO() ? ` with ${S.size} teams` : ''}, and pick these ${S.teams.length} clubs.</li>
    <li>Set ${S.humans.map(h => `<b>${esc(h.team)}</b>`).join(', ')} to user-controlled and sim the CPU games.</li>
    <li>When the season is done, fill in the results below.</li></ol>
    <details style="margin-top:8px"><summary>Clubs in this competition (${S.teams.length})</summary><p class="small">${S.teams.map(esc).join(', ')}</p></details>
  </div>
  <div class="panel" style="margin-top:16px"><h3>Transfers to make in FC26 (${pend.filter(e => e.done).length}/${pend.length} done)</h3>${pend.length ? pend.map(txRow).join('') : '<p class="mute">None this window.</p>'}</div>
  ${hasTable() ? `<div class="panel" style="margin-top:16px"><h3>Final ${S.format === 'leagueko' ? 'group / league ' : ''}table</h3><p class="small mute">Enter points and press Sort, or move clubs with the arrows.${relegateCount() ? ` Bottom ${relegateCount()} go down.` : ''}</p>
    <div class="row" style="margin:8px 0"><button id="sortPts" class="sm">Sort by points</button></div>
    <table><thead><tr><th>Pos</th><th>Club</th><th class="r">Pts</th><th class="r">Move</th></tr></thead><tbody>
    ${R.order.map((t, i) => `<tr class="${isHuman(t) ? 'human' : ''}${relegateCount() && i >= R.order.length - relegateCount() ? ' releg' : ''}"><td>${i + 1}</td><td>${esc(t)}</td><td class="r"><input type="number" min="0" style="width:72px;text-align:right" data-pts="${esc(t)}" value="${R.pts[t] ?? ''}" inputmode="numeric"></td><td class="r"><button class="sm ghost" data-up="${i}" aria-label="Move ${esc(t)} up" ${i ? '' : 'disabled'}>▲</button><button class="sm ghost" data-dn="${i}" aria-label="Move ${esc(t)} down" ${i < R.order.length - 1 ? '' : 'disabled'}>▼</button></td></tr>`).join('')}
    </tbody></table></div>` : ''}
  ${hasKO() ? `<div class="panel" style="margin-top:16px"><h3>Knockout</h3><div class="row">
    <label class="grow">Winner<select id="koW"><option value="">Choose…</option>${S.teams.map(t => `<option${R.ko.winner === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label class="grow">Runner-up<select id="koR"><option value="">Choose…</option>${S.teams.map(t => `<option${R.ko.runner === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
    ${S.humans.map(h => `<div class="row" style="margin-top:10px"><label class="grow">${esc(h.team)} went out in<select data-stage="${esc(h.team)}">${STAGES.slice(2).map(s => `<option${R.ko.stage[h.team] === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>`).join('')}
    <p class="small mute">Winner and runner-up override the stage for those clubs.</p></div>` : ''}
  <div class="panel" style="margin-top:16px"><h3>Awards</h3><p class="small mute">Top 3 for each. Your players in the top 3 earn a bonus (${S.settings.award.map(money).join(' / ')}).</p>
    ${AWARDS.map(([k, label, unit]) => `<h3 style="font-size:19px;margin-top:14px">${label}</h3>${R.awards[k].map((a, i) => `<div class="row" style="margin-top:6px"><span class="pill">${i + 1}</span><label class="grow">Club<select data-at="${k}.${i}"><option value="">—</option>${S.teams.map(t => `<option${a.t === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label class="grow">Player<select data-ap="${k}.${i}"><option value="">—</option>${a.t ? squad(a.t).filter(p => k !== 'gg' || p.p === 'GK').map(p => `<option value="${p.id}"${a.pid === p.id ? ' selected' : ''}>${esc(p.n)} (${p.p})</option>`).join('') : ''}</select></label><label>${unit}<input type="number" min="0" style="width:80px" data-an="${k}.${i}" value="${a.n || ''}" inputmode="numeric"></label></div>`).join('')}`).join('')}
  </div>`;
  bindTxRows(renderSeason);
  app.querySelectorAll('[data-pts]').forEach(el => el.onchange = () => { R.pts[el.dataset.pts] = el.value === '' ? undefined : +el.value; save(); });
  if ($('#sortPts')) $('#sortPts').onclick = () => { R.order.sort((a, b) => (R.pts[b] ?? -1) - (R.pts[a] ?? -1)); save(); renderSeason(); };
  app.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; [R.order[i - 1], R.order[i]] = [R.order[i], R.order[i - 1]]; save(); renderSeason(); });
  app.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; [R.order[i + 1], R.order[i]] = [R.order[i], R.order[i + 1]]; save(); renderSeason(); });
  if ($('#koW')) { $('#koW').onchange = e => { R.ko.winner = e.target.value; save(); }; $('#koR').onchange = e => { R.ko.runner = e.target.value; save(); }; }
  app.querySelectorAll('[data-stage]').forEach(el => el.onchange = () => { R.ko.stage[el.dataset.stage] = el.value; save(); });
  const A = s => { const [k, i] = s.split('.'); return R.awards[k][+i]; };
  app.querySelectorAll('[data-at]').forEach(el => el.onchange = () => { const a = A(el.dataset.at); a.t = el.value; a.pid = ''; save(); renderSeason(); });
  app.querySelectorAll('[data-ap]').forEach(el => el.onchange = () => { A(el.dataset.ap).pid = el.value; save(); });
  app.querySelectorAll('[data-an]').forEach(el => el.onchange = () => { A(el.dataset.an).n = +el.value || 0; save(); });
  setNav({ back: () => go(7), next: () => go(9), label: 'See prize money' });
}

/* ---------- 9 Review ---------- */
function computePayouts() {
  const R = S.results, st = S.settings, out = {};
  S.teams.forEach(t => out[t] = { league: 0, ko: 0, award: 0, pos: null, stage: '' });
  if (hasTable()) {
    const N = R.order.length;
    R.order.forEach((t, i) => {
      const x = N > 1 ? (N - 1 - i) / (N - 1) : 1;
      out[t].pos = i + 1;
      out[t].league = roundM(+st.prizeBottom + (+st.prizeTop - +st.prizeBottom) * Math.pow(x, 1.4));
    });
  }
  if (hasKO()) {
    const share = { 'Winner': 0.6, 'Runner-up': 0.35, 'Semi-final': 0.2, 'Quarter-final': 0.1, 'Round of 16': 0.05, 'Earlier': 0 };
    const base = hasTable() ? +st.prizeTop : +st.prizeTop * 1.6;
    S.teams.forEach(t => {
      const s = R.ko.winner === t ? 'Winner' : R.ko.runner === t ? 'Runner-up' : isHuman(t) ? (R.ko.stage[t] || 'Earlier') : '';
      out[t].stage = s;
      out[t].ko = s ? roundM(base * share[s]) : 0;
    });
  }
  for (const [k] of AWARDS) R.awards[k].forEach((a, i) => { if (a.t && isHuman(a.t) && out[a.t]) out[a.t].award += +st.award[i] || 0; });
  return out;
}
function renderReview() {
  const st = S.settings, R = S.results || (S.results = defaultResults());
  const pay = computePayouts();
  const rel = hasTable() ? R.order.slice(R.order.length - relegateCount()) : [];
  S.promo = S.promo || {};
  const L = S.source === 'real' ? D.leagues[S.leagueKey] : null;
  const feeder = L && L.feeder ? D.leagues[L.feeder].teams.filter(t => !S.teams.includes(t)) : [];
  const rows = hasTable() ? R.order : [...S.teams].sort((a, b) => (pay[b].ko - pay[a].ko));
  app.innerHTML = `<h2>Season ${S.season} review</h2>
  <div class="clubs">${S.humans.map(h => { const p = pay[h.team]; const tot = p.league + p.ko + p.award; return `<div class="club"><div class="owner">${esc(h.name)}</div><div class="name">${esc(h.team)}</div><div class="num big">+${money(tot)}</div><div class="stats">${p.pos ? `<span>Finished ${p.pos}${['th', 'st', 'nd', 'rd'][(p.pos % 100 > 10 && p.pos % 100 < 14) ? 0 : p.pos % 10] || 'th'}</span>` : ''}${p.stage ? `<span>${p.stage}</span>` : ''}${p.award ? `<span>Award bonus ${money(p.award)}</span>` : ''}<span>New budget ${money((S.budgets[h.team] || 0) + tot)}</span></div></div>`; }).join('')}</div>
  <div class="panel" style="margin-top:16px"><div class="row"><label>${hasTable() ? 'Champion prize' : 'Prize pool'} (€m)<input type="number" id="pTop" value="${st.prizeTop}" style="width:110px" inputmode="decimal"></label>${hasTable() ? `<label>Last place prize (€m)<input type="number" id="pBot" value="${st.prizeBottom}" style="width:110px" inputmode="decimal"></label>` : ''}<label>Award bonus 1st / 2nd / 3rd<input id="aw" value="${st.award.join(' / ')}" style="width:150px"></label>${hasTable() ? `<label>Relegated<select id="relN">${[0, 1, 2, 3, 4].map(n => `<option${relegateCount() === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}</div></div>
  <div class="panel scroll" style="margin-top:16px"><table class="stack"><thead><tr>${hasTable() ? '<th>Pos</th>' : ''}<th>Club</th><th class="r">Prize</th><th class="r">Bonus</th><th class="r">Next budget</th></tr></thead><tbody>
  ${rows.map(t => { const p = pay[t]; return `<tr class="${isHuman(t) ? 'human' : ''}${rel.includes(t) ? ' releg' : ''}">${hasTable() ? `<td>${p.pos}</td>` : ''}<td>${esc(t)}${p.stage ? ` <span class="pill">${p.stage}</span>` : ''}${rel.includes(t) ? ' <span class="pill" style="color:var(--red)">relegated</span>' : ''}</td><td class="r money">${money(p.league + p.ko)}</td><td class="r">${p.award ? money(p.award) : ''}</td><td class="r">${money((S.budgets[t] || 0) + p.league + p.ko + p.award)}</td></tr>`; }).join('')}
  </tbody></table></div>
  ${rel.length ? `<div class="panel" style="margin-top:16px"><h3>Promotion</h3><p class="small mute">Pick who replaces each relegated club. ${feeder.length ? `Suggestions from the ${esc(D.leagues[L.feeder].name)}.` : 'Type any FC26 club name.'} Your own clubs can stay up if you'd rather.</p>
    ${rel.map(t => `<div class="row" style="margin-top:10px"><span class="grow"><b>${esc(t)}</b> ${isHuman(t) ? '<span class="pill h">yours</span>' : ''} →</span><input class="grow" list="feed" data-promo="${esc(t)}" value="${esc(S.promo[t] ?? (isHuman(t) ? t : ''))}" placeholder="Replacement club"></div>`).join('')}
    <datalist id="feed">${feeder.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>` : ''}
  ${S.history.length ? `<div class="panel" style="margin-top:16px"><h3>Honours</h3><table class="stack"><thead><tr><th>Season</th><th>Champion</th>${S.humans.map(h => `<th>${esc(h.name)}</th>`).join('')}</tr></thead><tbody>${S.history.map(x => `<tr><td>${x.season}</td><td>${esc(x.champion || '—')}</td>${S.humans.map((h, i) => `<td>${esc(x.humans[i]?.result || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`;
  const num = (id, k) => { const el = $(id); if (el) el.onchange = () => { st[k] = Math.max(0, +el.value || 0); save(); renderReview(); }; };
  num('#pTop', 'prizeTop'); num('#pBot', 'prizeBottom');
  $('#aw').onchange = e => { const v = e.target.value.split(/[\/,]/).map(x => +x.trim() || 0); st.award = [v[0] || 0, v[1] || 0, v[2] || 0]; save(); renderReview(); };
  if ($('#relN')) $('#relN').onchange = e => { st.relegate = +e.target.value; save(); renderReview(); };
  app.querySelectorAll('[data-promo]').forEach(el => el.onchange = () => { S.promo[el.dataset.promo] = el.value.trim(); save(); renderReview(); });
  const promoOk = rel.every(t => (S.promo[t] ?? (isHuman(t) ? t : '')).trim());
  setNav({ back: () => go(8), next: () => nextSeason(pay, rel), label: `Start season ${S.season + 1}`, disabled: !promoOk, hint: promoOk ? '' : 'Choose replacements for relegated clubs' });
}
function nextSeason(pay, rel) {
  const R = S.results;
  const champ = hasTable() ? R.order[0] : R.ko.winner;
  S.history.push({
    season: S.season, champion: champ,
    humans: S.humans.map(h => { const p = pay[h.team]; return { team: h.team, result: `${h.team}: ${p.pos ? p.pos + (p.pos === 1 ? 'st' : p.pos === 2 ? 'nd' : p.pos === 3 ? 'rd' : 'th') : ''}${p.stage ? ' ' + p.stage : ''}, +${money(p.league + p.ko + p.award)}` }; }),
    table: hasTable() ? [...R.order] : null, awards: JSON.parse(JSON.stringify(R.awards))
  });
  S.lastPrize = {};
  S.teams.forEach(t => { const p = pay[t]; const tot = p.league + p.ko + p.award; S.lastPrize[t] = tot; S.budgets[t] = roundM((S.budgets[t] || 0) + tot); });
  for (const t of rel) {
    const rep = (S.promo[t] ?? (isHuman(t) ? t : '')).trim();
    if (!rep || rep === t) continue;
    S.teams[S.teams.indexOf(t)] = rep;
    for (const p of Object.values(S.players)) if (p.t === t) delete S.players[p.id];
    S.loaded = S.loaded.filter(x => x !== t);
    delete S.budgets[t];
    S.humans.forEach(h => { if (h.team === t) h.team = rep; });
  }
  S.promo = {}; S.results = null; S.offers = null; S.season++;
  save(); toast(`Season ${S.season} is go`); go(4);
}

/* ---------- Settings ---------- */
$('#settingsBtn').onclick = openSettings;
$('#homeBtn').onclick = () => { closeModal(); S = null; mine = { h: 0, q: '', pos: '', min: '', ext: [] }; render(); };
function openSettings() {
  if (!S) {
    return openModal(`<h3>Squads &amp; settings</h3><p class="mute">Start or open a career first. Player data: ${esc(D.databaseLabel)}, from the community FC26 database at api.msmc.cc (men's players only, no Icons or Heroes).</p><div class="row" style="justify-content:space-between;margin-top:14px"><button id="clr" class="danger">Clear cached squads</button><button class="go" id="mx">Close</button></div>`, el => {
      el.querySelector('#mx').onclick = closeModal;
      el.querySelector('#clr').onclick = () => { clearCache(); toast('Cache cleared'); };
    });
  }
  const st = S.settings;
  const teamsKnown = [...new Set(Object.values(D.leagues).flatMap(l => l.teams).concat(S.teams))].sort();
  openModal(`<h3>Squads &amp; settings</h3>
  <div class="stack-gap" style="margin-top:12px">
    <label>Squad update you're using in FC26<input id="sl" value="${esc(st.squadLabel)}"></label>
    <p class="small mute" style="margin:0">Database ratings are from ${esc(D.databaseLabel)}. If your game has a newer squad file, note it here and add the moves below.</p>
    <div class="row">
      <label>Max CPU signings per club<select id="scm">${[0, 1, 2, 3].map(v => `<option${+st.cpuMax === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Offers per window, min<input id="omin" type="number" min="0" max="8" value="${st.offersMin}" style="width:80px"></label>
      <label>max<input id="omax" type="number" min="0" max="10" value="${st.offersMax}" style="width:80px"></label>
    </div>
    <div class="panel"><h3 style="font-size:19px">Real-life moves</h3><p class="small mute">Players who've moved since the FC26 database. Used when you pick “Updated current teams”, or press Apply now.</p>
      <div class="row"><label class="grow">Player<input id="mvN" placeholder="e.g. Florian Wirtz"></label><label class="grow">New club<input id="mvT" list="tk" placeholder="FC26 club name"></label><button id="mvAdd">Add</button></div>
      <datalist id="tk">${teamsKnown.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
      <div id="mvList">${S.realMoves.map((m, i) => `<div class="res"><span>${esc(m.name)} → ${esc(m.to)}</span><button class="sm ghost" data-mvdel="${i}">Remove</button></div>`).join('') || '<p class="small mute">None yet.</p>'}</div>
      ${S.realMoves.length && S.loaded.length ? '<button id="mvApply" class="sm" style="margin-top:8px">Apply now to this career</button>' : ''}
    </div>
    <div class="panel"><h3 style="font-size:19px">Transfer pool</h3><p class="small mute" id="poolStat">${esc(poolText())}</p><p class="small mute">Clubs outside your competition that CPU clubs and you can buy from. Add any FC26 club by its exact name.</p>
      <div class="row"><label class="grow">Add a club<input id="plN" placeholder="e.g. Olympiacos"></label><button id="plAdd">Add</button><button id="plRun">Load more now</button></div>
      <div>${(st.poolAdd || []).map((c, i) => `<div class="res"><span>${esc(c)}${LS.get(BAD_K, []).includes(c) ? ' <span class="red small">not found</span>' : ''}</span><button class="sm ghost" data-pldel="${i}">Remove</button></div>`).join('')}</div>
    </div>
    <div class="panel"><h3 style="font-size:19px">Custom players</h3><p class="small mute">Add a regen, a created player or anyone missing.</p>
      <div class="row"><label class="grow">Name<input id="cpN"></label><label>OVR<input id="cpO" type="number" min="40" max="99" value="70" style="width:80px"></label><label>Pos<select id="cpP">${Object.keys(GROUP).map(p => `<option>${p}</option>`).join('')}</select></label><label>Age<input id="cpA" type="number" min="15" max="45" value="21" style="width:80px"></label><label class="grow">Club<select id="cpT">${S.teams.map(t => `<option>${esc(t)}</option>`).join('')}</select></label><button id="cpAdd">Add</button></div>
      <div>${S.customPlayers.map((c, i) => `<div class="res"><span>${esc(c.n)}, ${c.p}, ${c.o} OVR, age ${c.a}, ${esc(S.players[c.id]?.t || c.t)}</span><button class="sm ghost" data-cpdel="${i}">Remove</button></div>`).join('')}</div>
    </div>
    <div class="row" style="justify-content:space-between"><div class="row"><button id="exp">Export save</button><button id="clr" class="danger">Clear cached squads</button></div><button class="go" id="mx">Close</button></div>
  </div>`, el => {
    const q = s => el.querySelector(s);
    q('#mx').onclick = () => { closeModal(); render(); };
    q('#sl').onchange = e => { st.squadLabel = e.target.value; save(); };
    q('#scm').onchange = e => { st.cpuMax = +e.target.value; save(); };
    q('#omin').onchange = e => { st.offersMin = Math.max(0, +e.target.value || 0); save(); };
    q('#omax').onchange = e => { st.offersMax = Math.max(st.offersMin, +e.target.value || 0); save(); };
    q('#mvAdd').onclick = () => { const n = q('#mvN').value.trim(), t = q('#mvT').value.trim(); if (!n || !t) return toast('Add a player and a club'); S.realMoves.push({ name: n, to: t }); save(); openSettings(); };
    el.querySelectorAll('[data-mvdel]').forEach(b => b.onclick = () => { S.realMoves.splice(+b.dataset.mvdel, 1); save(); openSettings(); });
    if (q('#mvApply')) q('#mvApply').onclick = () => { const r = applyMoves(); save(); toast(r.length + ' moves processed'); openSettings(); };
    q('#cpAdd').onclick = () => {
      const n = q('#cpN').value.trim(); if (!n) return toast('Give him a name');
      const c = { id: 'c' + Date.now(), n, o: Math.min(99, Math.max(40, +q('#cpO').value || 70)), p: q('#cpP').value, a: +q('#cpA').value || 21, nat: '', t: q('#cpT').value, custom: true };
      S.customPlayers.push(c); S.players[c.id] = { ...c }; save(); openSettings();
    };
    el.querySelectorAll('[data-cpdel]').forEach(b => b.onclick = () => { const c = S.customPlayers.splice(+b.dataset.cpdel, 1)[0]; delete S.players[c.id]; save(); openSettings(); });
    q('#plAdd').onclick = () => { const n = q('#plN').value.trim(); if (!n) return; st.poolAdd = [...new Set([...(st.poolAdd || []), n])]; LS.set(BAD_K, LS.get(BAD_K, []).filter(x => x !== n)); save(); runPool(); openSettings(); };
    q('#plRun').onclick = () => { pool.pausedUntil = 0; runPool(); toast('Loading more clubs'); };
    el.querySelectorAll('[data-pldel]').forEach(b => b.onclick = () => { st.poolAdd.splice(+b.dataset.pldel, 1); save(); openSettings(); });
    q('#exp').onclick = () => exportSave(S);
    q('#clr').onclick = () => { clearCache(); toast('Cached squads cleared'); };
  });
}
function clearCache() { try { Object.keys(localStorage).filter(k => k.startsWith(CACHE_V) || k.startsWith(CACHE_N) || k === BAD_K || k === BADN_K).forEach(k => localStorage.removeItem(k)); } catch (e) {} }

/* ---------- boot ---------- */
render();
})();

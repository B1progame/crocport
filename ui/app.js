/* Crocport UI — vanilla JS, no framework, no build step. */
(() => {
'use strict';
const T = window.__TAURI__;
const invoke = T ? T.core.invoke : window.__MOCK__.invoke;
const listen = T ? T.event.listen : window.__MOCK__.listen;
const HASH = T ? {} : (window.__MOCK__.hash || {});
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ───────── drawn icon set ───────── */
const IC = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  send: 'M7 17L17 7M8 7h9v9',
  receive: 'M17 7L7 17M16 17H7V8',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.3 3-5 7-5s7 1.7 7 5M17 4.5a3.5 3.5 0 0 1 0 6.6M19 15c2 .7 3 2.2 3 5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 7m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 17m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  terminal: 'M4 17l6-5-6-5M12 19h8',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  refresh: 'M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  plus: 'M12 5v14M5 12h14',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  alert: 'M12 8v5M12 17h.01M10.3 4l-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0z',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2.5 1.5-2.5H18a3 3 0 0 0 3-3C21 7 17 3 12 3zM7.5 11h.01M10 7.5h.01M14 7.5h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  pen: 'M4 20h4L19 9l-4-4L4 16z',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  paste: 'M9 4h6v3H9zM7 6H5v15h14V6h-2',
  cpu: 'M8 8h8v8H8zM4 9h2M4 15h2M18 9h2M18 15h2M9 4v2M15 4v2M9 18v2M15 18v2',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24"><path d="${IC[n] || ''}"/></svg>`;

/* ───────── look & feel ───────── */
const THEMES = [
  ['obsidian', 'Obsidian', 'Solid, deep black'],
  ['graphite', 'Graphite', 'Solid, soft grey'],
  ['paper', 'Paper', 'Solid, bright'],
  ['acrylic', 'Acrylic', 'See-through desktop'],
  ['aurora', 'Aurora', 'Glass over glow']
];
if (localStorage.getItem('cp-gator')) THEMES.push(['gator', 'Gator', 'Secret swamp neon']);
const ACCENTS = ['#36e2a8', '#4aa8ff', '#8f7bff', '#ff7cc5', '#ffb454', '#ff6b6b', '#b6f26b', '#e8e8ee'];
const AV = { lagoon: ['#36e2a8', '#2a7fff'], ember: ['#ffb454', '#ff4a6e'], orchid: ['#c58bff', '#5b6bff'], meadow: ['#b6f26b', '#27c07a'], sky: ['#5ad1ff', '#4a7bff'], rose: ['#ff8fb3', '#c85cff'] };
const AVK = Object.keys(AV);

const S = {
  snap: null, page: 'home', live: {}, speeds: {}, sendFiles: [], sendInfo: [], pack: null,
  sendId: null, recvId: null, filter: 'all', code: '', recvDest: '', recvOver: false,
  croc: null, crocUpd: null, appUpd: null, logs: [], selftest: null, busy: {}, toastedDone: new Set()
};
const P = () => S.snap.profiles.find(p => p.id === S.snap.active) || S.snap.profiles[0];
const SET = () => S.snap.settings;

function inkFor(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return l > 0.58 ? '#06120d' : '#ffffff';
}
let lastEffect = '';
function applyLook() {
  const p = P();
  document.documentElement.dataset.theme = p.theme;
  const st = document.documentElement.style;
  st.setProperty('--accent', p.accent);
  st.setProperty('--accent-ink', inkFor(p.accent));
  document.documentElement.classList.toggle('no-motion', !!SET().reduce_motion);
  const eff = p.theme === 'acrylic' ? 'acrylic' : 'none';
  if (eff !== lastEffect) { lastEffect = eff; invoke('set_window_effect', { effect: eff }).catch(() => {}); }
}

/* ───────── formatting ───────── */
const fmtB = (n) => { n = +n || 0; if (n < 1024) return n + ' B'; const u = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < 3); return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + ' ' + u[i]; };
const fmtSpd = (n) => n > 0 ? fmtB(n) + '/s' : '—';
const fmtEta = (s) => s == null ? '—' : s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's' : Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm';
function ago(ts) {
  const d = Date.now() - ts; if (d < 45e3) return 'just now'; if (d < 36e5) return Math.round(d / 6e4) + ' min ago';
  if (d < 864e5) return Math.round(d / 36e5) + ' h ago'; const days = Math.round(d / 864e5); return days === 1 ? 'yesterday' : days + ' d ago';
}
const fmtDate = (ts) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const hour = () => new Date().getHours();
const greeting = () => hour() < 5 ? 'Still up' : hour() < 12 ? 'Good morning' : hour() < 18 ? 'Good afternoon' : 'Good evening';
const fp = (id) => (id || '').slice(0, 8).toUpperCase().replace(/(.{4})/, '$1-');
const baseName = (p) => String(p).split(/[\\/]/).filter(Boolean).pop() || p;

function avatar(p, cls = 's40') {
  if (p.avatar) return `<div class="av ${cls}" style="background-image:url('${esc(p.avatar)}')"></div>`;
  const [a, b] = AV[p.color] || AV.lagoon;
  return `<div class="av ${cls}" style="background:linear-gradient(135deg,${a},${b})">${esc((p.name || '?').trim().charAt(0).toUpperCase())}</div>`;
}
function contactAv(c) {
  let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return avatar({ name: c.name, color: AVK[h % AVK.length] }, 's40');
}

/* ───────── view pieces ───────── */
const NAV = [
  ['home', 'Home', 'home'], ['send', 'Send', 'send'], ['receive', 'Receive', 'receive'],
  ['_', 'Library'], ['activity', 'Activity', 'activity'], ['people', 'People', 'people'],
  ['_', 'App'], ['profile', 'Profile', 'user'], ['settings', 'Settings', 'settings'], ['developer', 'Developer', 'terminal']
];
let pillY = null;
function movePill() {
  const side = $('#side'), on = $('.nav.on', side); let pill = $('.nav-pill', side);
  if (!pill) { pill = document.createElement('div'); pill.className = 'nav-pill'; side.prepend(pill); }
  if (!on) { pill.style.opacity = 0; return; }
  const y = on.offsetTop;
  pill.style.opacity = 1; pill.style.height = on.offsetHeight + 'px';
  pill.style.transition = 'none'; pill.style.transform = `translateY(${pillY ?? y}px)`;
  void pill.offsetHeight;
  pill.style.transition = ''; pill.style.transform = `translateY(${y}px)`;
  pillY = y;
}
/* drag the selector pill across the sidebar; it springs to the nearest item on release */
function initPillDrag() {
  const side = $('#side'); let d = null;
  side.addEventListener('pointerdown', (e) => {
    const pill = e.target.closest('.nav-pill'); if (!pill) return;
    const navs = $$('.nav', side); if (!navs.length) return;
    d = { pill, navs, y0: e.clientY, base: pillY, tops: navs.map(n => n.offsetTop), hover: navs.findIndex(n => n.classList.contains('on')), y: pillY };
    pill.setPointerCapture(e.pointerId); pill.style.transition = 'none'; pill.classList.add('drag');
  });
  side.addEventListener('pointermove', (e) => {
    if (!d) return;
    d.y = Math.min(d.tops[d.tops.length - 1], Math.max(d.tops[0], d.base + e.clientY - d.y0));
    d.pill.style.transform = `translateY(${d.y}px)`;
    let best = 0, bd = 1e9; d.tops.forEach((t, i) => { const k = Math.abs(t - d.y); if (k < bd) { bd = k; best = i; } });
    if (best !== d.hover) { d.hover = best; }
    d.navs.forEach((n, i) => n.classList.toggle('hot', i === d.hover && !n.classList.contains('on')));
  });
  const end = () => {
    if (!d) return; const s = d; d = null;
    s.pill.classList.remove('drag'); s.navs.forEach(n => n.classList.remove('hot'));
    pillY = s.y; const target = s.navs[s.hover];
    if (target && !target.classList.contains('on')) go(target.dataset.id); else movePill();
  };
  side.addEventListener('pointerup', end); side.addEventListener('pointercancel', end);
}
function renderSide() {
  const p = P(), live = Object.keys(S.live).length;
  $('#side').innerHTML = NAV.map(n => n[0] === '_'
    ? `<div class="nav-sec">${n[1]}</div>`
    : `<button class="nav ${S.page === n[0] ? 'on' : ''}" data-act="nav" data-id="${n[0]}">${ic(n[2])}<span>${n[1]}</span>${n[0] === 'activity' && live ? `<span class="badge">${live}</span>` : ''}</button>`).join('')
    + `<div class="grow"></div>`
    + (S.appUpd && S.appUpd.available ? `<button class="upd-pill" data-act="nav" data-id="settings">${ic('sparkle', 'sm')}<span>Crocport ${esc(S.appUpd.latest)} is ready</span></button>` : '')
    + `<button class="me" data-act="nav" data-id="profile">${avatar(p, 's32')}<div style="min-width:0"><div class="nm">${esc(p.name)}</div><div class="sub">@${esc(p.handle)} · ${S.snap.profiles.length} profile${S.snap.profiles.length > 1 ? 's' : ''}</div></div></button>`;
  movePill();
}

function stepsFor(t) {
  const send = t.direction === 'send';
  const labels = send ? ['Prepare', 'Waiting', 'Sending', 'Done'] : ['Connect', 'Receiving', t.packed ? 'Unpack' : 'Verify', 'Done'];
  let i = 0;
  if (t.status === 'completed') i = 4;
  else if (send) i = t.phase === 'packing' || t.phase === 'preparing' ? 0 : t.phase === 'waiting' ? 1 : 2;
  else i = t.phase === 'connecting' ? 0 : t.phase === 'unpacking' ? 2 : 1;
  return labels.map((l, k) => {
    const cls = k < i ? 'done' : k === i ? 'on' : '';
    return (k ? `<div class="step-line ${k <= i ? 'done' : ''}"></div>` : '') + `<div class="step ${cls}"><div class="d">${k < i ? ic('check', 'sm') : k + 1}</div>${l}</div>`;
  }).join('');
}
function sparkSvg(id) {
  const a = (S.speeds[id] || []).slice(-48);
  if (a.length < 2) return `<svg class="spark" viewBox="0 0 200 54" preserveAspectRatio="none"><path class="line" d="M0 50H200" opacity=".25"/></svg>`;
  const mx = Math.max(...a, 1), step = 200 / (a.length - 1);
  const pts = a.map((v, i) => [i * step, 48 - (v / mx) * 42]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 200 54" preserveAspectRatio="none"><path class="area" d="${d}L200 54L0 54Z"/><path class="line" d="${d}"/></svg>`;
}
function barState(t) {
  if (t.status === 'completed') return 'done'; if (t.status === 'failed') return 'fail'; if (t.status === 'canceled') return 'idle';
  if (t.phase === 'waiting' || t.phase === 'connecting' || t.phase === 'preparing') return 'wait';
  return '';
}
function phaseText(t) {
  if (t.status === 'completed') return t.direction === 'send' ? 'Delivered' : 'Saved';
  if (t.status === 'failed') return 'Failed'; if (t.status === 'canceled') return 'Canceled';
  return { preparing: 'Preparing', packing: 'Packing files', waiting: 'Waiting for the other side', connecting: 'Connecting', transferring: t.direction === 'send' ? 'Sending' : 'Receiving', unpacking: 'Unpacking' }[t.phase] || 'Working';
}
function codeBlock(code) {
  if (!code) return '';
  const [base, ...tags] = code.split('~');
  return `<div class="codebox">${base.split('-').map(s => `<span class="seg-chip">${esc(s)}</span>`).join('')}${tags.map(x => `<span class="tag">${x === 'z' ? 'packed' : '@' + esc(x)}</span>`).join('')}
    <button class="btn ico" data-act="copy" data-v="${esc(code)}" title="Copy code">${ic('copy')}</button></div>`;
}
function liveCard(t, opts = {}) {
  const st = barState(t), active = ['preparing', 'waiting', 'running'].includes(t.status);
  const done = t.status === 'completed';
  return `<div class="card live" data-live="${t.id}">
    <div class="card-head"><div class="row" style="min-width:0">
      <div class="dir-ic ${t.direction}">${ic(t.direction === 'send' ? 'send' : 'receive')}</div>
      <div style="min-width:0"><h3 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.name)}</h3><div class="sub" data-f="phase">${phaseText(t)}${t.packed ? ' · packed archive' : ''}</div></div></div>
      <div class="row">${done ? `<div class="success-burst"><svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="25"/><path d="M17 29l8 8 15-17"/></svg></div>` : ''}${active ? `<button class="btn sm danger" data-act="cancel" data-id="${t.id}">${ic('x', 'sm')}Cancel</button>` : ''}${done && t.direction === 'receive' && t.dest ? `<button class="btn sm" data-act="open" data-v="${esc(t.dest)}">${ic('folder', 'sm')}Open folder</button>` : ''}</div></div>
    ${opts.code !== false && t.direction === 'send' && t.code && active ? `<div style="margin:2px 0 18px">${codeBlock(t.code)}<div class="sub" style="margin-top:9px">Share this code with the receiver. It works once and only while this window is open.</div></div>` : ''}
    <div class="steps" style="margin-bottom:16px">${stepsFor(t)}</div>
    <div class="bar big ${st}" data-f="bar"><div class="fill" style="width:${Math.max(t.percent || 0, st === 'wait' ? 0 : 1.5)}%"></div></div>
    <div class="row" style="margin-top:12px;gap:26px;flex-wrap:wrap">
      <div><div class="up">Progress</div><b data-f="pct" style="font:650 18px var(--display)">${Math.round(t.percent || 0)}%</b></div>
      <div><div class="up">Speed</div><b data-f="speed" style="font:650 18px var(--display)">${fmtSpd(t.speed_bps)}</b></div>
      <div><div class="up">Time left</div><b data-f="eta" style="font:650 18px var(--display)">${fmtEta(t.eta_secs)}</b></div>
      <div><div class="up">Size</div><b data-f="bytes" style="font:650 18px var(--display)">${t.bytes_total ? fmtB(t.bytes_done) + ' / ' + fmtB(t.bytes_total) : '—'}</b></div></div>
    ${t.status === 'failed' ? `<div class="chip bad" style="margin-top:12px;height:auto;padding:6px 10px;white-space:normal">${ic('alert', 'sm')}${esc(t.error)}</div>` : ''}
    <div data-f="spark" style="margin-top:12px">${sparkSvg(t.id)}</div></div>`;
}
function paintLive(t) {
  $$(`[data-live="${t.id}"]`).forEach(el => {
    const set = (k, v) => { const n = $(`[data-f="${k}"]`, el); if (n && n.textContent !== v) n.textContent = v; };
    const bar = $('[data-f="bar"]', el); if (bar) { bar.className = 'bar big ' + barState(t); $('.fill', bar).style.width = Math.max(t.percent || 0, 1.5) + '%'; }
    set('pct', Math.round(t.percent || 0) + '%'); set('speed', fmtSpd(t.speed_bps)); set('eta', fmtEta(t.eta_secs));
    set('bytes', t.bytes_total ? fmtB(t.bytes_done) + ' / ' + fmtB(t.bytes_total) : '—');
    const sp = $('[data-f="spark"]', el); if (sp) sp.innerHTML = sparkSvg(t.id);
  });
  $$(`[data-ring="${t.id}"]`).forEach(el => { $('.val', el).style.strokeDashoffset = 346 * (1 - (t.percent || 0) / 100); $('b', el).textContent = Math.round(t.percent || 0) + '%'; });
}

const statusChip = (t) => ({ completed: '<span class="chip ok"><i></i>Done</span>', failed: '<span class="chip bad"><i></i>Failed</span>', canceled: '<span class="chip"><i></i>Canceled</span>' }[t.status] || `<span class="chip run"><i></i>${phaseText(t)}</span>`);
function histItem(t, live) {
  const who = t.direction === 'receive' ? (t.peer ? ` from @${esc(t.peer)}` : '') : '';
  const sub = [t.direction === 'send' ? 'Sent' : 'Received' + who, t.bytes_total ? fmtB(t.bytes_total) : null, ago(t.created)].filter(Boolean).join(' · ');
  return `<div class="item"><div class="dir-ic ${t.direction}">${ic(t.direction === 'send' ? 'send' : 'receive')}</div>
    <div class="mid"><div class="t">${esc(t.name)} ${t.packed ? '<span class="tag">packed</span>' : ''}</div>
      ${live ? `<div class="bar" style="margin-top:7px" data-live="${t.id}"><div class="fill" style="width:${t.percent || 0}%"></div></div>` : `<div class="s">${t.status === 'failed' ? esc(t.error || 'Failed') : sub}</div>`}</div>
    ${statusChip(t)}
    <div class="acts">${t.status === 'completed' && t.direction === 'receive' && t.dest ? `<button class="btn ghost sm ico" data-act="open" data-v="${esc(t.dest)}" title="Open folder">${ic('folder', 'sm')}</button>` : ''}
      ${t.direction === 'send' && t.paths && t.paths.length && !live && t.status !== 'completed' ? `<button class="btn ghost sm ico" data-act="retry" data-id="${t.id}" title="Send again">${ic('refresh', 'sm')}</button>` : ''}
      ${!live ? `<button class="btn ghost sm ico" data-act="rmhist" data-id="${t.id}" title="Remove">${ic('trash', 'sm')}</button>` : ''}</div></div>`;
}

/* ───────── pages ───────── */
const myHistory = () => S.snap.history.filter(h => h.profile_id === S.snap.active);
const dropzone = (big) => `<div class="dz" data-act="pick-files"><svg class="mark" viewBox="0 0 256 256"><rect width="256" height="256" rx="58" fill="url(#sgrad)"/><path d="M166.1 93.5A56 56 0 1 0 166.1 162.5" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/><circle cx="190" cy="128" r="12" fill="#fff"/></svg>
  <h4>Drop files or folders to send</h4><p>${big ? 'Anything, any size. Folders are packed automatically for speed.' : 'Drag them anywhere in the window'}</p>
  <div class="row"><button class="btn pri" data-act="pick-files">${ic('file', 'sm')}Choose files</button><button class="btn" data-act="pick-folder">${ic('folder', 'sm')}Choose folder</button></div></div>`;

function pageHome() {
  const hist = myHistory(), done = hist.filter(h => h.status === 'completed');
  const sent = done.filter(h => h.direction === 'send'), recv = done.filter(h => h.direction === 'receive');
  const sum = (a) => a.reduce((x, h) => x + (h.bytes_total || 0), 0);
  const live = Object.values(S.live)[0];
  const best = done.reduce((m, h) => Math.max(m, h.speed_bps || 0), 0);
  const c = S.croc;
  return `<div class="page"><div class="head"><div><h1>${greeting()}, ${esc(P().name)}</h1><p>Send anything to anyone. End-to-end encrypted, no accounts.</p></div>
    <div class="tools"><button class="btn" data-act="nav" data-id="receive">${ic('receive', 'sm')}Receive</button><button class="btn pri" data-act="nav" data-id="send">${ic('send', 'sm')}New transfer</button></div></div>
  <div class="grid">
    <div class="card c7"><div class="card-head"><div><h3>${ic('send')}Send</h3><div class="sub">Pick or drop something. You get a short code.</div></div></div>${dropzone(false)}</div>
    <div class="card c5"><div class="card-head"><div><h3>${ic('receive')}Receive</h3><div class="sub">Got a code? Paste it here.</div></div></div>
      <div class="col" style="gap:14px"><input class="input code" data-bind="code" placeholder="4821-river-amber-falcon" value="${esc(S.code)}" spellcheck="false" autocomplete="off">
      <div class="row"><div class="muted" style="font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(P().download_folder)}">${ic('folder', 'sm')} Saves to ${esc(P().download_folder)}</div><div class="sp"></div><button class="btn pri" data-act="receive-go" ${S.code.trim().length < 6 ? 'disabled' : ''}>Receive${ic('receive', 'sm')}</button></div></div>
      <div style="margin-top:22px" class="col"><div class="up">Tip</div><div class="muted">Both people need Crocport or the <span class="mono">croc</span> command line. Codes are single-use.</div></div></div>
    <div class="card c4"><div class="card-head"><h3>${ic('bolt')}Live</h3>${live ? `<span class="chip run"><i></i>${live.direction === 'send' ? 'Sending' : 'Receiving'}</span>` : '<span class="chip">Idle</span>'}</div>
      <div class="row" style="gap:18px"><div class="ring" ${live ? `data-ring="${live.id}"` : ''}><svg viewBox="0 0 120 120"><circle class="trk" cx="60" cy="60" r="55" fill="none" stroke-width="9"/><circle class="val" cx="60" cy="60" r="55" fill="none" stroke-width="9" stroke-dasharray="346" stroke-dashoffset="${346 * (1 - (live ? (live.percent || 0) : 0) / 100)}"/></svg><div class="mid"><b>${live ? Math.round(live.percent || 0) + '%' : '—'}</b><span>${live ? fmtSpd(live.speed_bps) : 'ready'}</span></div></div>
      <div class="col" style="gap:4px;min-width:0"><div class="up">Best speed</div><b style="font:650 18px var(--display)">${best ? fmtSpd(best) : '—'}</b><div class="sub" style="margin:0">${done.length} finished transfer${done.length === 1 ? '' : 's'}</div></div></div></div>
    <div class="card c4 stat"><div class="row"><div class="tile-ic">${ic('upload')}</div><span class="up">Sent</span></div><b data-bytes="${sum(sent)}">${fmtB(sum(sent))}</b><small>${sent.length} transfer${sent.length === 1 ? '' : 's'}</small></div>
    <div class="card c4 stat"><div class="row"><div class="tile-ic">${ic('download')}</div><span class="up">Received</span></div><b data-bytes="${sum(recv)}">${fmtB(sum(recv))}</b><small>${recv.length} transfer${recv.length === 1 ? '' : 's'}</small></div>
    <div class="card c8"><div class="card-head"><h3>${ic('activity')}Recent activity</h3><button class="btn ghost sm" data-act="nav" data-id="activity">View all</button></div>
      <div class="list">${Object.values(S.live).map(t => histItem(t, true)).join('')}${hist.slice(0, 5).map(t => histItem(t)).join('') || `<div class="empty">${ic('activity')}Nothing yet. Your transfers show up here.</div>`}</div></div>
    <div class="card c4"><div class="card-head"><h3>${ic('cpu')}Engine</h3>${c ? (c.found ? '<span class="chip ok"><i></i>Ready</span>' : '<span class="chip warn"><i></i>Missing</span>') : ''}</div>
      <div class="col"><div class="row"><span class="muted">croc</span><div class="sp"></div><b class="mono">${c && c.version ? esc(c.version) : '—'}</b></div>
      <div class="row"><span class="muted">Relay</span><div class="sp"></div><b>${SET().relay_mode === 'custom' ? 'Custom' : 'Public'}</b></div>
      <div class="row"><span class="muted">Profile</span><div class="sp"></div><b>@${esc(P().handle)}</b></div>
      ${S.crocUpd && S.crocUpd.available ? `<button class="btn pri sm" data-act="croc-install" style="margin-top:4px">${ic('download', 'sm')}Update to ${esc(S.crocUpd.latest)}</button>` : ''}</div></div>
  </div></div>`;
}

function filesSummary() {
  const f = S.sendInfo, bytes = f.reduce((a, x) => a + x.bytes, 0), n = f.reduce((a, x) => a + x.files, 0);
  const pm = S.pack || SET().pack_mode;
  const will = pm === 'always' || (pm === 'auto' && (n >= 40 || f.some(x => x.is_dir) || f.length > 1));
  return { bytes, n, will };
}
function pageSend() {
  const t = S.sendId && (S.live[S.sendId] || S.snap.history.find(h => h.id === S.sendId));
  let body;
  if (t) {
    body = liveCard(t) + (t.status !== 'preparing' && !['waiting', 'running'].includes(t.status) ? `<div class="row" style="margin-top:14px"><button class="btn pri" data-act="send-reset">${ic('plus', 'sm')}Send something else</button></div>` : '');
  } else if (S.sendFiles.length) {
    const s = filesSummary(), pm = S.pack || SET().pack_mode;
    body = `<div class="grid"><div class="card c7"><div class="card-head"><div><h3>${ic('file')}Ready to send</h3><div class="sub">${S.sendInfo.length} item${S.sendInfo.length > 1 ? 's' : ''} · ${s.n} file${s.n === 1 ? '' : 's'} · ${fmtB(s.bytes)}</div></div>
        <div class="row"><button class="btn sm" data-act="pick-files">${ic('plus', 'sm')}Add</button><button class="btn sm ghost" data-act="send-reset">Clear</button></div></div>
      <div class="files">${S.sendInfo.map((f, i) => `<div class="file"><div class="tile-ic" style="width:32px;height:32px;border-radius:9px">${ic(f.is_dir ? 'folder' : 'file', 'sm')}</div><div style="min-width:0;flex:1"><div class="nm">${esc(f.name)}</div><div class="meta">${f.is_dir ? f.files + ' files · ' : ''}${fmtB(f.bytes)}</div></div><button class="btn ghost sm ico x" data-act="rmfile" data-id="${i}">${ic('x', 'sm')}</button></div>`).join('')}</div></div>
      <div class="card c5"><h3>${ic('box')}Packing</h3><div class="sub">Many small files are slow. Packing sends them as one fast stream.</div>
        <div class="seg" style="margin:14px 0">${[['auto', 'Auto'], ['always', 'Always'], ['never', 'Off']].map(([k, l]) => `<button class="${pm === k ? 'on' : ''}" data-act="pack" data-id="${k}">${l}</button>`).join('')}</div>
        <div class="chip ${s.will ? 'run' : ''}">${s.will ? 'Will be packed into one archive' : 'Sent as is'}</div>
        <div style="margin-top:22px"><button class="btn pri lg" style="width:100%" data-act="send-go">${ic('send')}Create code &amp; send</button></div>
        <div class="sub" style="margin-top:12px;text-align:center">Sending as @${esc(P().handle)}</div></div></div>`;
  } else body = `<div class="card">${dropzone(true)}</div>`;
  return `<div class="page"><div class="head"><div><h1>Send</h1><p>Files travel directly between you and the receiver, encrypted end to end.</p></div></div>${body}</div>`;
}

function pageReceive() {
  const t = S.recvId && (S.live[S.recvId] || S.snap.history.find(h => h.id === S.recvId));
  const info = (() => { const [b, ...tags] = S.code.trim().split('~'); return { packed: tags.includes('z'), peer: tags.find(x => x && x !== 'z') || '' }; })();
  const dest = S.recvDest || P().download_folder;
  return `<div class="page"><div class="head"><div><h1>Receive</h1><p>Enter the code the sender gave you.</p></div></div>
  <div class="grid"><div class="card c12"><div class="col" style="gap:16px"><label class="f">Transfer code<div class="field-row"><input class="input code" data-bind="code" placeholder="4821-river-amber-falcon" value="${esc(S.code)}" spellcheck="false" autocomplete="off"><button class="btn lg" data-act="paste">${ic('paste', 'sm')}Paste</button></div></label>
    <div class="row" style="flex-wrap:wrap">${info.packed ? '<span class="chip run">Packed archive, unpacked automatically</span>' : ''}${info.peer ? `<span class="chip">From @${esc(info.peer)}</span>` : ''}</div>
    <div class="set" style="border:0;padding:0"><div class="l"><b>Save to</b><span class="mono" title="${esc(dest)}">${esc(dest)}</span></div><div class="ctl"><button class="btn sm" data-act="pick-dest">${ic('folder', 'sm')}Change</button></div></div>
    <div class="set" style="padding:12px 0 0"><div class="l"><b>Overwrite existing files</b><span>Otherwise duplicates get a number.</span></div><div class="ctl"><button class="switch ${S.recvOver ? 'on' : ''}" data-act="over"></button></div></div>
    <div><button class="btn pri lg" data-act="receive-go" ${S.code.trim().length < 6 ? 'disabled' : ''}>${ic('receive')}Receive files</button></div></div></div>
  ${t ? `<div class="c12">${liveCard(t, { code: false })}</div>` : ''}</div></div>`;
}

function pageActivity() {
  const f = S.filter, all = myHistory();
  const rows = all.filter(h => f === 'all' || (f === 'send' && h.direction === 'send') || (f === 'receive' && h.direction === 'receive') || (f === 'failed' && h.status === 'failed'));
  const tabs = [['all', 'All'], ['send', 'Sent'], ['receive', 'Received'], ['failed', 'Failed']];
  return `<div class="page"><div class="head"><div><h1>Activity</h1><p>Everything you sent and received as ${esc(P().name)}.</p></div><div class="tools">${all.length ? `<button class="btn" data-act="clear-hist">${ic('trash', 'sm')}Clear history</button>` : ''}</div></div>
  <div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${f === k ? 'on' : ''}" data-act="filter" data-id="${k}">${l}</button>`).join('')}</div>
  <div class="card"><div class="list">${Object.values(S.live).map(t => histItem(t, true)).join('')}${rows.map(t => histItem(t)).join('') || `<div class="empty">${ic('clock')}<b>No transfers here yet</b><span>Start one from Send or Receive.</span></div>`}</div></div></div>`;
}

function pagePeople() {
  const cs = P().contacts || [];
  return `<div class="page"><div class="head"><div><h1>People</h1><p>Remembered from your transfers. Saved only on this PC.</p></div><div class="tools"><button class="btn pri" data-act="add-contact">${ic('plus', 'sm')}Add person</button></div></div>
  <div class="card" style="margin-bottom:16px;display:flex;gap:12px;align-items:center"><div class="tile-ic">${ic('info')}</div><div class="muted">People are labels, not verified identities. A name comes from the sender's profile handle inside the code. Mark someone <b>trusted</b> to recognise them quickly.</div></div>
  ${cs.length ? `<div class="grid">${cs.map(c => `<div class="card c4"><div class="row">${contactAv(c)}<div style="min-width:0"><div style="font-weight:600;font-size:14px">${esc(c.name)}</div><div class="sub" style="margin:0">@${esc(c.id)}</div></div><div class="sp"></div>${c.trusted ? `<span class="chip ok" title="Trusted">${ic('shield', 'sm')}Trusted</span>` : ''}</div>
      ${c.note ? `<div class="muted" style="margin-top:12px">${esc(c.note)}</div>` : ''}
      <div class="row" style="margin-top:14px"><span class="faint">${c.transfers} transfer${c.transfers === 1 ? '' : 's'}${c.last_seen ? ' · ' + ago(c.last_seen) : ''}</span><div class="sp"></div>
      <button class="btn ghost sm ico" data-act="trust" data-id="${esc(c.id)}" title="Toggle trusted">${ic('shield', 'sm')}</button><button class="btn ghost sm ico" data-act="edit-contact" data-id="${esc(c.id)}" title="Edit">${ic('pen', 'sm')}</button><button class="btn ghost sm ico" data-act="del-contact" data-id="${esc(c.id)}" title="Remove">${ic('trash', 'sm')}</button></div></div>`).join('')}</div>`
    : `<div class="card"><div class="empty">${ic('people')}<b>No one yet</b><span>People appear after you receive from someone using Crocport.</span></div></div>`}</div>`;
}

function pageProfile() {
  const p = P(), hist = myHistory(), done = hist.filter(h => h.status === 'completed');
  return `<div class="page"><div class="head"><div><h1>Profile</h1><p>Each profile keeps its own look, folder, people and history.</p></div><div class="tools"><button class="btn" data-act="import-old">${ic('download', 'sm')}Import from CrocDrop</button><button class="btn pri" data-act="new-profile">${ic('plus', 'sm')}New profile</button></div></div>
  <div class="grid"><div class="card c5"><div class="col" style="align-items:center;text-align:center;gap:6px;padding:6px 0 4px">${avatar(p, 's84')}<div style="font:650 20px var(--display);margin-top:8px">${esc(p.name)}</div><div class="muted">@${esc(p.handle)}</div>
      <div class="row" style="margin-top:10px"><span class="chip"><i></i>Device ${fp(p.device_id)}</span><span class="chip">Since ${fmtDate(p.created)}</span></div></div>
      <div class="row" style="justify-content:center;margin:18px 0 4px;gap:10px">${AVK.map(k => `<button class="sw ${p.color === k && !p.avatar ? 'on' : ''}" style="--c:${AV[k][0]};background:linear-gradient(135deg,${AV[k][0]},${AV[k][1]})" data-act="avcolor" data-id="${k}" title="${k}"></button>`).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm" data-act="avatar-up">${ic('upload', 'sm')}Upload photo</button>${p.avatar ? `<button class="btn sm ghost" data-act="avatar-rm">Remove</button>` : ''}</div>
      <input type="file" id="avfile" accept="image/*" hidden></div>
    <div class="card c7"><h3 style="margin-bottom:12px">${ic('user')}Identity</h3>
      <div class="set"><div class="l"><b>Display name</b><span>Shown in the app</span></div><div class="ctl"><input class="input" data-prof="name" value="${esc(p.name)}" maxlength="24"></div></div>
      <div class="set"><div class="l"><b>Handle</b><span>Added to your codes so receivers recognise you</span></div><div class="ctl"><input class="input" data-prof="handle" value="${esc(p.handle)}" maxlength="14"></div></div>
      <div class="set"><div class="l"><b>Download folder</b><span class="mono" title="${esc(p.download_folder)}" style="display:block;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.download_folder)}</span></div><div class="ctl"><button class="btn sm" data-act="pick-prof-folder">${ic('folder', 'sm')}Change</button></div></div></div>
    <div class="card c5 stat"><div class="up">This profile</div><div class="row" style="gap:26px;margin-top:8px"><div><b>${done.length}</b><small>transfers</small></div><div><b>${fmtB(done.reduce((a, h) => a + (h.bytes_total || 0), 0))}</b><small>moved</small></div><div><b>${(p.contacts || []).length}</b><small>people</small></div></div></div>
    <div class="card c7"><div class="card-head"><h3>${ic('people')}Profiles</h3></div><div class="list">${S.snap.profiles.map(q => `<div class="item">${avatar(q, 's32')}<div class="mid"><div class="t">${esc(q.name)}</div><div class="s">@${esc(q.handle)} · ${q.theme}</div></div>
      ${q.id === p.id ? '<span class="chip ok"><i></i>Active</span>' : `<button class="btn sm" data-act="switch" data-id="${q.id}">Switch</button>`}${S.snap.profiles.length > 1 ? `<div class="acts"><button class="btn ghost sm ico" data-act="del-profile" data-id="${q.id}">${ic('trash', 'sm')}</button></div>` : ''}</div>`).join('')}</div></div></div></div>`;
}

function themeCards() {
  const cur = P().theme;
  return `<div class="themes">${THEMES.map(([k, n, d]) => `<button class="theme-card ${cur === k ? 'on' : ''}" data-act="theme" data-id="${k}"><div class="tp t-${k}"><div class="sd"><i></i><i></i><i></i></div><div class="bd"><i class="a"></i><i class="b"></i><i class="c"></i></div></div><b>${n}</b><span>${d}</span></button>`).join('')}</div>`;
}
const sw = (k, label, sub) => `<div class="set"><div class="l"><b>${label}</b><span>${sub}</span></div><div class="ctl"><button class="switch ${SET()[k] ? 'on' : ''}" data-act="toggle" data-id="${k}"></button></div></div>`;
function pageSettings() {
  const s = SET(), p = P(), c = S.croc, cu = S.crocUpd, au = S.appUpd;
  return `<div class="page"><div class="head"><div><h1>Settings</h1><p>Appearance is saved per profile (${esc(p.name)}).</p></div></div>
  <div class="grid">
  <div class="card c12"><h3 style="margin-bottom:14px">${ic('palette')}Appearance</h3>${themeCards()}
    <div class="set" style="margin-top:14px"><div class="l"><b>Accent</b><span>Buttons, progress and highlights</span></div><div class="ctl swatches">${ACCENTS.map(a => `<button class="sw ${p.accent.toLowerCase() === a ? 'on' : ''}" style="--c:${a}" data-act="accent" data-id="${a}"></button>`).join('')}<input type="color" value="${p.accent}" data-act="accent-pick" title="Custom colour"></div></div>
    ${sw('startup_animation', 'Startup animation', 'The logo intro when Crocport opens')}${sw('reduce_motion', 'Reduce motion', 'Calmer interface, no shimmer or drifting glow')}</div>
  <div class="card c6"><h3 style="margin-bottom:8px">${ic('bolt')}Transfers</h3>
    <div class="set"><div class="l"><b>Pack folders</b><span>Bundle many files for much faster sends</span></div><div class="ctl"><div class="seg">${[['auto', 'Auto'], ['always', 'Always'], ['never', 'Off']].map(([k, l]) => `<button class="${s.pack_mode === k ? 'on' : ''}" data-act="packset" data-id="${k}">${l}</button>`).join('')}</div></div></div>
    <div class="set"><div class="l"><b>Upload limit</b><span>KB/s, 0 for unlimited</span></div><div class="ctl"><input class="input" type="number" min="0" data-set="upload_limit_kbps" value="${s.upload_limit_kbps}"></div></div>
    <div class="set"><div class="l"><b>Download limit</b><span>KB/s, 0 for unlimited</span></div><div class="ctl"><input class="input" type="number" min="0" data-set="download_limit_kbps" value="${s.download_limit_kbps}"></div></div>
    ${sw('auto_open_folder', 'Open folder when received', 'Reveal files in Explorer when done')}</div>
  <div class="card c6"><h3 style="margin-bottom:8px">${ic('globe')}Network</h3>
    <div class="set"><div class="l"><b>Relay</b><span>Public relay works everywhere</span></div><div class="ctl"><div class="seg">${[['public', 'Public'], ['custom', 'Custom']].map(([k, l]) => `<button class="${s.relay_mode === k ? 'on' : ''}" data-act="relayset" data-id="${k}">${l}</button>`).join('')}</div></div></div>
    ${s.relay_mode === 'custom' ? `<div class="set"><div class="l"><b>Relay address</b><span>host:port</span></div><div class="ctl"><input class="input" data-set="custom_relay" value="${esc(s.custom_relay)}" placeholder="relay.example.com:9009"></div></div>` : ''}
    <div class="set"><div class="l"><b>Local network first</b><span>croc finds direct LAN routes automatically</span></div><div class="ctl"><span class="chip ok"><i></i>Always on</span></div></div>
    ${sw('check_updates', 'Check for updates', 'Look for new Crocport and croc versions on start')}</div>
  <div class="card c6"><div class="card-head"><h3>${ic('cpu')}croc engine</h3>${c ? (c.found ? '<span class="chip ok"><i></i>Installed</span>' : '<span class="chip warn"><i></i>Not found</span>') : ''}</div>
    <div class="set"><div class="l"><b>Version</b><span>${c && c.found ? esc(c.source) + ' · <span class="mono">' + esc(c.path) + '</span>' : 'Crocport downloads it for you'}</span></div><div class="ctl"><b class="mono">${c && c.version ? esc(c.version) : '—'}</b></div></div>
    <div class="set"><div class="l"><b>${cu && cu.available ? 'Update available: ' + esc(cu.latest) : 'Up to date'}</b><span>Official releases from github.com/schollz/croc, checksum verified</span></div><div class="ctl">${S.busy.croc ? '<span class="chip run"><i></i>Working</span>' : cu && cu.available ? `<button class="btn pri sm" data-act="croc-install">${ic('download', 'sm')}${c && c.found ? 'Update' : 'Install'}</button>` : `<button class="btn sm" data-act="croc-check">${ic('refresh', 'sm')}Check</button>`}</div></div>
    ${sw('auto_download_croc', 'Install automatically', 'Fetch croc on first transfer if missing')}</div>
  <div class="card c6"><div class="card-head"><h3>${ic('info')}Crocport</h3><span class="chip" data-ver title="v${esc(S.snap.version)}">v${esc(S.snap.version)}</span></div>
    <div class="set"><div class="l"><b>${au && au.available ? 'Version ' + esc(au.latest) + ' is ready' : 'You are up to date'}</b><span>${au && au.error ? esc(au.error) : 'Updates install in place and keep your profiles'}</span></div><div class="ctl">${S.busy.app ? '<span class="chip run"><i></i>Working</span>' : au && au.available && au.asset_url ? `<button class="btn pri sm" data-act="app-install">${ic('download', 'sm')}Install</button>` : `<button class="btn sm" data-act="app-check">${ic('refresh', 'sm')}Check</button>`}</div></div>
    <div class="set"><div class="l"><b>Data folder</b><span>Settings, profiles and history</span></div><div class="ctl"><button class="btn sm" data-act="open-data">${ic('folder', 'sm')}Open</button></div></div>
    <div class="set"><div class="l"><b>Built with Rust</b><span>Native backend, lightweight, no Python runtime</span></div></div></div>
  <div class="card c12"><div class="about-hero"><div class="av" style="background:linear-gradient(135deg,#36e2a8,#2a7fff)">B</div>
    <div><h3 style="font-size:17px">B1progame <span class="muted" style="font-weight:500">aka BENJI</span></h3><div class="sub">Maker of Crocport. I build fast, good-looking desktop tools. Find me and the project here:</div></div></div>
    <div class="links"><button class="btn" data-act="url" data-v="https://github.com/B1progame">${ic('user', 'sm')}GitHub profile</button><button class="btn" data-act="url" data-v="https://github.com/B1progame/crocport">${ic('ext', 'sm')}Crocport on GitHub</button><button class="btn" data-act="url" data-v="https://github.com/B1progame/crocport/issues">${ic('alert', 'sm')}Report a bug</button><button class="btn ghost" data-act="url" data-v="https://github.com/schollz/croc">${ic('bolt', 'sm')}Powered by croc</button></div></div>
  </div></div>`;
}

function pageDeveloper() {
  const st = S.selftest;
  return `<div class="page"><div class="head"><div><h1>Developer</h1><p>Diagnostics, self-test and raw croc output.</p></div></div>
  <div class="grid"><div class="card c12"><div class="card-head"><div><h3>${ic('bolt')}Self-test</h3><div class="sub">Sends a small file to this PC through the relay and checks it arrives intact.</div></div>
    <div class="row">${st === 'run' ? '<span class="chip run"><i></i>Running</span>' : st ? (st.ok ? `<span class="chip ok"><i></i>Passed in ${(st.ms / 1000).toFixed(1)}s</span>` : `<span class="chip bad"><i></i>${esc(st.error || 'Failed')}</span>`) : ''}<button class="btn pri sm" data-act="selftest" ${st === 'run' ? 'disabled' : ''}>${ic('bolt', 'sm')}Run test</button></div></div></div>
  <div class="card c12"><div class="card-head"><h3>${ic('terminal')}Live log</h3><div class="row"><button class="btn sm" data-act="copy-logs">${ic('copy', 'sm')}Copy</button><button class="btn sm" data-act="clear-logs">${ic('trash', 'sm')}Clear</button></div></div>
    <div class="term" id="term">${logHtml()}</div></div></div></div>`;
}
const logLine = (l) => `<div><span class="tm">${new Date(l.t).toLocaleTimeString()}</span><span class="${l.line.startsWith('$') ? 'cmd' : /error|fail|refus/i.test(l.line) ? 'er' : ''}">${esc(l.line)}</span></div>`;
const logHtml = () => S.logs.length ? S.logs.map(logLine).join('') : '<div class="faint">No output yet. Start a transfer to see croc talk.</div>';

const PAGES = { home: pageHome, send: pageSend, receive: pageReceive, activity: pageActivity, people: pagePeople, profile: pageProfile, settings: pageSettings, developer: pageDeveloper };
function render(keepScroll) {
  const c = $('#content'), y = c.scrollTop;
  renderSide();
  c.innerHTML = PAGES[S.page]();
  const pg = $('.page', c); if (pg && keepScroll) pg.classList.add('still');
  if (keepScroll) c.scrollTop = y; else { c.scrollTop = 0; countUps(); }
  const term = $('#term'); if (term) term.scrollTop = term.scrollHeight;
  const focus = S._focus; if (focus) { const el = $(`[data-bind="${focus}"]`); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } S._focus = null; }
}
function countUps() {
  $$('[data-bytes]').forEach(el => {
    const to = +el.dataset.bytes; if (!to) return; const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtB(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function swapLook() { document.documentElement.classList.add('themeswap'); setTimeout(() => document.documentElement.classList.remove('themeswap'), 520); }
function go(page) { S.page = page; render(); if (page === 'developer') invoke('get_logs').then(l => { S.logs = l; if (S.page === 'developer') render(true); }); if (page === 'settings') { checkCroc(); } }

/* ───────── toasts / modal ───────── */
function toast(msg, kind = 'ok') {
  const el = document.createElement('div'); el.className = 'toast ' + kind;
  el.innerHTML = ic(kind === 'ok' ? 'check' : 'alert') + `<span>${esc(msg)}</span>`; $('#toasts').append(el);
  setTimeout(() => { el.style.transition = 'opacity .3s, transform .3s'; el.style.opacity = 0; el.style.transform = 'translateY(8px)'; setTimeout(() => el.remove(), 320); }, 3200);
}
function modal(title, fields, okLabel, onOk, danger) {
  const o = document.createElement('div'); o.className = 'modal-bg';
  o.innerHTML = `<div class="modal"><h3>${esc(title)}</h3><div class="col" style="margin-top:14px">${fields.map(f => f.html ? f.html : `<label class="f">${esc(f.label)}<input class="input" data-m="${f.key}" value="${esc(f.value || '')}" placeholder="${esc(f.ph || '')}" maxlength="40"></label>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn ghost" data-m-close>Cancel</button><button class="btn ${danger ? 'danger' : 'pri'}" data-m-ok>${esc(okLabel)}</button></div></div>`;
  document.body.append(o);
  const close = () => { o.classList.add('out'); setTimeout(() => o.remove(), 180); };
  o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-m-close]')) close(); if (e.target.closest('[data-m-ok]')) { const v = {}; $$('[data-m]', o).forEach(i => v[i.dataset.m] = i.value.trim()); close(); onOk(v); } });
  o.addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-m-ok]', o).click(); if (e.key === 'Escape') close(); });
  const first = $('input', o); if (first) first.focus();
}

/* ───────── actions ───────── */
const sendFilesNow = async () => {
  S.sendId = null; const t = await invoke('start_send', { args: { paths: S.sendFiles, pack: S.pack } }).catch(e => { toast(String(e), 'bad'); return null; });
  if (t) { S.live[t.id] = t; S.sendId = t.id; S.speeds[t.id] = []; render(); }
};
async function addFiles(paths) {
  if (!paths || !paths.length) return;
  paths = paths.filter(p => !S.sendFiles.includes(p)); S.sendFiles.push(...paths);
  S.sendInfo = await invoke('file_info', { paths: S.sendFiles }); S.sendId = null;
  if (S.page !== 'send') S.page = 'send'; render();
}
async function pick(dir, multiple) {
  if (!T) return dir ? ['C:\\Projects\\Atlas'] : ['C:\\Videos\\Render_final_v3.mov', 'C:\\Projects\\Atlas'];
  const r = await T.dialog.open({ multiple, directory: dir }); return r ? [].concat(r) : [];
}
const patchProfile = (patch) => { Object.assign(P(), patch); invoke('save_profile', { profile: P() }); };
const setSetting = (k, v) => { SET()[k] = v; invoke('save_settings', { settings: SET() }); };
async function checkCroc(force) {
  S.croc = await invoke('croc_status'); if (S.page === 'settings' || S.page === 'home') render(true);
  S.crocUpd = await invoke('croc_check_update'); if (force) toast(S.crocUpd.error ? S.crocUpd.error : S.crocUpd.available ? `croc ${S.crocUpd.latest} is available` : 'croc is up to date', S.crocUpd.error ? 'bad' : 'ok');
  if (S.page === 'settings' || S.page === 'home') render(true);
}
async function receiveGo() {
  const code = S.code.trim(); if (code.length < 6) return;
  const t = await invoke('start_receive', { args: { code, dest: S.recvDest || null, overwrite: S.recvOver } }).catch(e => { toast(String(e), 'bad'); return null; });
  if (t) { S.live[t.id] = t; S.recvId = t.id; S.speeds[t.id] = []; S.page = 'receive'; render(); }
}

const A = {
  nav: (el) => go(el.dataset.id),
  'win-min': () => T && T.window.getCurrentWindow().minimize(),
  'win-max': () => T && T.window.getCurrentWindow().toggleMaximize(),
  'win-close': () => T && T.window.getCurrentWindow().close(),
  'pick-files': async (el, e) => { e.stopPropagation(); addFiles(await pick(false, true)); },
  'pick-folder': async (el, e) => { e.stopPropagation(); addFiles(await pick(true, false)); },
  rmfile: async (el) => { S.sendFiles.splice(+el.dataset.id, 1); S.sendInfo = S.sendFiles.length ? await invoke('file_info', { paths: S.sendFiles }) : []; render(true); },
  'send-reset': () => { S.sendFiles = []; S.sendInfo = []; S.sendId = null; render(); },
  pack: (el) => { S.pack = el.dataset.id; render(true); },
  'send-go': sendFilesNow,
  'receive-go': receiveGo,
  paste: async () => { try { S.code = (await navigator.clipboard.readText()).trim(); S._focus = 'code'; render(true); } catch { toast('Clipboard unavailable', 'bad'); } },
  over: () => { S.recvOver = !S.recvOver; render(true); },
  'pick-dest': async () => { const r = await pick(true, false); if (r[0]) { S.recvDest = r[0]; render(true); } },
  cancel: (el) => invoke('cancel_transfer', { id: el.dataset.id }),
  copy: async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); toast('Code copied'); } catch { toast('Copy failed', 'bad'); } },
  open: (el) => invoke('open_path', { path: el.dataset.v }),
  url: (el) => invoke('open_url', { url: el.dataset.v }),
  retry: async (el) => { const h = S.snap.history.find(x => x.id === el.dataset.id); if (h) { S.sendFiles = [...h.paths]; S.sendInfo = await invoke('file_info', { paths: S.sendFiles }); S.page = 'send'; S.sendId = null; render(); } },
  rmhist: async (el) => { await invoke('remove_history', { id: el.dataset.id }); S.snap = await invoke('get_state'); render(true); },
  'clear-hist': () => modal('Clear history?', [{ html: '<div class="muted">This removes the activity list for this profile. Received files stay on disk.</div>' }], 'Clear', async () => { await invoke('remove_history', {}); S.snap = await invoke('get_state'); render(true); }, true),
  filter: (el) => { S.filter = el.dataset.id; render(true); },
  theme: (el) => { swapLook(); patchProfile({ theme: el.dataset.id }); applyLook(); render(true); },
  accent: (el) => { swapLook(); patchProfile({ accent: el.dataset.id }); applyLook(); render(true); },
  toggle: (el) => { setSetting(el.dataset.id, !SET()[el.dataset.id]); applyLook(); render(true); },
  packset: (el) => { setSetting('pack_mode', el.dataset.id); render(true); },
  relayset: (el) => { setSetting('relay_mode', el.dataset.id); render(true); },
  'croc-check': () => checkCroc(true),
  'croc-install': async () => { S.busy.croc = true; render(true); try { S.croc = await invoke('croc_install'); toast('croc ' + S.croc.version + ' installed'); } catch (e) { toast(String(e), 'bad'); } S.busy.croc = false; await checkCroc(); },
  'app-check': async () => { S.appUpd = await invoke('app_check_update'); toast(S.appUpd.error || (S.appUpd.available ? 'Version ' + S.appUpd.latest + ' is ready' : 'You are up to date'), S.appUpd.error ? 'bad' : 'ok'); render(true); },
  'app-install': async () => { S.busy.app = true; render(true); try { await invoke('app_install_update', { url: S.appUpd.asset_url, name: S.appUpd.asset_name }); } catch (e) { toast(String(e), 'bad'); } S.busy.app = false; render(true); },
  'open-data': () => invoke('open_path', { path: (S.snap.dataDir || '') || '%APPDATA%\\Crocport' }),
  switch: async (el) => { await invoke('switch_profile', { id: el.dataset.id }); S.snap = await invoke('get_state'); applyLook(); render(true); },
  'new-profile': () => modal('New profile', [{ key: 'name', label: 'Name', ph: 'e.g. Work' }], 'Create', async (v) => { if (!v.name) return; await invoke('create_profile', { name: v.name }); S.snap = await invoke('get_state'); applyLook(); render(); toast('Profile created'); }),
  'del-profile': (el) => modal('Delete profile?', [{ html: '<div class="muted">Its history and people are removed. This cannot be undone.</div>' }], 'Delete', async () => { await invoke('delete_profile', { id: el.dataset.id }); S.snap = await invoke('get_state'); applyLook(); render(true); }, true),
  'import-old': async () => { try { const n = await invoke('import_crocdrop'); S.snap = await invoke('get_state'); toast(n ? `Imported ${n} profile${n > 1 ? 's' : ''}` : 'Nothing new to import'); render(true); } catch (e) { toast(String(e), 'bad'); } },
  avcolor: (el) => { patchProfile({ color: el.dataset.id, avatar: '' }); render(true); },
  'avatar-up': () => $('#avfile').click(),
  'avatar-rm': () => { patchProfile({ avatar: '' }); render(true); },
  'pick-prof-folder': async () => { const r = await pick(true, false); if (r[0]) { patchProfile({ download_folder: r[0] }); render(true); } },
  'add-contact': () => modal('Add person', [{ key: 'name', label: 'Name', ph: 'e.g. Mira' }, { key: 'note', label: 'Note', ph: 'Optional' }], 'Add', (v) => { if (!v.name) return; const id = v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 14) || 'friend'; (P().contacts = P().contacts || []).push({ id, name: v.name, note: v.note, trusted: false, transfers: 0, last_seen: 0 }); patchProfile({}); render(true); }),
  'edit-contact': (el) => { const c = P().contacts.find(x => x.id === el.dataset.id); modal('Edit person', [{ key: 'name', label: 'Name', value: c.name }, { key: 'note', label: 'Note', value: c.note }], 'Save', (v) => { c.name = v.name || c.name; c.note = v.note; patchProfile({}); render(true); }); },
  trust: (el) => { const c = P().contacts.find(x => x.id === el.dataset.id); c.trusted = !c.trusted; patchProfile({}); render(true); },
  'del-contact': (el) => { P().contacts = P().contacts.filter(x => x.id !== el.dataset.id); patchProfile({}); render(true); },
  selftest: async () => { S.selftest = 'run'; render(true); try { S.selftest = await invoke('selftest'); } catch (e) { S.selftest = { ok: false, error: String(e), ms: 0 }; } S.snap = await invoke('get_state'); render(true); },
  'copy-logs': async () => { try { await navigator.clipboard.writeText(S.logs.map(l => l.line).join('\n')); toast('Log copied'); } catch { } },
  'clear-logs': async () => { await invoke('clear_logs'); S.logs = []; render(true); }
};

/* spotlight hover: buttons track the cursor */
document.addEventListener('pointermove', (e) => {
  const b = e.target.closest && e.target.closest('.btn, .tab, .theme-card, .me');
  if (!b) return; const r = b.getBoundingClientRect();
  b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px');
});
document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el && A[el.dataset.act]) A[el.dataset.act](el, e); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.bind) { S[t.dataset.bind] = t.value; const go = $$('[data-act="receive-go"]'); go.forEach(b => b.disabled = S.code.trim().length < 6); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.set) { const v = t.type === 'number' ? Math.max(0, parseInt(t.value || 0, 10)) : t.value; setSetting(t.dataset.set, v); }
  else if (t.dataset.prof) { patchProfile({ [t.dataset.prof]: t.value.trim() || P()[t.dataset.prof] }); renderSide(); }
  else if (t.dataset.act === 'accent-pick') { patchProfile({ accent: t.value }); applyLook(); render(true); }
  else if (t.id === 'avfile' && t.files[0]) {
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const s = Math.min(img.width, img.height); x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128); patchProfile({ avatar: c.toDataURL('image/jpeg', .82) }); render(true); };
    img.src = URL.createObjectURL(t.files[0]);
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.bind === 'code') receiveGo(); });

/* ───────── backend events ───────── */
const LIVE = ['preparing', 'waiting', 'running'];
function onTransfer(t) {
  const prev = S.live[t.id];
  if (t.status === 'running' && t.speed_bps > 0) { (S.speeds[t.id] = S.speeds[t.id] || []).push(t.speed_bps); }
  if (LIVE.includes(t.status)) {
    S.live[t.id] = t;
    if (!prev || prev.status !== t.status || prev.phase !== t.phase) render(true); else paintLive(t);
  } else {
    delete S.live[t.id];
    invoke('get_state').then(s => {
      S.snap = s; S.live[t.id] = undefined; delete S.live[t.id];
      if (!S.toastedDone.has(t.id)) { S.toastedDone.add(t.id); toast(t.status === 'completed' ? (t.direction === 'send' ? 'Sent ' : 'Received ') + t.name : t.status === 'failed' ? t.error || 'Transfer failed' : 'Transfer canceled', t.status === 'completed' ? 'ok' : 'bad'); }
      if (S.sendId === t.id || S.recvId === t.id) { const keep = S.snap.history.find(h => h.id === t.id) || t; S.snap.history = [keep, ...S.snap.history.filter(h => h.id !== t.id)]; }
      render(true);
    });
  }
}
function setupDnD() {
  if (!T) { window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); }); window.addEventListener('dragleave', () => document.body.classList.remove('dragging')); window.addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('dragging'); }); return; }
  T.webview.getCurrentWebview().onDragDropEvent(ev => {
    const p = ev.payload;
    if (p.type === 'enter' || p.type === 'over') document.body.classList.add('dragging');
    else if (p.type === 'drop') { document.body.classList.remove('dragging'); addFiles(p.paths); }
    else document.body.classList.remove('dragging');
  });
}

/* ───────── splash ───────── */
function splash(show) {
  const el = $('#splash'); if (!el) return;
  if (!show) { el.remove(); return; }
  $('#splash-word').innerHTML = [...'CROCPORT'].map((c, i) => `<span style="animation-delay:${.7 + i * .045}s">${c}</span>`).join('');
  if (HASH.splash === 'hold') return;
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 1750);
}

/* ───────── easter eggs ───────── */
function packetStorm() {
  toast('Packet storm');
  const W = innerWidth, H = innerHeight;
  for (let i = 0; i < 70; i++) {
    const d = document.createElement('i'); const s = 4 + Math.random() * 9;
    d.style.cssText = `position:fixed;z-index:200;pointer-events:none;left:-20px;top:${Math.random() * H}px;width:${s}px;height:${s}px;border-radius:50%;background:${i % 3 ? 'var(--accent)' : 'var(--accent-2)'};box-shadow:0 0 12px var(--accent)`;
    document.body.append(d);
    const a = d.animate([{ transform: 'translateX(0)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${W + 60}px, ${(Math.random() - .5) * 160}px)`, opacity: .9 }], { duration: 900 + Math.random() * 1400, delay: Math.random() * 700, easing: 'cubic-bezier(.3,.7,.3,1)' });
    a.onfinish = () => d.remove();
  }
}
function crocSwim() {
  if (document.querySelector('.croc-swim')) return;
  const W = innerWidth, dur = Math.max(4200, W * 5);
  const el = document.createElement('div'); el.className = 'croc-swim';
  el.innerHTML = `<svg viewBox="0 0 260 100" width="260" height="100"><g class="bob">
    <g class="legs"><g class="leg"><rect x="140" y="58" width="12" height="17" rx="6" fill="#1c6fd6"/><ellipse cx="148" cy="76" rx="9" ry="4" fill="#1c6fd6"/></g>
      <g class="leg l2"><rect x="92" y="60" width="12" height="17" rx="6" fill="#1c6fd6"/><ellipse cx="100" cy="78" rx="9" ry="4" fill="#1c6fd6"/></g></g>
    <g class="tailg"><path d="M2 62 C28 58 46 42 80 40 L90 40 L90 62 C60 68 30 68 2 62Z" fill="url(#sgrad)"/></g>
    <path d="M80 40 L172 35 C180 34 186 35 190 38 L190 60 L174 64 C140 70 104 68 80 62Z" fill="url(#sgrad)"/>
    <path d="M84 61 C120 66 150 64 176 58" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="4" stroke-linecap="round"/>
    <path d="M66 41 l5 -9 6 9 5 -9 6 9 5 -9 6 9 5 -9 6 9 5 -9 6 9 5 -9 6 9 5 -9 6 9" fill="#178f78"/>
    <g class="jaw-low"><path d="M182 52 L244 52 Q250 56 240 60 L182 64Z" fill="#2a7fff"/><path d="M196 52 l4 -6 4 6M212 52 l4 -6 4 6M228 52 l4 -6 4 6" fill="#fff"/></g>
    <g class="jaw-up"><path d="M178 36 L244 42 Q252 46 246 51 L178 52Z" fill="url(#sgrad)"/><path d="M196 51 l4 6 4 -6M212 51 l4 6 4 -6M228 51 l4 6 4 -6" fill="#fff"/><circle cx="238" cy="43" r="1.8" fill="#0a0c0f" opacity=".5"/></g>
    <circle cx="170" cy="34" r="8" fill="url(#sgrad)"/><circle cx="171" cy="33" r="5" fill="#fff"/><circle class="pup" cx="173" cy="34" r="2.6" fill="#0a0c0f"/></g></svg>`;
  el.style.bottom = (24 + Math.random() * 40) + 'px'; document.body.append(el);
  const a = el.animate([{ transform: 'translateX(-280px)' }, { transform: `translateX(${W + 40}px)` }], { duration: dur, easing: 'cubic-bezier(.35,.1,.55,.95)' });
  const t0 = performance.now();
  const bub = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / dur), x = -280 + (W + 320) * k;
    const b = document.createElement('i'), s = 5 + Math.random() * 9;
    b.style.cssText = `position:fixed;z-index:149;pointer-events:none;left:${x + 20}px;bottom:${parseFloat(el.style.bottom) + 20 + Math.random() * 30}px;width:${s}px;height:${s}px;border-radius:50%;border:1.5px solid var(--accent);background:var(--acc-soft)`;
    document.body.append(b);
    b.animate([{ transform: 'translateY(0) scale(.6)', opacity: .9 }, { transform: `translateY(${-50 - Math.random() * 70}px) scale(1.2)`, opacity: 0 }], { duration: 1100 + Math.random() * 700, easing: 'ease-out' }).onfinish = () => b.remove();
  }, 90);
  a.onfinish = () => { clearInterval(bub); el.remove(); toast('Chomp!'); };
}
function snapLogo() {
  const img = $('.titlebar .brand img'); img.classList.remove('snap'); void img.offsetWidth; img.classList.add('snap');
  toast('Snap!'); crocSwim();
}
function unlockGator() {
  if (localStorage.getItem('cp-gator')) { toast('Gator is already unlocked'); return; }
  localStorage.setItem('cp-gator', '1'); THEMES.push(['gator', 'Gator', 'Secret swamp neon']);
  toast('Secret theme unlocked: Gator'); packetStorm(); if (S.page === 'settings') render(true);
}
(function eggs() {
  let clicks = 0, ct; $('.titlebar .brand').style.pointerEvents = 'auto';
  $('.titlebar .brand').addEventListener('click', () => { clearTimeout(ct); ct = setTimeout(() => clicks = 0, 900); if (++clicks >= 5) { clicks = 0; snapLogo(); } });
  const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let ki = 0, typed = '';
  document.addEventListener('keydown', (e) => {
    ki = e.key === KON[ki] ? ki + 1 : (e.key === KON[0] ? 1 : 0); if (ki === KON.length) { ki = 0; packetStorm(); crocSwim(); }
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    typed = (typed + e.key.toLowerCase()).slice(-4); if (typed === 'croc') { typed = ''; crocSwim(); }
  });
  let vc = 0, vt; document.addEventListener('click', (e) => {
    if (e.target.closest('[data-ver]')) { clearTimeout(vt); vt = setTimeout(() => vc = 0, 1500); if (++vc >= 7) { vc = 0; unlockGator(); } }
    if (e.target.closest('.dz .mark')) { const m = e.target.closest('.dz .mark'); m.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(360deg) scale(1.25)' }, { transform: 'rotate(720deg) scale(1)' }], { duration: 900, easing: 'cubic-bezier(.3,1.4,.5,1)' }); }
  });
})();

/* ───────── boot ───────── */
(async function boot() {
  S.snap = await invoke('get_state');
  applyLook();
  splash(SET().startup_animation && !SET().reduce_motion);
  if (T) {
    const w = T.window.getCurrentWindow();
    const sync = async () => $('#app').classList.toggle('maxed', await w.isMaximized());
    w.onResized(sync); sync();
  }
  S.recvDest = SET().last_recv_dir && SET().last_recv_dir !== P().download_folder ? '' : '';
  S.page = HASH.page || 'home';
  for (const t of S.snap.live || []) S.live[t.id] = t;
  render();
  initPillDrag();
  setupDnD();
  listen('transfer', e => onTransfer(e.payload));
  listen('log', e => { S.logs.push(e.payload); if (S.logs.length > 800) S.logs.shift(); const term = $('#term'); if (term) { if (S.logs.length === 1) term.innerHTML = ''; term.insertAdjacentHTML('beforeend', logLine(e.payload)); term.scrollTop = term.scrollHeight; } });
  listen('profiles-changed', async () => { S.snap = await invoke('get_state'); if (S.page === 'people' || S.page === 'profile') render(true); });
  if (SET().check_updates) {
    checkCroc().catch(() => {});
    invoke('app_check_update').then(u => { S.appUpd = u; renderSide(); }).catch(() => {});
  }
  // preview helpers (browser mock only)
  if (HASH.act === 'send') { S.sendFiles = ['C:\\Videos\\Render_final_v3.mov', 'C:\\Projects\\Atlas']; S.sendInfo = await invoke('file_info', { paths: S.sendFiles }); S.page = 'send'; render(); }
  if (HASH.act === 'sending') { S.sendFiles = ['C:\\Videos\\Render_final_v3.mov']; S.page = 'send'; await sendFilesNow(); }
  if (HASH.act === 'receiving') { S.code = '4821-river-amber-falcon~z~mira'; S.page = 'receive'; await receiveGo(); }
})();
})();

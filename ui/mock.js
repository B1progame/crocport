/* Browser-only preview backend. Loaded harmlessly inside the real app (it exits when Tauri exists). */
(() => {
  if (window.__TAURI__) return;
  document.addEventListener('DOMContentLoaded', () => document.body.classList.add('mock'));
  const h = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  const now = Date.now(), min = 60000, hr = 3600000;
  const mk = (o) => Object.assign({ status: 'completed', phase: '', created: now, started: now, ended: now, code: '', paths: [], dest: '', bytes_total: 0, bytes_done: 0, percent: 100, speed_bps: 0, eta_secs: null, packed: false, peer: '', error: '' }, o);
  const MB = 1048576;
  const state = {
    settings: { relay_mode: 'public', custom_relay: '', croc_path: '', auto_download_croc: true, pack_mode: 'auto', upload_limit_kbps: 0, download_limit_kbps: 0, ask_before_receive: true, auto_open_folder: false, startup_animation: true, reduce_motion: false, check_updates: true, debug: false, active_profile: 'p1', last_send_dir: '', last_recv_dir: '' },
    profiles: [
      { id: 'p1', name: 'Ben', handle: 'ben', color: 'lagoon', avatar: '', device_id: '9f3ac1d27be40e15', created: now - 90 * 86400000, download_folder: 'C:\\Users\\Ben\\Downloads', theme: h.theme || 'obsidian', accent: h.accent ? '#' + h.accent : '#36e2a8',
        contacts: [
          { id: 'mira', name: 'Mira', note: 'Laptop', trusted: true, transfers: 14, last_seen: now - 2 * hr },
          { id: 'jonas', name: 'Jonas', note: '', trusted: true, transfers: 6, last_seen: now - 26 * hr },
          { id: 'studio-pc', name: 'Studio PC', note: 'Render box', trusted: false, transfers: 2, last_seen: now - 5 * 86400000 }] },
      { id: 'p2', name: 'Work', handle: 'work', color: 'ember', avatar: '', device_id: '1c77e0ab5d9f2c33', created: now - 20 * 86400000, download_folder: 'D:\\Work\\Inbox', theme: 'graphite', accent: '#4aa8ff', contacts: [] }],
    history: [
      mk({ id: 'h1', profile_id: 'p1', direction: 'send', name: 'Render_final_v3.mov', bytes_total: 1840 * MB, speed_bps: 38 * MB, created: now - 12 * min, ended: now - 11 * min, peer: '' }),
      mk({ id: 'h2', profile_id: 'p1', direction: 'receive', name: 'Incoming', peer: 'mira', packed: true, bytes_total: 212 * MB, created: now - 2 * hr, ended: now - 2 * hr, dest: 'C:\\Users\\Ben\\Downloads' }),
      mk({ id: 'h3', profile_id: 'p1', direction: 'send', name: 'Project Atlas +4', packed: true, bytes_total: 96 * MB, created: now - 5 * hr }),
      mk({ id: 'h4', profile_id: 'p1', direction: 'receive', name: 'Incoming', peer: 'jonas', status: 'failed', error: 'The other side disconnected or the code is wrong.', percent: 41, created: now - 26 * hr }),
      mk({ id: 'h5', profile_id: 'p1', direction: 'send', name: 'thesis.pdf', bytes_total: 8 * MB, created: now - 2 * 86400000 }),
      mk({ id: 'h6', profile_id: 'p1', direction: 'receive', name: 'Incoming', peer: 'studio-pc', bytes_total: 640 * MB, created: now - 5 * 86400000 }),
      mk({ id: 'h7', profile_id: 'p1', direction: 'send', name: 'Photos 2026', status: 'canceled', percent: 63, created: now - 6 * 86400000 })],
    live: [], version: '2.0.0'
  };
  const ls = {};
  function fire(name, payload) { (ls[name] || []).forEach(f => f({ payload })); }
  window.__MOCK_EVENTS__ = { listen: (n, f) => { (ls[n] = ls[n] || []).push(f); return Promise.resolve(() => {}); } };
  let sim = null;
  function simulate(t, dirn) {
    t.bytes_total = 1840 * MB; t.status = 'waiting'; t.phase = 'waiting';
    fire('transfer', { ...t });
    let p = 0;
    setTimeout(() => {
      t.status = 'running'; t.phase = 'transferring';
      sim = setInterval(() => {
        p += 1.6 + Math.random() * 1.2; if (p >= 100) { clearInterval(sim); t.status = 'completed'; t.percent = 100; t.speed_bps = 0; state.history.unshift({ ...t }); fire('transfer', { ...t }); return; }
        t.percent = p; t.bytes_done = t.bytes_total * p / 100; t.speed_bps = (28 + Math.random() * 22) * MB; t.eta_secs = Math.round((100 - p) / 2.2 * 0.5);
        fire('transfer', { ...t });
      }, 400);
    }, 1400);
  }
  const code = '4821-river-amber-falcon~ben';
  const cmds = {
    get_state: () => { const s = JSON.parse(JSON.stringify(state)); s.active = state.settings.active_profile; return s; },
    save_settings: ({ settings }) => { Object.assign(state.settings, settings); },
    save_profile: ({ profile }) => { const i = state.profiles.findIndex(p => p.id === profile.id); state.profiles[i] = profile; },
    create_profile: ({ name }) => { const p = { id: 'p' + Math.random().toString(36).slice(2, 6), name, handle: name.toLowerCase(), color: 'orchid', avatar: '', device_id: 'ab12cd34ef56ab12', created: Date.now(), download_folder: 'C:\\Users\\Ben\\Downloads', theme: 'obsidian', accent: '#36e2a8', contacts: [] }; state.profiles.push(p); state.settings.active_profile = p.id; return p; },
    switch_profile: ({ id }) => { state.settings.active_profile = id; },
    delete_profile: ({ id }) => { state.profiles = state.profiles.filter(p => p.id !== id); state.settings.active_profile = state.profiles[0].id; },
    start_send: ({ args }) => { const t = mk({ id: 'live' + Date.now(), profile_id: 'p1', direction: 'send', status: 'waiting', phase: 'waiting', name: args.paths[0].split(/[\\/]/).pop(), code, percent: 0, paths: args.paths }); state.live = [t]; simulate(t, 'send'); return { ...t }; },
    start_receive: ({ args }) => { const t = mk({ id: 'live' + Date.now(), profile_id: 'p1', direction: 'receive', status: 'running', phase: 'connecting', name: 'Incoming', code: args.code, percent: 0, dest: args.dest || state.profiles[0].download_folder, peer: 'mira' }); state.live = [t]; simulate(t, 'receive'); return { ...t }; },
    cancel_transfer: () => { clearInterval(sim); state.live = []; },
    remove_history: ({ id }) => { state.history = id ? state.history.filter(x => x.id !== id) : []; },
    open_path: () => {},
    file_info: ({ paths }) => paths.map((p, i) => ({ path: p, name: p.split(/[\\/]/).pop(), is_dir: i === 1, files: i === 1 ? 312 : 1, bytes: i === 1 ? 96 * MB : 1840 * MB })),
    croc_status: () => ({ found: true, path: 'C:\\Users\\Ben\\AppData\\Roaming\\Crocport\\tools\\croc\\croc.exe', version: 'v10.2.7', source: 'managed' }),
    croc_install: () => ({ found: true, path: 'croc.exe', version: 'v11.6.8', source: 'managed' }),
    croc_check_update: () => ({ installed: 'v10.2.7', latest: 'v11.6.8', available: true, error: '' }),
    app_check_update: () => ({ available: false, current: '2.0.0', latest: '2.0.0', notes: '', asset_url: '', asset_name: '', size: 0, error: '' }),
    app_install_update: () => {},
    get_logs: () => [{ t: now - 4000, id: 'x', line: '$ croc --disable-clipboard --ignore-stdin --no-compress send --code 4821-river-amber-falcon~ben Render_final_v3.mov' }, { t: now - 3500, id: 'x', line: "Sending 'Render_final_v3.mov' (1.8 GB)" }, { t: now - 3400, id: 'x', line: 'Code is: 4821-river-amber-falcon~ben' }, { t: now - 2000, id: 'x', line: 'error: example failure line' }],
    clear_logs: () => {},
    set_window_effect: () => true,
    import_crocdrop: () => 2,
    selftest: () => new Promise(r => setTimeout(() => r({ ok: true, send: true, receive: true, size_ok: true, error: '', ms: 2140 }), 1600))
  };
  window.__MOCK__ = {
    invoke: async (cmd, args) => { const f = cmds[cmd]; return f ? f(args || {}) : null; },
    listen: window.__MOCK_EVENTS__.listen,
    hash: h
  };
})();

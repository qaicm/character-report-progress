/* Klien REST ke Google Apps Script: pengukur waktu, penggabungan baca kembar, antrean notifikasi, pemanasan */
(function () {
  'use strict';
  const API = window.API = {};
  API.configured = () => /^https?:\/\/.+/.test((window.APP_CONFIG.GAS_URL || '').trim());
  API.serverVersion = '';

  // ---------- Pengukur: ketik Perf.table() atau Perf.summary() di console ----------
  const Perf = window.Perf = {
    log: [],
    table() { console.table(Perf.log.slice(-60)); },
    summary() {
      const m = {};
      Perf.log.forEach(r => { const x = m[r.action] || (m[r.action] = { action: r.action, calls: 0, total: 0, server: 0, timed: 0 }); x.calls++; x.total += r.total; if (r.server !== null) { x.server += r.server; x.timed++; } });
      return Object.values(m).map(x => ({ action: x.action, calls: x.calls, avgTotalMs: Math.round(x.total / x.calls), avgServerMs: x.timed ? Math.round(x.server / x.timed) : null }));
    }
  };

  // Aksi yang hanya membaca: permintaan identik yang sedang berjalan ditumpangi, bukan dikirim dua kali
  const READ = /^(ping|bootstrap|trend|securityStatus|notifConfig|waAudience|waBlastList|notifQueue|crmList|crmDetail|crmDuplicates|crmExport)$/;
  const inflight = new Map();
  let epoch = 0; // naik setiap ada penulisan, agar baca setelah simpan tidak menumpang baca lama

  API.call = (action, data = {}, opts = {}) => {
    if (!READ.test(action)) {
      epoch++;
      return run(action, data, opts).finally(() => { epoch++; });
    }
    const key = [epoch, action, opts.token || (window.Store && Store.session && Store.session.token) || '', JSON.stringify(data)].join('|');
    let p = inflight.get(key);
    if (!p) {
      p = run(action, data, opts).finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return p;
  };

  async function run(action, data, opts) {
    if (!API.configured()) throw Object.assign(new Error('Backend URL is not configured (js/config.js).'), { code: 'CONFIG' });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeout || 60000);
    const start = performance.now();
    let json;
    try {
      // text/plain = "simple request", tidak memicu preflight CORS yang ditolak Apps Script
      const res = await fetch(window.APP_CONFIG.GAS_URL.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token: opts.token || (window.Store && Store.session && Store.session.token) || '', data }),
        redirect: 'follow',
        signal: ctrl.signal
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      json = await res.json();
    } catch (e) {
      throw Object.assign(new Error(navigator.onLine === false ? 'You are offline.' : 'Cannot reach the server. Please try again.'), { code: 'NET', cause: e });
    } finally {
      clearTimeout(timer);
    }
    const total = Math.round(performance.now() - start);
    const server = typeof json.ms === 'number' ? json.ms : null;
    Perf.log.push({ action, total, server, network: server === null ? null : total - server, version: json.v || '1.x', cached: !!(json.data && json.data.unchanged) });
    if (Perf.log.length > 200) Perf.log.shift();
    if (json.v) API.serverVersion = json.v;
    if (!json.success) {
      const message = json.message === 'Unknown action.' ? 'The backend is still the old version. Update the Apps Script files and deploy a new version.' : json.message || 'Request failed.';
      const err = Object.assign(new Error(message), { code: json.code });
      if (json.code === 'AUTH' && window.App && !opts.token) App.sessionExpired();
      throw err;
    }
    if (json.nq > 0) scheduleDrain();
    return json.data;
  }

  // ---------- Notifikasi: minta server mengirim antrean beberapa saat setelah aksi ----------
  let drainTimer = null, drainTries = 0;
  function scheduleDrain(delay = 600) {
    clearTimeout(drainTimer);
    drainTimer = setTimeout(async () => {
      if (!window.Store || !Store.session) return;
      try {
        const r = await API.call('drain');
        if (r && r.skipped && drainTries++ < 2) scheduleDrain(9000); else drainTries = 0;
      } catch (e) { drainTries = 0; /* pemicu server tiap menit tetap mengirim */ }
    }, delay);
  }

  /** Pemanasan server (tanpa data) saat halaman login dibuka; paling sering sekali per 4 menit. */
  API.warmup = () => {
    if (!API.configured()) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem('crp:warm') || 0) < 240000) return;
      sessionStorage.setItem('crp:warm', String(Date.now()));
    } catch (e) { /* penyimpanan sesi tidak tersedia */ }
    const url = window.APP_CONFIG.GAS_URL.trim();
    fetch(url + (url.includes('?') ? '&' : '?') + 'w=1', { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  };
})();

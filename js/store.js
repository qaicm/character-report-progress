/* State aplikasi, cache lokal, antrean sinkronisasi (optimistic UI), dan rumus nilai */
(function () {
  'use strict';
  const Store = window.Store = {};
  const P = 'crp:';

  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(P + k)); } catch (e) { return null; } },
    set(k, v) {
      try { localStorage.setItem(P + k, JSON.stringify(v)); }
      catch (e) { // kuota penuh: buang cache term lama lalu coba sekali lagi
        try {
          Object.keys(localStorage).filter(x => x.startsWith(P) && x.includes(':term:')).forEach(x => localStorage.removeItem(x));
          localStorage.setItem(P + k, JSON.stringify(v));
        } catch (e2) { /* penyimpanan tidak tersedia: tetap jalan dari memori */ }
      }
    },
    del(k) { try { localStorage.removeItem(P + k); } catch (e) { /* abaikan */ } },
    keys() { try { return Object.keys(localStorage).filter(x => x.startsWith(P)).map(x => x.slice(P.length)); } catch (e) { return []; } }
  };

  Store.session = ls.get('session');
  Store.data = null;
  Store.outbox = [];
  Store.syncState = 'saved';
  Store.trendCache = {};
  const listeners = { change: [], sync: [] };
  Store.on = (ev, fn) => listeners[ev].push(fn);
  const emit = ev => listeners[ev].forEach(fn => fn());

  let indexCache = null;
  const ns = () => 'u:' + (Store.session ? Store.session.userId : '-') + ':';

  Store.load = () => {
    if (!Store.session || !Store.session.token || Store.session.exp < Date.now()) return false;
    Store.outbox = ls.get(ns() + 'outbox') || [];
    const termId = ls.get(ns() + 'current');
    const boot = termId !== null ? ls.get(ns() + 'term:' + termId) : null;
    if (boot) { Store.data = boot; indexCache = null; }
    return true;
  };

  Store.startSession = (res) => {
    Store.session = { token: res.token, userId: res.boot.user.user_id, exp: res.exp };
    ls.set('session', Store.session);
    Store.outbox = ls.get(ns() + 'outbox') || [];
    Store.setBoot(res.boot);
    Store.flush();
  };
  Store.setToken = token => { Store.session.token = token; ls.set('session', Store.session); };

  Store.clear = (keepOutbox) => {
    const pre = ns();
    ls.keys().filter(k => k.startsWith(pre) && !(keepOutbox && k === pre + 'outbox')).forEach(ls.del);
    ls.del('session');
    Store.session = null; Store.data = null; Store.outbox = []; Store.trendCache = {}; indexCache = null;
    clearTimeout(timer); inflight = false; Store.syncState = 'saved';
  };

  // Simpan paling banyak 3 term terakhir agar penyimpanan HP tidak penuh
  const keepRecent = termId => {
    const list = (ls.get(ns() + 'recent') || []).filter(t => t !== termId);
    list.unshift(termId);
    list.splice(3).forEach(t => ls.del(ns() + 'term:' + t));
    ls.set(ns() + 'recent', list);
  };
  const persist = () => {
    if (!Store.data || !Store.session) return;
    ls.set(ns() + 'term:' + Store.data.termId, Store.data);
    if (ls.get(ns() + 'current') !== Store.data.termId) keepRecent(Store.data.termId);
    ls.set(ns() + 'current', Store.data.termId);
  };
  const persistSoon = UI.debounce(persist, 300);
  window.addEventListener('pagehide', persist);

  Store.setBoot = (boot) => {
    Store.data = boot;
    Store.outbox.forEach(op => applyLocal(op));
    if (Store.outbox.length) delete boot.stamp; // data layar sudah berbeda dari data server
    Store.syncedAt = Date.now();
    indexCache = null;
    persist();
    emit('change');
  };
  // Perubahan lokal membuat cap data tidak berlaku: penyegaran berikutnya mengambil data penuh
  Store.changed = () => { if (Store.data) delete Store.data.stamp; indexCache = null; persistSoon(); emit('change'); };
  Store.syncedAt = 0;

  let refreshing = null, wanted = '';
  /**
   * Segarkan data. Bila server menyatakan tidak ada perubahan (cap sama), tidak ada yang diunduh ulang.
   * opts.full = abaikan cap; opts.fresh = minta server membaca ulang spreadsheet (admin).
   */
  Store.refresh = (termId, opts = {}) => {
    wanted = termId || (Store.data && Store.data.termId) || '';
    if (refreshing && refreshing.term === wanted && !opts.full) return refreshing.p;
    const term = wanted, uid = Store.session && Store.session.userId;
    const startSeq = writeSeq;
    const since = !opts.full && term && Store.data && Store.data.termId === term ? Store.data.stamp : undefined;
    const p = API.call('bootstrap', { termId: term, since, fresh: opts.fresh || undefined }).then(boot => {
      if (!Store.session || Store.session.userId !== uid || (term && term !== wanted)) return;
      // Ada penulisan yang selesai selagi memuat: data bisa usang, ambil ulang
      if (writeSeq !== startSeq || (boot.unchanged && (!Store.data || Store.data.stamp !== since || Store.data.termId !== term))) { refreshing = null; return Store.refresh(term, { full: true }); }
      if (boot.unchanged) { Store.syncedAt = Date.now(); return; }
      Store.setBoot(boot);
    }).finally(() => { if (refreshing && refreshing.p === p) refreshing = null; });
    refreshing = { p, term };
    return p;
  };

  /** Ganti term: tampilkan cache seketika (bila ada), lalu segarkan. */
  Store.switchTerm = (termId) => {
    persist();
    const cached = ls.get(ns() + 'term:' + termId);
    wanted = termId;
    if (cached) Store.setBoot(cached);
    else {
      Store.loadingTerm = termId;
      emit('change');
    }
    return Store.refresh(termId).finally(() => { Store.loadingTerm = ''; emit('change'); });
  };

  // ---------- Antrean sinkronisasi ----------
  let timer = null, inflight = false, backoff = 0, writeSeq = 0;
  const saveOutbox = () => ls.set(ns() + 'outbox', Store.outbox);
  const setSync = s => { if (Store.syncState !== s) { Store.syncState = s; emit('sync'); } };

  /** Terapkan di layar sekarang juga, kirim ke server di belakang layar. */
  Store.queue = (type, data, key) => {
    const op = { id: UI.uid('op'), type, data, key: key || '' };
    if (key) Store.outbox = Store.outbox.filter(o => o.sending || o.key !== key);
    Store.outbox.push(op);
    applyLocal(op);
    saveOutbox();
    setSync('saving');
    Store.changed();
    schedule(350);
  };
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(Store.flush, ms); }

  Store.flush = async () => {
    if (inflight || !Store.session) return;
    if (!Store.outbox.length) { setSync('saved'); return; }
    inflight = true;
    const uid = Store.session.userId;
    const batch = Store.outbox.slice(0, 30);
    batch.forEach(o => { o.sending = true; });
    setSync('saving');
    try {
      const res = await API.call('sync', { ops: batch.map(o => ({ id: o.id, type: o.type, data: o.data })) });
      if (!Store.session || Store.session.userId !== uid) return;
      const byId = {};
      res.results.forEach(r => { byId[r.id] = r; });
      let rejected = false, retry = false;
      Store.outbox = Store.outbox.filter(o => {
        const r = byId[o.id];
        if (!r) return true;
        if (r.ok) return false;
        if (r.retry && (o.tries = (o.tries || 0) + 1) < 8) { retry = true; return true; }
        rejected = true;
        UI.toast('Not saved: ' + r.message, 'error');
        return false;
      });
      writeSeq++;
      batch.forEach(o => { o.sending = false; });
      saveOutbox();
      inflight = false;
      if (rejected) Store.refresh(undefined, { full: true }).catch(() => {}); // kembalikan tampilan ke data server
      if (retry) { setSync('pending'); schedule(Math.min(60000, 2000 * Math.pow(2, backoff++))); }
      else { backoff = 0; if (Store.outbox.length) schedule(50); else setSync('saved'); }
    } catch (e) {
      batch.forEach(o => { o.sending = false; });
      inflight = false;
      if (!Store.session) return;
      setSync('pending');
      if (e.code !== 'AUTH') schedule(Math.min(60000, 2000 * Math.pow(2, backoff++)) + Math.random() * 1000);
    } finally {
      inflight = false;
    }
  };
  window.addEventListener('online', () => { backoff = 0; Store.flush(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Store.outbox.length) Store.flush(); });

  /** Pastikan antrean terkirim sebelum aksi server yang bergantung padanya. */
  Store.drain = async () => {
    for (let i = 0; i < 100 && Store.outbox.length; i++) {
      await Store.flush();
      if (Store.syncState === 'pending') break;
      if (Store.outbox.length) await new Promise(r => setTimeout(r, 200));
    }
    if (Store.outbox.length) throw new Error('Some changes are still waiting to sync. Check your connection and try again.');
  };
  /** Aksi server langsung (bukan antrean). */
  Store.action = async (name, data, opts) => {
    await Store.drain();
    const r = await API.call(name, data, opts);
    writeSeq++;
    return r;
  };

  const upsert = (arr, match, row) => { const i = arr.findIndex(match); if (i >= 0) arr[i] = row; else arr.push(row); };
  Store.upsert = upsert;

  function applyLocal(op) {
    const d = Store.data, x = op.data;
    if (!d) return;
    const me = d.user.role === 'siswa' && d.students[0] ? d.students[0].student_id : '';
    const inTerm = tcId => d.termChars.some(t => t.tc_id === tcId);
    switch (op.type) {
      case 'actionLog': {
        if (!inTerm(x.tcId)) return;
        d.myLogs[x.tcId + '|' + x.tanggal] = x.p.slice();
        const tc = d.termChars.find(t => t.tc_id === x.tcId);
        const i = [0, 1, 2, 3, 4].find(n => Store.addDays(tc.action_mulai, n) === x.tanggal);
        let row = d.actions.find(r => r[0] === me && r[1] === x.tcId);
        if (!row) { row = [me, x.tcId, null, null, null, null, null]; d.actions.push(row); }
        row[2 + i] = x.p.reduce((a, b) => a + b, 0);
        tc.locked = true;
        break;
      }
      case 'observation':
        if (!inTerm(x.tcId)) return;
        x.rows.forEach(r => {
          const full = r.o.every(v => v !== '');
          upsert(d.observations, y => y[0] === r.studentId && y[1] === x.tcId,
            [r.studentId, x.tcId, r.o.slice(), full ? r.o.reduce((a, b) => a + Number(b), 0) : '', r.final ? 'final' : 'draft']);
        });
        break;
      case 'manualScore':
        if (!inTerm(x.tcId)) return;
        x.rows.forEach(r => {
          const old = d.manual.find(y => y[0] === r.studentId && y[1] === x.tcId) || [r.studentId, x.tcId, '', '', ''];
          upsert(d.manual, y => y[0] === r.studentId && y[1] === x.tcId,
            [r.studentId, x.tcId, r.B !== undefined ? r.B : old[2], r.E !== undefined ? r.E : old[3], r.note !== undefined ? r.note : old[4]]);
        });
        break;
      case 'materialView':
        if (!d.views.some(v => v[0] === me && v[1] === x.materialId)) d.views.push([me, x.materialId]);
        break;
      case 'followup':
        upsert(d.followups, f => f.followup_id === x.followup_id, {
          followup_id: x.followup_id, student_id: x.studentId, term_id: x.termId, target: x.target, catatan: x.catatan,
          penanggung_jawab: x.penanggung_jawab, target_tanggal: x.target_tanggal, status: x.status
        });
        break;
      case 'followupDelete':
        d.followups = d.followups.filter(f => f.followup_id !== x.followup_id);
        break;
      case 'comment': {
        const r = d.reports.find(y => y.report_id === x.reportId);
        if (r) r[x.group.toLowerCase() + '_comment'] = x.text;
        break;
      }
      case 'notifRead':
        d.notifications.forEach(n => { if (x.ids.includes(n.notif_id)) n.dibaca = n.dibaca || 'y'; });
        break;
      case 'reopen':
        if (inTerm(x.tcId)) upsert(d.reopens, r => r[0] === x.studentId && r[1] === x.tcId && r[2] === x.tanggal, [x.studentId, x.tcId, x.tanggal, Store.addDays(Store.today(), 1)]);
        break;
    }
  }

  // ---------- Tanggal ----------
  let todayAt = 0, todayVal = '';
  Store.today = () => {
    // Disimpan sebentar: fungsi ini dipanggil ribuan kali saat merekap banyak siswa
    if (Date.now() - todayAt < 15000) return todayVal;
    todayAt = Date.now();
    return (todayVal = readToday());
  };
  const readToday = () => {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: (Store.data && Store.data.config.timeZone) || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  };
  /** Batas akhir mengisi Action: 1 bulan kalender setelah karakter selesai (minimal Minggu pekan Action). */
  Store.actionDeadline = tc => {
    const week = Store.addDays(tc.action_mulai, 6);
    if (!tc.selesai) return week;
    const [y, m, d] = tc.selesai.split('-').map(Number);
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const month = new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
    return month > week ? month : week;
  };
  Store.addDays = (iso, n) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  // ---------- Indeks ----------
  Store.idx = () => {
    if (indexCache) return indexCache;
    const d = Store.data;
    const by = (arr, key) => { const m = {}; arr.forEach(x => { m[x[key]] = x; }); return m; };
    const pair = arr => { const m = {}; arr.forEach(r => { m[r[0] + '|' + r[1]] = r; }); return m; };
    const ix = {
      students: by(d.students, 'student_id'), chars: by(d.characters, 'char_id'), users: by(d.users, 'user_id'),
      classes: by(d.classes, 'class_id'), dorms: by(d.dorms, 'dorm_id'), tcs: by(d.termChars, 'tc_id'),
      terms: by(d.terms, 'term_id'), assess: by(d.assessments, 'assess_id'), materials: by(d.materials, 'material_id'),
      actions: pair(d.actions), obs: pair(d.observations), manual: pair(d.manual),
      reports: by(d.reports, 'student_id'), viewed: {}, answers: {}, quiz: {}, reopen: {}, matByTc: {}, assessByTc: {}
    };
    d.views.forEach(v => { ix.viewed[v[0] + '|' + v[1]] = true; });
    d.materials.forEach(m => { (ix.matByTc[m.tc_id] = ix.matByTc[m.tc_id] || []).push(m); });
    d.assessments.forEach(a => { (ix.assessByTc[a.tc_id] = ix.assessByTc[a.tc_id] || []).push(a); });
    d.answers.forEach(a => { ix.answers[a[0] + '|' + a[1]] = a; });
    const today = Store.today();
    d.reopens.forEach(r => { if (r[3] >= today) ix.reopen[r[0] + '|' + r[1] + '|' + r[2]] = ix.reopen[r[0] + '|' + r[1]] = true; });
    ix.tcList = d.termChars.slice().sort((a, b) => {
      const ca = ix.chars[a.char_id] || {}, cb = ix.chars[b.char_id] || {};
      return UI.VALUES.indexOf(ca.value) - UI.VALUES.indexOf(cb.value) || String(a.mulai).localeCompare(b.mulai);
    });
    return (indexCache = ix);
  };

  // ---------- Rumus nilai (cermin Rapor.gs) ----------
  const Calc = window.Calc = {};
  Calc.round = x => Math.floor(x + 0.5 + 1e-9);
  Calc.pred = n => n === null || n === undefined ? '' : n >= 94 ? 'E' : n >= 87 ? 'VG' : n >= 80 ? 'G' : 'NI';
  Calc.avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  // Materi dan kuis berlaku untuk semua siswa (class_id & dorm_id kosong), atau untuk kelas/asrama tertentu (data lama).
  const forStudent = (o, s) => (!o.class_id && !o.dorm_id) || (o.class_id && o.class_id === s.class_id) || (o.dorm_id && o.dorm_id === s.dorm_id);
  Calc.materialsFor = (s, tcId) => (Store.idx().matByTc[tcId] || []).filter(m => forStudent(m, s));
  Calc.assessFor = (s, tcId) => {
    const list = (Store.idx().assessByTc[tcId] || []).filter(a => forStudent(a, s)), ix = Store.idx();
    // kuis yang sudah dikerjakan siswa didahulukan, lalu kuis untuk semua siswa
    return list.find(a => ix.answers[s.student_id + '|' + a.assess_id]) || list.find(a => !a.class_id && !a.dorm_id) || list[0];
  };

  Calc.char = (s, tc) => {
    const ix = Store.idx(), sid = s.student_id, k = sid + '|' + tc.tc_id;
    const mats = Calc.materialsFor(s, tc.tc_id);
    const A = mats.some(m => ix.viewed[sid + '|' + m.material_id]);
    const man = ix.manual[k];
    const as = Calc.assessFor(s, tc.tc_id);
    const ans = as && as.status === 'Published' ? ix.answers[sid + '|' + as.assess_id] : null;
    const B = man && man[2] !== '' ? Number(man[2]) : ans ? Number(ans[2]) : null;
    const row = ix.actions[k];
    const days = row ? row.slice(2) : [null, null, null, null, null];
    const filled = days.filter(v => v !== null).length;
    const C = days.reduce((n, v) => n + (v || 0), 0);
    const Cdone = !!tc.action_mulai && (filled === 5 || (Store.today() > Store.actionDeadline(tc) && !ix.reopen[k]));
    const ob = ix.obs[k];
    const D = ob && ob[4] === 'final' && ob[3] !== '' ? Number(ob[3]) : null;
    const E = man && man[3] !== '' ? Number(man[3]) : null;
    const complete = B !== null && D !== null && E !== null && Cdone;
    return { A, B, C, D, E, days, filled, Cdone, complete, total: complete ? B + C + D + E : null, obs: ob, manual: man, quiz: as, answer: ans };
  };

  Calc.student = (s) => {
    const ix = Store.idx();
    const memo = ix.calc || (ix.calc = {});
    if (memo[s.student_id]) return memo[s.student_id];
    const res = { chars: [], values: {}, preds: {}, groups: {}, missing: { Spiritual: [], Social: [] }, done: 0 };
    const val = {}, grp = { Spiritual: [], Social: [] }, partial = {};
    ix.tcList.forEach(tc => {
      const ch = ix.chars[tc.char_id];
      if (!ch) return;
      const sk = Calc.char(s, tc);
      res.chars.push(Object.assign({ tc, ch }, sk));
      if (sk.complete) { res.done++; (val[ch.value] = val[ch.value] || []).push(sk.total); grp[ch.kelompok].push(sk.total); }
      else { res.missing[ch.kelompok].push(ch.nama_karakter); partial[ch.value] = true; }
    });
    UI.VALUES.forEach(v => {
      if (!val[v]) return;
      res.values[v] = Calc.round(Calc.avg(val[v]));
      if (!partial[v]) res.preds[v] = Calc.pred(res.values[v]);
    });
    ['Spiritual', 'Social'].forEach(g => { if (grp[g].length && !res.missing[g].length) res.groups[g] = Calc.round(Calc.avg(grp[g])); });
    const all = res.chars.filter(c => c.complete).map(c => c.total);
    res.average = all.length ? Math.round(Calc.avg(all) * 10) / 10 : null;
    res.complete = res.chars.length > 0 && res.done === res.chars.length;
    return (memo[s.student_id] = res);
  };

  Calc.reportState = r => {
    if (!r) return { key: 'None', label: 'No draft' };
    if (r.status === 'Draft' && (r.spiritual_submitted || r.social_submitted)) return { key: 'Submitted', label: r.spiritual_submitted && r.social_submitted ? 'Submitted' : 'Partly submitted' };
    return { key: r.status, label: r.status };
  };
  Calc.locked = (r, group) => !!r && (r.status === 'Approved' || r.status === 'Published' || !!r[group.toLowerCase() + '_verified']);
})();

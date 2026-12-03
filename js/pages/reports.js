/* Laporan: W-17 Rapor A4, W-18 Progres & rekap, W-19 Analitik, W-20 Tindak lanjut */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const d = () => Store.data;
  const classText = s => { const c = Store.idx().classes[s.class_id]; return c ? c.grade + c.nama_kelas : '–'; };
  const dormText = s => (Store.idx().dorms[s.dorm_id] || {}).nama_asrama || '–';
  const stamp = () => { const t = Store.idx().terms[d().termId]; return t ? `Term ${t.term} · ${t.tahun_ajaran}` : ''; };
  const noTerm = title => UI.header(title) + UI.empty('No term yet', 'Reports appear once a term has been created.', 'calendar');

  // ---------- Dipakai bersama ----------
  Pages.applyReports = (reports) => {
    (reports || []).forEach(r => { if (r.term_id === d().termId) Store.upsert(d().reports, x => x.report_id === r.report_id, r); });
    Store.changed();
  };
  Pages.previewReport = (rep) => {
    if (!rep) return;
    UI.modal({
      title: 'Report Preview', wide: true, cancel: 'Close', ok: 'Print', body: Report.preview(rep),
      mounted: f => requestAnimationFrame(() => Report.fit(f)), onOk() { Report.print([rep]); }
    });
  };
  Pages.reportAction = async (action, ids, extra, rethrow) => {
    if (!ids.length) return;
    try {
      const res = await Store.action('reportAction', Object.assign({ action, reportIds: ids }, extra || {}), { timeout: 150000 });
      const ok = res.results.filter(r => r.ok), bad = res.results.filter(r => !r.ok);
      Pages.applyReports(ok.map(r => r.report));
      if (!ok.length && bad.length) throw new Error(bad[0].message);
      const done = { submit: 'submitted', verify: 'verified', approve: 'approved', publish: 'published', return: 'returned', revise: 'sent back for revision' }[action];
      UI.toast(`${ok.length} report(s) ${done}.${bad.length ? ` ${bad.length} skipped: ${bad[0].message}` : ''}`, bad.length ? 'info' : 'success');
      if (bad.length) Store.refresh().catch(() => {});
    } catch (e) {
      Store.refresh().catch(() => {});
      if (rethrow) throw e;
      UI.toast(e.message, 'error');
    }
  };

  /** Tren antar term. Data diambil sekali lalu disimpan di memori; term berjalan dihitung lokal. */
  Pages.trendReset = () => { Store.trendCache = {}; };
  Pages.trend = (year, studentIds) => {
    if (!year) return '<p class="page-sub">No academic year selected.</p>';
    let c = Store.trendCache[year];
    if (!c) {
      c = Store.trendCache[year] = { loading: true };
      const done = () => { if (Store.trendCache[year] === c) App.dataChanged(); };
      API.call('trend', { tahun_ajaran: year }, { timeout: 90000 })
        .then(r => { c.loading = false; c.data = r; done(); })
        .catch(e => { c.loading = false; c.error = e.message; done(); });
    }
    if (c.loading) return '<div class="skeleton h-56" aria-busy="true" aria-label="Loading trend"></div>';
    if (c.error) return `<div class="flex flex-col items-center gap-sm py-md"><p class="page-sub">${esc(c.error)}</p><button type="button" class="btn-secondary" data-act="trendRetry">${icon('refresh-cw')} Retry</button></div>`;
    const ids = new Set(studentIds), terms = c.data.terms;
    if (!terms.length) return '<p class="page-sub text-center py-md">No term data yet.</p>';
    const series = {};
    UI.VALUES.forEach((v, i) => {
      series[v] = terms.map(t => {
        const list = t.term_id === d().termId
          ? d().students.filter(s => ids.has(s.student_id)).map(s => Calc.student(s).values[v]).filter(x => x !== undefined)
          : c.data.rows.filter(r => r[1] === t.term_id && ids.has(r[0]) && r[2 + i] !== null).map(r => r[2 + i]);
        const a = Calc.avg(list);
        return a === null ? null : Calc.round(a);
      });
    });
    if (!UI.VALUES.some(v => series[v].some(x => x !== null))) return '<p class="page-sub text-center py-md">No scores yet.</p>';
    return Charts.line(terms.map(t => 'Term ' + t.term), series);
  };

  // ---------- W-17 Rapor A4 ----------
  const printList = () => {
    const ix = Store.idx();
    return Pages.filtered().map(s => ({ s, r: ix.reports[s.student_id] })).filter(x => x.r);
  };
  App.page('print', App.STAFF, {
    render({ state, params }) {
      if (!Store.idx().terms[d().termId]) return noTerm('Printable A4 Character Report');
      const list = printList();
      const cur = list.find(x => x.s.student_id === (state.sid || params.sid)) || list[0];
      const official = list.filter(x => x.r.status === 'Published' || x.r.status === 'Approved').length;
      return `${UI.header('Printable A4 Character Report', 'Official monochrome A4 layout, one page per student · ' + stamp(), Pages.filterBar())}
        ${cur ? `<div class="card p-md flex flex-wrap items-end gap-sm">
            <div class="w-72 max-w-full">${UI.select('sid', list.map(x => [x.s.student_id, `${x.s.nama} (${classText(x.s)}) — ${Calc.reportState(x.r).label}`]), cur.s.student_id, 'Student', 'data-change="sid"')}</div>
            <div class="flex-1"></div>
            <button type="button" class="btn-secondary" data-act="print">${icon('printer')} Print</button>
            <button type="button" class="btn-secondary" data-act="printAll">${icon('printer')} Print All Shown (${list.length})</button>
            <button type="button" class="btn-primary" data-act="pdf">${icon('download')} Generate Official PDF</button></div>
          ${official < list.length ? UI.banner(`${list.length - official} of ${list.length} report(s) are not approved yet and print with a DRAFT mark.`, 'info', 'info') : ''}
          <div class="max-w-[820px] w-full mx-auto">${Report.preview(cur.r)}</div>`
        : UI.empty('No report to print', 'Report drafts are created on the Recap & Comments page.', 'printer')}`;
    },
    mounted(main) { Report.fit(main); },
    change: Object.assign({ sid(el, e, { state }) { state.sid = el.value; el.blur(); App.render(); } }, Pages.filterHandlers),
    on: {
      print(el, e, { state, params }) { const l = printList(); Report.print([(l.find(x => x.s.student_id === (state.sid || params.sid)) || l[0]).r]); },
      printAll() { Report.print(printList().map(x => x.r)); },
      pdf(el, e, { state, params }) { const l = printList(); Report.pdf((l.find(x => x.s.student_id === (state.sid || params.sid)) || l[0]).r.report_id, el); }
    }
  });

  // ---------- Ekspor tabel ----------
  function exportButtons() {
    return `<button type="button" class="btn-secondary" data-act="xlsx">${icon('download')} Excel</button><button type="button" class="btn-secondary" data-act="pdfTable">${icon('printer')} PDF</button>`;
  }
  const excel = (name, t) => Xlsx.download(`${name} ${stamp().replace(/[\/·]/g, '-')}.xlsx`, [{ name: name.slice(0, 31), rows: [t.head].concat(t.rows) }]);
  const nul = v => v === null || v === undefined ? '' : v;

  // ---------- W-18 Progres & rekap nilai ----------
  function scoreTable(state) {
    const ix = Store.idx(), view = state.view || 'scores', q = (state.q || '').trim().toLowerCase();
    const students = Pages.filtered().filter(s => !q || s.nama.toLowerCase().includes(q) || s.student_id.toLowerCase().includes(q));
    const tcOk = k => (!state.value || k.ch.value === state.value) && (!state.tc || k.tc.tc_id === state.tc);
    const items = [];
    students.forEach(s => Calc.student(s).chars.filter(tcOk).forEach(k => {
      const pred = k.complete ? Calc.pred(k.total) : '';
      if (state.pred && (state.pred === 'Incomplete' ? k.complete : pred !== state.pred)) return;
      items.push({ s, k, pred });
    }));
    const base = ['Student ID', 'Name', 'Class', 'Dormitory', 'Value', 'Character'];
    const head = view === 'scores' ? base.concat(['B', 'C', 'D', 'E', 'Total', 'Predicate']) : base.concat(['A Learning', 'B Assessment', 'C Action', 'D Observation', 'E Reflection', 'Missing']);
    const row = ({ s, k, pred }) => {
      const b = [s.student_id, s.nama, classText(s), dormText(s), k.ch.value, k.ch.nama_karakter];
      if (view === 'scores') return b.concat([nul(k.B), k.filled || k.Cdone ? k.C : '', nul(k.D), nul(k.E), nul(k.total), pred ? UI.PRED[pred].label : 'Incomplete']);
      const done = [k.A, k.B !== null, k.Cdone, k.D !== null, k.E !== null];
      return b.concat([k.A ? 'Done' : '-', k.B !== null ? 'Done' : '-', k.Cdone ? 'Done' : k.filled + '/5', k.D !== null ? 'Done' : '-', k.E !== null ? 'Done' : '-', done.map((x, i) => x ? '' : 'ABCDE'[i]).filter(Boolean).join(', ')]);
    };
    return { items, head, row, view, ix };
  }
  App.page('scores', App.STAFF, {
    render({ state }) {
      if (!Store.idx().terms[d().termId]) return noTerm('Progress & Recap');
      const t = scoreTable(state), ix = t.ix, limit = state.limit || 100;
      const shown = t.items.slice(0, limit);
      const cells = it => {
        const r = t.row(it);
        const lead = `<td><span class="block font-semibold whitespace-nowrap">${esc(it.s.nama)}</span><span class="text-caption text-on-surface-variant">${esc(it.s.student_id)} · ${esc(classText(it.s))}</span></td><td><span class="block">${esc(it.k.ch.nama_karakter)}</span>${UI.valueChip(it.k.ch.value)}</td>`;
        if (t.view === 'scores') return lead + r.slice(6, 11).map((v, i) => `<td class="text-center ${i === 4 ? 'font-semibold' : ''}">${UI.score(v)}</td>`).join('') + `<td>${it.pred ? UI.pred(it.pred) : UI.pred('')}</td>`;
        return lead + r.slice(6, 11).map(v => `<td class="text-center">${v === 'Done' ? `<span class="inline-flex text-excellent-text" title="Done">${icon('check-circle-2', 'w-5 h-5')}<span class="sr-only">Done</span></span>` : `<span class="text-on-surface-variant">${esc(v)}</span>`}</td>`).join('') + `<td>${r[11] ? `<span class="badge bg-warning-container text-on-warning-container">${esc(r[11])}</span>` : '<span class="badge bg-excellent-bg text-excellent-text">Complete</span>'}</td>`;
      };
      const heads = t.view === 'scores' ? ['Student', 'Character', 'B /10', 'C /25', 'D /50', 'E /15', 'Total', 'Predicate'] : ['Student', 'Character', 'A', 'B', 'C', 'D', 'E', 'Missing'];
      return `${UI.header('Progress & Recap', 'Cycle progress and scores · ' + stamp(), exportButtons())}
        <div class="flex border-b border-outline" role="tablist">${[['scores', 'Score Recap'], ['progress', 'Cycle Progress']].map(v => `<button type="button" role="tab" class="tab" aria-selected="${t.view === v[0]}" data-act="view" data-v="${v[0]}">${v[1]}</button>`).join('')}</div>
        <div class="flex flex-wrap gap-sm">
          <label class="block w-60 max-w-full"><span class="sr-only">Search</span><input class="input" type="search" placeholder="Search name or ID…" value="${esc(state.q || '')}" data-input="q" data-fk="q"></label>
          ${Pages.filterBar()}
          <div class="w-44">${UI.select('value', [['', 'All values']].concat(UI.VALUES.map(v => [v, v])), state.value || '', '', 'data-change="f"')}</div>
          <div class="w-56">${UI.select('tc', [['', 'All characters']].concat(ix.tcList.map(x => [x.tc_id, ix.chars[x.char_id].nama_karakter])), state.tc || '', '', 'data-change="f"')}</div>
          ${t.view === 'scores' ? `<div class="w-48">${UI.select('pred', [['', 'All predicates'], ['E', 'Excellent'], ['VG', 'Very Good'], ['G', 'Good'], ['NI', 'Need Improvement'], ['Incomplete', 'Incomplete']], state.pred || '', '', 'data-change="f"')}</div>` : ''}
        </div>
        <p class="page-sub">${t.items.length} row(s)</p>
        ${t.items.length ? `<section class="card tbl-wrap"><table class="tbl min-w-[760px]"><thead><tr>${heads.map((h, i) => `<th class="${i > 1 && i < 7 ? 'text-center' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${shown.map(it => `<tr>${cells(it)}</tr>`).join('')}</tbody></table></section>
          ${t.items.length > shown.length ? `<button type="button" class="btn-secondary self-center" data-act="more">Show more (${t.items.length - shown.length} left)</button>` : ''}`
        : UI.empty('Nothing matches', 'Change the filters or search term.', 'search')}`;
    },
    input: { q: UI.debounce((el, e, { state }) => { state.q = el.value; state.limit = 100; App.render(); }, 180) },
    change: Object.assign({ f(el, e, { state }) { state[el.name] = el.value; state.limit = 100; el.blur(); App.render(); } }, Pages.filterHandlers),
    on: {
      view(el, e, { state }) { state.view = el.dataset.v; state.pred = ''; App.render(); },
      more(el, e, { state }) { state.limit = (state.limit || 100) + 200; App.render(); },
      xlsx(el, e, { state }) { const t = scoreTable(state); excel(t.view === 'scores' ? 'Score Recap' : 'Cycle Progress', { head: t.head, rows: t.items.map(t.row) }); },
      pdfTable(el, e, { state }) { const t = scoreTable(state); Report.printTable(t.view === 'scores' ? 'Score Recap' : 'Cycle Progress', stamp(), t.head, t.items.map(t.row)); }
    }
  });

  // ---------- W-19 Analitik ----------
  function comparison(by) {
    const ix = Store.idx(), groups = {};
    Pages.filtered().forEach(s => {
      const label = by === 'dorm' ? dormText(s) : by === 'grade' ? 'Grade ' + ((ix.classes[s.class_id] || {}).grade || '–') : 'Grade ' + classText(s);
      const g = groups[label] || (groups[label] = {});
      const v = Calc.student(s).values;
      UI.VALUES.forEach(n => { if (v[n] !== undefined) (g[n] = g[n] || []).push(v[n]); });
    });
    return Object.keys(groups).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(label => {
      const values = {};
      Object.keys(groups[label]).forEach(n => { values[n] = Math.round(Calc.avg(groups[label][n]) * 10) / 10; });
      return { label, values };
    });
  }
  const compTable = by => ({ head: [by === 'dorm' ? 'Dormitory' : by === 'grade' ? 'Grade' : 'Class'].concat(UI.VALUES), rows: comparison(by).map(r => [r.label].concat(UI.VALUES.map(v => nul(r.values[v])))) });

  App.page('analytics', App.STAFF, {
    render({ state }) {
      const ix = Store.idx(), term = ix.terms[d().termId];
      if (!term) return noTerm('Analytics');
      const students = Pages.filtered();
      if (!students.length) return UI.header('Analytics', stamp(), Pages.filterBar()) + UI.empty('No students', 'Change the filters.', 'users');
      const cur = students.find(s => s.student_id === state.sid) || students[0];
      const rk = Calc.student(cur), by = state.by || 'class', rows = comparison(by);
      const trendFor = state.trendFor || 'student';
      return `${UI.header('Analytics', 'Five value profile, comparison and development · ' + stamp(), Pages.filterBar())}
        <div class="grid xl:grid-cols-2 gap-lg items-start">
          <section class="card-p flex flex-col gap-md" id="sec-radar"><div class="flex flex-wrap items-center justify-between gap-sm"><h2 class="text-title-md">Five Value Profile</h2><button type="button" class="btn-ghost" data-act="printSec" data-id="sec-radar" data-title="Five Value Profile — ${esc(cur.nama)}">${icon('printer')} PDF</button></div>
            <div data-noprint>${UI.select('sid', students.map(s => [s.student_id, `${s.nama} (${classText(s)})`]), cur.student_id, 'Student', 'data-change="sid"')}</div>
            <div data-chart>${Charts.radar(rk.values)}
            <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Value</th><th class="text-center">Score</th><th>Predicate</th></tr></thead><tbody>${UI.VALUES.map(v => `<tr><td>${UI.valueChip(v)}</td><td class="text-center">${UI.score(rk.values[v])}</td><td>${UI.pred(rk.preds[v])}</td></tr>`).join('')}</tbody></table></div></div></section>
          <section class="card-p flex flex-col gap-md" id="sec-comp"><div class="flex flex-wrap items-center justify-between gap-sm"><h2 class="text-title-md">Comparison</h2><div class="flex gap-xs"><button type="button" class="btn-ghost" data-act="xlsx">${icon('download')} Excel</button><button type="button" class="btn-ghost" data-act="printSec" data-id="sec-comp" data-title="Average Value Comparison">${icon('printer')} PDF</button></div></div>
            <div class="flex gap-xs" role="tablist" data-noprint>${[['class', 'By Class'], ['dorm', 'By Dormitory'], ['grade', 'By Grade']].map(b => `<button type="button" role="tab" class="tab" aria-selected="${by === b[0]}" data-act="by" data-v="${b[0]}">${b[1]}</button>`).join('')}</div>
            <div data-chart>${Charts.groupBars(rows)}</div></section>
        </div>
        <section class="card-p flex flex-col gap-md" id="sec-trend"><div class="flex flex-wrap items-center justify-between gap-sm"><h2 class="text-title-md">Development Term I–IV · ${esc(term.tahun_ajaran)}</h2><button type="button" class="btn-ghost" data-act="printSec" data-id="sec-trend" data-title="Score Trend ${esc(term.tahun_ajaran)} — ${esc(trendFor === 'student' ? cur.nama : 'group average')}">${icon('printer')} PDF</button></div>
          <div class="flex gap-xs" role="tablist" data-noprint><button type="button" role="tab" class="tab" aria-selected="${trendFor === 'student'}" data-act="trendFor" data-v="student">Selected student</button><button type="button" role="tab" class="tab" aria-selected="${trendFor === 'group'}" data-act="trendFor" data-v="group">All shown (${students.length})</button></div>
          <div data-chart>${Pages.trend(term.tahun_ajaran, trendFor === 'student' ? [cur.student_id] : students.map(s => s.student_id))}</div></section>`;
    },
    change: Object.assign({ sid(el, e, { state }) { state.sid = el.value; el.blur(); App.render(); } }, Pages.filterHandlers),
    on: {
      by(el, e, { state }) { state.by = el.dataset.v; App.render(); },
      trendFor(el, e, { state }) { state.trendFor = el.dataset.v; App.render(); },
      trendRetry() { Pages.trendReset(); App.render(); },
      xlsx(el, e, { state }) { excel('Value Comparison', compTable(state.by || 'class')); },
      printSec(el) {
        const sec = document.getElementById(el.dataset.id);
        Report.printHtml(`<div style="color:#000"><h1 style="font-size:14pt;font-weight:700">${esc(el.dataset.title)}</h1><p style="margin-bottom:10px">${esc(stamp())}</p>${sec.querySelector('[data-chart]').innerHTML}</div>`);
      }
    }
  });

  // ---------- W-20 Tindak lanjut ----------
  const FSTATUS = ['Open', 'In Progress', 'Done'];
  function followData(state) {
    const ix = Store.idx(), shown = Pages.filtered(), ids = new Set(shown.map(s => s.student_id));
    const ni = shown.map(s => ({ s, items: Pages.niItems(s).filter(i => !state.value || i.value === state.value) })).filter(x => x.items.length);
    const notes = d().followups.filter(f => ids.has(f.student_id) && (!state.status || f.status === state.status))
      .sort((a, b) => FSTATUS.indexOf(a.status) - FSTATUS.indexOf(b.status) || String(a.target_tanggal || '9').localeCompare(b.target_tanggal || '9'));
    return { ix, shown, ni, notes };
  }
  const followTable = state => {
    const { ix, notes, ni } = followData(state);
    const head = ['Student ID', 'Name', 'Class', 'Need Improvement', 'Target', 'Note', 'Person in charge', 'Target date', 'Status'];
    const rows = [];
    const ids = new Set(ni.map(x => x.s.student_id).concat(notes.map(n => n.student_id)));
    ids.forEach(id => {
      const s = ix.students[id], items = (ni.find(x => x.s === s) || { items: [] }).items.map(i => `${i.label} (${i.score})`).join(', ');
      const mine = notes.filter(n => n.student_id === id);
      (mine.length ? mine : [{}]).forEach(n => rows.push([id, s.nama, classText(s), items, nul(n.target), nul(n.catatan), nul(n.penanggung_jawab), nul(n.target_tanggal), nul(n.status)]));
    });
    return { head, rows };
  };
  function followModal(sid, existing, preset) {
    const ix = Store.idx(), s = ix.students[sid];
    const items = Pages.niItems(s);
    const targets = [...new Set(items.map(i => i.label).concat(UI.VALUES, Calc.student(s).chars.map(c => c.ch.nama_karakter), existing ? [existing.target] : []))];
    const f = existing || { target: preset || targets[0], catatan: '', penanggung_jawab: d().user.nama, target_tanggal: Store.addDays(Store.today(), 14), status: 'Open' };
    UI.modal({
      title: `Follow-up · ${s.nama}`, ok: 'Save',
      body: `${UI.select('target', targets.map(t => [t, t]), f.target, 'Character or value')}
        <label class="block"><span class="label">Note / action plan</span><textarea class="input" name="catatan" rows="4" maxlength="1000">${esc(f.catatan)}</textarea></label>
        ${UI.field('Person in charge', 'penanggung_jawab', f.penanggung_jawab, 'maxlength="100"')}
        <div class="grid grid-cols-2 gap-md">${UI.field('Target date', 'target_tanggal', f.target_tanggal, 'type="date"')}${UI.select('status', FSTATUS.map(x => [x, x]), f.status, 'Status')}</div>`,
      onOk(v) {
        if (!v.catatan.trim() || !v.penanggung_jawab.trim()) UI.modalError('Note and person in charge are required.');
        const id = existing ? existing.followup_id : UI.uid('F');
        Store.queue('followup', { followup_id: id, studentId: sid, termId: d().termId, target: v.target, catatan: v.catatan.trim(), penanggung_jawab: v.penanggung_jawab.trim(), target_tanggal: v.target_tanggal, status: v.status }, 'followup|' + id);
        UI.toast('Follow-up saved.');
      }
    }).then(() => App.render());
  }
  App.page('followup', App.STAFF, {
    render({ state, params }) {
      if (!Store.idx().terms[d().termId]) return noTerm('Follow-Up');
      const sid = params.sid && Store.idx().students[params.sid] ? params.sid : '';
      const { ix, ni, notes } = followData(state);
      const ordered = sid ? ni.slice().sort((a, b) => (b.s.student_id === sid) - (a.s.student_id === sid)) : ni;
      return `${UI.header('Follow-Up', 'Students in Need Improvement and the action taken · ' + stamp(), exportButtons())}
        <div class="flex flex-wrap gap-sm">${Pages.filterBar()}
          <div class="w-44">${UI.select('value', [['', 'All values']].concat(UI.VALUES.map(v => [v, v])), state.value || '', '', 'data-change="f"')}</div>
          <div class="w-44">${UI.select('status', [['', 'All statuses']].concat(FSTATUS.map(v => [v, v])), state.status || '', '', 'data-change="f"')}</div></div>
        <div class="grid lg:grid-cols-2 gap-lg items-start">
          <section class="card"><h2 class="text-title-md p-md border-b border-outline">Need Improvement (${ni.length})</h2>
            ${ni.length ? `<ul class="divide-y divide-outline">${ordered.map(x => `<li class="p-md flex flex-col gap-sm ${x.s.student_id === sid ? 'bg-primary-container' : ''}"><div class="flex items-start justify-between gap-sm"><div><p class="font-semibold">${esc(x.s.nama)}</p><p class="text-caption text-on-surface-variant">${esc(classText(x.s))} · ${esc(dormText(x.s))}</p></div><button type="button" class="btn-secondary" data-act="add" data-id="${esc(x.s.student_id)}">${icon('plus')} Follow-up</button></div>
              <div class="flex flex-wrap gap-xs">${x.items.map(i => `<span class="badge bg-need-improvement-bg text-need-improvement-text">${esc(i.label)} · ${i.score}</span>`).join('')}</div></li>`).join('')}</ul>` : '<p class="p-lg text-center page-sub">No student is in Need Improvement for these filters.</p>'}
            <div class="p-md border-t border-outline flex flex-wrap items-end gap-sm"><div class="flex-1 min-w-[180px]">${UI.select('any', [['', 'Add for another student…']].concat(Pages.filtered().map(s => [s.student_id, s.nama])), '', '', 'data-change="any"')}</div></div></section>
          <section class="card"><h2 class="text-title-md p-md border-b border-outline">Follow-Up Notes (${notes.length})</h2>
            ${notes.length ? `<ul class="divide-y divide-outline">${notes.map(f => { const s = ix.students[f.student_id]; const late = f.status !== 'Done' && f.target_tanggal && f.target_tanggal < Store.today(); return `<li class="p-md flex flex-col gap-sm"><div class="flex items-start justify-between gap-sm"><div class="min-w-0"><p class="font-semibold">${esc(s.nama)} · ${esc(f.target)}</p><p class="text-caption ${late ? 'text-error font-semibold' : 'text-on-surface-variant'}">${esc(f.penanggung_jawab)} · target ${UI.date(f.target_tanggal, true)}${late ? ' (overdue)' : ''}</p></div>${UI.status(f.status)}</div><p>${esc(f.catatan)}</p>
              <div class="flex flex-wrap gap-xs justify-end"><div class="w-40">${UI.select('st' + f.followup_id, FSTATUS.map(x => [x, x]), f.status, '', `data-change="st" data-id="${esc(f.followup_id)}"`)}</div><button type="button" class="btn-icon" data-act="edit" data-id="${esc(f.followup_id)}" aria-label="Edit follow-up">${icon('edit-3')}</button><button type="button" class="btn-icon hover:!text-error" data-act="del" data-id="${esc(f.followup_id)}" aria-label="Delete follow-up">${icon('trash-2')}</button></div></li>`; }).join('')}</ul>` : '<p class="p-lg text-center page-sub">No follow-up recorded yet.</p>'}</section>
        </div>`;
    },
    change: Object.assign({
      f(el, e, { state }) { state[el.name] = el.value; el.blur(); App.render(); },
      any(el) { const id = el.value; el.value = ''; el.blur(); if (id) followModal(id); },
      st(el) {
        const f = d().followups.find(x => x.followup_id === el.dataset.id);
        el.blur();
        Store.queue('followup', { followup_id: f.followup_id, studentId: f.student_id, termId: f.term_id, target: f.target, catatan: f.catatan, penanggung_jawab: f.penanggung_jawab, target_tanggal: f.target_tanggal, status: el.value }, 'followup|' + f.followup_id);
        App.render();
      }
    }, Pages.filterHandlers),
    on: {
      add(el) { followModal(el.dataset.id); },
      edit(el) { const f = d().followups.find(x => x.followup_id === el.dataset.id); followModal(f.student_id, f); },
      async del(el) {
        if (!(await UI.confirm('Delete follow-up?', 'This note will be removed.', 'Delete', 'btn-danger'))) return;
        Store.queue('followupDelete', { followup_id: el.dataset.id });
        App.render();
      },
      xlsx(el, e, { state }) { excel('Follow-Up', followTable(state)); },
      pdfTable(el, e, { state }) { const t = followTable(state); Report.printTable('Follow-Up Report', stamp(), t.head, t.rows); }
    }
  });
})();

/* Halaman pimpinan: W-13 Dashboard, W-14 Setup term, W-15 Perilaku & jadwal, W-16 Verifikasi & persetujuan */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const L = App.LEADER;
  const d = () => Store.data;
  const ownGroups = role => role === 'superadmin' ? ['Social', 'Spiritual'] : role === 'wakasis' ? ['Social'] : role === 'kaasrama' ? ['Spiritual'] : [];
  const isAdmin = role => role === 'superadmin' || role === 'wakasis';
  const ownFirst = (ix, groups) => (a, b) => groups.includes(ix.chars[b.char_id].kelompok) - groups.includes(ix.chars[a.char_id].kelompok);
  /** Pilihan karakter = data tersimpan + centang yang belum disimpan (hanya kelompok yang dikelola). */
  function selection(state, groups) {
    const ix = Store.idx(), edit = (state.sel || {})[d().termId] || {};
    const kel = c => (ix.chars[c] || {}).kelompok;
    const all = d().termChars.map(t => t.char_id), saved = all.filter(c => groups.includes(kel(c)));
    const sel = saved.filter(c => edit[c] !== false).concat(Object.keys(edit).filter(c => edit[c] && groups.includes(kel(c)) && !saved.includes(c)));
    const changed = groups.filter(g => Object.keys(edit).some(c => kel(c) === g && edit[c] !== saved.includes(c)));
    return { sel, changed, chosen: all.filter(c => !groups.includes(kel(c))).concat(sel), kel };
  }
  /** Bagian rapor yang sudah diajukan dan menunggu verifikasi oleh peran ini. */
  const toVerify = (r, role) => r.status === 'Draft' ? ownGroups(role).filter(g => r[g.toLowerCase() + '_submitted'] && !r[g.toLowerCase() + '_verified']) : [];
  const classLabel = c => c ? 'Grade ' + c.grade + c.nama_kelas : '–';

  // ---------- Filter bersama (dashboard, rekap, analitik, tindak lanjut, cetak) ----------
  Pages.filtered = () => {
    const f = App.state('filters'), ix = Store.idx();
    if (f.cls && !ix.classes[f.cls]) f.cls = '';
    if (f.dorm && !ix.dorms[f.dorm]) f.dorm = '';
    return d().students.filter(s => (!f.cls || s.class_id === f.cls) && (!f.dorm || s.dorm_id === f.dorm))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  };
  Pages.filterBar = () => {
    const f = App.state('filters');
    const cls = d().classes.slice().sort((a, b) => classLabel(a).localeCompare(classLabel(b), undefined, { numeric: true }));
    if (d().user.role === 'homeroom' || d().user.role === 'pembina') return '';
    return `<div class="w-40">${UI.select('fclass', [['', 'All classes']].concat(cls.map(c => [c.class_id, classLabel(c)])), f.cls || '', '', 'data-change="fclass"')}</div>
      <div class="w-48">${UI.select('fdorm', [['', 'All dormitories']].concat(d().dorms.map(a => [a.dorm_id, a.nama_asrama])), f.dorm || '', '', 'data-change="fdorm"')}</div>`;
  };
  Pages.filterHandlers = {
    fclass(el) { App.state('filters').cls = el.value; el.blur(); App.render(); },
    fdorm(el) { App.state('filters').dorm = el.value; el.blur(); App.render(); }
  };
  Pages.classLabel = classLabel;

  /** Daftar karakter/value berpredikat NI untuk satu siswa. */
  Pages.niItems = s => {
    const rk = Calc.student(s), out = [];
    UI.VALUES.forEach(v => { if (rk.preds[v] === 'NI') out.push({ label: v, value: v, score: rk.values[v], type: 'value' }); });
    rk.chars.forEach(c => { if (c.complete && c.total < 80) out.push({ label: c.ch.nama_karakter, value: c.ch.value, score: c.total, type: 'character' }); });
    return out;
  };

  // ---------- W-13 Dashboard pimpinan ----------
  function leaderDashboard() {
    const ix = Store.idx(), u = d().user, term = ix.terms[d().termId];
    if (!term) return UI.header('Leadership Dashboard') + UI.empty('No term yet', isAdmin(u.role) ? 'Create the first term to start the assessment.' : 'The Vice Principal has not created a term yet.', 'calendar-range', isAdmin(u.role) ? '<a class="btn-primary" href="#/term-setup">Open Term Setup</a>' : '');
    const students = Pages.filtered(), calc = students.map(s => ({ s, k: Calc.student(s) }));
    const cards = UI.VALUES.map(v => {
      const avg = Calc.avg(calc.filter(x => x.k.values[v] !== undefined).map(x => x.k.values[v]));
      const m = UI.VALUE[v];
      return `<article class="card p-md border-t-4 ${m.top} flex flex-col gap-xs"><div class="flex items-center justify-between gap-xs"><span class="text-label-md">${v}</span>${icon(m.icon, 'w-4 h-4')}</div>
        <span class="text-headline-lg tabular-nums">${avg === null ? '–' : avg.toFixed(1)}</span>${avg === null ? '<span class="badge bg-surface-container text-on-surface-variant self-start">No scores yet</span>' : `<span class="self-start">${UI.pred(Calc.pred(Calc.round(avg)))}</span>`}</article>`;
    }).join('');
    const pairs = [].concat(...calc.map(x => x.k.chars));
    const steps = [['A Learning', c => c.A], ['B Assessment', c => c.B !== null], ['C Action', c => c.Cdone], ['D Observation', c => c.D !== null], ['E Reflection', c => c.E !== null]];
    const verifier = ownGroups(u.role).length > 0, sup = u.role === 'superadmin';
    const ids = new Set(students.map(s => s.student_id));
    const mineR = d().reports.filter(r => ids.has(r.student_id));
    const waiting = mineR.filter(r => verifier ? toVerify(r, u.role).length || (sup && r.status === 'Verified') : r.status === 'Verified');
    const queue = {};
    const add = (r, key) => { const c = ix.students[r.student_id].class_id; const k = c + '|' + key; (queue[k] = queue[k] || { c, key, n: 0 }).n++; };
    waiting.forEach(r => add(r, verifier && r.status === 'Draft' ? 'Submitted' : 'Verified'));
    mineR.filter(r => r.status === 'Approved').forEach(r => add(r, 'Approved'));
    mineR.filter(r => r.status === 'Returned').forEach(r => add(r, 'Returned'));
    const note = { Submitted: 'Waiting for your verification', Verified: sup ? 'Waiting for approval' : 'Waiting for Principal approval', Approved: 'Approved, not yet published', Returned: 'Returned to teachers' };
    const ni = calc.map(x => ({ s: x.s, items: Pages.niItems(x.s) })).filter(x => x.items.length);
    return `${UI.header('Leadership Dashboard', `School-wide character assessment overview · Term ${term.term} ${term.tahun_ajaran}`, Pages.filterBar())}
      ${term.status === 'Draft' ? `<a href="#/term-setup">${UI.banner('<strong>This term is still a draft.</strong> Complete Term Setup and activate it.', 'info', 'calendar-range')}</a>` : ''}
      <section class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-md" aria-label="Average per value">${cards}</section>
      <section class="card-p flex flex-col gap-md"><div class="flex flex-wrap justify-between gap-sm"><h2 class="text-title-md">Cohort Completion by Step (A–E)</h2><span class="page-sub">${students.length} students · ${calc.filter(x => x.k.complete).length} fully complete</span></div>
        <div class="grid sm:grid-cols-5 gap-md">${steps.map(([label, f]) => { const p = UI.pct(pairs.filter(f).length, pairs.length); return `<div class="flex flex-col gap-xs"><div class="flex justify-between text-caption"><span class="font-semibold">${label}</span><span class="tabular-nums">${p}%</span></div>${UI.bar(p, 'bg-success', label)}</div>`; }).join('')}</div></section>
      <div class="grid lg:grid-cols-2 gap-lg items-start">
        <section class="card"><div class="flex items-center justify-between gap-sm p-md border-b border-outline"><h2 class="text-title-md">${sup ? 'Pending Verifications & Approvals' : verifier ? 'Pending Verifications' : 'Pending Approvals'} (${waiting.length})</h2><a class="btn-ghost" href="#/approval">Review All</a></div>
          ${Object.keys(queue).length ? `<ul class="divide-y divide-outline">${Object.values(queue).map(q => `<li><a class="p-md flex items-center justify-between gap-sm hover:bg-surface-container-low" href="${App.href('approval', { tab: q.key })}"><span><span class="block font-semibold">${esc(classLabel(ix.classes[q.c]))} • ${q.n} report(s)</span><span class="text-caption text-on-surface-variant">${note[q.key]}</span></span>${UI.status(q.key)}</a></li>`).join('')}</ul>` : '<p class="p-lg text-center page-sub">Nothing is waiting.</p>'}</section>
        <section class="card"><div class="flex items-center justify-between gap-sm p-md border-b border-outline"><h2 class="text-title-md">Need Improvement Follow-Up (${ni.length})</h2><a class="btn-ghost" href="#/followup">Open Follow-Up</a></div>
          ${ni.length ? `<ul class="divide-y divide-outline">${ni.slice(0, 6).map(x => `<li><a class="p-md flex flex-wrap items-center justify-between gap-sm hover:bg-surface-container-low" href="${App.href('followup', { sid: x.s.student_id })}"><span class="min-w-0"><span class="block font-semibold">${esc(x.s.nama)} (${esc((ix.classes[x.s.class_id] || {}).grade || '')}${esc((ix.classes[x.s.class_id] || {}).nama_kelas || '')})</span><span class="text-caption text-on-surface-variant">${esc(x.items[0].label)} • ${x.items[0].score}/100${x.items.length > 1 ? ` • +${x.items.length - 1} more` : ''}</span></span>${UI.pred('NI')}</a></li>`).join('')}</ul>` : '<p class="p-lg text-center page-sub">No student is in Need Improvement.</p>'}</section>
      </div>`;
  }
  const td = Pages.teacherDashboard;
  App.page('dashboard', App.STAFF, {
    render: ctx => App.TEACHER.includes(d().user.role) ? td.render(ctx) : leaderDashboard(),
    on: td.on,
    change: Object.assign({}, td.change, Pages.filterHandlers)
  });

  // ---------- W-14 Setup term ----------
  const ROMAN = [['I', 'Term I'], ['II', 'Term II'], ['III', 'Term III'], ['IV', 'Term IV']];
  const termForm = t => `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-md">
      ${UI.field('Academic Year', 'tahun_ajaran', t.tahun_ajaran || '', 'placeholder="2026/2027" maxlength="9" required data-fk="ta"')}
      ${UI.select('term', ROMAN, t.term || 'I', 'Term')}
      ${UI.select('semester', [['1', 'Semester 1 (Odd)'], ['2', 'Semester 2 (Even)']], t.semester || '1', 'Semester')}
      ${UI.field('Start Date', 'mulai', t.mulai || '', 'type="date" required data-fk="mulai"')}
      ${UI.field('End Date', 'selesai', t.selesai || '', 'type="date" required data-fk="selesai"')}
      ${UI.field('Report Date', 'tanggal_rapor', t.tanggal_rapor || '', 'type="date" data-fk="rapor"', 'Printed on the report. Defaults to the end date.')}</div>`;
  function checkTerm(f) {
    if (!/^\d{4}\/\d{4}$/.test(f.tahun_ajaran.trim())) return 'Academic year must look like 2026/2027.';
    if (!f.mulai || !f.selesai) return 'Start and end dates are required.';
    if (f.mulai > f.selesai) return 'The end date must be after the start date.';
    return '';
  }
  async function saveTerm(data) {
    const r = await Store.action('saveTerm', data);
    Store.upsert(d().terms, t => t.term_id === r.term.term_id, r.term);
    if (d().termId === r.term.term_id) { Store.changed(); Store.refresh().catch(() => {}); }
    else await Store.switchTerm(r.term.term_id);
    UI.toast('Term saved.');
  }
  const isReadyTc = t => !!t.action_mulai && t.behaviors.filter(b => String(b).trim()).length === 5;

  App.page('term-setup', L, {
    render({ state }) {
      const ix = Store.idx(), u = d().user, admin = isAdmin(u.role), groups = ownGroups(u.role);
      const term = ix.terms[d().termId];
      if (!term) {
        return UI.header('Term Setup', 'Create the first academic term') + (admin ? `<form class="card-p flex flex-col gap-md max-w-3xl" data-submit="term" novalidate>${termForm({})}<p class="err hidden" data-err role="alert"></p><button class="btn-primary self-start" type="submit">${icon('plus')} Create Term</button></form>`
          : UI.empty('No term yet', 'The Vice Principal creates terms.', 'calendar'));
      }
      const { chosen, changed } = selection(state, groups);
      const dirty = changed.length > 0;
      const perValue = v => chosen.filter(id => (ix.chars[id] || {}).value === v).length;
      const covered = UI.VALUES.filter(perValue).length;
      const ready = d().termChars.filter(isReadyTc).length, total = d().termChars.length;
      const datesOk = term.mulai && term.selesai && term.mulai <= term.selesai;
      const checks = [[datesOk, 'Term dates valid'], [covered === 5, `At least 1 character for every value (${covered}/5)`], [total > 0 && ready === total, `Schedule and 5 behaviours configured (${ready}/${total} characters)`]];
      const allOk = checks.every(c => c[0]) && !dirty;
      const editable = groups.length > 0 && term.status !== 'Closed';
      const actions = admin ? `<button type="button" class="btn-secondary" data-act="newTerm">${icon('plus')} New Term</button>
        ${term.status === 'Active' ? `<button type="button" class="btn-danger" data-act="status" data-v="Closed">Close Term</button>` : `<button type="button" class="btn-primary" data-act="status" data-v="Active" ${allOk ? '' : 'disabled'}>${icon('check-circle-2')} ${term.status === 'Closed' ? 'Reopen Term' : 'Activate Term'}</button>`}` : '';
      return `${UI.header('Term Setup', 'Configure the term and select the characters for each of the 5 values', UI.status(term.status) + actions)}
        ${admin ? `<form class="card-p flex flex-col gap-md" data-submit="term" novalidate>${termForm(term)}<p class="err hidden" data-err role="alert"></p><button class="btn-secondary self-end" type="submit">${icon('save')} Save Term</button></form>`
        : `<section class="card-p flex flex-wrap gap-xl"><div><p class="help">Term</p><p class="text-title-md">Term ${esc(term.term)} · ${esc(term.tahun_ajaran)}</p></div><div><p class="help">Dates</p><p class="text-title-md">${UI.date(term.mulai)} – ${UI.date(term.selesai, true)}</p></div></section>`}
        <section class="grid sm:grid-cols-2 xl:grid-cols-5 gap-md">${UI.VALUES.map(v => {
        const m = UI.VALUE[v], mine = groups.includes(m.group) && editable;
        const chars = d().characters.filter(c => c.value === v && (c.aktif !== 'N' || chosen.includes(c.char_id)));
        return `<fieldset class="card p-md border-t-4 ${m.top} flex flex-col gap-sm min-w-0"><legend class="sr-only">${v}</legend>
            <div class="flex flex-wrap items-center justify-between gap-xs">${UI.valueChip(v)}<span class="text-caption whitespace-nowrap">${perValue(v)} selected</span></div>
            <p class="help">${m.group} · ${m.group === 'Social' ? 'Vice Principal' : 'Head of Dormitory'}</p>
            ${chars.map(c => { const on = chosen.includes(c.char_id); return `<label class="flex items-center gap-sm rounded border p-sm min-h-[44px] ${on ? 'border-primary bg-primary-container' : 'border-outline'} ${mine ? 'cursor-pointer' : 'opacity-70'}"><input type="checkbox" class="w-4 h-4 accent-primary" data-change="char" value="${esc(c.char_id)}" data-fk="${esc(c.char_id)}" ${on ? 'checked' : ''} ${mine ? '' : 'disabled'}><span class="text-body-md">${esc(c.nama_karakter)}</span></label>`; }).join('')}</fieldset>`;
      }).join('')}</section>
        ${dirty ? `<div class="sticky bottom-[64px] lg:bottom-0 card shadow-lg p-md flex flex-wrap justify-between items-center gap-sm"><span class="text-label-md">${changed.join(' and ')} selection has unsaved changes</span><div class="flex gap-sm"><button type="button" class="btn-secondary" data-act="discard">Discard</button><button type="button" class="btn-primary" data-act="saveSel">${icon('save')} Save Selection</button></div></div>` : ''}
        <section class="card-p flex flex-col gap-sm"><h2 class="text-title-md">Activation Checklist</h2>
          <ul class="flex flex-col gap-xs">${checks.map(c => `<li class="flex items-center gap-sm ${c[0] ? 'text-excellent-text' : 'text-on-warning-container'}">${icon(c[0] ? 'check-circle-2' : 'alert-circle', 'w-5 h-5')}<span>${c[1]}</span></li>`).join('')}</ul>
          <a class="btn-ghost self-start" href="#/behaviors">${icon('list-checks')} Configure Behaviors & Schedule ${icon('arrow-right')}</a></section>`;
    },
    change: {
      char(el, e, { state }) {
        const sel = state.sel || (state.sel = {}), id = d().termId;
        (sel[id] || (sel[id] = {}))[el.value] = el.checked;
        el.blur();
        App.render();
      }
    },
    on: {
      discard(el, e, { state }) { delete state.sel[d().termId]; App.render(); },
      async saveSel(el, e, { state }) {
        const id = d().termId, x = selection(state, ownGroups(d().user.role));
        el.disabled = true;
        el.innerHTML = `${icon('loader-2', 'w-4 h-4 spin')} Saving…`;
        try {
          const r = await Store.action('saveTermSelection', { termId: id, charIds: x.sel.filter(c => x.changed.includes(x.kel(c))), groups: x.changed });
          delete state.sel[id];
          Store.setBoot(r.boot);
          UI.toast('Character selection saved.');
        } catch (x) { UI.toast(x.message, 'error'); }
        App.render();
      },
      newTerm() {
        UI.modal({
          title: 'New Term', ok: 'Create', wide: true, body: termForm({ tahun_ajaran: (Store.idx().terms[d().termId] || {}).tahun_ajaran }),
          async onOk(f) { const m = checkTerm(f); if (m) UI.modalError(m); await saveTerm(f); }
        }).then(() => App.render());
      },
      async status(el) {
        const v = el.dataset.v, id = d().termId;
        const text = v === 'Active' ? 'Teachers and students can start working. Any other active term will be closed.' : 'All scores in this term become read-only.';
        if (!(await UI.confirm(v === 'Active' ? 'Activate term?' : 'Close term?', text, v === 'Active' ? 'Activate' : 'Close Term'))) return;
        UI.toast('Updating term…', 'info');
        try { const r = await Store.action('setTermStatus', { termId: id, status: v }); Store.setBoot(r.boot); UI.toast(v === 'Active' ? 'Term is now active.' : 'Term closed.'); }
        catch (x) { UI.toast(x.message, 'error'); }
        App.render();
      }
    },
    submit: {
      async term(f) {
        const data = Object.fromEntries(new FormData(f)), err = f.querySelector('[data-err]'), btn = f.querySelector('[type=submit]');
        data.term_id = d().termId || '';
        const m = checkTerm(data);
        if (m) { err.textContent = m; err.classList.remove('hidden'); return; }
        err.classList.add('hidden');
        btn.disabled = true;
        try { await saveTerm(data); document.activeElement.blur(); App.render(); }
        catch (x) { err.textContent = x.message; err.classList.remove('hidden'); btn.disabled = false; }
      }
    }
  });

  // ---------- W-15 Perilaku & jadwal ----------
  const draftOf = (state, tc) => (state.draft && state.draft[tc.tc_id]) || { judul: tc.judul, mulai: tc.mulai, selesai: tc.selesai, action_mulai: tc.action_mulai, behaviors: [0, 1, 2, 3, 4].map(i => tc.behaviors[i] || '') };
  App.page('behaviors', L, {
    render({ state }) {
      const ix = Store.idx(), u = d().user, groups = ownGroups(u.role), term = ix.terms[d().termId];
      const list = ix.tcList.slice().sort(ownFirst(ix, groups));
      if (!term || !list.length) return UI.header('Behaviors & Schedule') + UI.empty('No characters selected', 'Select the characters of this term first.', 'list-checks', '<a class="btn-primary" href="#/term-setup">Open Term Setup</a>');
      const tc = ix.tcs[state.tc] || list[0], ch = ix.chars[tc.char_id], x = draftOf(state, tc);
      const editable = groups.includes(ch.kelompok) && term.status !== 'Closed';
      const count = t => t.behaviors.filter(b => String(b).trim()).length;
      const dis = editable ? '' : 'disabled', lock = editable && tc.locked ? 'disabled' : dis;
      return `${UI.header('Behaviors & Schedule', 'Define the 5 observable behaviours and the Action week for each character')}
        <div class="grid lg:grid-cols-[300px_1fr] gap-lg items-start">
          <div class="lg:hidden">${UI.select('tcpick', list.map(t => [t.tc_id, `${ix.chars[t.char_id].nama_karakter} (${count(t)}/5)`]), tc.tc_id, 'Character', 'data-change="tcpick"')}</div>
          <section class="card hidden lg:block max-h-[75vh] overflow-y-auto"><h2 class="text-label-lg p-md border-b border-outline">Term ${esc(term.term)} Characters (${list.length})</h2><ul class="divide-y divide-outline">${list.map(t => { const c = ix.chars[t.char_id]; return `<li><button type="button" class="w-full text-left p-md flex items-center justify-between gap-sm border-l-4 ${UI.VALUE[c.value].edge} ${t === tc ? 'bg-primary-container' : 'hover:bg-surface-container-low'}" data-act="pick" data-id="${esc(t.tc_id)}" data-fk="b${esc(t.tc_id)}" aria-current="${t === tc}"><span class="min-w-0"><span class="block font-semibold truncate">${esc(c.nama_karakter)}</span><span class="text-caption text-on-surface-variant truncate block">${esc(t.judul || c.value)}</span></span><span class="badge ${isReadyTc(t) ? 'bg-excellent-bg text-excellent-text' : 'bg-warning-container text-on-warning-container'}">${count(t)}/5</span></button></li>`; }).join('')}</ul></section>
          <form class="card-p flex flex-col gap-md min-w-0" data-submit="behaviors" novalidate>
            ${!editable ? UI.banner(term.status === 'Closed' ? 'This term is closed.' : `${ch.kelompok} characters are managed by the ${ch.kelompok === 'Social' ? 'Vice Principal' : 'Head of Dormitory'}.`, 'info', 'info') : tc.locked ? UI.banner('Behaviours and the Action week are locked because students have started filling Action. You can still edit the title and schedule dates.', 'warning', 'lock') : ''}
            <div class="flex flex-wrap items-center gap-sm">${UI.valueChip(ch.value)}<h2 class="text-headline-md">${esc(ch.nama_karakter)}</h2></div>
            <label class="block"><span class="label">Module title (optional)</span><input class="input" name="judul" maxlength="100" value="${esc(x.judul)}" data-input="f" data-fk="judul" ${dis}></label>
            <div class="grid sm:grid-cols-3 gap-md">${[['mulai', 'Module Start Date', dis], ['selesai', 'Module End Date', dis], ['action_mulai', 'Action Week (Monday)', lock]].map(a => `<label class="block"><span class="label">${a[1]}</span><input class="input" type="date" name="${a[0]}" value="${esc(x[a[0]])}" data-input="f" data-fk="${a[0]}" ${a[2]}></label>`).join('')}</div>
            <h3 class="text-title-md">5 Observable Behaviours <span class="page-sub">(used in step C and D)</span></h3>
            ${x.behaviors.map((b, i) => `<label class="flex items-start gap-sm"><span class="w-8 h-11 flex items-center justify-center text-label-lg">${i + 1}</span><textarea class="input flex-1" rows="2" maxlength="200" data-input="b" data-i="${i}" data-fk="beh${i}" aria-label="Behaviour ${i + 1}" ${lock}>${esc(b)}</textarea></label>`).join('')}
            <p class="err hidden" data-err role="alert"></p>
            ${editable ? `<button type="submit" class="btn-primary self-end">${icon('save')} Save Schedule & Behaviors</button>` : ''}
          </form></div>`;
    },
    change: { tcpick(el, e, { state }) { state.tc = el.value; el.blur(); App.render(); } },
    input: {
      f(el, e, { state }) { keepDraft(state, x => { x[el.name] = el.value; }); },
      b(el, e, { state }) { keepDraft(state, x => { x.behaviors[+el.dataset.i] = el.value; }); }
    },
    on: { pick(el, e, { state }) { state.tc = el.dataset.id; App.render(); } },
    submit: {
      async behaviors(f, e, { state }) {
        const tc = currentTc(state), x = draftOf(state, tc);
        const err = f.querySelector('[data-err]'), btn = f.querySelector('[type=submit]');
        const fail = m => { err.textContent = m; err.classList.remove('hidden'); };
        err.classList.add('hidden');
        if (!x.mulai || !x.selesai || x.mulai > x.selesai) return fail('Enter a valid start and end date.');
        if (!x.action_mulai || new Date(x.action_mulai + 'T00:00:00Z').getUTCDay() !== 1) return fail('The Action week must start on a Monday.');
        if (x.action_mulai < x.mulai || Store.addDays(x.action_mulai, 4) > x.selesai) return fail('The Action week (Mon–Fri) must fall inside the module dates.');
        if (x.behaviors.some(b => !b.trim())) return fail('Fill in all 5 behaviours.');
        btn.disabled = true;
        btn.innerHTML = `${icon('loader-2', 'w-4 h-4 spin')} Saving…`;
        try {
          await Store.action('saveTermCharacter', Object.assign({ tcId: tc.tc_id }, x));
          const row = d().termChars.find(t => t.tc_id === tc.tc_id);
          if (row) Object.assign(row, x, { behaviors: x.behaviors.map(b => b.trim()) });
          if (state.draft) delete state.draft[tc.tc_id];
          document.activeElement.blur();
          Store.changed();
          UI.toast('Schedule and behaviours saved.');
          App.render();
        } catch (z) { fail(z.message); btn.disabled = false; btn.innerHTML = `${icon('save')} Save Schedule & Behaviors`; }
      }
    }
  });
  function currentTc(state) {
    const ix = Store.idx();
    return ix.tcs[state.tc] || ix.tcList.slice().sort(ownFirst(ix, ownGroups(d().user.role)))[0];
  }
  function keepDraft(state, change) {
    const tc = currentTc(state);
    state.tc = tc.tc_id;
    state.draft = state.draft || {};
    const x = state.draft[tc.tc_id] || draftOf(state, tc);
    change(x);
    state.draft[tc.tc_id] = x;
  }

  // ---------- W-16 Verifikasi & persetujuan ----------
  const TABS = ['Submitted', 'Verified', 'Approved', 'Published', 'Returned', 'Draft'];
  const can = (action, r) => {
    const role = d().user.role, head = role === 'kepsek' || role === 'superadmin';
    if (action === 'verify') return toVerify(r, role).length > 0;
    if (action === 'approve') return head && r.status === 'Verified';
    if (action === 'publish') return (head || role === 'wakasis') && r.status === 'Approved';
    if (action === 'return') return head && (r.status === 'Verified' || r.status === 'Approved');
    return (head || role === 'wakasis') && (r.status === 'Approved' || r.status === 'Published');
  };
  const LABEL = { verify: ['Verify', 'check'], approve: ['Approve Report', 'badge-check'], publish: ['Publish', 'send'], return: ['Return with Notes', 'rotate-ccw'], revise: ['Revise Report', 'edit-3'] };

  function approvalData({ state, params }) {
    const ids = new Set(Pages.filtered().map(s => s.student_id)), ix = Store.idx();
    const reps = d().reports.filter(r => ids.has(r.student_id)).sort((a, b) => ix.students[a.student_id].nama.localeCompare(ix.students[b.student_id].nama));
    const count = t => reps.filter(r => Calc.reportState(r).key === t).length;
    const role = d().user.role;
    const pref = role === 'kepsek' ? ['Verified', 'Approved'] : ['Submitted', 'Verified'];
    const tab = state.tab || (TABS.includes(params.tab) ? params.tab : pref.find(count) || pref[0]);
    const q = (state.q || '').toLowerCase();
    const list = reps.filter(r => Calc.reportState(r).key === tab && (!q || ix.students[r.student_id].nama.toLowerCase().includes(q)));
    const cur = list.find(r => r.report_id === state.cur) || list[0];
    state.pick = state.pick || {};
    const picked = list.filter(r => state.pick[r.report_id]);
    return { ix, reps, count, tab, list, cur, picked };
  }
  function timeline(r) {
    const step = (label, cap, at) => {
      const p = String(cap || '').split('|');
      const done = !!cap;
      return `<li class="flex gap-sm"><span class="mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${done ? 'bg-success text-white' : 'bg-surface-container text-on-surface-variant'}">${icon(done ? 'check' : 'clock', 'w-3.5 h-3.5')}</span><span><span class="block font-semibold">${label}</span><span class="text-caption text-on-surface-variant">${done ? esc(p[0]) + ((p[1] || at) ? ' • ' + UI.date(p[1] || at, true) : '') : 'Pending'}</span></span></li>`;
    };
    return `<ol class="flex flex-col gap-md">${step('Spiritual submitted by Dorm Supervisor', r.spiritual_submitted)}${step('Social submitted by Homeroom', r.social_submitted)}
      ${step('Spiritual verified by Head of Dormitory', r.spiritual_verified)}${step('Social verified by Vice Principal', r.social_verified)}
      ${step('Approved by Principal', r.approved_by, r.approved_at)}${step('Published to student', r.published_at ? 'Visible to student' : '', r.published_at)}</ol>`;
  }

  App.page('approval', L, {
    render(ctx) {
      const { state } = ctx, a = approvalData(ctx), { ix, cur, list, tab, picked } = a;
      const bulk = ['verify', 'approve', 'publish'].map(x => [x, picked.filter(r => can(x, r)).length]).filter(x => x[1]);
      const role = d().user.role;
      return `${UI.header('Verification & Approval', role === 'kepsek' ? 'Review verified reports, approve for publication, or return with notes' : role === 'superadmin' ? 'Verify submitted sections, approve and publish reports' : `Review and verify the ${ownGroups(role)[0]} section of submitted reports`, Pages.filterBar())}
        <div class="flex border-b border-outline overflow-x-auto" role="tablist">${TABS.map(t => `<button type="button" role="tab" class="tab" aria-selected="${t === tab}" data-act="tab" data-v="${t}" data-fk="tab${t}">${t}<span class="badge bg-surface-container text-on-surface-variant">${a.count(t)}</span></button>`).join('')}</div>
        <div class="grid xl:grid-cols-[320px_1fr] gap-lg items-start">
          <section class="card flex flex-col max-h-[60vh] xl:max-h-[80vh]">
            <div class="p-md border-b border-outline flex flex-col gap-sm"><label class="relative block"><span class="sr-only">Search student</span><input class="input" type="search" placeholder="Search student…" value="${esc(state.q || '')}" data-input="q" data-fk="q"></label>
              ${list.length ? `<label class="flex items-center gap-sm min-h-[32px]"><input type="checkbox" class="w-4 h-4 accent-primary" data-change="all" data-fk="all" ${picked.length === list.length ? 'checked' : ''}><span class="text-label-md">${picked.length ? picked.length + ' selected' : 'Select all'}</span></label>` : ''}
              ${bulk.length ? `<div class="flex flex-wrap gap-sm">${bulk.map(b => `<button type="button" class="btn-primary" data-act="bulk" data-v="${b[0]}">${icon(LABEL[b[0]][1])} Bulk ${LABEL[b[0]][0].replace(' Report', '')} (${b[1]})</button>`).join('')}</div>` : ''}</div>
            <ul class="divide-y divide-outline overflow-y-auto">${list.map(r => { const s = ix.students[r.student_id]; return `<li class="flex items-center ${r === cur ? 'bg-primary-container' : ''}"><label class="pl-md py-md pr-xs flex items-center"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="one" value="${esc(r.report_id)}" data-fk="c${esc(r.report_id)}" ${state.pick[r.report_id] ? 'checked' : ''} aria-label="Select ${esc(s.nama)}"></label><button type="button" class="flex-1 min-w-0 text-left p-sm min-h-[56px]" data-act="open" data-id="${esc(r.report_id)}" data-fk="o${esc(r.report_id)}"><span class="block font-semibold truncate">${esc(s.nama)}</span><span class="text-caption text-on-surface-variant">${esc(classLabel(ix.classes[s.class_id]))}</span></button></li>`; }).join('') || '<li class="p-lg text-center page-sub">No reports here.</li>'}</ul>
          </section>
          ${cur ? `<div class="grid lg:grid-cols-[1fr_280px] gap-lg items-start min-w-0" id="preview-area">
            <div class="min-w-0">${Report.preview(cur)}</div>
            <aside class="card-p flex flex-col gap-md lg:sticky lg:top-20"><div class="flex items-center justify-between gap-sm"><h2 class="text-title-md">Approval Timeline</h2>${UI.status(Calc.reportState(cur).key, Calc.reportState(cur).label)}</div>
              ${cur.status === 'Returned' ? UI.banner(esc(cur.catatan_pengembalian), 'error', 'rotate-ccw') : ''}${timeline(cur)}
              <div class="flex flex-col gap-sm">${['verify', 'approve', 'publish', 'return', 'revise'].filter(x => can(x, cur)).map(x => `<button type="button" class="${x === 'return' ? 'btn-danger' : x === 'revise' ? 'btn-secondary' : 'btn-primary'}" data-act="one" data-v="${x}">${icon(LABEL[x][1])} ${x === 'verify' ? 'Verify ' + toVerify(cur, role).join(' & ') + (toVerify(cur, role).length > 1 ? ' Sections' : ' Section') : LABEL[x][0]}</button>`).join('')}
                <button type="button" class="btn-ghost" data-act="pdf" data-id="${esc(cur.report_id)}">${icon('download')} Download PDF</button></div></aside></div>`
        : UI.empty('Select a report', 'Reports appear here as teachers submit them.', 'badge-check')}
        </div>`;
    },
    mounted(main) { Report.fit(main); },
    change: Object.assign({
      all(el, e, ctx) { const a = approvalData(ctx); a.list.forEach(r => { ctx.state.pick[r.report_id] = el.checked; }); el.blur(); App.render(); },
      one(el, e, { state }) { state.pick[el.value] = el.checked; el.blur(); App.render(); }
    }, Pages.filterHandlers),
    input: { q: UI.debounce((el, e, { state }) => { state.q = el.value; App.render(); }, 180) },
    on: {
      tab(el, e, { state }) { state.tab = el.dataset.v; state.pick = {}; state.cur = ''; App.render(); },
      open(el, e, { state }) {
        state.cur = el.dataset.id;
        App.render();
        if (window.innerWidth < 1280) { const p = document.getElementById('preview-area'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      },
      bulk(el, e, ctx) { const x = el.dataset.v; act(x, approvalData(ctx).picked.filter(r => can(x, r)), ctx.state); },
      one(el, e, ctx) { act(el.dataset.v, [approvalData(ctx).cur], ctx.state); },
      pdf(el) { Report.pdf(el.dataset.id, el); }
    }
  });

  function act(action, reps, state) {
    if (!reps.length) return;
    const ids = reps.map(r => r.report_id);
    const needNote = action === 'return' || action === 'revise';
    const text = { verify: 'The section is locked after verification.', approve: 'Scores and comments are locked after approval.', publish: 'Students will be able to see and download their report.', return: 'Teachers will correct the report and submit it again.', revise: 'The report is withdrawn from the student until it is approved again.' }[action];
    UI.modal({
      title: `${LABEL[action][0]} — ${reps.length} report(s)`, ok: action === 'return' ? 'Confirm Return' : LABEL[action][0], okClass: action === 'return' ? 'btn-danger' : 'btn-primary',
      body: `<p>${text}</p>${needNote ? '<label class="block"><span class="label">Revision note for the teachers</span><textarea class="input" name="note" rows="4" maxlength="600"></textarea></label>' : ''}
        ${action === 'approve' ? '<label class="flex items-center gap-sm min-h-[44px]"><input type="checkbox" name="publish" class="w-4 h-4 accent-primary" checked><span>Publish to students immediately</span></label>' : ''}`,
      async onOk(f) {
        if (needNote && !String(f.note).trim()) UI.modalError('A note is required.');
        await Pages.reportAction(action, ids, { note: f.note || '', publish: !!f.publish }, true);
      }
    }).then(ok => { if (ok) { state.pick = {}; App.render(); } });
  }
})();

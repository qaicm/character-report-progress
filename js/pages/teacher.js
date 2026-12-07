/* Halaman guru: W-07 Dashboard, W-08 Materi, W-09 Assessment, W-10 Observation, W-11 Reflection, W-12 Rekap & komentar */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const T = ['homeroom', 'pembina', 'superadmin'];
  const TM = T.concat(['wakasis', 'kaasrama']); // Materials: pembuat (Wakasis, Kepala Asrama) + guru yang melihat
  const TA = ['pembina', 'superadmin', 'wakasis', 'kaasrama']; // Assessment Setup
  const d = () => Store.data;
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem('crp:' + Store.session.userId + ':' + k)); } catch (e) { return null; } },
    set(k, v) { try { if (v === null) localStorage.removeItem('crp:' + Store.session.userId + ':' + k); else localStorage.setItem('crp:' + Store.session.userId + ':' + k, JSON.stringify(v)); } catch (e) { /* abaikan */ } }
  };

  /** Konteks guru: kelompok, kelas/asrama, siswa, karakter terpilih. */
  function ctx() {
    const u = d().user, ix = Store.idx(), sel = App.state('teacher');
    // Super Admin mengajar kedua kelompok untuk semua kelas & asrama; kelompoknya dipilih di atas halaman.
    const sup = u.role === 'superadmin';
    const hr = sup ? sel.group !== 'Spiritual' : u.role === 'homeroom';
    const group = hr ? 'Social' : 'Spiritual';
    const targets = hr ? d().classes.filter(c => sup || c.homeroom1_id === u.user_id || c.homeroom2_id === u.user_id).map(c => ({ id: c.class_id, name: 'Grade ' + c.grade + c.nama_kelas }))
      : d().dorms.filter(a => sup || a.pembina_id === u.user_id).map(a => ({ id: a.dorm_id, name: a.nama_asrama }));
    if (sup) targets.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const target = targets.find(t => t.id === sel.target) || targets[0];
    const students = target ? d().students.filter(s => (hr ? s.class_id : s.dorm_id) === target.id).sort((a, b) => a.nama.localeCompare(b.nama)) : [];
    const tcs = ix.tcList.filter(t => (ix.chars[t.char_id] || {}).kelompok === group);
    const today = Store.today();
    const current = tcs.find(t => t.action_mulai && today >= t.action_mulai && today <= Store.addDays(t.action_mulai, 6))
      || tcs.filter(t => t.action_mulai && t.action_mulai <= today).sort((a, b) => b.action_mulai.localeCompare(a.action_mulai))[0] || tcs[0];
    const tc = tcs.find(t => t.tc_id === sel.tc) || current;
    const ch = tc && ix.chars[tc.char_id];
    const term = ix.terms[d().termId];
    return { u, ix, sup, hr, group, targets, target, students, tcs, tc, ch, term, editable: !!term && term.status === 'Active', kind: hr ? 'Class' : 'Dormitory' };
  }

  /** Konteks pembuat materi & kuis: Wakasis (Social), Kepala Asrama (Spiritual), Super Admin (memilih).
   *  Satu materi dan satu kuis untuk semua siswa, apa pun kelas dan asramanya. */
  function lctx() {
    const u = d().user, ix = Store.idx(), sel = App.state('teacher');
    const sup = u.role === 'superadmin';
    const group = sup ? (sel.group === 'Spiritual' ? 'Spiritual' : 'Social') : u.role === 'kaasrama' ? 'Spiritual' : 'Social';
    const tcs = ix.tcList.filter(t => (ix.chars[t.char_id] || {}).kelompok === group);
    const today = Store.today();
    const current = tcs.find(t => t.action_mulai && today >= t.action_mulai && today <= Store.addDays(t.action_mulai, 6))
      || tcs.filter(t => t.action_mulai && t.action_mulai <= today).sort((a, b) => b.action_mulai.localeCompare(a.action_mulai))[0] || tcs[0];
    const tc = tcs.find(t => t.tc_id === sel.tc) || current;
    const term = ix.terms[d().termId];
    return { u, ix, sup, lead: true, group, targets: [], target: null, students: d().students.slice().sort((a, b) => a.nama.localeCompare(b.nama)), tcs, tc, ch: tc && ix.chars[tc.char_id], term, editable: !!term && term.status === 'Active', kind: 'Student' };
  }

  /** Konteks nilai kertas (Step B manual): Pembina Asrama untuk siswa asramanya, semua karakter (Social dan Spiritual). */
  function pctx() {
    const u = d().user, ix = Store.idx(), sel = App.state('teacher');
    const sup = u.role === 'superadmin';
    const targets = d().dorms.filter(a => sup || a.pembina_id === u.user_id).map(a => ({ id: a.dorm_id, name: a.nama_asrama }));
    targets.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const target = targets.find(t => t.id === sel.ptarget) || targets[0];
    const students = target ? d().students.filter(s => s.dorm_id === target.id).sort((a, b) => a.nama.localeCompare(b.nama)) : [];
    const tcs = ix.tcList;
    const today = Store.today();
    const current = tcs.find(t => t.action_mulai && today >= t.action_mulai && today <= Store.addDays(t.action_mulai, 6))
      || tcs.filter(t => t.action_mulai && t.action_mulai <= today).sort((a, b) => b.action_mulai.localeCompare(a.action_mulai))[0] || tcs[0];
    const tc = tcs.find(t => t.tc_id === sel.ptc) || current;
    const ch = tc && ix.chars[tc.char_id];
    const term = ix.terms[d().termId];
    return { u, ix, sup: false, isSuper: sup, keys: { target: 'ptarget', tc: 'ptc' }, group: ch ? ch.kelompok : 'Social', targets, target, students, tcs, tc, ch, term, editable: !!term && term.status === 'Active', kind: 'Dormitory' };
  }

  function pickers(c, withChar = true) {
    const kt = c.keys ? c.keys.target : 'target', kc = c.keys ? c.keys.tc : 'tc';
    return (c.sup ? `<div class="w-56">${UI.select('group', [['Social', 'Social · Classes'], ['Spiritual', 'Spiritual · Dormitories']], c.group, '', 'data-change="group" aria-label="Section"')}</div>` : '')
      + (c.targets.length > 1 ? `<div class="w-44">${UI.select(kt, c.targets.map(t => [t.id, t.name]), c.target.id, '', `data-change="${kt}"`)}</div>` : '')
      + (withChar && c.tcs.length ? `<div class="w-full sm:w-80">${UI.select(kc, c.tcs.map(t => [t.tc_id, c.ix.chars[t.char_id].nama_karakter + ' · ' + c.ix.chars[t.char_id].value]), c.tc.tc_id, '', `data-change="${kc}"`)}</div>` : '');
  }
  const pickHandlers = {
    group(el) { flushComments(); App.state('teacher').group = el.value; el.blur(); App.render(); },
    target(el) { App.state('teacher').target = el.value; el.blur(); App.render(); },
    tc(el) { App.state('teacher').tc = el.value; el.blur(); App.render(); },
    ptarget(el) { App.state('teacher').ptarget = el.value; el.blur(); App.render(); },
    ptc(el) { App.state('teacher').ptc = el.value; el.blur(); App.render(); }
  };

  function guard(c, title) {
    const head = () => UI.header(title, c.sup ? c.group + ' section' : '', c.sup ? pickers(c, false) : '');
    if (!c.lead && !c.target) return head() + (c.sup || c.isSuper ? UI.empty(`No ${c.kind.toLowerCase()} yet`, 'Add one in Users & Master Data.', 'users') : UI.empty(`No ${c.kind.toLowerCase()} assigned`, 'Ask the Vice Principal to assign you in Users & Master Data.', 'users'));
    if (!c.tc) return head() + UI.empty('No characters in this term', `The ${c.group} characters have not been selected for this term yet.`, 'calendar');
    return '';
  }
  const closedNote = c => c.editable ? '' : UI.banner(`This term is <strong>${esc(c.term ? c.term.status : 'unavailable')}</strong>. Scores are read-only.`, 'info', 'lock');
  const behaviorList = tc => `<details class="card p-md"><summary class="cursor-pointer text-label-lg min-h-[28px]">Concrete behaviours (${esc(UI.date(tc.action_mulai))} action week)</summary><ol class="list-decimal pl-lg mt-sm">${tc.behaviors.map(b => `<li>${esc(b) || '<em>not set</em>'}</li>`).join('')}</ol></details>`;
  const avatar = n => `<span class="w-9 h-9 rounded-full bg-primary-container text-primary text-label-md flex items-center justify-center shrink-0">${esc(UI.initials(n))}</span>`;
  const locked = (c, s) => Calc.locked(c.ix.reports[s.student_id], c.group);

  // ---------- W-07 Dashboard ----------
  Pages.teacherDashboard = {
    render() {
      const c = ctx(), g = guard(c, c.sup ? 'Class Follow-Up' : 'Teacher Dashboard');
      if (g) return g;
      const today = Store.today(), n = c.students.length;
      const rows = c.students.map(s => ({ s, k: Calc.char(s, c.tc) }));
      const done = rows.filter(r => r.k.complete).length;
      const steps = [['A Learning', r => r.k.A], ['B Assessment', r => r.k.B !== null], ['C Action', r => r.k.Cdone], ['D Observation', r => r.k.D !== null], ['E Reflection', r => r.k.E !== null]];
      const pendingD = rows.filter(r => r.k.D === null).length;
      const avg = Calc.avg(rows.filter(r => r.k.complete).map(r => r.k.total));
      const incomplete = rows.filter(r => !r.k.complete || !r.k.A);
      const stat = (label, value, sub, cls = 'text-on-surface') => `<article class="card-p flex flex-col gap-xs"><span class="text-caption text-on-surface-variant">${label}</span><span class="text-headline-lg tabular-nums ${cls}">${value}</span><span class="text-caption text-on-surface-variant">${sub}</span></article>`;
      const missing = r => [!r.k.A && 'A', r.k.B === null && 'B', !r.k.Cdone && `C ${r.k.filled}/5`, r.k.D === null && 'D', r.k.E === null && 'E'].filter(Boolean);
      return `${UI.header(c.sup ? 'Class Follow-Up' : 'Teacher Dashboard', `${c.target.name} • Term ${c.term.term} Character Assessment Overview`, pickers(c) + UI.valueChip(c.ch.value, '!py-sm !px-md'))}
        ${closedNote(c)}
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-md">
          ${stat('Total Students', n, c.kind + ' ' + esc(c.target.name))}
          ${stat('Completed All Steps', `${done} / ${n}`, UI.pct(done, n) + '% completion', 'text-primary')}
          ${stat('Pending Observation', pendingD, c.tc.selesai ? 'Due ' + UI.date(c.tc.selesai) : '', pendingD ? 'text-on-warning-container' : 'text-excellent-text')}
          ${stat('Character Average', avg === null ? '–' : avg.toFixed(1), avg === null ? 'No complete scores' : UI.PRED[Calc.pred(Calc.round(avg))].label)}
        </section>
        <section class="card-p flex flex-col gap-md"><h2 class="text-title-md">Step Completion Breakdown · ${esc(c.ch.nama_karakter)}</h2>
          <div class="grid sm:grid-cols-5 gap-md">${steps.map(([label, f]) => { const x = rows.filter(f).length; return `<div class="flex flex-col gap-xs"><div class="flex justify-between text-caption"><span class="font-semibold">${label}</span><span class="tabular-nums">${x}/${n}</span></div>${UI.bar(UI.pct(x, n), 'bg-success', label)}</div>`; }).join('')}</div></section>
        <section class="card"><div class="flex flex-wrap items-center justify-between gap-sm p-md border-b border-outline"><h2 class="text-title-md">Students With Missing Steps (${incomplete.length})</h2>
          ${incomplete.length ? `<button type="button" class="btn-secondary" data-act="remindAll">${icon('bell')} Remind All</button>` : ''}</div>
          ${incomplete.length ? `<ul class="divide-y divide-outline">${incomplete.map(r => `<li class="p-md flex flex-wrap items-center gap-md">${avatar(r.s.nama)}<div class="flex-1 min-w-[140px]"><p class="font-semibold">${esc(r.s.nama)}</p><p class="text-caption text-on-surface-variant">${esc(r.s.student_id)}</p></div>
            <div class="flex flex-wrap gap-xs" aria-label="Missing steps">${missing(r).map(m => `<span class="badge bg-warning-container text-on-warning-container">${m}</span>`).join('')}</div>
            <div class="flex gap-xs">${c.editable && c.tc.action_mulai && today > Store.addDays(c.tc.action_mulai, 6) && r.k.filled < 5 ? `<button type="button" class="btn-ghost" data-act="reopen" data-id="${esc(r.s.student_id)}">${icon('rotate-ccw')} Reopen day</button>` : ''}
            <button type="button" class="btn-ghost" data-act="remind" data-id="${esc(r.s.student_id)}">${icon('bell')} Remind</button></div></li>`).join('')}</ul>` : '<p class="p-lg text-center page-sub">Everyone has completed every step.</p>'}</section>`;
    },
    change: pickHandlers,
    on: {
      remind(el) {
        const c = ctx();
        remindModal(c, [el.dataset.id]);
      },
      remindAll() {
        const c = ctx();
        remindModal(c, c.students.filter(s => { const k = Calc.char(s, c.tc); return !k.complete || !k.A; }).map(s => s.student_id));
      },
      reopen(el) {
        const c = ctx(), s = c.ix.students[el.dataset.id], k = Calc.char(s, c.tc), today = Store.today();
        const opts = [0, 1, 2, 3, 4].map(i => Store.addDays(c.tc.action_mulai, i)).filter((x, i) => k.days[i] === null);
        if (!opts.length) return UI.toast('No closed, unfilled day to reopen.', 'info');
        UI.modal({
          title: 'Reopen an Action day', ok: 'Reopen',
          body: `<p>For students who were sick or on leave. <strong>${esc(s.nama)}</strong> can fill the day until tomorrow.</p>${UI.select('tanggal', opts.map(o => [o, UI.date(o, true)]), opts[0], 'Day')}`,
          onOk(f) { Store.queue('reopen', { studentId: s.student_id, tcId: c.tc.tc_id, tanggal: f.tanggal }); UI.toast('Day reopened.'); }
        });
      }
    }
  };
  App.page('teaching', ['superadmin'], Pages.teacherDashboard);
  function remindModal(c, ids) {
    UI.modal({
      title: `Send reminder to ${ids.length} student(s)`, ok: 'Send Reminder',
      body: `<label class="block"><span class="label">Message</span><textarea class="input" name="pesan" rows="3" maxlength="300">Please complete your ${esc(c.ch.nama_karakter)} character steps.</textarea></label>`,
      onOk(f) {
        if (!f.pesan.trim()) UI.modalError('Write a message.');
        Store.queue('remind', { studentIds: ids, pesan: f.pesan.trim() });
        UI.toast('Reminder sent to the student app.');
      }
    });
  }

  // ---------- W-08 Materi ----------
  const uploading = [];
  const MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp3: 'audio/mpeg' };
  const mine = (c, m) => c.hr ? m.class_id === c.target.id : m.dorm_id === c.target.id;

  async function sendUpload(job) {
    job.error = '';
    App.dataChanged();
    try {
      const r = await Store.action('uploadMaterial', job.payload, { timeout: 180000 });
      uploading.splice(uploading.indexOf(job), 1);
      if (Store.data && Store.data.termId === job.termId) { Store.upsert(Store.data.materials, m => m.material_id === r.material.material_id, r.material); Store.changed(); }
      UI.toast('Material uploaded.');
    } catch (e) { job.error = e.message; App.dataChanged(); UI.toast('Upload failed: ' + e.message, 'error'); }
  }

  const MAKERS = ['wakasis', 'kaasrama', 'superadmin'];
  App.page('materials', TM, {
    render({ state }) {
      const maker = MAKERS.includes(d().user.role);
      const c = maker ? lctx() : ctx(), g = guard(c, 'Materials');
      if (g) return g;
      const mats = maker ? (c.ix.matByTc[c.tc.tc_id] || []) : Calc.materialsFor({ class_id: c.hr ? c.target.id : '', dorm_id: c.hr ? '' : c.target.id }, c.tc.tc_id);
      const video = state.mode === 'link';
      const jobs = uploading.filter(j => j.payload.tcId === c.tc.tc_id);
      const canEdit = maker && c.term && c.term.status !== 'Closed';
      return `${UI.header('Materials', `Step A • ${maker ? 'All students' : c.target.name} • ${c.ch.nama_karakter}`, pickers(c))}
        <div class="grid lg:grid-cols-[380px_1fr] gap-lg items-start">
        ${canEdit ? `<form class="card-p flex flex-col gap-md" data-submit="upload" novalidate>
          <h2 class="text-title-md">Add Material</h2>
          <div class="flex gap-xs" role="tablist"><button type="button" role="tab" class="tab flex-1 justify-center" aria-selected="${!video}" data-act="mode" data-v="file">${icon('upload')} File</button><button type="button" role="tab" class="tab flex-1 justify-center" aria-selected="${video}" data-act="mode" data-v="link">${icon('video')} Video Link</button></div>
          ${UI.field('Title', 'judul', state.judul || '', 'maxlength="150" data-input="keep" data-fk="judul"')}
          ${video ? UI.field('YouTube or Google Drive link', 'link', state.link || '', 'type="url" placeholder="https://youtu.be/…" data-input="keep" data-fk="link"')
          : '<label class="block"><span class="label">File</span><input type="file" name="file" class="input !py-xs" accept=".pdf,.doc,.docx,.jpg,.jpeg,.mp3"><span class="help block">PDF, Word, JPEG or MP3 · max 20 MB. Add video as a link.</span></label>'}
          <label class="block"><span class="label">Summary ${video ? '(required)' : '(required for audio)'}</span><textarea class="input" name="ringkasan" rows="4" maxlength="5000" data-input="keep" data-fk="ringkasan">${esc(state.ringkasan || '')}</textarea><span class="help block">Used by students and by AI to write questions.</span></label>
          <p class="err hidden" data-err role="alert"></p>
          <button type="submit" class="btn-primary">${icon('upload')} ${video ? 'Add Video' : 'Upload'}</button>
        </form>` : maker ? closedNote(c) : UI.banner('Learning materials are uploaded by the Vice Principal (Social) and the Head of Dormitory (Spiritual) for all students. Here you can see which students have opened them.', 'info', 'info')}
        <section class="flex flex-col gap-md min-w-0">
          ${jobs.map(j => `<article class="card p-md flex items-center gap-md ${j.error ? 'border-error' : ''}">${icon(j.error ? 'alert-circle' : 'loader-2', 'w-5 h-5 ' + (j.error ? 'text-error' : 'spin text-primary'))}<div class="flex-1 min-w-0"><p class="font-semibold truncate">${esc(j.payload.judul)}</p><p class="text-caption text-on-surface-variant">${j.error ? esc(j.error) : 'Uploading… you can keep working.'}</p></div>${j.error ? `<button type="button" class="btn-secondary" data-act="retry" data-id="${j.payload.material_id}">Retry</button><button type="button" class="btn-icon" data-act="drop" data-id="${j.payload.material_id}" aria-label="Discard">${icon('x')}</button>` : ''}</article>`).join('')}
          ${mats.map(m => {
          const seen = c.students.filter(s => c.ix.viewed[s.student_id + '|' + m.material_id]).length;
          return `<article class="card p-md flex flex-wrap items-center gap-md"><span class="w-11 h-11 rounded bg-primary-container text-primary flex items-center justify-center">${icon({ pdf: 'file-text', image: 'image', audio: 'music', video: 'video' }[m.jenis] || 'file', 'w-5 h-5')}</span>
            <div class="flex-1 min-w-[180px]"><p class="font-semibold">${esc(m.judul)}</p><p class="text-caption text-on-surface-variant">${esc(m.jenis.toUpperCase())} · ${esc(m.pengunggah)} · ${UI.date(m.waktu)}</p>
            <div class="mt-xs flex items-center gap-sm max-w-xs"><div class="flex-1">${UI.bar(UI.pct(seen, c.students.length), 'bg-success', 'Opened by students')}</div><span class="text-caption tabular-nums">${seen}/${c.students.length} opened</span></div></div>
            <div class="flex">${/^https:\/\//.test(m.link) ? `<a class="btn-icon" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(m.judul)}">${icon('external-link')}</a>` : m.hasFile ? `<button type="button" class="btn-icon" data-act="view" data-id="${esc(m.material_id)}" aria-label="View file ${esc(m.judul)}">${icon('eye')}</button>` : ''}
            ${canEdit ? `<button type="button" class="btn-icon" data-act="edit" data-id="${esc(m.material_id)}" aria-label="Edit ${esc(m.judul)}">${icon('edit-3')}</button><button type="button" class="btn-icon hover:!text-error" data-act="del" data-id="${esc(m.material_id)}" aria-label="Delete ${esc(m.judul)}">${icon('trash-2')}</button>` : ''}</div></article>`;
        }).join('')}
          ${!mats.length && !jobs.length ? UI.empty('No material yet', maker ? 'Upload a file or add a video link for this character.' : 'The Vice Principal or Head of Dormitory has not added material for this character yet.', 'book-open') : ''}
        </section></div>`;
    },
    change: pickHandlers,
    input: { keep(el, e, { state }) { state[el.name] = el.value; } },
    on: {
      mode(el, e, { state }) { state.mode = el.dataset.v; App.render(); },
      view(el) {
        const id = el.dataset.id, m = Store.idx().materials[id];
        UI.modal({
          title: m.judul, wide: true, ok: false, cancel: 'Close', body: '<div data-file><div class="skeleton h-40" aria-busy="true"></div></div>',
          mounted(form) {
            Pages.loadFile(id).then(() => { const box = form.querySelector('[data-file]'), j = Pages.fileView(id); if (box && j) box.innerHTML = j.error ? `<p class="err">${esc(j.error)}</p>` : j.html; });
          }
        });
      },
      retry(el) { const j = uploading.find(x => x.payload.material_id === el.dataset.id); if (j) sendUpload(j); },
      drop(el) { const i = uploading.findIndex(x => x.payload.material_id === el.dataset.id); if (i >= 0) uploading.splice(i, 1); App.render(); },
      edit(el) {
        const m = Store.idx().materials[el.dataset.id];
        UI.modal({
          title: 'Edit material', ok: 'Save',
          body: `${UI.field('Title', 'judul', m.judul, 'maxlength="150"')}<label class="block"><span class="label">Summary</span><textarea class="input" name="ringkasan" rows="5" maxlength="5000">${esc(m.ringkasan)}</textarea></label>`,
          async onOk(f) {
            const r = await Store.action('updateMaterial', { materialId: m.material_id, judul: f.judul, ringkasan: f.ringkasan });
            Store.upsert(d().materials, x => x.material_id === m.material_id, r.material);
            Store.changed();
          }
        }).then(() => App.render());
      },
      del(el) {
        const m = Store.idx().materials[el.dataset.id];
        UI.confirm('Delete material?', `"${m.judul}" will be removed for students.`, 'Delete', 'btn-danger').then(ok => {
          if (!ok) return;
          const before = d().materials.slice();
          d().materials = before.filter(x => x.material_id !== m.material_id);
          Store.changed();
          App.render();
          Store.action('deleteMaterial', { materialId: m.material_id }).then(() => UI.toast('Material deleted.'))
            .catch(e => { UI.toast(e.message, 'error'); Store.refresh(); });
        });
      }
    },
    submit: {
      async upload(f, e, { state }) {
        const c = lctx(), err = f.querySelector('[data-err]');
        const fail = m => { err.textContent = m; err.classList.remove('hidden'); };
        err.classList.add('hidden');
        const judul = f.judul.value.trim(), ringkasan = f.ringkasan.value.trim();
        if (!judul) return fail('Title is required.');
        const payload = { material_id: UI.uid('M').replace(/[^A-Za-z0-9-]/g, ''), tcId: c.tc.tc_id, judul, ringkasan };
        if (state.mode === 'link') {
          if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|drive\.google\.com|docs\.google\.com)\//i.test(f.link.value.trim())) return fail('Enter a YouTube or Google Drive link starting with https://');
          if (!ringkasan) return fail('A summary is required for video.');
          payload.link = f.link.value.trim();
        } else {
          const file = f.file.files[0];
          if (!file) return fail('Choose a file.');
          const ext = file.name.split('.').pop().toLowerCase();
          if (!MIME[ext]) return fail('Only PDF, Word, JPEG or MP3 files are accepted.');
          if (file.size > 20 * 1024 * 1024) return fail('The file is larger than 20 MB.');
          if (ext === 'mp3' && !ringkasan) return fail('A summary is required for audio.');
          payload.fileName = file.name;
          payload.mime = MIME[ext];
          payload.base64 = await UI.fileBase64(file);
        }
        const job = { payload, termId: d().termId };
        uploading.push(job);
        state.judul = state.link = state.ringkasan = '';
        document.activeElement.blur();
        App.render();
        sendUpload(job);
      }
    }
  });

  // ---------- W-09 Assessment ----------
  const aKey = c => c.tc.tc_id + '|ALL'; // satu kuis untuk semua siswa
  const blank = () => ({ pertanyaan: '', opsi: ['', '', '', ''], kunci: '' });
  function editor(c, state) {
    const k = aKey(c);
    state.edit = state.edit || {};
    if (!state.edit[k]) {
      const saved = ls.get('soal:' + k);
      const qs = d().questions.filter(q => q.assess_id === k).sort((a, b) => a.urutan - b.urutan).map(q => ({ pertanyaan: q.pertanyaan, opsi: q.opsi.slice(), kunci: q.kunci }));
      state.edit[k] = saved || (qs.length ? qs : null);
    }
    return state.edit[k];
  }
  function applyAssessment(r) {
    Store.upsert(d().assessments, a => a.assess_id === r.assessment.assess_id, r.assessment);
    d().questions = d().questions.filter(q => q.assess_id !== r.assessment.assess_id).concat(r.questions);
    Store.changed();
  }
  const parseScore = (v, max) => v === '' ? '' : /^\d+$/.test(v) && +v <= max ? +v : null;

  App.page('assessment', TA, {
    render({ state }) {
      // Kuis pilihan ganda: Wakasis (Social) dan Kepala Asrama (Spiritual), sama untuk semua siswa.
      // Nilai kertas yang sudah dikoreksi: Pembina Asrama. Super Admin memakai keduanya.
      const role = d().user.role, canMC = role !== 'pembina', canPaper = role === 'pembina' || role === 'superadmin';
      const tab = !canMC ? 'paper' : !canPaper ? 'mc' : (state.tab || 'mc');
      const c = tab === 'paper' ? pctx() : lctx(), g = guard(c, 'Assessment Setup');
      if (g) return g;
      const k = aKey(c), a = c.ix.assess[k];
      const answered = d().answers.filter(x => x[1] === k).length;
      const published = a && a.status === 'Published' && a.tipe === 'PG';
      let body;
      if (tab === 'paper') {
        body = `<form class="card" data-submit="paper" novalidate><div class="p-md border-b border-outline"><h2 class="text-title-md">Paper Assessment Scores (0–10)</h2><p class="help">Enter the score from each student's paper work after you have corrected it. A paper score replaces the quiz score. Leave empty to use the quiz result.</p></div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Student</th><th>Quiz</th><th class="w-40">Paper score</th></tr></thead><tbody>${c.students.map(s => {
          const m = c.ix.manual[s.student_id + '|' + c.tc.tc_id], qa = Calc.assessFor(s, c.tc.tc_id), q = qa && c.ix.answers[s.student_id + '|' + qa.assess_id];
          const draft = (state.paper || {})[c.tc.tc_id + '|' + s.student_id];
          const dis = !c.editable || locked(c, s);
          return `<tr><td><span class="font-semibold">${esc(s.nama)}</span><span class="block text-caption text-on-surface-variant">${esc(s.student_id)}${locked(c, s) ? ' · locked' : ''}</span></td><td class="tabular-nums">${q ? q[2] : '–'}</td>
            <td><input class="input !w-24" inputmode="numeric" data-input="paper" data-id="${esc(s.student_id)}" data-fk="p${esc(s.student_id)}" aria-label="Paper score for ${esc(s.nama)}" value="${esc(draft !== undefined ? draft : m ? m[2] : '')}" ${dis ? 'disabled' : ''}></td></tr>`;
        }).join('')}</tbody></table></div>
          <div class="sticky bottom-[64px] lg:bottom-0 bg-surface border-t border-outline p-md flex justify-end rounded-b-md"><button type="submit" class="btn-primary" ${c.editable ? '' : 'disabled'}>${icon('save')} Save Scores</button></div></form>`;
      } else if (state.generating === k) {
        body = `<section class="card-p flex flex-col gap-md" aria-busy="true"><p class="flex items-center gap-sm text-label-lg">${icon('wand-2', 'w-5 h-5 text-primary')} AI is writing 10 questions. This can take up to a minute; you can open other pages meanwhile.</p>${'<div class="skeleton h-24"></div>'.repeat(3)}</section>`;
      } else {
        const qs = editor(c, state);
        const ro = published || answered > 0 || !c.term || c.term.status === 'Closed';
        const tools = ro ? '' : `<div class="flex flex-wrap gap-sm">${d().config.aiEnabled ? `<button type="button" class="btn-primary" data-act="ai">${icon('wand-2')} ${qs ? 'Regenerate with AI' : 'Generate with AI'}</button>` : ''}
          <button type="button" class="${d().config.aiEnabled ? 'btn-secondary' : 'btn-primary'}" data-act="manual">${icon('edit-3')} ${qs ? 'Add Question' : 'Write Manually'}</button></div>`;
        const results = answered ? `<section class="card"><h2 class="text-title-md p-md border-b border-outline">Quiz Results (${answered}/${c.students.length})</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Student</th><th>Score /10</th></tr></thead><tbody>${c.students.map(s => { const x = c.ix.answers[s.student_id + '|' + k]; return `<tr><td>${esc(s.nama)}</td><td class="tabular-nums">${x ? x[2] : '<span class="text-on-surface-variant">Not taken</span>'}</td></tr>`; }).join('')}</tbody></table></div></section>` : '';
        body = `<section class="card-p flex flex-wrap items-center justify-between gap-md"><div><div class="flex items-center gap-sm"><h2 class="text-title-md">AI Multiple Choice (10 questions)</h2>${published ? UI.status('Published') : a && a.tipe === 'PG' ? UI.status('Draft') : ''}</div>
            <p class="help">${published ? 'Students can take it once after opening a learning material. The same quiz goes to every class and dormitory.' : 'Review every question before publishing.'}${d().config.aiEnabled ? '' : ' AI is not enabled on the server, so write the questions manually.'}</p></div>${tools}
            ${published && !answered && c.term.status !== 'Closed' ? '<button type="button" class="btn-secondary" data-act="unpublish">Unpublish to Edit</button>' : ''}</section>
          ${results}
          ${qs ? qs.map((q, i) => `<fieldset class="card-p flex flex-col gap-sm" ${ro ? 'disabled' : ''}><legend class="sr-only">Question ${i + 1}</legend>
            <label class="block"><span class="label">Question ${i + 1}</span><textarea class="input" rows="2" maxlength="600" data-input="q" data-i="${i}" data-f="t" data-fk="q${i}">${esc(q.pertanyaan)}</textarea></label>
            <div class="grid md:grid-cols-2 gap-sm">${[0, 1, 2, 3].map(n => { const L = 'ABCD'[n]; return `<div class="flex items-center gap-sm rounded border p-xs ${q.kunci === L ? 'border-success bg-success-container' : 'border-outline'}"><label class="w-11 h-11 flex items-center justify-center gap-0.5 cursor-pointer"><input type="radio" name="key${i}" value="${L}" data-change="key" data-i="${i}" ${q.kunci === L ? 'checked' : ''} class="accent-primary" aria-label="Correct answer ${L} for question ${i + 1}"><span class="text-label-md">${L}</span></label><input class="input" maxlength="300" value="${esc(q.opsi[n])}" data-input="q" data-i="${i}" data-f="${n}" data-fk="o${i}${n}" aria-label="Option ${L} of question ${i + 1}"></div>`; }).join('')}</div>
            ${ro ? '' : `<button type="button" class="btn-ghost self-end" data-act="remove" data-i="${i}">${icon('trash-2')} Remove</button>`}</fieldset>`).join('') : answered ? '' : UI.empty('No questions yet', 'Generate questions from your learning material or write them manually.', 'clipboard-check')}
          ${qs && !ro ? `<div class="sticky bottom-[64px] lg:bottom-0 card shadow-lg p-md flex flex-wrap items-center justify-between gap-sm"><span class="text-label-md">${qs.length} / 10 questions · pick the correct answer for each</span><div class="flex gap-sm"><button type="button" class="btn-secondary" data-act="saveQ">${icon('save')} Save Draft</button><button type="button" class="btn-primary" data-act="publish">${icon('send')} Publish</button></div></div>` : ''}`;
      }
      return `${UI.header('Assessment Setup', `Step B • ${tab === 'paper' ? c.target.name : 'All students'} • ${c.ch.nama_karakter}`, pickers(c))}${closedNote(c)}
        ${canMC && canPaper ? `<div class="flex border-b border-outline overflow-x-auto" role="tablist"><button type="button" role="tab" class="tab" aria-selected="${tab === 'mc'}" data-act="tab" data-v="mc">${icon('wand-2')} Multiple Choice</button><button type="button" role="tab" class="tab" aria-selected="${tab === 'paper'}" data-act="tab" data-v="paper">${icon('pen-line')} Paper Score</button></div>` : ''}
        <div class="flex flex-col gap-md max-w-4xl w-full">${body}</div>`;
    },
    change: Object.assign({
      key(el, e, { state }) { const c = lctx(), q = state.edit[aKey(c)]; q[+el.dataset.i].kunci = el.value; ls.set('soal:' + aKey(c), q); el.blur(); App.render(); }
    }, pickHandlers),
    input: {
      q(el, e, { state }) {
        const c = lctx(), q = state.edit[aKey(c)], x = q[+el.dataset.i];
        if (el.dataset.f === 't') x.pertanyaan = el.value; else x.opsi[+el.dataset.f] = el.value;
        ls.set('soal:' + aKey(c), q);
      },
      paper(el, e, { state }) {
        const c = pctx();
        (state.paper = state.paper || {})[c.tc.tc_id + '|' + el.dataset.id] = el.value.trim();
        el.classList.toggle('input-error', parseScore(el.value.trim(), 10) === null);
      }
    },
    on: {
      tab(el, e, { state }) { state.tab = el.dataset.v; App.render(); },
      manual(el, e, { state }) {
        const c = lctx(), k = aKey(c), cur = editor(c, state);
        if (cur && cur.length >= 10) return UI.toast('10 questions is the maximum.', 'info');
        state.edit[k] = cur ? cur.concat(blank()) : Array.from({ length: 10 }, blank);
        App.render();
      },
      remove(el, e, { state }) { const c = lctx(), q = state.edit[aKey(c)]; q.splice(+el.dataset.i, 1); ls.set('soal:' + aKey(c), q); if (!q.length) state.edit[aKey(c)] = null; App.render(); },
      async ai(el, e, { state }) {
        const c = lctx(), k = aKey(c);
        if (!(c.ix.matByTc[c.tc.tc_id] || []).some(m => !m.class_id && !m.dorm_id)) return UI.toast('Add a learning material first (Materials menu).', 'error');
        if (editor(c, state) && !(await UI.confirm('Replace questions?', 'The current draft will be replaced by new AI questions.', 'Replace'))) return;
        state.generating = k;
        App.render();
        try {
          const r = await Store.action('generateQuestions', { tcId: c.tc.tc_id }, { timeout: 180000 });
          ls.set('soal:' + k, null);
          if (state.edit) delete state.edit[k];
          state.generating = '';
          applyAssessment(r);
          UI.toast('10 questions are ready for your review.');
        } catch (x) { state.generating = ''; UI.toast(x.message, 'error'); }
        App.dataChanged();
      },
      saveQ(el, e, ctxp) { saveQuestions(el, ctxp.state, false); },
      async publish(el, e, ctxp) {
        const c = lctx(), q = ctxp.state.edit[aKey(c)];
        const bad = q.findIndex(x => !x.pertanyaan.trim() || x.opsi.some(o => !o.trim()) || !x.kunci);
        if (q.length !== 10) return UI.toast('Publishing needs exactly 10 questions.', 'error');
        if (bad >= 0) return UI.toast(`Question ${bad + 1} is incomplete (text, 4 options and the correct answer).`, 'error');
        if (await UI.confirm('Publish quiz?', 'Students will be able to take it once after opening the material.', 'Publish')) saveQuestions(el, ctxp.state, true);
      },
      async unpublish(el, e, { state }) {
        const c = lctx(), k = aKey(c);
        const qs = d().questions.filter(q => q.assess_id === k).sort((a, b) => a.urutan - b.urutan);
        el.disabled = true;
        try { applyAssessment(await Store.action('saveQuestions', { tcId: c.tc.tc_id, tipe: 'PG', questions: qs, publish: false })); if (state.edit) delete state.edit[k]; UI.toast('Quiz moved back to draft.'); }
        catch (x) { UI.toast(x.message, 'error'); }
        App.render();
      }
    },
    submit: {
      paper(f, e, { state }) {
        const c = pctx(), rows = [];
        let bad = 0;
        c.students.forEach(s => {
          const key = c.tc.tc_id + '|' + s.student_id, v = (state.paper || {})[key];
          if (v === undefined) return;
          const n = parseScore(v, 10);
          if (n === null) bad++; else rows.push({ studentId: s.student_id, B: n });
        });
        if (bad) return UI.toast('Scores must be whole numbers from 0 to 10.', 'error');
        if (!rows.length) return UI.toast('Nothing has changed.', 'info');
        rows.forEach(r => delete state.paper[c.tc.tc_id + '|' + r.studentId]);
        document.activeElement.blur();
        Store.queue('manualScore', { tcId: c.tc.tc_id, rows });
        App.render();
        UI.toast(`${rows.length} score(s) saved.`);
      }
    }
  });

  async function saveQuestions(el, state, publish) {
    const c = lctx(), k = aKey(c);
    el.disabled = true;
    el.innerHTML = `${icon('loader-2', 'w-4 h-4 spin')} Saving…`;
    try {
      const r = await Store.action('saveQuestions', { tcId: c.tc.tc_id, tipe: 'PG', questions: state.edit[k], publish });
      ls.set('soal:' + k, null);
      delete state.edit[k];
      applyAssessment(r);
      UI.toast(publish ? 'Quiz published.' : 'Draft saved.');
    } catch (x) { UI.toast(x.message, 'error'); }
    App.render();
  }

  // ---------- W-10 Observation ----------
  const LEVEL = { '': 'bg-surface', 10: 'bg-excellent-bg', 9: 'bg-very-good-bg', 8: 'bg-good-bg', 7: 'bg-need-improvement-bg' };
  const OPTS = [['', '–'], [10, '10 · Always'], [9, '9 · Often'], [8, '8 · Sometimes'], [7, '7 · Never']];
  const obsKey = c => 'obs:' + c.tc.tc_id;
  const savedObs = (c, sid) => { const o = c.ix.obs[sid + '|' + c.tc.tc_id]; return o && o[2] ? o[2].map(v => v === '' ? '' : Number(v)) : ['', '', '', '', '']; };
  const obsRow = (c, sid) => ((ls.get(obsKey(c)) || {})[sid]) || savedObs(c, sid);
  function setObs(c, changes) {
    const dr = ls.get(obsKey(c)) || {};
    Object.keys(changes).forEach(sid => { if (changes[sid].join() === savedObs(c, sid).join()) delete dr[sid]; else dr[sid] = changes[sid]; });
    ls.set(obsKey(c), Object.keys(dr).length ? dr : null);
  }
  const totalOf = o => o.every(v => v !== '') ? o.reduce((a, b) => a + b, 0) : null;

  function obsBar(c) {
    const dr = ls.get(obsKey(c)) || {};
    const n = Object.keys(dr).length;
    const ready = c.students.filter(s => totalOf(obsRow(c, s.student_id)) !== null).length;
    return `<span class="text-label-md">${n ? `<span class="badge bg-warning-container text-on-warning-container">${n} unsaved</span>` : `<span class="badge bg-excellent-bg text-excellent-text">${icon('check', 'w-3.5 h-3.5')}No unsaved changes</span>`} <span class="ml-sm">${ready}/${c.students.length} rows complete</span></span>`;
  }

  App.page('observation', T, {
    render() {
      const c = ctx(), g = guard(c, 'Observation');
      if (g) return g;
      return `${UI.header('Observation', `Step D (50 pts) • ${c.target.name} • ${c.ch.nama_karakter}`, pickers(c))}${closedNote(c)}${behaviorList(c.tc)}
        <section class="card">
          <div class="p-md border-b border-outline flex flex-wrap items-end gap-sm bg-surface-container-low rounded-t-md"><p class="text-label-md w-full">Bulk fill empty cells</p>
            <div class="w-40">${UI.select('bulkB', [['all', 'All behaviours']].concat([0, 1, 2, 3, 4].map(i => [i, 'Behaviour ' + (i + 1)])), 'all', '')}</div>
            <div class="w-44">${UI.select('bulkV', OPTS.slice(1), 9, '')}</div>
            <button type="button" class="btn-secondary" data-act="bulk" ${c.editable ? '' : 'disabled'}>Apply to ${esc(c.target.name)}</button></div>
          <div class="hidden xl:grid grid-cols-[minmax(160px,1fr)_repeat(5,minmax(0,128px))_72px] gap-sm px-md py-sm text-label-md text-on-surface-variant border-b border-outline"><span>Student</span>${c.tc.behaviors.map((b, i) => `<span title="${esc(b)}" class="line-clamp-2">${i + 1}. ${esc(b)}</span>`).join('')}<span class="text-right">Total /50</span></div>
          <ul class="divide-y divide-outline">${c.students.map(s => {
        const o = obsRow(c, s.student_id), t = totalOf(o), saved = c.ix.obs[s.student_id + '|' + c.tc.tc_id], dis = !c.editable || locked(c, s);
        return `<li class="px-md py-sm grid grid-cols-2 sm:grid-cols-5 xl:grid-cols-[minmax(160px,1fr)_repeat(5,minmax(0,128px))_72px] gap-sm items-center" data-row="${esc(s.student_id)}">
              <div class="col-span-2 sm:col-span-4 xl:col-span-1 min-w-0"><p class="font-semibold truncate">${esc(s.nama)}</p><p class="text-caption text-on-surface-variant">${esc(s.student_id)} · ${locked(c, s) ? 'Locked' : saved ? (saved[4] === 'final' ? 'Final' : 'Draft') : 'Not scored'}</p></div>
              <p class="text-right text-headline-md tabular-nums sm:order-none xl:order-last col-span-1 hidden sm:block" data-total>${t === null ? '–' : t}</p>
              ${o.map((v, i) => `<label class="block min-w-0"><span class="text-caption text-on-surface-variant xl:sr-only" title="${esc(c.tc.behaviors[i])}">B${i + 1}</span><select class="input !px-sm ${LEVEL[v]}" data-change="obs" data-id="${esc(s.student_id)}" data-i="${i}" data-fk="s${esc(s.student_id)}${i}" aria-label="${esc(s.nama)}, behaviour ${i + 1}" ${dis ? 'disabled' : ''}>${OPTS.map(x => `<option value="${x[0]}" ${String(x[0]) === String(v) ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label>`).join('')}
              <p class="sm:hidden text-right self-end text-title-md tabular-nums">Total <span data-total>${t === null ? '–' : t}</span></p>
            </li>`;
      }).join('')}</ul>
          <div class="sticky bottom-[64px] lg:bottom-0 bg-surface border-t border-outline p-md flex flex-wrap items-center justify-between gap-sm rounded-b-md shadow-lg"><div data-obsbar>${obsBar(c)}</div>
            <div class="flex gap-sm"><button type="button" class="btn-secondary" data-act="save" data-final="" ${c.editable ? '' : 'disabled'}>Save Draft</button><button type="button" class="btn-primary" data-act="save" data-final="1" ${c.editable ? '' : 'disabled'}>${icon('check')} Save Final</button></div></div>
        </section>
        <p class="help">Always 10 · Often 9 · Sometimes 8 · Never 7. Only final rows count towards the score.</p>`;
    },
    change: Object.assign({
      obs(el) {
        // Perbarui hanya baris ini agar mengisi tabel besar tetap lincah
        const c = ctx(), sid = el.dataset.id, o = obsRow(c, sid).slice();
        o[+el.dataset.i] = el.value === '' ? '' : +el.value;
        setObs(c, { [sid]: o });
        el.className = el.className.replace(/bg-[\w-]+/g, '').trim() + ' ' + LEVEL[el.value];
        const t = totalOf(o);
        el.closest('[data-row]').querySelectorAll('[data-total]').forEach(x => { x.textContent = t === null ? '–' : t; });
        document.querySelector('[data-obsbar]').innerHTML = obsBar(c);
      }
    }, pickHandlers),
    on: {
      bulk() {
        const c = ctx(), b = document.querySelector('[name=bulkB]').value, v = +document.querySelector('[name=bulkV]').value, ch = {};
        c.students.filter(s => !locked(c, s)).forEach(s => {
          const o = obsRow(c, s.student_id).slice();
          o.forEach((x, i) => { if (x === '' && (b === 'all' || +b === i)) o[i] = v; });
          ch[s.student_id] = o;
        });
        setObs(c, ch);
        App.render();
        UI.toast('Empty cells filled. Review, then save.', 'info');
      },
      save(el) {
        const c = ctx(), final = !!el.dataset.final, dr = ls.get(obsKey(c)) || {};
        const rows = c.students.filter(s => !locked(c, s)).map(s => {
          const sid = s.student_id, o = obsRow(c, sid), saved = c.ix.obs[sid + '|' + c.tc.tc_id];
          const full = totalOf(o) !== null, changed = !!dr[sid];
          if (final && full && (changed || !saved || saved[4] !== 'final')) return { studentId: sid, o, final: true };
          if (changed) return { studentId: sid, o, final: false };
          return null;
        }).filter(Boolean);
        if (!rows.length) return UI.toast(final ? 'No complete rows to finalise.' : 'Nothing has changed.', 'info');
        ls.set(obsKey(c), null);
        Store.queue('observation', { tcId: c.tc.tc_id, rows });
        App.render();
        const f = rows.filter(r => r.final).length;
        UI.toast(final ? `${f} row(s) saved as final${rows.length - f ? `, ${rows.length - f} incomplete kept as draft` : ''}.` : `${rows.length} draft row(s) saved.`);
      }
    }
  });

  // ---------- W-11 Reflection ----------
  const pendingE = {};
  function saveReflection(tcId, sid) {
    const p = pendingE[tcId + '|' + sid];
    if (!p) return;
    delete pendingE[tcId + '|' + sid];
    clearTimeout(p.t);
    const row = { studentId: sid };
    if (p.E !== undefined) row.E = p.E;
    if (p.note !== undefined) row.note = p.note;
    Store.queue('manualScore', { tcId, rows: [row] }, 'E|' + tcId + '|' + sid + '|' + Object.keys(row).join());
  }
  window.addEventListener('hashchange', () => Object.keys(pendingE).forEach(k => saveReflection(k.split('|')[0], k.slice(k.indexOf('|') + 1))));

  App.page('reflection', T, {
    render() {
      const c = ctx(), g = guard(c, 'Reflection');
      if (g) return g;
      const done = c.students.filter(s => { const m = c.ix.manual[s.student_id + '|' + c.tc.tc_id]; return m && m[3] !== ''; }).length;
      return `${UI.header('Reflection', `Step E (15 pts) • ${c.target.name} • ${c.ch.nama_karakter}`, pickers(c))}${closedNote(c)}
        <div class="card-p flex items-center gap-md"><div class="flex-1">${UI.bar(UI.pct(done, c.students.length), 'bg-success', 'Reflections entered')}</div><span class="text-label-md tabular-nums">${done}/${c.students.length} entered</span><span class="badge bg-info-container text-on-info-container">${icon('cloud-upload', 'w-3.5 h-3.5')}Autosave</span></div>
        <section class="card divide-y divide-outline">${c.students.map(s => {
        const m = c.ix.manual[s.student_id + '|' + c.tc.tc_id], p = pendingE[c.tc.tc_id + '|' + s.student_id] || {}, dis = !c.editable || locked(c, s);
        return `<div class="p-md grid md:grid-cols-[minmax(160px,240px)_110px_1fr] gap-md items-start">
            <div class="flex items-center gap-sm">${avatar(s.nama)}<div class="min-w-0"><p class="font-semibold truncate">${esc(s.nama)}</p><p class="text-caption text-on-surface-variant">${esc(s.student_id)}${locked(c, s) ? ' · locked' : ''}</p></div></div>
            <label class="block"><span class="label">Score 0–15</span><input class="input" inputmode="numeric" data-input="e" data-id="${esc(s.student_id)}" data-fk="e${esc(s.student_id)}" value="${esc(p.raw !== undefined ? p.raw : m ? m[3] : '')}" ${dis ? 'disabled' : ''}><span class="err hidden">Enter 0–15</span></label>
            <label class="block"><span class="label">Note (not shown to student)</span><textarea class="input" rows="2" maxlength="1000" data-input="note" data-id="${esc(s.student_id)}" data-fk="n${esc(s.student_id)}" ${dis ? 'disabled' : ''}>${esc(p.note !== undefined ? p.note : m ? m[4] : '')}</textarea></label></div>`;
      }).join('')}</section>`;
    },
    change: pickHandlers,
    input: {
      e(el) {
        const c = ctx(), sid = el.dataset.id, key = c.tc.tc_id + '|' + sid, raw = el.value.trim(), n = parseScore(raw, 15);
        el.classList.toggle('input-error', n === null);
        el.nextElementSibling.classList.toggle('hidden', n !== null);
        const p = pendingE[key] || (pendingE[key] = {});
        clearTimeout(p.t);
        p.raw = raw;
        if (n === null) { delete p.E; return; }
        p.E = n;
        p.t = setTimeout(() => saveReflection(c.tc.tc_id, sid), 700);
      },
      note(el) {
        const c = ctx(), sid = el.dataset.id, key = c.tc.tc_id + '|' + sid;
        const p = pendingE[key] || (pendingE[key] = {});
        clearTimeout(p.t);
        p.note = el.value;
        p.t = setTimeout(() => saveReflection(c.tc.tc_id, sid), 900);
      }
    }
  });

  // ---------- W-12 Rekap & komentar ----------
  const pendingC = {};
  function saveComment(id) {
    const p = pendingC[id];
    if (!p) return;
    clearTimeout(p.t);
    delete pendingC[id];
    Store.queue('comment', { reportId: id, group: p.group, text: p.text.trim() }, 'comment|' + id + '|' + p.group);
  }
  const flushComments = () => Object.keys(pendingC).forEach(saveComment);
  window.addEventListener('hashchange', flushComments);

  App.page('recap', T, {
    render({ state, params }) {
      const c = ctx();
      if (!c.target || !c.tcs.length) return guard(c, 'Recap & Comments');
      const list = c.students.map(s => ({ s, rk: Calc.student(s), rep: c.ix.reports[s.student_id] }));
      if (!list.length) return UI.header('Recap & Comments', c.target.name, pickers(c, false)) + UI.empty('No students', c.sup ? `No students in this ${c.kind.toLowerCase()} yet.` : 'No students are assigned to you.', 'users');
      const cur = list.find(x => x.s.student_id === (state.sid || params.sid)) || list[0];
      const { s, rk, rep } = cur;
      const g = c.group, gl = g.toLowerCase(), other = g === 'Social' ? 'Spiritual' : 'Social';
      const noDraft = list.filter(x => !x.rep).length;
      const ready = list.filter(x => x.rep && !x.rk.missing[g].length && !x.rep[gl + '_submitted'] && (x.rep.status === 'Draft' || x.rep.status === 'Returned'));
      const lockedRep = Calc.locked(rep, g);
      const editable = rep && !lockedRep && c.term.status !== 'Draft';
      const st = Calc.reportState(rep);
      const dots = x => x.rk.chars.filter(k => k.ch.kelompok === g).map(k => `<span class="w-2.5 h-2.5 rounded-full ${k.complete ? 'bg-success' : 'bg-outline-strong'}" title="${esc(k.ch.nama_karakter)}: ${k.complete ? 'complete' : 'incomplete'}"></span>`).join('');
      const busy = state.busy;
      const stale = rep && rep.nilai && rep.status !== 'Approved' && rep.status !== 'Published' && rep.nilai.chars.some(n => { const k = rk.chars.find(q => q.tc.tc_id === n.tc_id); return k && (k.B !== n.B || k.D !== n.D || k.E !== n.E || k.C !== n.C); });
      const commentBox = (grp, own) => `<div class="card-p flex flex-col gap-sm"><div class="flex flex-wrap items-center justify-between gap-sm"><h3 class="text-title-md">${grp} Comment</h3>
          ${rep && rep[grp.toLowerCase() + '_verified'] ? UI.status('Verified') : rep && rep[grp.toLowerCase() + '_submitted'] ? UI.status('Submitted', 'Submitted') : ''}</div>
        ${own && editable ? `<textarea class="input" rows="6" maxlength="1500" data-input="comment" data-id="${esc(rep.report_id)}" data-fk="cm${esc(rep.report_id)}" aria-label="${grp} comment">${esc(pendingC[rep.report_id] ? pendingC[rep.report_id].text : rep[grp.toLowerCase() + '_comment'])}</textarea>
          <div class="flex flex-wrap justify-between items-center gap-sm"><p class="help">3–5 sentences, formal English. Saved automatically.</p><button type="button" class="btn-ghost" data-act="regen" data-id="${esc(rep.report_id)}">${icon('wand-2')} Regenerate</button></div>`
        : `<p class="${rep && rep[grp.toLowerCase() + '_comment'] ? '' : 'page-sub'}">${esc(rep && rep[grp.toLowerCase() + '_comment'] || (own ? 'Create the draft to get an automatic comment.' : 'Not written yet.'))}</p>`}</div>`;
      return `${UI.header('Recap & Comments', `${c.target.name} • ${g} comments`, pickers(c, false)
        + (noDraft ? `<button type="button" class="btn-primary" data-act="genAll" ${busy ? 'disabled' : ''}>${icon(busy ? 'loader-2' : 'wand-2', 'w-4 h-4' + (busy ? ' spin' : ''))} ${busy || `Generate Drafts (${noDraft})`}</button>` : busy ? `<span class="badge bg-info-container text-on-info-container">${icon('loader-2', 'w-3.5 h-3.5 spin')}${busy}</span>` : '')
        + (ready.length ? `<button type="button" class="btn-secondary" data-act="submitAll">${icon('send')} Submit All Ready (${ready.length})</button>` : ''))}
        <div class="grid lg:grid-cols-[300px_1fr] gap-lg items-start">
          <div class="lg:hidden">${UI.select('student', list.map(x => [x.s.student_id, x.s.nama + ' — ' + Calc.reportState(x.rep).label]), s.student_id, 'Student', 'data-change="student"')}</div>
          <section class="card hidden lg:block max-h-[75vh] overflow-y-auto"><ul class="divide-y divide-outline">${list.map(x => `<li><button type="button" class="w-full text-left p-md flex items-center gap-sm hover:bg-surface-container-low ${x.s === s ? 'bg-primary-container' : ''}" data-act="pick" data-id="${esc(x.s.student_id)}" data-fk="st${esc(x.s.student_id)}" aria-current="${x.s === s}">${avatar(x.s.nama)}<span class="flex-1 min-w-0"><span class="block font-semibold truncate">${esc(x.s.nama)}</span><span class="flex gap-0.5 mt-xs">${dots(x)}</span></span>${UI.status(Calc.reportState(x.rep).key, Calc.reportState(x.rep).label)}</button></li>`).join('')}</ul></section>
          <div class="flex flex-col gap-md min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-sm"><div><h2 class="text-headline-md">${esc(s.nama)}</h2><p class="page-sub">${esc(s.student_id)}</p></div>${UI.status(st.key, st.label)}</div>
            ${rep && rep.status === 'Returned' ? UI.banner(`<strong>Returned:</strong> ${esc(rep.catatan_pengembalian)}`, 'error', 'rotate-ccw') : ''}
            ${rk.missing[g].length ? UI.banner(`Incomplete ${g} characters: <strong>${rk.missing[g].map(esc).join(', ')}</strong>. The report cannot be submitted yet.`) : ''}
            ${stale ? UI.banner('Scores changed after this draft was made. <button type="button" class="underline font-semibold min-h-[28px]" data-act="gen">Update draft</button>') : ''}
            <section class="card tbl-wrap"><table class="tbl min-w-[520px]"><thead><tr><th>Character</th><th class="text-center">B</th><th class="text-center">C</th><th class="text-center">D</th><th class="text-center">E</th><th class="text-center">Total</th><th>Predicate</th></tr></thead><tbody>
              ${rk.chars.map(k => `<tr class="${k.ch.kelompok === g ? '' : 'opacity-75'}"><td><span class="font-semibold">${esc(k.ch.nama_karakter)}</span> ${UI.valueChip(k.ch.value)}</td><td class="text-center">${UI.score(k.B)}</td><td class="text-center">${k.filled || k.Cdone ? k.C : '–'}</td><td class="text-center">${UI.score(k.D)}</td><td class="text-center">${UI.score(k.E)}</td><td class="text-center font-semibold">${UI.score(k.total)}</td><td>${k.complete ? UI.pred(Calc.pred(k.total), true) : '<span class="text-caption">Incomplete</span>'}</td></tr>`).join('')}
            </tbody></table></section>
            ${commentBox(g, true)}${commentBox(other, false)}
            <div class="flex flex-wrap justify-end gap-sm">
              ${rep ? `<button type="button" class="btn-secondary" data-act="preview">${icon('eye')} Preview Report</button>` : ''}
              ${!rep ? `<button type="button" class="btn-primary" data-act="gen" ${busy ? 'disabled' : ''}>${icon('wand-2')} Create Draft</button>` : ''}
              ${rep && (rep.status === 'Draft' || rep.status === 'Returned') && !rep[gl + '_submitted'] ? `<button type="button" class="btn-primary" data-act="submit" ${rk.missing[g].length ? 'disabled' : ''}>${icon('send')} Submit for Verification</button>` : ''}
            </div>
          </div></div>`;
    },
    change: Object.assign({ student(el, e, { state }) { flushComments(); state.sid = el.value; el.blur(); App.render(); } }, pickHandlers),
    input: {
      comment(el) {
        const id = el.dataset.id, p = pendingC[id] || (pendingC[id] = { group: ctx().group });
        clearTimeout(p.t);
        p.text = el.value;
        p.t = setTimeout(() => saveComment(id), 1200);
      }
    },
    on: {
      pick(el, e, { state }) { flushComments(); state.sid = el.dataset.id; App.render(); },
      async gen(el, e, { state, params }) {
        const sid = selected(state, params);
        generate(state, [sid]);
      },
      genAll(el, e, { state }) { const c = ctx(); generate(state, c.students.filter(s => !c.ix.reports[s.student_id]).map(s => s.student_id)); },
      async regen(el) {
        const id = el.dataset.id;
        if (!(await UI.confirm('Regenerate comment?', 'The current text will be replaced.', 'Regenerate'))) return;
        if (pendingC[id]) { clearTimeout(pendingC[id].t); delete pendingC[id]; }
        UI.toast('Writing a new comment…', 'info');
        try {
          const r = await Store.action('regenerateComment', { reportId: id, group: ctx().group }, { timeout: 90000 });
          Pages.applyReports([r.report]);
          UI.toast(r.ai ? 'New AI comment ready.' : 'New comment from the sentence bank.');
          App.render();
        } catch (x) { UI.toast(x.message, 'error'); }
      },
      preview(el, e, { state, params }) { flushComments(); Pages.previewReport(Store.idx().reports[selected(state, params)]); },
      async submit(el, e, { state, params }) {
        flushComments();
        const rep = Store.idx().reports[selected(state, params)];
        el.disabled = true;
        await Pages.reportAction('submit', [rep.report_id], { group: ctx().group });
        App.render();
      },
      async submitAll() {
        flushComments();
        const c = ctx(), gl = c.group.toLowerCase();
        const ids = c.students.filter(s => { const r = c.ix.reports[s.student_id]; return r && !r[gl + '_submitted'] && (r.status === 'Draft' || r.status === 'Returned') && !Calc.student(s).missing[c.group].length; }).map(s => c.ix.reports[s.student_id].report_id);
        if (await UI.confirm('Submit for verification?', `${ids.length} ${c.group} section(s) will be sent to the verifier.`, 'Submit')) { await Pages.reportAction('submit', ids, { group: c.group }); App.render(); }
      }
    }
  });
  const selected = (state, params) => { const c = ctx(); return (c.students.find(s => s.student_id === (state.sid || params.sid)) || c.students[0]).student_id; };
  async function generate(state, ids) {
    if (state.busy) return;
    const termId = d().termId;
    try {
      for (let i = 0; i < ids.length; i += 8) {
        state.busy = `Preparing ${Math.min(i + 8, ids.length)}/${ids.length}…`;
        App.render();
        const r = await Store.action('generateReports', { termId, studentIds: ids.slice(i, i + 8) }, { timeout: 180000 });
        if (!Store.data || Store.data.termId !== termId) break;
        Pages.applyReports(r.reports);
      }
      UI.toast('Draft(s) ready. Please review the comment.');
    } catch (x) { UI.toast(x.message + ' You can press the button again to continue.', 'error'); }
    state.busy = '';
    App.dataChanged();
  }
})();

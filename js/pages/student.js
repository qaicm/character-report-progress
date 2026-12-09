/* Halaman siswa: W-02 Beranda, W-03 Learning, W-04 Assessment PG, W-05 Action, W-06 Progres & rapor */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const S = ['siswa'];
  const me = () => Store.data.students[0];
  const noStudent = () => UI.empty('Student record not found', 'Ask the school admin to complete your student data.', 'alert-circle');
  const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  const backHeader = (tc, step, extra = '') => {
    const ch = Store.idx().chars[tc.char_id];
    return `<header class="flex flex-col gap-sm">
      <div class="flex items-center justify-between gap-sm"><a href="#/home" class="btn-icon -ml-sm" aria-label="Back to Student Home">${icon('arrow-left', 'w-5 h-5')}</a>${UI.valueChip(ch.value)}</div>
      <div><span class="text-caption text-on-surface-variant">${esc(step)}</span><h1 class="text-headline-md">${esc(tc.judul || ch.nama_karakter)}</h1><p class="page-sub">${esc(ch.nama_karakter)}${extra}</p></div></header>`;
  };
  const findTc = params => Store.idx().tcs[params.tc];

  /** Hari Action yang masih boleh diisi: hari yang sudah tiba, sampai batas 1 bulan setelah karakter selesai, atau dibuka ulang guru. */
  function dayState(s, tc, i) {
    const date = Store.addDays(tc.action_mulai, i), today = Store.today();
    const filled = Calc.char(s, tc).days[i] !== null;
    const ix = Store.idx();
    const reopened = !!ix.reopen[s.student_id + '|' + tc.tc_id + '|' + date];
    const term = ix.terms[tc.term_id];
    const rep = ix.reports[s.student_id];
    const lockedRep = Calc.locked(rep, ix.chars[tc.char_id].kelompok);
    const open = !lockedRep && term && term.status === 'Active' && date <= today && (today <= Store.actionDeadline(tc) || reopened);
    return { date, filled, open, future: date > today, today: date === today, reopened, lockedRep };
  }

  function nextStep(s, tc) {
    const sk = Calc.char(s, tc), today = Store.today();
    const term = Store.idx().terms[tc.term_id];
    const active = term && term.status === 'Active';
    if (sk.complete) return { sk, kind: 'done' };
    if (active && tc.mulai && today < tc.mulai) return { sk, kind: 'upcoming' };
    if (!tc.mulai) return { sk, kind: 'upcoming' };
    const canAct = active && tc.action_mulai && [0, 1, 2, 3, 4].some(i => { const d = dayState(s, tc, i); return d.open && !d.filled; });
    const quizOpen = active && sk.quiz && sk.quiz.status === 'Published' && sk.B === null;
    if (canAct) return { sk, kind: 'action', label: `Continue Action (${sk.C}/25)`, quizToo: quizOpen && sk.A };
    if (active && !sk.A && Calc.materialsFor(s, tc.tc_id).length) return { sk, kind: 'learning', label: 'Start Step A: Learning' };
    if (quizOpen && sk.A) return { sk, kind: 'quiz', label: 'Continue to Assessment' };
    return { sk, kind: 'view', label: 'View Details' };
  }

  function stepper(sk) {
    const done = [sk.A, sk.B !== null, sk.Cdone, sk.D !== null, sk.E !== null];
    const names = ['Learn', 'Quiz', 'Action', 'Obs', 'Refl'];
    const cur = done.indexOf(false);
    return `<ol class="grid grid-cols-5 gap-xs" aria-label="Steps A through E">${names.map((n, i) => {
      const L = 'ABCDE'[i];
      const dot = done[i] ? `<span class="w-8 h-8 rounded-full bg-excellent-text text-white flex items-center justify-center">${icon('check')}</span>`
        : i === cur ? `<span class="w-8 h-8 rounded-full border-2 border-primary bg-primary-container text-primary flex items-center justify-center text-label-md">${L}</span>`
          : `<span class="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center text-label-md">${i >= 3 ? icon('lock', 'w-3.5 h-3.5') : L}</span>`;
      return `<li class="flex flex-col items-center gap-xs">${dot}<span class="text-caption ${i === cur ? 'font-semibold text-primary' : 'text-on-surface-variant'}">${L} ${n}<span class="sr-only">${done[i] ? ' completed' : ''}</span></span></li>`;
    }).join('')}</ol>`;
  }

  // ---------- W-02 Beranda ----------
  App.page('home', S, {
    render() {
      const d = Store.data, s = me();
      if (!s) return noStudent();
      const ix = Store.idx();
      const k = ix.classes[s.class_id], term = ix.terms[d.termId];
      const unread = d.notifications.filter(n => !n.dibaca).length;
      const items = ix.tcList.map(tc => Object.assign({ tc, ch: ix.chars[tc.char_id] }, nextStep(s, tc)));
      const done = items.filter(x => x.kind === 'done').length;
      const todo = items.find(x => x.kind === 'action') || items.find(x => x.kind === 'quiz') || items.find(x => x.kind === 'learning');
      const hint = !items.length ? 'No characters have been scheduled yet.' : todo ? `Keep going! ${todo.kind === 'action' ? 'Fill in Step C Action' : todo.kind === 'quiz' ? 'Take the Step B quiz' : 'Open the Step A material'} for ${todo.ch.nama_karakter}.`
        : done === items.length ? 'Excellent! All character modules are complete.' : 'You are up to date. Check back for the next step.';
      const order = { action: 0, quiz: 1, learning: 2, view: 3, upcoming: 5, done: 4 };
      items.sort((a, b) => order[a.kind] - order[b.kind]);
      const card = x => {
        const { tc, ch, sk } = x, m = UI.VALUE[ch.value];
        const right = x.kind === 'done' ? `<span class="badge ${UI.PRED[Calc.pred(sk.total)].cls} tabular-nums">${sk.total} / 100</span>`
          : `<span class="text-caption text-on-surface-variant tabular-nums shrink-0">${tc.mulai ? UI.date(tc.mulai) + ' – ' + UI.date(tc.selesai) : 'Not scheduled'}</span>`;
        const target = x.kind === 'done' || x.kind === 'view' ? 'action' : x.kind;
        const cta = x.kind === 'upcoming' ? `<p class="inline-flex items-center gap-xs text-caption text-on-surface-variant">${icon('lock')}${tc.mulai ? 'Opens ' + UI.date(tc.mulai) : 'Waiting for schedule'}</p>`
          : `<div class="flex gap-sm"><a class="${x.kind === 'done' || x.kind === 'view' ? 'btn-secondary' : 'btn-primary'} flex-1" href="${App.href(target, { tc: tc.tc_id })}">${esc(x.label || 'View Details')} ${icon('arrow-right')}</a>
             ${x.kind !== 'learning' ? `<a class="btn-secondary !px-sm" href="${App.href('learning', { tc: tc.tc_id })}" aria-label="Open learning material for ${esc(ch.nama_karakter)}">${icon('book-open', 'w-5 h-5')}</a>` : ''}</div>`;
        return `<article class="card border-l-[6px] ${m.edge} p-md flex flex-col gap-md">
          <div class="flex items-start justify-between gap-sm"><div class="flex flex-col gap-xs min-w-0">${UI.valueChip(ch.value, 'w-fit')}<h3 class="text-title-md">${esc(tc.judul || ch.nama_karakter)}</h3><p class="text-caption text-on-surface-variant">${esc(ch.nama_karakter)}</p></div>${right}</div>
          ${x.kind === 'upcoming' ? '' : stepper(sk)}${cta}
          ${x.quizToo ? `<a class="btn-secondary w-full" href="${App.href('quiz', { tc: tc.tc_id })}">${icon('clipboard-check')} Take Step B Quiz</a>` : ''}</article>`;
      };
      return `<div class="-mx-md -mt-md lg:mx-0 lg:mt-0 bg-primary text-on-primary px-md py-lg lg:p-lg rounded-b-lg lg:rounded-lg shadow-sm flex flex-col gap-md">
          <div class="flex items-center justify-between gap-sm">
            <div class="min-w-0"><p class="text-caption text-white/80">Assalamu'alaikum, Grade ${esc(k ? k.grade + k.nama_kelas : '')}</p><h1 class="text-headline-md truncate">${esc(s.nama)}</h1></div>
            <button type="button" class="btn-icon relative !text-white bg-white/10 hover:!bg-white/20" data-act="notif" aria-label="Notifications${unread ? ', ' + unread + ' unread' : ''}">${icon('bell', 'w-5 h-5')}${unread ? '<span class="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-leadership" aria-hidden="true"></span>' : ''}</button>
          </div>
          <div class="bg-white/10 rounded-md p-md flex flex-col gap-sm">
            <div class="flex justify-between gap-sm text-label-md"><span>Term ${esc(term ? term.term : '')} Character Progress</span><span class="tabular-nums">${done} / ${items.length} Complete</span></div>
            <div class="h-2.5 bg-white/20 rounded-full overflow-hidden"><div class="h-full bg-leadership rounded-full" style="width:${UI.pct(done, items.length)}%"></div></div>
            <p class="text-caption text-white/85">${esc(hint)}</p>
          </div>
        </div>
        <section class="flex flex-col gap-md"><div class="flex items-center justify-between"><h2 class="text-title-md">Your Character Modules</h2><span class="text-caption text-on-surface-variant">${items.length} modules</span></div>
        <div class="grid md:grid-cols-2 gap-md">${items.map(card).join('')}</div>
        ${items.length ? '' : UI.empty('No modules yet', 'Your character modules appear here once the term is set up.', 'calendar')}</section>`;
    },
    on: {
      notif() {
        const list = Store.data.notifications.slice().reverse();
        UI.modal({
          title: 'Notifications', ok: false, cancel: 'Close',
          body: list.length ? list.map(n => `<div class="border-b border-outline pb-sm"><p class="${n.dibaca ? '' : 'font-semibold'}">${esc(n.pesan)}</p><p class="help">${esc(n.dari)} · ${UI.date(n.dibuat, true)}</p></div>`).join('') : '<p class="page-sub">No notifications yet.</p>'
        });
        const ids = list.filter(n => !n.dibaca).map(n => n.notif_id);
        if (ids.length) Store.queue('notifRead', { ids });
      }
    }
  });

  // ---------- W-03 Learning ----------
  function embed(m) {
    const yt = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/.exec(m.link || '');
    if (yt) return `<div class="aspect-video"><iframe class="w-full h-full rounded border border-outline" src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${esc(m.judul)}" allow="encrypted-media; fullscreen" loading="lazy"></iframe></div>`;
    const dr = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(m.link || '');
    if (dr) return `<iframe class="w-full rounded border border-outline ${m.jenis === 'audio' ? 'h-40' : 'h-[60vh]'}" src="https://drive.google.com/file/d/${dr[1]}/preview" title="${esc(m.judul)}" allow="autoplay; fullscreen" loading="lazy"></iframe>`;
    return '';
  }
  const MAT_ICON = { pdf: 'file-text', word: 'file', image: 'image', audio: 'music', video: 'video' };
  const safeLink = l => /^https:\/\//i.test(l || '') ? l : '';

  /** Berkas materi privat: diambil lewat API (cek hak akses di server), sekali per sesi. */
  const files = {};
  Pages.fileView = id => files[id] && files[id].userId === Store.session.userId ? files[id] : null;
  Pages.loadFile = async (id) => {
    if (Pages.fileView(id) && !files[id].error) return;
    const job = files[id] = { userId: Store.session.userId, loading: true };
    App.dataChanged();
    try {
      const f = await API.call('getMaterialFile', { materialId: id }, { timeout: 150000 });
      const url = URL.createObjectURL(UI.base64Blob(f.base64, f.mime));
      const dl = `<a class="btn-secondary mt-sm" href="${url}" download="${esc(f.name)}">${icon('download')} Download ${esc(f.name)}</a>`;
      job.html = (f.mime.startsWith('image/') ? `<img src="${url}" alt="Learning material" class="max-w-full rounded">`
        : f.mime.startsWith('audio/') ? `<audio controls src="${url}" class="w-full"></audio>`
          : f.mime === 'application/pdf' ? `<iframe src="${url}" class="w-full h-[60vh] rounded border border-outline" title="Learning material"></iframe>` : '') + dl;
    } catch (x) { job.error = x.message; }
    job.loading = false;
    App.dataChanged();
  };
  Pages.fileBlock = id => {
    const j = Pages.fileView(id);
    if (!j) return `<button type="button" class="btn-secondary" data-act="file" data-id="${esc(id)}">${icon('download')} Load File</button>`;
    if (j.loading) return '<div class="skeleton h-40 flex items-center justify-center" aria-busy="true"><span class="page-sub">Loading file…</span></div>';
    if (j.error) return `<p class="err">${esc(j.error)}</p><button type="button" class="btn-secondary" data-act="file" data-id="${esc(id)}">${icon('refresh-cw')} Retry</button>`;
    return j.html;
  };

  App.page('learning', S, {
    render({ params, state }) {
      const s = me(), tc = s && findTc(params);
      if (!tc) return UI.empty('Module not found', 'Go back to Home and choose a module.', 'info', '<a class="btn-primary" href="#/home">Home</a>');
      const mats = Calc.materialsFor(s, tc.tc_id), sk = Calc.char(s, tc), ix = Store.idx();
      return `${backHeader(tc, 'Step A • Learning')}
        <div class="max-w-3xl w-full flex flex-col gap-md">
        ${mats.length ? mats.map(m => {
        const seen = ix.viewed[s.student_id + '|' + m.material_id], open = state.open === m.material_id;
        return `<article class="card overflow-hidden">
            <button type="button" class="w-full min-h-[64px] p-md flex items-center gap-md text-left hover:bg-surface-container-low" data-act="open" data-id="${esc(m.material_id)}" aria-expanded="${open}">
              <span class="w-11 h-11 rounded bg-primary-container text-primary flex items-center justify-center">${icon(MAT_ICON[m.jenis] || 'file', 'w-5 h-5')}</span>
              <span class="flex-1 min-w-0"><span class="block text-title-md truncate">${esc(m.judul)}</span><span class="block text-caption text-on-surface-variant">${esc(String(m.jenis).toUpperCase())} · ${esc(m.pengunggah)}</span></span>
              ${seen ? `<span class="badge bg-excellent-bg text-excellent-text">${icon('check', 'w-3.5 h-3.5')}Opened</span>` : '<span class="badge bg-warning-container text-on-warning-container">New</span>'}
              ${icon(open ? 'chevron-down' : 'chevron-right', 'w-5 h-5')}</button>
            ${open ? `<div class="px-md pb-md flex flex-col gap-sm">
              ${m.hasFile && (!m.link || Pages.fileView(m.material_id)) ? Pages.fileBlock(m.material_id) : embed(m)}
              ${m.ringkasan ? `<div class="bg-surface-container-low rounded p-md"><p class="text-label-md mb-xs">Summary</p><p class="whitespace-pre-line">${esc(m.ringkasan)}</p></div>` : ''}
              <div class="flex flex-wrap gap-sm">${safeLink(m.link) ? `<a class="btn-secondary" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">${icon('external-link')} Open in new tab</a>` : ''}
              ${m.hasFile && m.link && !Pages.fileView(m.material_id) ? `<button type="button" class="btn-ghost" data-act="file" data-id="${esc(m.material_id)}">${icon('download')} Not showing? Load here</button>` : ''}</div></div>` : ''}
          </article>`;
      }).join('') : UI.empty('No material yet', 'Your teacher has not uploaded learning material for this module.', 'book-open')}
        ${sk.quiz && sk.quiz.status === 'Published' ? (sk.A ? `<a class="btn-primary" href="${App.href('quiz', { tc: tc.tc_id })}">${sk.B === null ? 'Continue to Assessment' : 'See Assessment Score'} ${icon('arrow-right')}</a>`
          : `<button type="button" class="btn-primary" disabled>${icon('lock')} Open a material to unlock the quiz</button>`) : ''}
        <a class="btn-secondary" href="${App.href('action', { tc: tc.tc_id })}">Step C • Daily Action ${icon('arrow-right')}</a></div>`;
    },
    on: {
      open(el, e, { state }) {
        const id = el.dataset.id;
        state.open = state.open === id ? '' : id;
        if (state.open && !Store.idx().viewed[me().student_id + '|' + id]) Store.queue('materialView', { materialId: id }, 'view|' + id);
        App.render();
        const m = Store.idx().materials[id];
        if (state.open && m.hasFile && !m.link && m.jenis !== 'word') Pages.loadFile(id);
      },
      file(el) { Pages.loadFile(el.dataset.id); }
    }
  });

  // ---------- W-04 Assessment PG ----------
  const draftKey = id => 'crp:quiz:' + Store.session.userId + ':' + id;
  function loadDraft(id) { try { return JSON.parse(localStorage.getItem(draftKey(id))) || []; } catch (e) { return []; } }
  function saveDraft(id, a) { try { localStorage.setItem(draftKey(id), JSON.stringify(a)); } catch (e) { /* abaikan */ } }

  App.page('quiz', S, {
    render({ params, state }) {
      const s = me(), tc = s && findTc(params);
      if (!tc) return UI.empty('Module not found', 'Go back to Home and choose a module.', 'info', '<a class="btn-primary" href="#/home">Home</a>');
      const sk = Calc.char(s, tc), a = sk.quiz;
      const head = backHeader(tc, 'Step B • Assessment (10 pts)');
      const wrap = x => `${head}<div class="max-w-2xl w-full flex flex-col gap-md">${x}</div>`;
      if (sk.answer || sk.B !== null) {
        return wrap(`<section class="card p-xl flex flex-col items-center gap-md text-center">${Charts.ring(sk.B, 10, 'Assessment score')}<h2 class="text-title-md">${sk.B >= 8 ? 'Great work!' : 'Assessment recorded'}</h2><p class="page-sub">${sk.answer ? 'Your answers have been submitted. The quiz can be taken once.' : 'Your paper assessment score has been entered by your teacher.'}</p><a class="btn-primary" href="${App.href('action', { tc: tc.tc_id })}">Continue to Action ${icon('arrow-right')}</a></section>`);
      }
      if (!a || a.status !== 'Published') return wrap(UI.empty('Quiz not available yet', 'Your teacher has not published a quiz. It may be a paper assessment.', 'clipboard-check'));
      if (!sk.A) return wrap(UI.empty('Open the learning material first', 'The quiz unlocks after you open at least one material.', 'lock', `<a class="btn-primary" href="${App.href('learning', { tc: tc.tc_id })}">Open Material</a>`));
      const qs = Store.data.questions.filter(q => q.assess_id === a.assess_id).sort((x, y) => x.urutan - y.urutan);
      if (!state.answers) state.answers = loadDraft(a.assess_id);
      const i = Math.min(state.i || 0, qs.length - 1), q = qs[i];
      const answered = qs.filter((_, n) => state.answers[n]).length;
      return wrap(`<div class="flex flex-col gap-xs"><div class="flex justify-between text-label-md"><span>Question ${i + 1} of ${qs.length}</span><span class="tabular-nums">${answered} answered</span></div>${UI.bar(UI.pct(i + 1, qs.length), 'bg-primary', 'Question position')}</div>
        <fieldset class="card p-lg flex flex-col gap-sm"><legend class="sr-only">Question ${i + 1}</legend><p class="text-title-md mb-sm">${esc(q.pertanyaan)}</p>
          ${q.opsi.map((o, n) => { const L = 'ABCD'[n], on = state.answers[i] === L; return `<button type="button" role="radio" aria-checked="${on}" data-act="pick" data-v="${L}" data-fk="opt${L}" class="min-h-[52px] w-full flex items-center gap-md px-md py-sm rounded-md border-2 text-left ${on ? 'border-primary bg-primary-container' : 'border-outline bg-surface hover:bg-surface-container-low'}"><span class="w-8 h-8 rounded-full flex items-center justify-center text-label-lg shrink-0 ${on ? 'bg-primary text-on-primary' : 'bg-surface-container'}">${L}</span><span class="flex-1">${esc(o)}</span>${on ? icon('check', 'w-5 h-5 text-primary') : ''}</button>`; }).join('')}
        </fieldset>
        <nav class="flex flex-wrap gap-xs justify-center" aria-label="Jump to question">${qs.map((_, n) => `<button type="button" data-act="jump" data-i="${n}" aria-label="Question ${n + 1}${state.answers[n] ? ', answered' : ''}" class="w-11 h-11 rounded text-label-md border ${n === i ? 'border-primary ring-2 ring-primary/30' : 'border-outline'} ${state.answers[n] ? 'bg-primary text-on-primary' : 'bg-surface'}">${n + 1}</button>`).join('')}</nav>
        <div class="flex gap-sm"><button type="button" class="btn-secondary flex-1" data-act="jump" data-i="${i - 1}" ${i === 0 ? 'disabled' : ''}>${icon('arrow-left')} Previous</button>
        ${i < qs.length - 1 ? `<button type="button" class="btn-primary flex-1" data-act="jump" data-i="${i + 1}">Next ${icon('arrow-right')}</button>`
          : `<button type="button" class="btn-primary flex-1" data-act="send" ${answered < qs.length ? 'disabled' : ''}>Submit ${icon('send')}</button>`}</div>
        ${i === qs.length - 1 && answered < qs.length ? `<p class="help text-center">Answer all questions to submit.</p>` : ''}`);
    },
    on: {
      pick(el, e, { params, state }) {
        const a = Calc.char(me(), findTc(params)).quiz;
        state.answers[state.i || 0] = el.dataset.v;
        saveDraft(a.assess_id, state.answers);
        App.render();
      },
      jump(el, e, { state }) { state.i = Math.max(0, +el.dataset.i); App.render(); },
      send(el, e, { params, state }) {
        const s = me(), a = Calc.char(s, findTc(params)).quiz;
        UI.modal({
          title: 'Submit assessment?', ok: 'Submit Answers',
          body: '<p>You can only take this quiz once. Make sure your answers are final.</p>',
          async onOk() {
            const n = Store.data.questions.filter(q => q.assess_id === a.assess_id).length;
            const r = await Store.action('submitQuiz', { assessId: a.assess_id, answers: Array.from({ length: n }, (_, i) => state.answers[i] || '') });
            Store.upsert(Store.data.answers, x => x[0] === s.student_id && x[1] === a.assess_id, [s.student_id, a.assess_id, r.skor, r.jawaban]);
            try { localStorage.removeItem(draftKey(a.assess_id)); } catch (x) { /* abaikan */ }
            Store.changed();
          }
        }).then(() => App.render());
      }
    }
  });

  // ---------- W-05 Action ----------
  const adKey = (tc, date) => 'crp:act:' + Store.session.userId + ':' + tc + ':' + date;
  function dayValues(tc, date) {
    const saved = Store.data.myLogs[tc.tc_id + '|' + date];
    try { const dr = JSON.parse(localStorage.getItem(adKey(tc.tc_id, date))); if (dr) return dr; } catch (e) { /* abaikan */ }
    return saved ? saved.slice() : [null, null, null, null, null];
  }
  function setDay(tc, date, j, v) {
    const vals = dayValues(tc, date);
    vals[j] = v;
    if (vals.every(x => x !== null)) {
      try { localStorage.removeItem(adKey(tc.tc_id, date)); } catch (e) { /* abaikan */ }
      Store.queue('actionLog', { tcId: tc.tc_id, tanggal: date, p: vals }, 'log|' + tc.tc_id + '|' + date);
    } else {
      try { localStorage.setItem(adKey(tc.tc_id, date), JSON.stringify(vals)); } catch (e) { /* abaikan */ }
    }
    App.render();
  }

  App.page('action', S, {
    render({ params, state }) {
      const s = me(), tc = s && findTc(params);
      if (!tc) return UI.empty('Module not found', 'Go back to Home and choose a module.', 'info', '<a class="btn-primary" href="#/home">Home</a>');
      if (!tc.action_mulai) return backHeader(tc, 'Step C • Daily Action') + UI.empty('Not scheduled', 'The action week has not been set.', 'calendar');
      const sk = Calc.char(s, tc);
      const days = [0, 1, 2, 3, 4].map(i => dayState(s, tc, i));
      if (state.day === undefined) {
        const t = days.findIndex(d => d.today), o = days.findIndex(d => d.open && !d.filled);
        state.day = t >= 0 && days[t].open && !days[t].filled ? t : o >= 0 ? o : t >= 0 ? t : 0;
      }
      const i = state.day, d = days[i], vals = dayValues(tc, d.date);
      const yes = vals.filter(v => v === 1).length, n = vals.filter(v => v !== null).length;
      const stateText = x => x.filled ? 'saved' : x.future ? 'locked' : x.open ? 'open' : 'closed';
      const tabs = `<div class="grid grid-cols-5 gap-xs md:hidden" role="tablist" aria-label="Weekdays">${days.map((x, k) => `<button type="button" role="tab" aria-selected="${k === i}" data-act="day" data-i="${k}" data-fk="day${k}" class="min-h-[56px] rounded-md border flex flex-col items-center justify-center gap-0.5 ${k === i ? 'bg-primary text-on-primary border-primary' : x.future ? 'bg-surface-container border-outline text-on-surface-variant' : 'bg-surface border-outline text-on-surface-variant'}"><span class="text-label-md">${WEEK[k]}</span>${x.today ? '<span class="text-[10px] font-semibold uppercase">Today</span>' : x.filled ? icon('check', 'w-3.5 h-3.5') : x.future ? icon('lock', 'w-3 h-3') : x.open ? icon('circle', 'w-3 h-3') : icon('x', 'w-3 h-3')}<span class="sr-only">${stateText(x)}</span></button>`).join('')}</div>`;
      const toggle = (j, v) => {
        const on = vals[j] === v;
        return `<button type="button" data-act="mark" data-j="${j}" data-v="${v}" data-fk="m${j}${v}" aria-pressed="${on}" ${d.open ? '' : 'disabled'} class="min-h-[44px] rounded text-label-lg flex items-center justify-center gap-xs disabled:cursor-not-allowed ${on ? (v ? 'bg-excellent-text text-white' : 'bg-on-surface-variant text-white') : 'bg-surface-container text-on-surface-variant'}">${on ? icon(v ? 'check' : 'x') : ''}${v ? 'Yes' : 'No'}</button>`;
      };
      const note = d.future ? 'This day is not open yet.' : d.lockedRep ? 'Scores are locked because your report is being finalised.' : !d.open ? (d.filled ? 'Saved. This day can no longer be edited.' : 'This day is closed and counts as 0. Ask your teacher if you were sick or on leave.')
        : d.reopened ? 'Reopened by your teacher.' : 'Tap Yes or No honestly for each habit. It saves automatically. Open until ' + UI.date(Store.actionDeadline(tc), true) + '.';
      const mobile = `<section class="card p-md flex flex-col gap-sm md:hidden"><div class="flex items-start justify-between gap-sm border-b border-outline pb-sm"><div><h2 class="text-title-md">${LONG[i]} Habits</h2><p class="text-caption text-on-surface-variant">${UI.date(d.date)} · ${note}</p></div><span class="badge bg-primary-container text-primary tabular-nums">${yes} / 5</span></div>
        <div class="divide-y divide-outline">${tc.behaviors.map((b, j) => `<div class="py-sm flex flex-col gap-sm"><p class="font-medium">${j + 1}. ${esc(b)}</p><div class="grid grid-cols-2 gap-sm">${toggle(j, 1)}${toggle(j, 0)}</div></div>`).join('')}</div>
        ${d.open && n > 0 && n < 5 ? `<p class="err !text-on-warning-container">${icon('info', 'w-3.5 h-3.5')}${5 - n} more to answer before this day is saved.</p>` : ''}</section>`;
      const desktop = `<section class="card hidden md:block tbl-wrap"><table class="tbl"><thead><tr><th>Day</th>${tc.behaviors.map((b, j) => `<th class="!whitespace-normal min-w-[130px] align-top">${j + 1}. ${esc(b)}</th>`).join('')}<th class="text-center">Total</th></tr></thead><tbody>
        ${days.map((x, k) => {
        const v = dayValues(tc, x.date);
        return `<tr class="${x.today ? 'bg-primary-container/50' : ''}"><th scope="row" class="!bg-transparent"><span class="block text-label-lg text-on-surface">${LONG[k]}</span><span class="text-caption">${UI.date(x.date)} · ${stateText(x)}</span></th>
          ${v.map((val, j) => `<td class="text-center"><button type="button" data-act="cell" data-i="${k}" data-j="${j}" data-fk="c${k}${j}" ${x.open ? '' : 'disabled'} aria-label="${LONG[k]}, habit ${j + 1}: ${val === null ? 'not answered' : val ? 'yes' : 'no'}" class="min-w-[72px] min-h-[44px] rounded text-label-lg disabled:cursor-not-allowed ${val === 1 ? 'bg-excellent-bg text-excellent-text' : val === 0 ? 'bg-surface-container text-on-surface' : 'border border-dashed border-outline-strong text-on-surface-variant'}">${val === 1 ? 'Yes' : val === 0 ? 'No' : x.future ? '·' : '–'}</button></td>`).join('')}
          <td class="text-center font-semibold">${v.filter(y => y === 1).length}</td></tr>`;
      }).join('')}</tbody></table><p class="help px-md py-sm">Click a cell to switch between Yes and No. A day saves once all 5 habits are answered. You can fill any day that has arrived, until ${UI.date(Store.actionDeadline(tc), true)} (one month after the character ends).</p></section>`;
      return `${backHeader(tc, 'Step C • Daily Action Checklist (25 pts)', ' · Week of ' + UI.date(tc.action_mulai, true))}${tabs}${mobile}${desktop}
        <div class="sticky bottom-[72px] lg:bottom-md card shadow-lg p-md flex items-center justify-between gap-md"><div><p class="text-caption text-on-surface-variant">Total Action Score</p><p class="text-headline-md tabular-nums">${sk.C} <span class="text-body-md text-on-surface-variant">/ 25</span></p></div><div class="flex-1 max-w-xs">${UI.bar(UI.pct(sk.C, 25), 'bg-excellent-text', 'Action score')}<p class="help text-right">${sk.filled} of 5 days saved</p></div></div>`;
    },
    on: {
      day(el, e, { state }) { state.day = +el.dataset.i; App.render(); },
      mark(el, e, { params, state }) {
        const tc = findTc(params);
        setDay(tc, Store.addDays(tc.action_mulai, state.day), +el.dataset.j, +el.dataset.v);
      },
      cell(el, e, { params }) {
        const tc = findTc(params), date = Store.addDays(tc.action_mulai, +el.dataset.i), j = +el.dataset.j;
        setDay(tc, date, j, dayValues(tc, date)[j] === 1 ? 0 : 1);
      }
    }
  });

  // ---------- W-06 Progres & rapor saya ----------
  App.page('progress', S, {
    render({ state }) {
      const d = Store.data, s = me();
      if (!s) return noStudent();
      const rk = Calc.student(s), term = Store.idx().terms[d.termId];
      const rep = d.reports.find(r => r.student_id === s.student_id && r.status === 'Published');
      const rows = rk.chars.map(c => `<tr><td><span class="block font-semibold">${esc(c.ch.nama_karakter)}</span>${UI.valueChip(c.ch.value)}</td><td class="text-center">${UI.score(c.B)}</td><td class="text-center">${c.filled || c.Cdone ? c.C : '–'}</td><td class="text-center">${UI.score(c.D)}</td><td class="text-center">${UI.score(c.E)}</td><td class="text-center font-semibold">${UI.score(c.total)}</td><td>${c.complete ? UI.pred(Calc.pred(c.total)) : '<span class="text-caption text-on-surface-variant">In progress</span>'}</td></tr>`).join('');
      const report = rep ? `<section class="card-p flex flex-col gap-md"><div class="flex items-center justify-between gap-sm"><h2 class="text-title-md">Character Report · Term ${esc(term.term)}</h2>${UI.status('Published')}</div>
          <ul class="divide-y divide-outline">${UI.VALUES.map(v => `<li class="py-sm flex justify-between gap-sm">${UI.valueChip(v)}${UI.pred((rep.predikat || {})[v])}</li>`).join('')}</ul>
          <div><h3 class="text-label-lg">Spiritual Comment</h3><p>${esc(rep.spiritual_comment)}</p></div><div><h3 class="text-label-lg">Social Comment</h3><p>${esc(rep.social_comment)}</p></div>
          <div class="flex flex-wrap gap-sm"><button type="button" class="btn-primary" data-act="pdf" data-id="${esc(rep.report_id)}">${icon('download')} Download PDF</button><button type="button" class="btn-secondary" data-act="view" data-id="${esc(rep.report_id)}">${icon('eye')} View Report</button></div></section>`
        : UI.empty('Report not published yet', 'Your character report appears here after the Principal approves it.', 'file-text');
      const year = term && term.tahun_ajaran;
      return `${UI.header('My Progress', term ? `Term ${term.term} · ${term.tahun_ajaran}` : '')}
        <div class="grid lg:grid-cols-2 gap-lg items-start"><section class="card-p"><h2 class="text-title-md mb-sm">Five Value Profile</h2>${Charts.radar(rk.values)}</section>${report}</div>
        <section class="card tbl-wrap"><table class="tbl min-w-[560px]"><thead><tr><th>Character</th><th class="text-center">B /10</th><th class="text-center">C /25</th><th class="text-center">D /50</th><th class="text-center">E /15</th><th class="text-center">Total</th><th>Predicate</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="text-center page-sub">No characters in this term.</td></tr>'}</tbody></table></section>
        <section class="card-p"><h2 class="text-title-md mb-sm">Development Across Terms</h2>${Pages.trend(year, [s.student_id], state)}</section>`;
    },
    on: {
      pdf(el) { Report.pdf(el.dataset.id, el); },
      view(el) {
        const rep = Store.data.reports.find(r => r.report_id === el.dataset.id);
        UI.modal({ title: 'Character Report', wide: true, cancel: 'Close', ok: 'Print', body: Report.preview(rep), mounted: f => Report.fit(f), onOk() { Report.print([rep]); } });
      },
      trendRetry() { Pages.trendReset(); App.render(); }
    }
  });
})();

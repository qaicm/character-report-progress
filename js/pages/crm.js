/* CRM Kontak: satu daftar Nama · Email · WhatsApp untuk siswa, wali, staf, dan kontak tambahan */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const ROUTE = 'crm';
  const role = () => Store.data.user.role;
  const isAdmin = () => role() === 'superadmin' || role() === 'wakasis';
  const canEdit = () => role() !== 'kepsek';
  const KANAL = ['Note', 'Call', 'WhatsApp', 'Email', 'Meeting'];
  const SOURCE = { student: 'Student account', guardian: 'Guardian (student data)', staff: 'Staff account', manual: 'Added manually', archived: 'Archived (source deleted)' };
  const WA_STATUS = { Terdaftar: ['On WhatsApp', 'bg-excellent-bg text-excellent-text'], 'Tidak Terdaftar': ['Not on WhatsApp', 'bg-need-improvement-bg text-need-improvement-text'] };
  const when = s => s ? esc(String(s).replace('T', ' ').slice(0, 16)) : '';
  const waBadge = c => !c.hp ? '<span class="badge bg-surface-container text-on-surface-variant">No number</span>'
    : WA_STATUS[c.statusWA] ? `<span class="badge ${WA_STATUS[c.statusWA][1]}">${WA_STATUS[c.statusWA][0]}</span>` : '<span class="badge bg-surface-container text-on-surface-variant">Not checked</span>';
  const tags = c => String(c.tag || '').split(',').map(t => t.trim()).filter(Boolean).map(t => `<span class="badge bg-very-good-bg text-very-good-text">${esc(t)}</span>`).join('');

  const filter = state => state.f || (state.f = { segment: '', tag: '', statusWA: '', optOut: false, q: '', page: 1 });
  const selected = state => state.sel || (state.sel = {});
  function invalidate() {
    const a = App.state(ROUTE), m = App.state('messaging');
    if (a.list) a.list.at = 0;
    ['aud', 'facets'].forEach(k => { if (m[k]) m[k].at = 0; });
  }
  const searchLater = UI.debounce(() => App.update(ROUTE), 350);

  function kpis(s, f) {
    const items = [['Contacts', s.total, 'contact', ''], ['With WhatsApp number', s.withWa, 'phone', null], ['Verified on WhatsApp', s.verified, 'check-circle-2', 'Terdaftar'],
      ['Not on WhatsApp', s.notRegistered, 'alert-circle', 'Tidak Terdaftar'], ['With email', s.withEmail, 'mail', null], ['Opted out', s.optOut, 'ban', 'optOut']];
    return `<div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-md">${items.map(x => {
      const inner = `<span class="text-caption text-on-surface-variant flex items-center gap-xs">${icon(x[2])}${x[0]}</span><span class="text-headline-md tabular-nums">${x[1]}</span>`;
      if (x[3] === null) return `<div class="card p-md flex flex-col gap-xs">${inner}</div>`;
      const on = x[3] === 'optOut' ? f.optOut : x[3] ? f.statusWA === x[3] : false;
      return `<button type="button" class="card p-md flex flex-col gap-xs text-left hover:border-primary ${on ? '!border-primary ring-1 ring-primary' : ''}" data-act="kpi" data-v="${x[3]}" data-fk="k${x[3]}" aria-pressed="${on}">${inner}</button>`;
    }).join('')}</div>`;
  }

  function row(c, sel) {
    return `<li class="flex items-start gap-sm px-md py-sm">
      ${canEdit() ? `<label class="min-h-[44px] flex items-center cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="pick" value="${esc(c.id)}" data-fk="c${esc(c.id)}" ${sel[c.id] ? 'checked' : ''}><span class="sr-only">Select ${esc(c.nama)}</span></label>` : ''}
      <button type="button" class="flex-1 min-w-0 text-left grid md:grid-cols-3 gap-x-md gap-y-xs min-h-[44px] hover:bg-surface-container rounded px-xs py-xs" data-act="open" data-id="${esc(c.id)}" data-fk="o${esc(c.id)}">
        <span class="min-w-0"><span class="font-semibold block truncate">${esc(c.nama)}</span><span class="text-caption text-on-surface-variant block truncate">${esc(c.segmen)}${c.info ? ' · ' + esc(c.info) : ''}</span></span>
        <span class="min-w-0"><span class="block tabular-nums">${esc(c.hp || '–')}</span><span class="text-caption text-on-surface-variant block truncate">${esc(c.email || 'No email')}</span></span>
        <span class="flex flex-wrap items-center gap-xs md:justify-end">${waBadge(c)}${c.optOut ? '<span class="badge bg-warning-container text-on-warning-container">Opted out</span>' : ''}${tags(c)}${c.pesan ? `<span class="text-caption text-on-surface-variant">${c.pesan} msg</span>` : ''}</span>
      </button></li>`;
  }

  // ---------- Detail ----------
  function timeline(d) {
    if (!d) return '<div class="skeleton h-24"></div>';
    const items = d.notes.map(n => ({ at: n.tanggal, ic: 'sticky-note', head: n.kanal + ' · ' + n.oleh, text: n.ringkasan }))
      .concat(d.messages.map(m => ({ at: m.tanggal, ic: m.kanal === 'WA' ? 'message-circle' : 'mail', head: (m.kanal === 'WA' ? 'WhatsApp' : 'Email') + ' · ' + ({ Antri: 'queued', Terkirim: 'sent', Gagal: 'failed', Batal: 'cancelled' }[m.status] || m.status), text: m.pesan })))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (!items.length) return '<p class="page-sub">No history yet.</p>';
    return `<ol class="flex flex-col gap-md">${items.map(i => `<li class="flex gap-sm"><span class="w-8 h-8 shrink-0 rounded-full bg-primary-container text-primary flex items-center justify-center">${icon(i.ic)}</span><div class="min-w-0"><p class="text-caption text-on-surface-variant">${when(i.at)} · ${esc(i.head)}</p><p class="whitespace-pre-line break-words">${esc(i.text)}</p></div></li>`).join('')}</ol>`;
  }

  function contactFields(c) {
    const isNew = !c.id, manual = isNew || c.sumber === 'manual' || c.sumber === 'archived';
    const nameOk = manual || c.sumber === 'guardian';
    const ro = ok => ok && canEdit() ? '' : 'readonly';
    return `${isNew ? '' : `<p class="text-caption text-on-surface-variant">${esc(SOURCE[c.sumber] || c.sumber)}${manual ? '' : ' · name and email follow the source data'}</p>`}
      <div class="grid sm:grid-cols-2 gap-md">${UI.field('Name', 'nama', c.nama || '', `maxlength="100" ${ro(nameOk)}`)}${UI.field('WhatsApp number', 'hp', c.hp || '', `type="tel" inputmode="tel" maxlength="20" placeholder="081234567890" ${ro(true)}`)}
      ${UI.field('Email', 'email', c.email || '', `type="email" maxlength="100" ${ro(manual)}`)}${UI.field('Segment', 'segmen', c.segmen || 'Others', `maxlength="30" ${ro(manual)}`)}
      ${UI.field('Information', 'info', c.info || '', `maxlength="120" ${ro(manual)}`)}${UI.field('Tags (comma separated)', 'tag', c.tag || '', `maxlength="300" ${ro(true)}`)}</div>
      <label class="block"><span class="label">Private notes</span><textarea class="input" name="catatan" rows="2" maxlength="1000" ${ro(true)}>${esc(c.catatan || '')}</textarea></label>
      <label class="flex items-center gap-sm min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" name="optOut" ${c.optOut ? 'checked' : ''} ${canEdit() ? '' : 'disabled'}> Opted out of WhatsApp blasts</label>`;
  }

  function openContact(c) {
    const isNew = !c.id;
    UI.modal({
      title: isNew ? 'Add contact' : c.nama, wide: !isNew, ok: canEdit() ? 'Save Contact' : false, cancel: canEdit() ? 'Cancel' : 'Close',
      body: isNew ? contactFields(c) : `<div class="grid lg:grid-cols-2 gap-lg"><div class="flex flex-col gap-md">${contactFields(c)}</div>
        <div class="flex flex-col gap-md"><h3 class="text-title-md">History</h3>
          ${canEdit() ? `<div class="flex flex-col gap-sm rounded-md bg-surface-container p-md">${UI.select('kanal', KANAL.map(k => [k, k]), 'Note', 'Type')}<label class="block"><span class="label">What happened?</span><textarea class="input" data-note-text rows="2" maxlength="600"></textarea></label><button type="button" class="btn-secondary self-end" data-note>${icon('plus')} Add to History</button></div>` : ''}
          <div data-timeline>${timeline(null)}</div></div></div>`,
      mounted(form) {
        if (isNew) return;
        const box = form.querySelector('[data-timeline]');
        const show = d => { if (document.contains(box)) box.innerHTML = timeline(d); };
        API.call('crmDetail', { id: c.id }).then(show, e => { box.innerHTML = UI.banner(esc(e.message), 'error', 'alert-circle'); });
        const add = form.querySelector('[data-note]');
        if (add) add.addEventListener('click', async () => {
          const t = form.querySelector('[data-note-text]');
          if (!t.value.trim()) return t.focus();
          add.disabled = true;
          try { const d = await Store.action('crmNote', { id: c.id, kanal: form.querySelector('[name=kanal]').value, ringkasan: t.value }); t.value = ''; show(d); }
          catch (e) { UI.toast(e.message, 'error'); }
          add.disabled = false;
        });
      },
      async onOk(v) {
        if (v.nama !== undefined && !String(v.nama).trim()) UI.modalError('Name is required.');
        if (!UI.phoneOk(v.hp)) UI.modalError('Enter a valid WhatsApp number (example: 081234567890).');
        await Store.action('crmSave', { id: c.id || undefined, nama: v.nama, email: v.email, hp: UI.phone(v.hp), segmen: v.segmen, info: v.info, tag: v.tag, catatan: v.catatan, optOut: !!v.optOut });
      }
    }).then(ok => { if (ok && canEdit()) { invalidate(); UI.toast('Contact saved.'); App.render(); } });
  }

  // ---------- Impor CSV ----------
  const ALIAS = { nama: ['nama', 'name', 'full name'], hp: ['hp', 'no_hp', 'whatsapp', 'wa', 'phone', 'number'], email: ['email', 'e-mail'], segmen: ['segmen', 'segment', 'group'], tag: ['tag', 'tags'], info: ['info', 'information', 'note'] };
  function toRows(table) {
    const head = (table[0] || []).map(h => String(h).trim().toLowerCase());
    const at = {};
    Object.keys(ALIAS).forEach(k => { at[k] = head.findIndex(h => ALIAS[k].includes(h)); });
    if (at.nama < 0 || (at.hp < 0 && at.email < 0)) throw new Error('The first row needs a "name" column and a "whatsapp" or "email" column.');
    return table.slice(1).filter(r => r.some(Boolean)).map(r => { const o = {}; Object.keys(at).forEach(k => { if (at[k] >= 0) o[k] = r[at[k]] || ''; }); return o; });
  }
  function importModal() {
    let rows = [], done = null;
    UI.modal({
      title: 'Import contacts', ok: 'Import',
      body: `<p class="page-sub">For people outside the app (alumni, partners, applicants). Students, guardians and staff are added automatically.</p>
        <button type="button" class="btn-ghost self-start" data-template>${icon('download')} Download Template</button>
        <label class="block"><span class="label">Choose a .xlsx or .csv file</span><input type="file" class="input !py-xs" accept=".xlsx,.csv,.tsv,.txt" data-file></label>
        <div data-preview></div>`,
      mounted(form) {
        form.querySelector('[data-template]').addEventListener('click', () => Xlsx.download('contact-import-template.xlsx', [{ name: 'Contacts', rows: [['name', 'whatsapp', 'email', 'segment', 'tag', 'information'], ['Ibu Contoh', '081234567890', 'contoh@mail.com', 'Alumni', 'reunion', 'Class of 2025']] }]));
        form.querySelector('[data-file]').addEventListener('change', async e => {
          const box = form.querySelector('[data-preview]');
          rows = [];
          try {
            rows = toRows(await Xlsx.read(e.target.files[0]));
            box.innerHTML = UI.banner(`${rows.length} row(s) found. First: ${esc(rows.slice(0, 3).map(r => r.nama).join(', '))}`, rows.length ? 'info' : 'warning', 'info');
          } catch (x) { box.innerHTML = UI.banner(esc(x.message), 'error', 'alert-circle'); }
        });
      },
      async onOk() {
        if (!rows.length) UI.modalError('Choose a file with at least one row.');
        if (rows.length > 2000) UI.modalError('Import at most 2000 rows at a time.');
        const total = { created: 0, errors: [] };
        for (let i = 0; i < rows.length; i += 500) {
          const r = await Store.action('crmImport', { rows: rows.slice(i, i + 500) }, { timeout: 180000 });
          total.created += r.created;
          r.errors.forEach(x => total.errors.push({ row: x.row + i + 1, message: x.message }));
        }
        done = total;
      }
    }).then(ok => {
      if (!ok) return;
      invalidate(); App.render();
      UI.modal({ title: 'Import finished', ok: 'Close', cancel: false, body: `<p><strong>${done.created}</strong> contact(s) added, <strong>${done.errors.length}</strong> row(s) skipped.</p>${done.errors.length ? `<ul class="max-h-64 overflow-y-auto divide-y divide-outline">${done.errors.slice(0, 100).map(x => `<li class="py-xs">Row ${x.row}: ${esc(x.message)}</li>`).join('')}</ul>` : ''}` });
    });
  }

  // ---------- Duplikat ----------
  function duplicatesModal() {
    UI.modal({
      title: 'Duplicate numbers', wide: true, ok: false, cancel: 'Close',
      body: `<p class="page-sub">Contacts that share one WhatsApp number. A blast sends only once per number. Manual or archived copies can be merged into the contact you keep; linked accounts are never removed.</p><div data-groups><div class="skeleton h-32"></div></div>`,
      mounted(form) {
        const box = form.querySelector('[data-groups]');
        let groups = [];
        const mergeable = c => c.sumber === 'manual' || c.sumber === 'archived';
        const draw = () => {
          box.innerHTML = groups.length ? `<div class="flex flex-col gap-md">${groups.map((g, i) => `<fieldset class="border border-outline rounded-md p-md flex flex-col gap-xs"><legend class="px-xs font-semibold tabular-nums">${esc(g.hp)}</legend>
              ${g.contacts.map((c, j) => `<label class="flex items-center gap-sm min-h-[44px] cursor-pointer"><input type="radio" class="w-5 h-5 accent-primary" name="keep${i}" value="${esc(c.id)}" ${j === Math.max(0, g.contacts.findIndex(x => !mergeable(x))) ? 'checked' : ''}><span class="min-w-0">${esc(c.nama)}<span class="text-caption text-on-surface-variant"> · ${esc(SOURCE[c.sumber] || c.sumber)}</span></span></label>`).join('')}
              ${g.contacts.some(mergeable) ? `<button type="button" class="btn-secondary self-end" data-merge="${i}">${icon('git-merge')} Merge Into Selected</button>` : '<p class="help">All of these are linked accounts. Fix the numbers in Users &amp; Master Data if they are wrong.</p>'}</fieldset>`).join('')}</div>` : UI.banner('No duplicate numbers.', 'success', 'check-circle-2');
        };
        const load = () => API.call('crmDuplicates').then(r => { groups = r.groups; draw(); }, e => { box.innerHTML = UI.banner(esc(e.message), 'error', 'alert-circle'); });
        box.addEventListener('click', async e => {
          const b = e.target.closest('[data-merge]');
          if (!b) return;
          const i = +b.dataset.merge, keep = form.querySelector(`input[name="keep${i}"]:checked`).value;
          b.disabled = true;
          try {
            const r = await Store.action('crmMerge', { keepId: keep, otherIds: groups[i].contacts.map(c => c.id).filter(x => x !== keep) });
            UI.toast(r.merged + ' contact(s) merged.');
            invalidate();
            await load();
          } catch (x) { UI.toast(x.message, 'error'); b.disabled = false; }
        });
        load();
      }
    }).then(() => App.render());
  }

  // ---------- Aksi massal ----------
  async function bulk(state, op, tag) {
    const ids = Object.keys(selected(state));
    const r = await Store.action('crmBulk', { ids, op, tag });
    state.sel = {};
    invalidate();
    UI.toast(`${r.count} contact(s) updated.`);
  }
  function tagModal(state, op) {
    UI.modal({
      title: op === 'addTag' ? 'Add a tag' : 'Remove a tag', ok: 'Apply',
      body: UI.field('Tag', 'tag', '', 'maxlength="30" placeholder="scholarship"'),
      async onOk(v) { if (!v.tag.trim()) UI.modalError('Type the tag.'); await bulk(state, op, v.tag.trim()); }
    }).then(() => App.render());
  }

  App.page(ROUTE, App.LEADER, {
    render({ state }) {
      const f = filter(state), sel = selected(state);
      const slot = App.remote(ROUTE, 'list', 'crmList', f, 60000);
      const actions = `${canEdit() ? `<button type="button" class="btn-secondary" data-act="sync" data-fk="sync">${icon('refresh-cw')} Sync Now</button><button type="button" class="btn-primary" data-act="add">${icon('plus')} Add Contact</button>` : ''}
        ${isAdmin() ? `<button type="button" class="btn-secondary" data-act="import">${icon('upload')} Import</button><button type="button" class="btn-secondary" data-act="duplicates">${icon('git-merge')} Duplicates</button>` : ''}
        <button type="button" class="btn-secondary" data-act="export">${icon('download')} Export</button>`;
      const head = UI.header('CRM Contacts', 'Students, guardians, staff and other contacts in one place', actions);
      if (!slot.data) return head + App.waiting(slot);
      const d = slot.data;
      const segs = [['', 'All', d.stats.total]].concat(Object.keys(d.segments).sort().map(s => [s, s, d.segments[s]]));
      const picked = Object.keys(sel).length;
      const pages = Math.max(1, Math.ceil(d.total / d.per));
      const allOn = d.rows.length && d.rows.every(r => sel[r.id]);
      return `${head}${kpis(d.stats, f)}
        <div class="flex gap-xs overflow-x-auto pb-xs" role="group" aria-label="Segment">${segs.map(s => `<button type="button" class="chip whitespace-nowrap ${f.segment === s[0] ? 'bg-primary text-on-primary border-primary' : 'bg-surface border-outline-strong'}" data-act="segment" data-v="${esc(s[0])}" data-fk="s${esc(s[0])}" aria-pressed="${f.segment === s[0]}">${esc(s[1])} (${s[2]})</button>`).join('')}</div>
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-sm items-end">${UI.field('Search', 'q', f.q, 'type="search" data-input="search" data-fk="q" placeholder="Name, number, email, class, tag"')}
          ${UI.select('tag', [['', 'All tags']].concat(d.tags.map(t => [t, t])), f.tag, 'Tag', 'data-change="filter"')}
          ${UI.select('statusWA', [['', 'Any WhatsApp status'], ['Terdaftar', 'On WhatsApp'], ['Tidak Terdaftar', 'Not on WhatsApp'], ['unchecked', 'Not checked yet'], ['nophone', 'No number']], f.statusWA, 'WhatsApp status', 'data-change="filter"')}
          <label class="flex items-center gap-sm min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="optOnly" data-fk="optOnly" ${f.optOut ? 'checked' : ''}> Opted out only</label></div>
        ${slot.error ? UI.banner(esc(slot.error), 'error', 'alert-circle') : ''}
        ${picked ? `<div class="card p-sm flex flex-wrap items-center gap-sm sticky top-16 z-10 !border-primary"><span class="text-label-lg px-sm">${picked} selected</span>
          <button type="button" class="btn-secondary" data-act="addTag">${icon('tag')} Add Tag</button><button type="button" class="btn-secondary" data-act="removeTag">Remove Tag</button>
          <button type="button" class="btn-secondary" data-act="optOut">${icon('ban')} Opt Out</button><button type="button" class="btn-secondary" data-act="optIn">Opt In</button>
          <button type="button" class="btn-secondary" data-act="check">${icon('check')} Check WhatsApp</button>
          ${isAdmin() ? `<button type="button" class="btn-danger" data-act="delete">${icon('trash-2')} Delete</button>` : ''}<button type="button" class="btn-ghost" data-act="clear">Clear</button></div>` : ''}
        <section class="card" aria-busy="${slot.busy}">
          <div class="flex flex-wrap items-center gap-sm px-md py-sm border-b border-outline">${canEdit() && d.rows.length ? `<label class="flex items-center gap-sm min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="pickAll" data-fk="pickAll" ${allOn ? 'checked' : ''}> Select page</label>` : ''}
            <span class="flex-1"></span>${slot.busy ? icon('loader-2', 'w-4 h-4 spin') : ''}<span class="text-caption text-on-surface-variant">${d.total} contact(s)${d.lastSync ? ' · synced ' + new Date(d.lastSync).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span></div>
          <ul class="divide-y divide-outline">${d.rows.map(r => row(r, sel)).join('') || '<li class="p-lg text-center page-sub">No contact matches these filters.</li>'}</ul>
          ${pages > 1 ? `<div class="flex items-center justify-between gap-sm p-md border-t border-outline"><button type="button" class="btn-secondary" data-act="page" data-v="${d.page - 1}" data-fk="prev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><span class="text-caption">Page ${d.page} of ${pages}</span><button type="button" class="btn-secondary" data-act="page" data-v="${d.page + 1}" data-fk="next" ${d.page >= pages ? 'disabled' : ''}>Next</button></div>` : ''}
        </section>`;
    },
    input: { search(el, e, { state }) { Object.assign(filter(state), { q: el.value, page: 1 }); searchLater(); } },
    change: {
      filter(el, e, { state }) { Object.assign(filter(state), { [el.name]: el.value, page: 1 }); App.render(); },
      optOnly(el, e, { state }) { Object.assign(filter(state), { optOut: el.checked, page: 1 }); App.render(); },
      pick(el, e, { state }) {
        const sel = selected(state);
        if (el.checked) sel[el.value] = state.list.data.rows.find(r => r.id === el.value); else delete sel[el.value];
        App.render();
      },
      pickAll(el, e, { state }) {
        const sel = selected(state);
        state.list.data.rows.forEach(r => { if (el.checked) sel[r.id] = r; else delete sel[r.id]; });
        App.render();
      }
    },
    on: {
      kpi(el, e, { state }) {
        const f = filter(state), v = el.dataset.v;
        if (v === 'optOut') f.optOut = !f.optOut;
        else if (!v) Object.assign(f, { segment: '', tag: '', statusWA: '', optOut: false, q: '' });
        else f.statusWA = f.statusWA === v ? '' : v;
        f.page = 1; App.render();
      },
      segment(el, e, { state }) { Object.assign(filter(state), { segment: el.dataset.v, page: 1 }); App.render(); },
      page(el, e, { state }) { filter(state).page = +el.dataset.v; App.render(); window.scrollTo(0, 0); },
      open(el, e, { state }) { const c = state.list.data.rows.find(r => r.id === el.dataset.id); if (c) openContact(c); },
      add() { openContact({}); },
      import() { importModal(); },
      duplicates() { duplicatesModal(); },
      clear(el, e, { state }) { state.sel = {}; App.render(); },
      addTag(el, e, { state }) { tagModal(state, 'addTag'); },
      removeTag(el, e, { state }) { tagModal(state, 'removeTag'); },
      async optOut(el, e, { state }) { el.disabled = true; try { await bulk(state, 'optOut'); } catch (x) { UI.toast(x.message, 'error'); } App.render(); },
      async optIn(el, e, { state }) { el.disabled = true; try { await bulk(state, 'optIn'); } catch (x) { UI.toast(x.message, 'error'); } App.render(); },
      delete(el, e, { state }) {
        UI.modal({ title: 'Delete selected contacts?', ok: 'Delete', okClass: 'btn-danger', body: `<p>Only manual or archived contacts among the ${Object.keys(selected(state)).length} selected are deleted. This cannot be undone.</p>`, async onOk() { await bulk(state, 'delete'); } }).then(() => App.render());
      },
      async check(el, e, { state }) {
        const nums = Object.values(selected(state)).map(c => c.hp).filter(Boolean);
        if (!nums.length) return UI.toast('The selected contacts have no number.', 'error');
        el.disabled = true;
        try {
          for (let i = 0; i < nums.length; i += 50) {
            el.innerHTML = `${icon('loader-2', 'w-4 h-4 spin')} ${Math.min(i + 50, nums.length)}/${nums.length}`;
            await Store.action('waValidate', { nomor: nums.slice(i, i + 50) }, { timeout: 120000 });
          }
          state.sel = {}; invalidate(); UI.toast('Numbers checked.');
        } catch (x) { UI.toast(x.message, 'error'); }
        el.disabled = false; App.render();
      },
      async sync(el) {
        el.disabled = true;
        try {
          const r = await Store.action('crmSync', {}, { timeout: 120000 });
          invalidate();
          UI.toast(`Synced: ${r.added} added, ${r.updated} updated, ${r.removed} removed.`);
        } catch (x) { UI.toast(x.message, 'error'); }
        el.disabled = false; App.render();
      },
      async export(el, e, { state }) {
        el.disabled = true;
        try {
          const f = filter(state);
          const r = await API.call('crmExport', { segment: f.segment, tag: f.tag, statusWA: f.statusWA, optOut: f.optOut, q: f.q }, { timeout: 120000 });
          Xlsx.download('contacts.xlsx', [{ name: 'Contacts', rows: [['Name', 'WhatsApp', 'Email', 'Segment', 'Information', 'Tags', 'WhatsApp status', 'Opted out', 'Messages', 'Last contacted', 'Notes']]
            .concat(r.rows.map(c => [c.nama, c.hp, c.email, c.segmen, c.info, c.tag, WA_STATUS[c.statusWA] ? WA_STATUS[c.statusWA][0] : '', c.optOut ? 'Yes' : '', c.pesan, String(c.terakhir || '').replace('T', ' ').slice(0, 16), c.catatan])) }]);
        } catch (x) { UI.toast(x.message, 'error'); }
        el.disabled = false;
      }
    }
  });
})();

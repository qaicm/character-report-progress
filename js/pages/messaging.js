/* WhatsApp & Email: blast bertahap, antrean & riwayat, konfigurasi */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const ROUTE = 'messaging';
  const isAdmin = () => ['superadmin', 'wakasis'].includes(Store.data.user.role);
  const STATUS = { Antri: ['Queued', 'bg-warning-container text-on-warning-container'], Terkirim: ['Sent', 'bg-excellent-bg text-excellent-text'], Gagal: ['Failed', 'bg-need-improvement-bg text-need-improvement-text'], Batal: ['Cancelled', 'bg-surface-container text-on-surface-variant'] };
  const BLAST = { Berjalan: ['Running', 'bg-warning-container text-on-warning-container'], Selesai: ['Finished', 'bg-excellent-bg text-excellent-text'], Dihentikan: ['Stopped', 'bg-surface-container text-on-surface-variant'] };
  const badge = (map, k) => { const m = map[k] || [k, 'bg-surface-container text-on-surface-variant']; return `<span class="badge ${m[1]}">${esc(m[0])}</span>`; };
  const EVENT = { BLAST: 'Blast' };
  const when = s => s ? esc(String(s).replace('T', ' ').slice(0, 16)) : '';

  const draft = state => state.blast || (state.blast = { judul: '', pesan: 'Assalamu\'alaikum {nama},\n\n— {institusi}', batch: 20, delay: '3-8', segment: 'Guardians', tag: '', statusWA: '', q: '', manual: '', source: 'contacts', off: {}, busy: '' });
  const filters = b => ({ segment: b.segment, tag: b.tag, statusWA: b.statusWA, q: b.q });
  const sample = text => esc(String(text).replace(/\{nama\}/g, 'Ibu Fatimah').replace(/\{info\}/g, 'Ahmad Fauzan').replace(/\{institusi\}/g, Store.data.config.schoolName).replace(/\{link\}/g, location.origin + location.pathname))
    .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  const manualCount = text => String(text).split(/\r?\n/).filter(l => UI.phoneOk(l.split('|')[0]) && l.split('|')[0].trim()).length;

  function chosen(b, aud) {
    if (b.source !== 'contacts' || !aud.data) return [];
    return aud.data.rows.filter(r => r.valid && !r.ganda && !r.optOut && !b.off[r.id]);
  }

  // ---------- Blast ----------
  function blastTab(state) {
    const b = draft(state);
    const facets = App.remote(ROUTE, 'facets', 'crmList', { page: 1 }, 120000);
    const aud = App.remote(ROUTE, 'aud', 'waAudience', filters(b), 60000);
    const list = App.remote(ROUTE, 'blasts', 'waBlastList', {}, 30000);
    const people = chosen(b, aud);
    const total = b.source === 'contacts' ? people.length : manualCount(b.manual);
    const f = facets.data;
    const s = aud.data && aud.data.summary;
    const compose = `<section class="card-p flex flex-col gap-md">
      <h2 class="text-title-md">1. Message</h2>
      ${UI.field('Campaign title (only you see it)', 'judul', b.judul, 'maxlength="100" data-input="draft" data-fk="judul" placeholder="Term report announcement"')}
      <label class="block"><span class="label">Message</span><textarea class="input" name="pesan" rows="6" maxlength="1500" data-input="draft" data-fk="pesan">${esc(b.pesan)}</textarea></label>
      <div class="flex flex-wrap gap-xs">${['{nama}', '{info}', '{institusi}', '{link}'].map(v => `<button type="button" class="chip bg-surface border-outline-strong text-primary" data-act="insert" data-v="${v}">${v}</button>`).join('')}</div>
      <p class="help">{nama} = recipient, {info} = related name or class. Use *text* for bold.</p>
      <div class="rounded-md bg-surface-container p-md"><p class="text-caption text-on-surface-variant mb-xs">Preview</p><div class="bg-success-container rounded-md rounded-tl-none p-md text-body-md break-words shadow-sm" id="wa-preview">${sample(b.pesan)}</div></div>
      <div class="grid grid-cols-2 gap-md">${UI.select('batch', [[10, '10 per batch'], [20, '20 per batch'], [50, '50 per batch']], b.batch, 'Batch size', 'data-change="draft"')}
        ${UI.field('Delay between messages (seconds)', 'delay', b.delay, 'data-input="draft" data-fk="delay" maxlength="7" placeholder="3-8"')}</div></section>`;
    const audience = `<section class="card-p flex flex-col gap-md">
      <h2 class="text-title-md">2. Recipients</h2>
      <div class="flex gap-sm" role="tablist">${[['contacts', 'From CRM contacts'], ['manual', 'Type numbers']].map(t => `<button type="button" role="tab" class="tab" aria-selected="${b.source === t[0]}" data-act="source" data-v="${t[0]}" data-fk="src${t[0]}">${t[1]}</button>`).join('')}</div>
      ${b.source === 'manual' ? `<label class="block"><span class="label">One per line: number|name</span><textarea class="input font-mono" rows="8" data-input="draft" name="manual" data-fk="manual" placeholder="081234567890|Ibu Fatimah">${esc(b.manual)}</textarea></label><p class="help" id="manual-count">${manualCount(b.manual)} valid line(s)</p>`
        : `<div class="grid grid-cols-2 gap-sm">${UI.select('segment', [['', 'All segments']].concat(Object.keys(f ? f.segments : { [b.segment || 'Guardians']: 1 }).map(x => [x, x + (f ? ' (' + f.segments[x] + ')' : '')])), b.segment, 'Segment', 'data-change="draft"')}
          ${UI.select('tag', [['', 'All tags']].concat((f ? f.tags : []).map(x => [x, x])), b.tag, 'Tag', 'data-change="draft"')}
          ${UI.select('statusWA', [['', 'Any WhatsApp status'], ['Terdaftar', 'On WhatsApp'], ['Tidak Terdaftar', 'Not on WhatsApp'], ['unchecked', 'Not checked yet']], b.statusWA, 'WhatsApp status', 'data-change="draft"')}
          ${UI.field('Search', 'q', b.q, 'type="search" data-input="search" data-fk="bq" placeholder="Name, class…"')}</div>
        ${App.waiting(aud) || `<div class="flex flex-wrap gap-xs" aria-live="polite">${[['Ready', s.valid, 'bg-excellent-bg text-excellent-text'], ['No/invalid number', s.invalid, 'bg-need-improvement-bg text-need-improvement-text'], ['Duplicate', s.duplicate, 'bg-warning-container text-on-warning-container'], ['Opted out', s.optOut, 'bg-surface-container text-on-surface-variant'], ['Verified on WA', s.registered, 'bg-very-good-bg text-very-good-text']].map(x => `<span class="badge ${x[2]}">${x[0]}: ${x[1]}</span>`).join('')}${aud.busy ? icon('loader-2', 'w-4 h-4 spin') : ''}</div>
          <div class="max-h-64 overflow-y-auto border border-outline rounded-md divide-y divide-outline">${aud.data.rows.filter(r => r.valid && !r.ganda && !r.optOut).slice(0, 200).map(r => `<label class="flex items-center gap-sm px-md min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="pick" value="${esc(r.id)}" data-fk="p${esc(r.id)}" ${b.off[r.id] ? '' : 'checked'}><span class="min-w-0 flex-1 truncate">${esc(r.nama)}<span class="text-caption text-on-surface-variant"> · ${esc(r.hp)}${r.info ? ' · ' + esc(r.info) : ''}</span></span>${r.statusWA === 'Tidak Terdaftar' ? '<span class="badge bg-need-improvement-bg text-need-improvement-text">Not on WA</span>' : ''}</label>`).join('') || '<p class="p-md page-sub">No contact with a usable number. Add phone numbers in Users or CRM Contacts.</p>'}</div>
          ${s.valid > 200 ? `<p class="help">Showing the first 200. All ${s.valid} matching recipients are included.</p>` : ''}
          <button type="button" class="btn-secondary self-start" data-act="check" ${b.busy ? 'disabled' : ''}>${b.busy ? icon('loader-2', 'w-4 h-4 spin') + ' ' + esc(b.busy) : icon('check') + ' Check Numbers on WhatsApp'}</button>`}`}
      <button type="button" class="btn-primary" data-act="create" ${total ? '' : 'disabled'}>${icon('send')} Create Blast · ${total} recipient(s)</button></section>`;
    const items = list.data ? list.data.blasts : null;
    const history = `<section class="card"><div class="p-md border-b border-outline flex justify-between items-center gap-sm"><h2 class="text-title-md">Blasts</h2><button type="button" class="btn-icon" data-act="reloadBlasts" aria-label="Refresh blast list">${icon('refresh-cw', 'w-4 h-4' + (list.busy ? ' spin' : ''))}</button></div>
      ${App.waiting(list) || (items.length ? `<div class="divide-y divide-outline">${items.map(x => `<article class="p-md flex flex-col gap-sm"><div class="flex flex-wrap items-center gap-sm"><h3 class="font-semibold flex-1 min-w-[160px]">${esc(x.judul)}</h3>${badge(BLAST, x.status)}</div>
          <p class="text-caption text-on-surface-variant">${when(x.date)} · ${esc(x.by)} · ${esc(x.sasaran)} · batch ${esc(x.batch)} · delay ${esc(x.delay)} s</p>
          ${UI.bar(UI.pct(x.sent + x.failed, x.total), x.failed ? 'bg-warning' : 'bg-success', 'Blast progress')}
          <div class="flex flex-wrap items-center gap-sm"><p class="text-caption flex-1">${x.sent} sent · ${x.failed} failed · ${Math.max(0, x.total - x.sent - x.failed)} left of ${x.total}</p>
          ${x.status === 'Berjalan' ? `<button type="button" class="btn-primary" data-act="next" data-id="${esc(x.id)}">${icon('send')} Send Next Batch</button><button type="button" class="btn-danger" data-act="stop" data-id="${esc(x.id)}">${icon('square')} Stop</button>` : ''}</div></article>`).join('')}</div><p class="help p-md">A running blast also continues by itself: one batch per minute, even when this page is closed.</p>` : '<p class="p-lg text-center page-sub">No blast yet.</p>')}</section>`;
    return `<div class="grid lg:grid-cols-2 gap-lg items-start">${compose}${audience}</div>${history}`;
  }

  // ---------- Antrean & riwayat ----------
  function queueTab(state) {
    const q = state.qf || (state.qf = { status: '', kanal: '' });
    const slot = App.remote(ROUTE, 'queue', 'notifQueue', q, 20000);
    const controls = `<div class="flex flex-wrap items-end gap-sm"><div class="w-44">${UI.select('status', [['', 'All status'], ['Antri', 'Queued'], ['Terkirim', 'Sent'], ['Gagal', 'Failed'], ['Batal', 'Cancelled']], q.status, 'Status', 'data-change="qf"')}</div>
      <div class="w-44">${UI.select('kanal', [['', 'All channels'], ['WA', 'WhatsApp'], ['EMAIL', 'Email']], q.kanal, 'Channel', 'data-change="qf"')}</div><div class="flex-1"></div>
      ${isAdmin() ? `<button type="button" class="btn-secondary" data-act="retry">${icon('rotate-ccw')} Retry Failed</button><button type="button" class="btn-primary" data-act="processNow">${icon('send')} Send Queue Now</button>` : ''}</div>`;
    if (!slot.data) return controls + App.waiting(slot);
    const d = slot.data, k = d.summary;
    return `<div class="grid grid-cols-2 lg:grid-cols-5 gap-md">${[['Queued', k.queued, 'clock'], ['Sent', k.sent, 'check-circle-2'], ['Failed', k.failed, 'alert-circle'], ['Cancelled', k.cancelled, 'ban'], ['Email quota left today', d.emailQuota, 'mail']].map(x => `<div class="card p-md"><p class="text-caption text-on-surface-variant flex items-center gap-xs">${icon(x[2])}${x[0]}</p><p class="text-headline-md tabular-nums">${x[1]}</p></div>`).join('')}</div>
      ${controls}<p class="help">Counts cover the last ${d.window} messages. The list shows up to 300, newest first.</p>
      <section class="card divide-y divide-outline">${d.rows.map(r => `<details class="p-md"><summary class="flex flex-wrap items-center gap-sm cursor-pointer min-h-[32px]">${icon(r.kanal === 'WA' ? 'message-circle' : 'mail')}<span class="font-semibold">${esc(r.nama || r.tujuan)}</span><span class="text-caption text-on-surface-variant break-all">${esc(r.tujuan)}</span><span class="flex-1"></span><span class="text-caption text-on-surface-variant">${esc(EVENT[r.event] || r.event)}</span>${badge(STATUS, r.status)}</summary>
        <div class="pt-sm text-body-md flex flex-col gap-xs"><p class="whitespace-pre-line">${esc(r.pesan)}</p><p class="text-caption text-on-surface-variant">Created ${when(r.dibuat)}${r.dikirim ? ' · sent ' + when(r.dikirim) : ''} · attempts ${esc(r.tries)}${r.respon ? ' · ' + esc(r.respon) : ''}</p></div></details>`).join('') || '<p class="p-lg text-center page-sub">No message here.</p>'}</section>`;
  }

  // ---------- Konfigurasi ----------
  function configTab(state) {
    // selama ada perubahan belum disimpan, jangan ambil ulang agar isian tidak tertimpa
    const slot = App.remote(ROUTE, 'cfg', 'notifConfig', {}, state.dirty ? Infinity : 300000);
    if (!slot.data) return App.waiting(slot);
    const c = slot.data;
    if (!state.form || state.formFrom !== c) {
      state.formFrom = c;
      state.form = { waOn: c.waOn, emailOn: c.emailOn, batch: c.batch, delay: c.delay, autoDetect: c.autoDetect, senderName: c.senderName, appUrl: c.appUrl, events: c.events.map(e => Object.assign({}, e)) };
      state.dirty = false;
    }
    const f = state.form;
    const toggle = (name, label, help) => `<label class="flex items-start gap-md min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 mt-0.5 accent-primary" name="${name}" data-change="cfg" data-fk="${name}" ${f[name] ? 'checked' : ''}><span><span class="text-label-lg block">${label}</span><span class="help block !mt-0">${help}</span></span></label>`;
    return `<div class="grid lg:grid-cols-2 gap-lg items-start">
      <section class="card-p flex flex-col gap-md"><h2 class="text-title-md">WhatsApp (Fonnte)</h2>
        <p class="text-body-md">Token: ${c.token.ada ? `<span class="badge bg-excellent-bg text-excellent-text">Saved ${esc(c.token.samar)}</span>` : '<span class="badge bg-warning-container text-on-warning-container">Not set</span>'}</p>
        <form class="flex flex-wrap items-end gap-sm" data-submit="token" autocomplete="off"><label class="block flex-1 min-w-[200px]"><span class="label">${c.token.ada ? 'Replace token' : 'Fonnte token'}</span><input class="input" type="password" name="token" autocomplete="new-password" data-fk="token" placeholder="${c.token.ada ? 'Leave empty to keep' : 'Paste from fonnte.com'}"></label>
          <button type="submit" class="btn-primary">${icon('save')} Save Token</button>${c.token.ada ? `<button type="button" class="btn-danger" data-act="removeToken">${icon('trash-2')} Remove</button>` : ''}</form>
        <div class="flex flex-wrap gap-sm"><button type="button" class="btn-secondary" data-act="device" ${c.token.ada ? '' : 'disabled'}>${icon('smartphone')} Check Device</button></div>
        ${state.device ? UI.banner(state.device.ok ? `Device ${esc(state.device.device)} · <strong>${esc(state.device.status)}</strong> · plan ${esc(state.device.plan)} · quota ${esc(state.device.quota)}${state.device.expired ? ' · expires ' + esc(state.device.expired) : ''}` : esc(state.device.message), state.device.ok && state.device.status === 'connect' ? 'success' : 'warning', 'smartphone') : ''}
        <form class="flex flex-wrap items-end gap-sm" data-submit="waTest"><label class="block flex-1 min-w-[200px]"><span class="label">Send a test message to</span><input class="input" type="tel" name="nomor" inputmode="tel" data-fk="testHp" value="${esc(state.testHp || '')}" data-input="testHp" placeholder="081234567890"></label><button type="submit" class="btn-secondary" ${c.token.ada ? '' : 'disabled'}>${icon('send')} Test WhatsApp</button></form>
        <form class="flex flex-wrap items-end gap-sm" data-submit="emailTest"><label class="block flex-1 min-w-[200px]"><span class="label">Send a test email to</span><input class="input" type="email" name="email" data-fk="testEmail" value="${esc(state.testEmail !== undefined ? state.testEmail : Store.data.user.email)}" data-input="testEmail"></label><button type="submit" class="btn-secondary">${icon('mail')} Test Email</button></form>
        <p class="help">Email quota left today: ${esc(c.emailQuota)}</p></section>
      <section class="card-p flex flex-col gap-md"><h2 class="text-title-md">Switches & defaults</h2>
        ${toggle('waOn', 'Send WhatsApp notifications', c.token.ada ? 'Automatic messages for the events ticked below.' : 'Save the Fonnte token first.')}
        ${toggle('emailOn', 'Send email notifications', 'Sent from the Google account that owns the script.')}
        ${toggle('autoDetect', 'Check new numbers automatically', 'Marks which contacts are on WhatsApp (depends on your Fonnte plan).')}
        <div class="grid grid-cols-2 gap-md">${UI.select('batch', [[10, '10'], [20, '20'], [50, '50']], f.batch, 'Default batch size', 'data-change="cfg"')}${UI.field('Default delay (s)', 'delay', f.delay, 'data-input="cfg" data-fk="cdelay" maxlength="7"')}</div>
        ${UI.field('Email sender name', 'senderName', f.senderName, 'data-input="cfg" data-fk="sender" maxlength="60"')}
        ${UI.field('App address used for {link}', 'appUrl', f.appUrl, 'data-input="cfg" data-fk="appUrl" type="url" placeholder="https://username.github.io/repo/"')}
        <button type="button" class="btn-ghost self-start" data-act="thisSite">${icon('link')} Use this site's address</button></section></div>
      <section class="card"><div class="p-md border-b border-outline"><h2 class="text-title-md">Events</h2><p class="page-sub">Choose the channel for each event. Open a row to change the wording.</p></div>
        <div class="divide-y divide-outline">${f.events.map((e, i) => `<div class="p-md flex flex-col gap-sm">
          <div class="flex flex-wrap items-center gap-md"><p class="font-semibold flex-1 min-w-[180px]">${esc(e.label)}</p>
            <label class="flex items-center gap-xs min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="event" data-i="${i}" data-k="wa" data-fk="w${i}" ${e.wa ? 'checked' : ''}> WhatsApp</label>
            <label class="flex items-center gap-xs min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="event" data-i="${i}" data-k="email" data-fk="e${i}" ${e.email ? 'checked' : ''}> Email</label>
            <button type="button" class="btn-ghost" data-act="template" data-i="${i}" aria-expanded="${state.open === i}">${icon('edit-3')} Wording</button></div>
          ${state.open === i ? `${UI.field('Email subject', 's' + i, e.subjek, `data-input="wording" data-i="${i}" data-k="subjek" data-fk="s${i}" maxlength="150"`)}<label class="block"><span class="label">Message</span><textarea class="input" rows="5" maxlength="900" data-input="wording" data-i="${i}" data-k="pesan" data-fk="m${i}">${esc(e.pesan)}</textarea></label><button type="button" class="btn-ghost self-start" data-act="defaultText" data-i="${i}">${icon('rotate-ccw')} Back to default wording</button>` : ''}</div>`).join('')}</div></section>
      <div class="sticky bottom-20 lg:bottom-4 flex justify-end"><button type="button" class="btn-primary shadow-lg" data-act="saveConfig" id="save-config" ${state.dirty ? '' : 'disabled'}>${icon('save')} Save Configuration</button></div>`;
  }
  const dirty = state => { state.dirty = true; const b = document.getElementById('save-config'); if (b) b.disabled = false; };

  async function saveConfig(state, patch, message) {
    const r = await Store.action('notifConfigSave', patch);
    const slot = state.cfg;
    slot.data = r; slot.at = Date.now(); slot.error = '';
    // menyimpan token saja tidak boleh membuang isian lain yang belum disimpan
    if (state.dirty && patch.token !== undefined) { state.formFrom = r; if (!r.token.ada) state.form.waOn = false; }
    else state.form = null;
    UI.toast(message);
  }
  const busy = async (el, work) => {
    el.disabled = true;
    try { await work(); } catch (e) { UI.toast(e.message, 'error'); }
    el.disabled = false;
  };
  const setBlasts = (state, blasts) => { state.blasts = Object.assign(state.blasts || { remote: true, sig: '{}', busy: false }, { data: { blasts }, error: '', at: Date.now() }); };
  const searchLater = UI.debounce(() => App.update(ROUTE), 350);

  App.page(ROUTE, ['superadmin', 'wakasis', 'kaasrama'], {
    render({ state, params }) {
      const tabs = [['blast', 'Blast WhatsApp', 'send'], ['queue', 'Queue & History', 'history']].concat(isAdmin() ? [['config', 'Configuration', 'settings']] : []);
      const tab = tabs.some(t => t[0] === (state.tab || params.tab)) ? state.tab || params.tab : 'blast';
      state.current = tab;
      const body = tab === 'blast' ? blastTab(state) : tab === 'queue' ? queueTab(state) : configTab(state);
      return `${UI.header('WhatsApp & Email', 'Messages to students, guardians and staff')}
        <div class="flex border-b border-outline overflow-x-auto" role="tablist">${tabs.map(t => `<button type="button" role="tab" class="tab" aria-selected="${t[0] === tab}" data-act="tab" data-v="${t[0]}" data-fk="t${t[0]}">${icon(t[2])} ${t[1]}</button>`).join('')}</div>${body}`;
    },
    input: {
      draft(el, e, { state }) {
        const b = draft(state);
        b[el.name] = el.value;
        if (el.name === 'pesan') document.getElementById('wa-preview').innerHTML = sample(el.value);
        if (el.name === 'manual') {
          const n = manualCount(el.value), btn = document.querySelector('[data-act="create"]');
          document.getElementById('manual-count').textContent = n + ' valid line(s)';
          btn.disabled = !n; btn.innerHTML = `${icon('send')} Create Blast · ${n} recipient(s)`;
        }
      },
      search(el, e, { state }) { draft(state).q = el.value; searchLater(); },
      cfg(el, e, { state }) { state.form[el.name] = el.value; dirty(state); },
      wording(el, e, { state }) { state.form.events[+el.dataset.i][el.dataset.k] = el.value; dirty(state); },
      testHp(el, e, { state }) { state.testHp = el.value; },
      testEmail(el, e, { state }) { state.testEmail = el.value; }
    },
    change: {
      draft(el, e, { state }) {
        const b = draft(state);
        b[el.name] = el.name === 'batch' ? Number(el.value) : el.value;
        if (el.name !== 'batch') b.off = {};
        App.render();
      },
      pick(el, e, { state }) { const b = draft(state); if (el.checked) delete b.off[el.value]; else b.off[el.value] = 1; App.render(); },
      qf(el, e, { state }) { state.qf = Object.assign({}, state.qf, { [el.name]: el.value }); App.render(); },
      cfg(el, e, { state }) {
        if (el.type === 'checkbox') state.form[el.name] = el.checked;
        else if (el.tagName === 'SELECT') state.form[el.name] = Number(el.value);
        else return;
        dirty(state);
      },
      event(el, e, { state }) { state.form.events[+el.dataset.i][el.dataset.k] = el.checked; dirty(state); }
    },
    on: {
      tab(el, e, { state }) { state.tab = el.dataset.v; App.render(); },
      source(el, e, { state }) { draft(state).source = el.dataset.v; App.render(); },
      insert(el, e, { state }) {
        const t = document.querySelector('textarea[name="pesan"]'), a = t.selectionStart, z = t.selectionEnd;
        t.value = t.value.slice(0, a) + el.dataset.v + t.value.slice(z);
        draft(state).pesan = t.value;
        document.getElementById('wa-preview').innerHTML = sample(t.value);
        t.focus(); t.setSelectionRange(a + el.dataset.v.length, a + el.dataset.v.length);
      },
      async check(el, ev, { state }) {
        const b = draft(state);
        const nums = state.aud.data.rows.filter(r => r.valid && !r.ganda && !r.statusWA).map(r => r.hp);
        if (!nums.length) return UI.toast('All numbers shown here are already checked.', 'info');
        try {
          for (let i = 0; i < nums.length; i += 50) {
            b.busy = `Checking ${Math.min(i + 50, nums.length)}/${nums.length}`; App.update(ROUTE);
            await API.call('waValidate', { nomor: nums.slice(i, i + 50) }, { timeout: 120000 });
          }
          UI.toast('Numbers checked.');
        } catch (e) { UI.toast(e.message, 'error'); }
        b.busy = ''; state.aud.at = 0; App.update(ROUTE);
      },
      async create(el, ev, { state }) {
        const b = draft(state);
        const people = chosen(b, state.aud || {});
        const n = b.source === 'contacts' ? people.length : manualCount(b.manual);
        if (!b.judul.trim()) return UI.toast('Give the campaign a title.', 'error');
        if (!b.pesan.trim()) return UI.toast('Write the message.', 'error');
        if (!/^\d{1,3}(-\d{1,3})?$/.test(b.delay)) return UI.toast('Delay format: 5 or 3-8 (seconds).', 'error');
        let made = null;
        const ok = await UI.modal({
          title: 'Start this blast?', ok: 'Start Blast',
          body: `<p><strong>${esc(b.judul)}</strong> will be sent to <strong>${n}</strong> recipient(s), ${esc(b.batch)} per batch.</p>${UI.banner('Send only to people who expect messages from the school. Bulk messages to strangers can get the WhatsApp number blocked.', 'warning')}`,
          async onOk() {
            made = await Store.action('waBlastCreate', {
              judul: b.judul, pesan: b.pesan, batch: b.batch, delay: b.delay,
              ids: people.map(r => r.id), manual: b.source === 'manual' ? b.manual : '',
              label: b.source === 'manual' ? 'Typed numbers' : (b.segment || 'All segments') + (b.tag ? ' · ' + b.tag : '')
            }, { timeout: 120000 });
          }
        });
        if (!ok) return;
        b.judul = ''; b.manual = '';
        if (state.blasts) state.blasts.at = 0;
        if (state.queue) state.queue.at = 0;
        UI.toast(`Blast created for ${made.blast.total} recipient(s)${made.skipped ? ', ' + made.skipped + ' skipped' : ''}.`);
        App.render();
        // batch pertama langsung dikirim
        try { const r = await API.call('waBlastProcess', { blastId: made.blast.id }, { timeout: 180000 }); setBlasts(state, r.blasts); App.update(ROUTE); }
        catch (e) { /* pemicu server melanjutkan dalam 1 menit */ }
      },
      reloadBlasts(el, e, { state }) { if (state.blasts) state.blasts.at = 0; App.render(); },
      next(el, ev, { state }) {
        busy(el, async () => {
          el.innerHTML = `${icon('loader-2', 'w-4 h-4 spin')} Sending…`;
          const r = await API.call('waBlastProcess', { blastId: el.dataset.id }, { timeout: 180000 });
          setBlasts(state, r.blasts);
          UI.toast(r.result.info === 'already running' ? 'The server is already sending. Please wait a moment.' : `${r.result.sent} sent, ${r.result.failed} failed.`, 'info');
          App.update(ROUTE);
        });
      },
      async stop(el, ev, { state }) {
        let r = null;
        const ok = await UI.modal({ title: 'Stop this blast?', ok: 'Stop Blast', okClass: 'btn-danger', body: '<p>Messages that were not sent yet are cancelled.</p>', async onOk() { r = await Store.action('waBlastStop', { blastId: el.dataset.id }); } });
        if (ok) { setBlasts(state, r.blasts); App.render(); }
      },
      processNow(el, ev, { state }) {
        busy(el, async () => {
          const r = await API.call('notifProcessNow', {}, { timeout: 180000 });
          UI.toast(r.info === 'already running' ? 'The server is already sending.' : `${r.sent} sent, ${r.failed} failed.`);
          state.queue.at = 0; App.update(ROUTE);
        });
      },
      retry(el, ev, { state }) {
        busy(el, async () => {
          const r = await API.call('notifRetry', {});
          UI.toast(`${r.requeued} message(s) queued again.`);
          state.queue.at = 0; App.update(ROUTE);
        });
      },
      removeToken(el, ev, { state }) {
        UI.modal({ title: 'Remove the Fonnte token?', ok: 'Remove', okClass: 'btn-danger', body: '<p>WhatsApp notifications are switched off.</p>', async onOk() { await saveConfig(state, { token: '__HAPUS__' }, 'Token removed.'); } }).then(() => App.render());
      },
      device(el, ev, { state }) { busy(el, async () => { state.device = await API.call('waDevice'); App.update(ROUTE); }); },
      thisSite(el, ev, { state }) {
        if (location.protocol !== 'https:') return UI.toast('This page is not on https.', 'error');
        state.form.appUrl = location.origin + location.pathname.replace(/index\.html$/, ''); state.dirty = true; App.render();
      },
      template(el, ev, { state }) { const i = +el.dataset.i; state.open = state.open === i ? -1 : i; App.render(); },
      defaultText(el, ev, { state }) { const e = state.form.events[+el.dataset.i]; e.pesan = e.pesanDefault; e.subjek = e.subjekDefault; state.dirty = true; el.blur(); App.render(); },
      saveConfig(el, ev, { state }) {
        const f = state.form;
        busy(el, async () => {
          await saveConfig(state, { waOn: f.waOn, emailOn: f.emailOn, batch: f.batch, delay: f.delay, autoDetect: f.autoDetect, senderName: f.senderName, appUrl: f.appUrl.trim(), events: f.events.map(x => ({ kode: x.kode, wa: x.wa, email: x.email, pesan: x.pesan, subjek: x.subjek })) }, 'Configuration saved.');
          App.update(ROUTE);
        });
      }
    },
    submit: {
      token(f, e, { state }) {
        const token = f.token.value.trim(), btn = f.querySelector('[type=submit]');
        if (!token) return UI.toast('Paste the token first.', 'error');
        f.token.value = '';
        busy(btn, async () => { await saveConfig(state, { token }, 'Token saved on the server.'); state.device = null; document.activeElement.blur(); App.update(ROUTE); });
      },
      waTest(f) {
        if (!f.nomor.value.trim() || !UI.phoneOk(f.nomor.value)) return UI.toast('Enter a valid number (example: 081234567890).', 'error');
        busy(f.querySelector('[type=submit]'), async () => { const r = await API.call('waTest', { nomor: f.nomor.value }); UI.toast(r.message, r.ok ? 'success' : 'error'); });
      },
      emailTest(f) {
        busy(f.querySelector('[type=submit]'), async () => { const r = await API.call('emailTest', { email: f.email.value.trim() }); UI.toast('Test email sent. Quota left: ' + r.quota); });
      }
    }
  });

  // Pantau kemajuan blast hanya saat halaman terlihat dan ada blast yang berjalan
  setInterval(() => {
    if (document.hidden || !Store.session || App.route() !== ROUTE) return;
    const state = App.state(ROUTE), slot = state.blasts;
    const a = document.activeElement;
    if (state.current !== 'blast' || !slot || !slot.data || !slot.data.blasts.some(x => x.status === 'Berjalan') || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    slot.at = 0;
    App.update(ROUTE);
  }, 20000);
})();

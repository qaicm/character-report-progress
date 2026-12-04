/* Keamanan & pengaturan sistem, serta migrasi data dari aplikasi lama */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const when = s => s ? esc(String(s).replace('T', ' ').slice(0, 16)) : '';

  // ---------- Keamanan & pengaturan ----------
  const SECRETS = [
    ['GEMINI_API_KEY', 'Gemini API key', 'Used to draft quiz questions and report comments. Get it from aistudio.google.com. Student names and IDs are never sent.'],
    ['FONNTE_TOKEN', 'Fonnte token', 'Used to send WhatsApp messages. Switch notifications on in WhatsApp & Email → Configuration.']
  ];

  function applySecurity(state, r) {
    if (r.config) { Store.data.config = r.config; Store.changed(); }
    state.sec = Object.assign(state.sec || { remote: true, sig: '{}', busy: false }, { data: r, error: '', at: Date.now() });
    const m = App.state('messaging');
    if (m.cfg) m.cfg.at = 0;
  }

  function responseTimes() {
    const rows = Perf.summary().sort((a, b) => b.calls - a.calls).slice(0, 12);
    if (!rows.length) return '<p class="page-sub">No request yet in this session.</p>';
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Request</th><th class="text-right">Calls</th><th class="text-right">Total (ms)</th><th class="text-right">Server (ms)</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.action)}</td><td class="text-right tabular-nums">${r.calls}</td><td class="text-right tabular-nums">${r.avgTotalMs}</td><td class="text-right tabular-nums">${r.avgServerMs === null ? '–' : r.avgServerMs}</td></tr>`).join('')}</tbody></table></div>`;
  }

  App.page('settings', ['superadmin', 'wakasis'], {
    render({ state }) {
      const slot = App.remote('settings', 'sec', 'securityStatus', {}, 60000);
      const head = UI.header('Settings & Security', 'Keys, sharing and server status');
      if (!slot.data) return head + App.waiting(slot);
      const s = slot.data;
      const keys = SECRETS.map(k => {
        const st = s.secrets[k[0]];
        return `<section class="card-p flex flex-col gap-md"><div class="flex flex-wrap items-center justify-between gap-sm"><h2 class="text-title-md">${k[1]}</h2>
            ${st.ada ? `<span class="badge bg-excellent-bg text-excellent-text">Saved ${esc(st.samar)}</span>` : '<span class="badge bg-warning-container text-on-warning-container">Not set</span>'}</div>
          <p class="page-sub">${k[2]}</p>
          <form class="flex flex-wrap items-end gap-sm" data-submit="secret" data-k="${k[0]}" autocomplete="off"><label class="block flex-1 min-w-[200px]"><span class="label">${st.ada ? 'Replace' : 'Paste here'}</span><input class="input" type="password" name="nilai" autocomplete="new-password" data-fk="${k[0]}" placeholder="${st.ada ? 'Leave empty to keep' : ''}"></label>
            <button type="submit" class="btn-primary">${icon('save')} Save</button>${st.ada ? `<button type="button" class="btn-danger" data-act="removeSecret" data-k="${k[0]}" data-label="${k[1]}">${icon('trash-2')} Remove</button>` : ''}</form></section>`;
      }).join('');
      const toggle = (name, label, help) => `<label class="flex items-start gap-md min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 mt-0.5 accent-primary" data-change="toggle" name="${name}" data-fk="${name}" ${s[name] ? 'checked' : ''}><span><span class="text-label-lg block">${label}</span><span class="help block !mt-0">${help}</span></span></label>`;
      const info = [['Server version', API.serverVersion || Store.data.config.version], ['Background timer installed', s.trigger ? when(s.trigger) : 'Not installed: run setupAppEnvironment()'], ['Timer last ran', s.lastRun ? when(s.lastRun) : 'Not seen yet'], ['Passwords from the old app', s.legacyPepper ? 'Accepted (PASSWORD_PEPPER_LAMA is set)' : 'Not configured']];
      return `${head}
        <p class="page-sub">Keys are stored only on the server (Script Properties). They are never shown again and never written to the spreadsheet.</p>
        <div class="grid lg:grid-cols-2 gap-lg items-start">${keys}
          <section class="card-p flex flex-col gap-md"><h2 class="text-title-md">Options</h2>
            ${toggle('keepWarm', 'Keep the server ready', 'The timer prepares data every minute so the first screen opens faster. It uses part of the daily Apps Script trigger quota.')}
            ${toggle('shareMaterials', 'Preview material files through Drive links', 'On: faster preview, but anyone who has a file link can view it. Off: files stay private.')}
            <button type="button" class="btn-secondary self-start" data-act="logoutAll">${icon('shield')} Sign Out My Other Devices</button></section>
          <section class="card-p flex flex-col gap-md"><h2 class="text-title-md">Server status</h2>
            <dl class="divide-y divide-outline">${info.map(r => `<div class="py-sm flex flex-wrap justify-between gap-sm"><dt class="text-on-surface-variant">${r[0]}</dt><dd class="font-semibold">${r[1]}</dd></div>`).join('')}</dl></section></div>
        <section class="card-p flex flex-col gap-md"><div class="flex items-center justify-between gap-sm"><h2 class="text-title-md">Response times on this device</h2><button type="button" class="btn-icon" data-act="times" data-fk="times" aria-label="Refresh response times">${icon('refresh-cw')}</button></div>${responseTimes()}</section>`;
    },
    change: {
      async toggle(el, e, { state }) {
        const name = el.name, on = el.checked, before = state.sec.data[name];
        state.sec.data[name] = on;
        try { applySecurity(state, await Store.action('securitySave', { [name]: on })); UI.toast('Saved.'); }
        catch (x) { state.sec.data[name] = before; UI.toast(x.message, 'error'); }
        App.update('settings');
      }
    },
    on: {
      times() { App.render(); },
      removeSecret(el, e, { state }) {
        const k = el.dataset.k;
        UI.modal({ title: 'Remove ' + el.dataset.label + '?', ok: 'Remove', okClass: 'btn-danger', body: '<p>The features that use it stop working until you save a new one.</p>', async onOk() { applySecurity(state, await Store.action('securitySave', { kunci: k, nilai: '__HAPUS__' })); } }).then(() => App.render());
      }
    },
    submit: {
      async secret(f, e, { state }) {
        const nilai = f.nilai.value.trim(), btn = f.querySelector('[type=submit]');
        if (!nilai) return UI.toast('Paste the key first.', 'error');
        btn.disabled = true;
        try {
          const r = await Store.action('securitySave', { kunci: f.dataset.k, nilai });
          f.reset();
          document.activeElement.blur();
          applySecurity(state, r);
          UI.toast('Saved on the server.');
          App.update('settings');
        } catch (x) { UI.toast(x.message, 'error'); btn.disabled = false; }
      }
    }
  });

  // ---------- Migrasi data ----------
  const SHEETS = [['Units', 'School unit'], ['Users', 'Accounts'], ['Classes', 'Classes'], ['Dorms', 'Dormitories'], ['Students', 'Students'], ['Terms', 'Terms'], ['Characters', 'Characters'], ['TermCharacters', 'Characters per term'],
    ['Behaviors', 'Behaviors'], ['Materials', 'Materials'], ['MaterialViews', 'Material views'], ['Assessments', 'Assessments'], ['Questions', 'Questions'], ['Answers', 'Answers'], ['ActionLogs', 'Daily actions'],
    ['ActionReopens', 'Reopened days'], ['Observations', 'Observations'], ['ManualScores', 'Manual scores'], ['Reports', 'Reports'], ['FollowUps', 'Follow-ups'], ['Notifications', 'In-app notifications'], ['AuditLog', 'Audit log']];
  const LABEL = Object.fromEntries(SHEETS);
  const setup = state => state.mig || (state.mig = { source: '', overwrite: false, sheets: Object.fromEntries(SHEETS.map(s => [s[0], s[0] !== 'AuditLog'])), result: null, scanned: '', busy: '' });
  const chosen = m => SHEETS.map(s => s[0]).filter(n => m.sheets[n]);
  const signature = m => JSON.stringify([m.source.trim(), chosen(m), m.overwrite]);

  async function run(state, dryRun) {
    const m = setup(state);
    m.busy = dryRun ? 'scan' : 'import';
    const sig = signature(m);
    App.update('migration');
    try {
      m.result = await Store.action('importData', { source: m.source.trim(), sheets: chosen(m), dryRun, overwrite: m.overwrite }, { timeout: 360000 });
      m.scanned = dryRun ? sig : '';
      if (!dryRun) {
        Store.trendCache = {};
        await Store.refresh(undefined, { full: true });
        UI.toast('Import finished.');
      }
    } catch (x) {
      UI.toast(x.code === 'NET' && !dryRun ? 'No answer from the server. The import may still be running: wait a few minutes, then scan again.' : x.message, 'error');
    }
    m.busy = '';
    App.update('migration');
  }

  function resultTable(r) {
    const names = Object.keys(r.report);
    const sum = k => names.reduce((n, s) => n + r.report[s][k], 0);
    return `<section class="card-p flex flex-col gap-md" aria-live="polite"><h2 class="text-title-md">${r.dryRun ? 'Scan result (nothing was written)' : 'Import result'}</h2>
      <p class="page-sub">Source: ${esc(r.source.name)}</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th class="text-right">In old app</th><th class="text-right">${r.dryRun ? 'Will add' : 'Added'}</th><th class="text-right">${r.dryRun ? 'Will update' : 'Updated'}</th><th class="text-right">Skipped</th></tr></thead>
      <tbody>${names.map(n => `<tr><td>${esc(LABEL[n] || n)}</td>${['source', 'inserted', 'updated', 'skipped'].map(k => `<td class="text-right tabular-nums">${r.report[n][k]}</td>`).join('')}</tr>`).join('')}
      <tr class="font-semibold"><td>Total</td>${['source', 'inserted', 'updated', 'skipped'].map(k => `<td class="text-right tabular-nums">${sum(k)}</td>`).join('')}</tr></tbody></table></div>
      ${r.warnings.map(w => UI.banner(esc(w), 'warning')).join('')}</section>`;
  }

  App.page('migration', ['superadmin', 'wakasis'], {
    render({ state }) {
      const m = setup(state);
      const ready = m.scanned && m.scanned === signature(m);
      return `${UI.header('Data Migration', 'Copy data from the previous version of this app')}
        ${UI.banner('The old spreadsheet is <strong>only read</strong>, never changed. Importing again is safe: existing rows are not duplicated. Always scan first.', 'info', 'info')}
        <section class="card-p flex flex-col gap-md">
          ${UI.field('Link or ID of the OLD spreadsheet', 'source', m.source, 'data-input="source" data-fk="source" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off"', 'It must belong to the same Google account as this backend.')}
          <fieldset><legend class="label">Data to import</legend>
            <div class="flex gap-sm mb-sm"><button type="button" class="btn-ghost" data-act="all" data-fk="all">Select all</button><button type="button" class="btn-ghost" data-act="none" data-fk="none">Select none</button></div>
            <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-md">${SHEETS.map(s => `<label class="flex items-center gap-sm min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 accent-primary" data-change="sheet" value="${s[0]}" data-fk="m${s[0]}" ${m.sheets[s[0]] ? 'checked' : ''}> ${s[1]}</label>`).join('')}</div></fieldset>
          <label class="flex items-start gap-sm min-h-[44px] cursor-pointer"><input type="checkbox" class="w-5 h-5 mt-0.5 accent-primary" data-change="overwrite" data-fk="overwrite" ${m.overwrite ? 'checked' : ''}><span>Overwrite rows that already exist here<span class="help block !mt-0">Off: changes made in this app are kept. Scores, daily actions and reports are still updated when the old app has a newer entry.</span></span></label>
          <div class="flex flex-wrap gap-sm justify-end">
            <button type="button" class="btn-secondary" data-act="scan" ${m.busy ? 'disabled' : ''}>${m.busy === 'scan' ? icon('loader-2', 'w-4 h-4 spin') + ' Scanning…' : icon('search') + ' Scan (Dry Run)'}</button>
            <button type="button" class="btn-primary" data-act="import" id="run-import" ${ready && !m.busy ? '' : 'disabled'}>${m.busy === 'import' ? icon('loader-2', 'w-4 h-4 spin') + ' Importing…' : icon('database') + ' Run Import'}</button></div>
          <p class="help text-right">${m.busy ? 'Large data can take a few minutes. Keep this page open.' : ready ? '' : 'Run Import unlocks after a scan with the same choices.'}</p>
        </section>
        ${m.result ? resultTable(m.result) : ''}`;
    },
    input: {
      source(el, e, { state }) {
        const m = setup(state);
        m.source = el.value;
        document.getElementById('run-import').disabled = !(m.scanned && m.scanned === signature(m));
      }
    },
    change: {
      sheet(el, e, { state }) { setup(state).sheets[el.value] = el.checked; App.render(); },
      overwrite(el, e, { state }) { setup(state).overwrite = el.checked; App.render(); }
    },
    on: {
      all(el, e, { state }) { SHEETS.forEach(s => { setup(state).sheets[s[0]] = true; }); App.render(); },
      none(el, e, { state }) { SHEETS.forEach(s => { setup(state).sheets[s[0]] = false; }); App.render(); },
      scan(el, e, { state }) {
        const m = setup(state);
        if (!m.source.trim()) return UI.toast('Paste the link or ID of the old spreadsheet.', 'error');
        if (!chosen(m).length) return UI.toast('Choose at least one data set.', 'error');
        run(state, true);
      },
      import(el, e, { state }) {
        const m = setup(state);
        UI.modal({ title: 'Run the import?', ok: 'Run Import', body: `<p>${chosen(m).length} data set(s) are written into this app.${m.overwrite ? ' <strong>Existing rows are overwritten.</strong>' : ''}</p><p class="page-sub">Ask other users to wait until it finishes.</p>` })
          .then(ok => { if (ok) run(state, false); });
      }
    }
  });
})();

/* W-21 Pengguna dan data master (Wakasis) */
(function () {
  'use strict';
  const { esc, icon } = UI;
  const d = () => Store.data;
  const ROLES = ['siswa', 'homeroom', 'pembina', 'kaasrama', 'kepsek', 'wakasis', 'superadmin'];
  const isSuper = () => d().user.role === 'superadmin';
  // Akun Super Admin hanya boleh dibuat & diubah oleh Super Admin (server juga memeriksa)
  const grantable = () => ROLES.filter(r => r !== 'superadmin' || isSuper());
  const protectedAccount = u => u.role === 'superadmin' && !isSuper();
  const TABS = [['accounts', 'Accounts', 'users'], ['import', 'Import', 'upload'], ['classes', 'Classes', 'book-open'], ['dorms', 'Dormitories', 'home'], ['unit', 'School Unit', 'settings'], ['characters', 'Characters', 'list-checks']];
  const classLabel = c => c ? c.grade + c.nama_kelas : '–';
  const studentOf = uid => d().students.find(s => s.user_id === uid);
  const staff = role => d().users.filter(u => u.role === role && u.status_aktif !== 'N').map(u => [u.user_id, u.nama]);
  const opt = (list, none) => [['', none]].concat(list);
  const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

  function showPassword(title, rows) {
    return UI.modal({
      title, cancel: false, ok: 'Done',
      body: `${UI.banner('Copy these now. Passwords are shown only once and must be changed at first sign-in.', 'warning', 'key-round')}
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Temporary password</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.nama)}</td><td class="break-all">${esc(r.email)}</td><td class="font-mono select-all">${esc(r.password)}</td></tr>`).join('')}</tbody></table></div>
        <div class="flex gap-sm"><button type="button" class="btn-secondary" data-copy>${icon('copy')} Copy</button><button type="button" class="btn-secondary" data-dl>${icon('download')} Excel</button></div>`,
      mounted(f) {
        const table = [['Name', 'Email', 'Temporary password']].concat(rows.map(r => [r.nama, r.email, r.password]));
        f.querySelector('[data-copy]').addEventListener('click', () => navigator.clipboard.writeText(table.map(r => r.join('\t')).join('\n')).then(() => UI.toast('Copied.'), () => UI.toast('Copy is not available here. Select the text instead.', 'error')));
        f.querySelector('[data-dl]').addEventListener('click', () => Xlsx.download('temporary-passwords.xlsx', [{ name: 'Passwords', rows: table }]));
      }
    });
  }

  function userModal(u) {
    const s = u ? studentOf(u.user_id) : null;
    const x = u || { nama: '', email: '', role: 'siswa', status_aktif: 'Y' };
    let saved = null;
    UI.modal({
      title: u ? 'Edit account' : 'Add account', ok: 'Save', wide: true,
      body: `<div class="grid sm:grid-cols-2 gap-md">${UI.field('Full name', 'nama', x.nama, 'maxlength="100"')}${UI.field('Email (any domain)', 'email', x.email, 'type="email" autocomplete="off"')}
          ${UI.select('role', grantable().map(r => [r, App.ROLE[r]]), x.role, 'Role')}${UI.select('status_aktif', [['Y', 'Active'], ['N', 'Deactivated']], x.status_aktif || 'Y', 'Status')}
          ${UI.field('WhatsApp number (optional)', 'no_hp', x.no_hp || '', 'type="tel" inputmode="tel" maxlength="20" placeholder="081234567890" autocomplete="off"')}</div>
        <fieldset class="grid sm:grid-cols-2 gap-md" data-student><legend class="text-label-lg mb-sm">Student data</legend>
          ${UI.field('Student ID (NIS)', 'nis', s ? s.student_id : '', s ? 'readonly' : 'maxlength="30"')}${UI.select('gender', [['M', 'Male'], ['F', 'Female']], s ? s.gender : 'M', 'Gender')}
          ${UI.select('class_id', opt(d().classes.map(c => [c.class_id, 'Grade ' + classLabel(c)]), 'Choose class'), s ? s.class_id : '', 'Class')}${UI.select('dorm_id', opt(d().dorms.map(a => [a.dorm_id, a.nama_asrama]), 'No dormitory'), s ? s.dorm_id : '', 'Dormitory')}
          ${UI.field('Parent / guardian name', 'nama_wali', s ? s.nama_wali || '' : '', 'maxlength="100" autocomplete="off"')}${UI.field('Guardian WhatsApp', 'hp_wali', s ? s.hp_wali || '' : '', 'type="tel" inputmode="tel" maxlength="20" placeholder="081234567890" autocomplete="off"')}</fieldset>
        ${u ? '' : UI.field('Temporary password (optional)', 'password', '', 'maxlength="60" autocomplete="off"', 'Leave empty to generate one. At least 8 characters.')}`,
      mounted(f) {
        const sync = () => { const fs = f.querySelector('[data-student]'); const on = f.role.value === 'siswa'; fs.hidden = !on; fs.disabled = !on; };
        f.role.addEventListener('change', sync);
        sync();
        if (u) [...f.role.options].forEach(o => { o.disabled = (o.value === 'siswa') !== (u.role === 'siswa'); });
      },
      async onOk(v) {
        if (!v.nama.trim()) UI.modalError('Name is required.');
        if (!emailOk(v.email.trim())) UI.modalError('Enter a valid email address.');
        if (d().users.some(o => (!u || o.user_id !== u.user_id) && String(o.email).toLowerCase() === v.email.trim().toLowerCase())) UI.modalError('This email is already registered.');
        if (!UI.phoneOk(v.no_hp)) UI.modalError('WhatsApp number is not valid (example: 081234567890).');
        if (v.role === 'siswa' && !UI.phoneOk(v.hp_wali)) UI.modalError('Guardian WhatsApp number is not valid (example: 081234567890).');
        const data = { user_id: u ? u.user_id : '', nama: v.nama, email: v.email, role: v.role, status_aktif: v.status_aktif, password: v.password || '', no_hp: v.no_hp || '' };
        if (v.role === 'siswa') {
          if (!String(v.nis || '').trim() || !v.class_id) UI.modalError('Student ID and class are required.');
          data.student = { student_id: v.nis, gender: v.gender, class_id: v.class_id, dorm_id: v.dorm_id, nama_wali: v.nama_wali || '', hp_wali: v.hp_wali || '' };
        }
        saved = await Store.action('saveUser', data);
        Store.upsert(d().users, o => o.user_id === saved.user.user_id, saved.user);
        if (saved.student) Store.upsert(d().students, o => o.student_id === saved.student.student_id, saved.student);
        Store.changed();
      }
    }).then(ok => {
      App.render();
      if (ok && saved && saved.tempPassword) showPassword('Account created', [{ nama: saved.user.nama, email: saved.user.email, password: saved.tempPassword }]);
      else if (ok) UI.toast('Account saved.');
    });
  }

  function accounts(state) {
    const q = (state.q || '').toLowerCase();
    const list = d().users.filter(u => (!state.role || u.role === state.role) && (!q || (u.nama + ' ' + u.email + ' ' + (u.no_hp || '')).toLowerCase().includes(q)))
      .sort((a, b) => ROLES.indexOf(b.role) - ROLES.indexOf(a.role) || a.nama.localeCompare(b.nama));
    const shown = list.slice(0, state.limit || 60);
    return `<div class="flex flex-wrap gap-sm"><label class="block w-64 max-w-full"><span class="sr-only">Search accounts</span><input class="input" type="search" placeholder="Search name, email or phone…" value="${esc(state.q || '')}" data-input="q" data-fk="q"></label>
        <div class="w-56">${UI.select('role', [['', 'All roles']].concat(ROLES.map(r => [r, App.ROLE[r]])), state.role || '', '', 'data-change="role"')}</div><div class="flex-1"></div>
        <button type="button" class="btn-primary" data-act="addUser">${icon('user-plus')} Add Account</button></div>
      <p class="page-sub">${list.length} account(s)</p>
      <section class="card divide-y divide-outline">${shown.map(u => {
      const s = u.role === 'siswa' ? studentOf(u.user_id) : null;
      return `<div class="p-md flex flex-wrap items-center gap-md"><span class="w-9 h-9 rounded-full bg-primary-container text-primary text-label-md flex items-center justify-center">${esc(UI.initials(u.nama))}</span>
          <div class="flex-1 min-w-[180px]"><p class="font-semibold">${esc(u.nama)}</p><p class="text-caption text-on-surface-variant break-all">${esc(u.email)}${s ? ' · ' + esc(s.student_id) + ' · ' + esc(classLabel(Store.idx().classes[s.class_id])) : ''}${u.no_hp ? ' · ' + esc(u.no_hp) : ''}</p></div>
          <span class="badge bg-surface-container text-on-surface-variant">${esc(App.ROLE[u.role])}</span>${u.status_aktif === 'N' ? '<span class="badge bg-need-improvement-bg text-need-improvement-text">Deactivated</span>' : ''}
          ${protectedAccount(u) ? `<span class="btn-icon !cursor-default text-on-surface-variant" title="Only a Super Admin can change this account" aria-label="Managed by Super Admin">${icon('lock')}</span>` : `<div class="flex"><button type="button" class="btn-icon" data-act="editUser" data-id="${esc(u.user_id)}" aria-label="Edit ${esc(u.nama)}">${icon('edit-3')}</button>${u.user_id === d().user.user_id ? '' : `<button type="button" class="btn-icon" data-act="reset" data-id="${esc(u.user_id)}" aria-label="Reset password of ${esc(u.nama)}" title="Reset password">${icon('key-round')}</button>`}</div>`}</div>`;
    }).join('') || '<p class="p-lg text-center page-sub">No account matches.</p>'}</section>
      ${list.length > shown.length ? `<button type="button" class="btn-secondary self-center" data-act="more">Show more (${list.length - shown.length} left)</button>` : ''}`;
  }

  // ---------- Impor ----------
  const COLS = { nama: ['nama', 'name', 'namalengkap', 'fullname'], email: ['email', 'surel'], role: ['role', 'peran'], nis: ['nis', 'studentid', 'nisn', 'idsiswa'], gender: ['gender', 'jeniskelamin', 'jk', 'lp'], kelas: ['kelas', 'class'], asrama: ['asrama', 'dorm', 'dormitory'], password: ['password', 'katasandi'], hp: ['hp', 'nohp', 'whatsapp', 'wa', 'nowa', 'nomorhp', 'telepon', 'phone'], nama_wali: ['namawali', 'wali', 'guardian', 'guardianname', 'namaorangtua'], hp_wali: ['hpwali', 'nohpwali', 'wawali', 'guardianphone', 'guardianwhatsapp', 'hporangtua'] };
  const TEMPLATE = [['nama', 'email', 'role', 'nis', 'gender', 'kelas', 'asrama', 'password', 'hp', 'nama_wali', 'hp_wali'], ['Contoh Siswa', 'contoh.siswa@gmail.com', 'siswa', '2026001', 'L', '8B', '', '', '081200000001', 'Contoh Wali', '081200000002'], ['Contoh Guru', 'contoh.guru@gmail.com', 'homeroom', '', '', '', '', '', '081200000003', '', '']];
  function toRows(table) {
    const t = table.map((r, i) => ({ r, baris: i + 1 })).filter(x => x.r.some(c => c !== ''));
    if (t.length < 2) throw new Error('The file needs a header row and at least one data row.');
    const head = t[0].r.map(h => String(h).toLowerCase().replace(/[^a-z]/g, ''));
    const at = {};
    Object.keys(COLS).forEach(k => { at[k] = head.findIndex(h => COLS[k].includes(h)); });
    if (at.nama < 0 || at.email < 0) throw new Error('Columns "nama" and "email" are required in the header row.');
    return t.slice(1).map(x => { const o = { baris: x.baris }; Object.keys(at).forEach(k => { o[k] = at[k] >= 0 ? String(x.r[at[k]] || '') : ''; }); return o; });
  }
  // Meniru aturan server (aksiImporUser_ / susunUser_) agar pratinjau jujur sebelum diimpor.
  const ROLE_ALIAS = { student: 'siswa', kepalaasrama: 'kaasrama', kepalasekolah: 'kepsek', principal: 'kepsek', walikelas: 'homeroom', pembinaasrama: 'pembina' };
  const squash = v => String(v || '').toLowerCase().replace(/\s/g, '');
  function rowProblem(r, seen) {
    if (!r.nama.trim()) return 'Name is empty';
    if (r.nama.trim().length > 100) return 'Name is too long';
    const e = r.email.trim().toLowerCase();
    if (!emailOk(e)) return 'Invalid email';
    if (seen.email.has(e)) return 'Duplicate email in file';
    if (d().users.some(u => String(u.email).toLowerCase() === e)) return 'Email already registered';
    let role = String(r.role || 'siswa').trim().toLowerCase().replace(/[^a-z]/g, '');
    role = ROLE_ALIAS[role] || role;
    if (!ROLES.includes(role)) return 'Unknown role';
    if (!grantable().includes(role)) return 'Only a Super Admin can add a Super Admin';
    if (r.password && (r.password.length < 8 || r.password.length > 100)) return 'Password needs 8–100 characters';
    if (!UI.phoneOk(r.hp)) return 'WhatsApp number is not valid';
    if (role === 'siswa' && !UI.phoneOk(r.hp_wali)) return 'Guardian WhatsApp number is not valid';
    let nis = '';
    if (role === 'siswa') {
      nis = r.nis.trim();
      if (!/^[A-Za-z0-9.\-]{3,30}$/.test(nis)) return 'Student ID needs 3–30 letters or digits';
      if (seen.nis.has(nis)) return 'Duplicate student ID in file';
      if (d().students.some(s => String(s.student_id) === nis)) return 'Student ID already registered';
      if (!['L', 'P', 'M', 'F'].includes(r.gender.trim().toUpperCase().charAt(0))) return 'Gender must be L or P';
      const kelas = squash(r.kelas);
      if (!kelas || !d().classes.some(c => squash(String(c.grade) + c.nama_kelas) === kelas || squash(c.nama_kelas) === kelas)) return r.kelas ? `Class "${r.kelas}" not found` : 'Class is empty';
      const asrama = squash(r.asrama);
      if (asrama && !d().dorms.some(x => squash(x.nama_asrama) === asrama)) return `Dormitory "${r.asrama}" not found`;
    }
    seen.email.add(e);
    if (nis) seen.nis.add(nis);
    return '';
  }
  function importTab(state) {
    const im = state.im;
    let preview = '';
    if (im && !im.result) {
      const good = im.rows.filter(r => !r.problem).length;
      preview = `<section class="card"><div class="p-md border-b border-outline flex flex-wrap justify-between items-center gap-sm"><h2 class="text-title-md">Preview · ${good} ready, ${im.rows.length - good} with errors</h2><div class="flex gap-sm"><button type="button" class="btn-secondary" data-act="clear">Cancel</button><button type="button" class="btn-primary" data-act="run" ${good && !im.busy ? '' : 'disabled'}>${im.busy ? icon('loader-2', 'w-4 h-4 spin') + ' ' + esc(im.busy) : icon('upload') + ' Import ' + good + ' row(s)'}</button></div></div>
        <div class="tbl-wrap max-h-[50vh] overflow-y-auto"><table class="tbl min-w-[640px]"><thead><tr><th>Row</th><th>Name</th><th>Email</th><th>Role</th><th>Class</th><th>Check</th></tr></thead><tbody>${im.rows.slice(0, 300).map(r => `<tr><td>${r.baris}</td><td>${esc(r.nama)}</td><td>${esc(r.email)}</td><td>${esc(r.role || 'siswa')}</td><td>${esc(r.kelas)}</td><td>${r.problem ? `<span class="badge bg-need-improvement-bg text-need-improvement-text">${esc(r.problem)}</span>` : '<span class="badge bg-excellent-bg text-excellent-text">OK</span>'}</td></tr>`).join('')}</tbody></table></div></section>`;
    } else if (im && im.result) {
      const r = im.result;
      preview = `<section class="card-p flex flex-col gap-md"><h2 class="text-title-md">Import finished · ${r.created.length} created, ${r.errors.length} failed</h2>
        ${r.errors.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Row</th><th>Email</th><th>Problem</th></tr></thead><tbody>${r.errors.map(x => `<tr><td>${x.baris}</td><td>${esc(x.email)}</td><td class="text-error">${esc(x.message)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <div class="flex gap-sm">${r.created.length ? `<button type="button" class="btn-primary" data-act="passwords">${icon('key-round')} View Temporary Passwords</button>` : ''}<button type="button" class="btn-secondary" data-act="clear">New Import</button></div></section>`;
    }
    return `${preview || `<section class="card-p flex flex-col gap-md max-w-3xl"><h2 class="text-title-md">Import accounts from Excel or CSV</h2>
        <p class="page-sub">Columns: nama, email, role, nis, gender (L/P), kelas (e.g. 8B), asrama, password, hp, nama_wali, hp_wali (the last four are optional). Role is siswa when empty. Create classes and dormitories first. Keep phone numbers as text so the leading 0 is not lost.</p>
        <button type="button" class="btn-ghost self-start" data-act="template">${icon('download')} Download Template</button>
        <label class="block"><span class="label">Choose a .xlsx or .csv file</span><input type="file" class="input !py-xs" accept=".xlsx,.csv,.tsv,.txt" data-change="file"></label>
        <label class="block"><span class="label">…or paste rows copied from a spreadsheet</span><textarea class="input font-mono" rows="6" data-input="paste" data-fk="paste" placeholder="nama&#9;email&#9;role&#9;nis&#9;gender&#9;kelas">${esc(state.paste || '')}</textarea></label>
        <button type="button" class="btn-secondary self-start" data-act="usePaste">${icon('check')} Check Pasted Rows</button></section>`}`;
  }
  function loadTable(state, table) {
    try {
      const seen = { email: new Set(), nis: new Set() };
      const rows = toRows(table);
      rows.forEach(r => { r.problem = rowProblem(r, seen); });
      state.im = { rows };
    } catch (e) { UI.toast(e.message, 'error'); }
    App.render();
  }
  async function runImport(state) {
    const im = state.im;
    const todo = im.rows.filter(r => !r.problem);
    const result = { created: [], errors: im.rows.filter(r => r.problem).map(r => ({ baris: r.baris, email: r.email, message: r.problem })) };
    try {
      for (let i = 0; i < todo.length; i += 40) {
        im.busy = `Importing ${Math.min(i + 40, todo.length)}/${todo.length}…`;
        App.render();
        const r = await Store.action('importUsers', { rows: todo.slice(i, i + 40).map(x => { const o = Object.assign({}, x); delete o.problem; return o; }) }, { timeout: 180000 });
        result.created.push(...r.created);
        result.errors.push(...r.errors);
        r.users.forEach(u => Store.upsert(d().users, o => o.user_id === u.user_id, u));
        r.students.forEach(s => Store.upsert(d().students, o => o.student_id === s.student_id, s));
        Store.changed();
      }
    } catch (e) {
      UI.toast(e.message, 'error');
      const done = new Set(result.created.map(x => x.baris).concat(result.errors.map(x => x.baris)));
      todo.filter(x => !done.has(x.baris)).forEach(x => result.errors.push({ baris: x.baris, email: x.email, message: 'Not processed: ' + e.message }));
    }
    result.errors.sort((a, b) => a.baris - b.baris);
    im.busy = '';
    im.result = result;
    App.dataChanged();
  }

  // ---------- Kelas & asrama ----------
  function groupTab(type) {
    const cls = type === 'class';
    const list = (cls ? d().classes : d().dorms).slice().sort((a, b) => (cls ? classLabel(a).localeCompare(classLabel(b), undefined, { numeric: true }) : a.nama_asrama.localeCompare(b.nama_asrama)));
    const name = id => (Store.idx().users[id] || {}).nama || '–';
    return `<div class="flex justify-end"><button type="button" class="btn-primary" data-act="addGroup" data-v="${type}">${icon('plus')} Add ${cls ? 'Class' : 'Dormitory'}</button></div>
      ${list.length ? `<section class="grid sm:grid-cols-2 xl:grid-cols-3 gap-md">${list.map(g => {
      const id = cls ? g.class_id : g.dorm_id;
      const n = d().students.filter(s => (cls ? s.class_id : s.dorm_id) === id).length;
      return `<article class="card-p flex flex-col gap-sm"><div class="flex justify-between gap-sm"><h2 class="text-title-md">${esc(cls ? 'Grade ' + classLabel(g) : g.nama_asrama)}</h2><span class="badge bg-surface-container text-on-surface-variant">${n} students</span></div>
          <p class="page-sub">${cls ? 'Homeroom I: ' + esc(name(g.homeroom1_id)) + '<br>Homeroom II: ' + esc(name(g.homeroom2_id)) : 'Dorm Supervisor: ' + esc(name(g.pembina_id))}</p>
          <div class="flex justify-end"><button type="button" class="btn-icon" data-act="editGroup" data-v="${type}" data-id="${esc(id)}" aria-label="Edit">${icon('edit-3')}</button><button type="button" class="btn-icon hover:!text-error" data-act="delGroup" data-v="${type}" data-id="${esc(id)}" aria-label="Delete">${icon('trash-2')}</button></div></article>`;
    }).join('')}</section>` : UI.empty(cls ? 'No class yet' : 'No dormitory yet', 'Add one to assign students and teachers.', cls ? 'book-open' : 'home')}`;
  }
  function groupModal(type, id) {
    const cls = type === 'class';
    const g = id ? (cls ? Store.idx().classes[id] : Store.idx().dorms[id]) : {};
    UI.modal({
      title: `${id ? 'Edit' : 'Add'} ${cls ? 'class' : 'dormitory'}`, ok: 'Save',
      body: cls ? `<div class="grid grid-cols-2 gap-md">${UI.field('Grade', 'grade', g.grade || '', 'maxlength="10" placeholder="8"')}${UI.field('Class name', 'nama_kelas', g.nama_kelas || '', 'maxlength="40" placeholder="B"')}</div>
        ${UI.select('homeroom1_id', opt(staff('homeroom'), 'Not assigned'), g.homeroom1_id || '', 'Homeroom I')}${UI.select('homeroom2_id', opt(staff('homeroom'), 'Not assigned'), g.homeroom2_id || '', 'Homeroom II')}`
        : `${UI.field('Dormitory name', 'nama_asrama', g.nama_asrama || '', 'maxlength="60"')}${UI.select('pembina_id', opt(staff('pembina'), 'Not assigned'), g.pembina_id || '', 'Dorm Supervisor')}`,
      async onOk(v) {
        if (cls ? !v.grade.trim() || !v.nama_kelas.trim() : !v.nama_asrama.trim()) UI.modalError('Name is required.');
        const key = cls ? 'class_id' : 'dorm_id';
        const r = await Store.action(cls ? 'saveClass' : 'saveDorm', Object.assign({ [key]: id || '' }, v));
        Store.upsert(cls ? d().classes : d().dorms, x => x[key] === r.item[key], r.item);
        Store.changed();
      }
    }).then(ok => { if (ok) UI.toast('Saved.'); App.render(); });
  }

  function unitTab() {
    const c = d().config;
    return `<form class="card-p flex flex-col gap-md max-w-3xl" data-submit="unit" novalidate><h2 class="text-title-md">School unit (printed on the report)</h2>
      <div class="grid sm:grid-cols-2 gap-md">${UI.field('School name', 'schoolName', c.schoolName, 'maxlength="100" data-fk="u1"')}${UI.field('Program name', 'programName', c.programName, 'maxlength="100" data-fk="u2"')}
      ${UI.field('Principal name', 'principalName', c.principalName, 'maxlength="100" data-fk="u3"')}${UI.field('City', 'city', c.city, 'maxlength="60" data-fk="u4"')}</div>
      <label class="block"><span class="label">Letterhead address</span><textarea class="input" name="address" rows="2" maxlength="300" data-fk="u5">${esc(c.address)}</textarea></label>
      ${UI.field('Help email', 'helpEmail', c.helpEmail, 'type="email" maxlength="100" data-fk="u6"')}
      <p class="help">AI question and comment generation: <strong>${c.aiEnabled ? 'enabled' : 'not configured'}</strong> · <a class="text-primary underline" href="#/settings">Settings &amp; Security</a></p>
      <button type="submit" class="btn-primary self-end">${icon('save')} Save</button></form>`;
  }
  function charTab() {
    return `<p class="page-sub">${d().characters.length} characters. Deactivated characters cannot be picked for new terms.</p>
      <section class="grid sm:grid-cols-2 xl:grid-cols-5 gap-md">${UI.VALUES.map(v => `<div class="card p-md border-t-4 ${UI.VALUE[v].top} flex flex-col gap-sm">${UI.valueChip(v, 'self-start')}
        ${d().characters.filter(c => c.value === v).map(c => `<label class="flex items-center justify-between gap-sm min-h-[44px] cursor-pointer"><span class="${c.aktif === 'N' ? 'line-through text-on-surface-variant' : ''}">${esc(c.nama_karakter)}</span><input type="checkbox" class="w-5 h-5 accent-primary" data-change="char" value="${esc(c.char_id)}" data-fk="${esc(c.char_id)}" ${c.aktif === 'N' ? '' : 'checked'} aria-label="${esc(c.nama_karakter)} active"></label>`).join('')}</div>`).join('')}</section>`;
  }

  App.page('users', ['superadmin', 'wakasis'], {
    render({ state, params }) {
      const tab = state.tab || params.tab || 'accounts';
      const body = { accounts: () => accounts(state), import: () => importTab(state), classes: () => groupTab('class'), dorms: () => groupTab('dorm'), unit: unitTab, characters: charTab }[tab]();
      return `${UI.header('Users & Master Data', 'Accounts, import, classes, dormitories, school unit and characters')}
        <div class="flex border-b border-outline overflow-x-auto" role="tablist">${TABS.map(t => `<button type="button" role="tab" class="tab" aria-selected="${t[0] === tab}" data-act="tab" data-v="${t[0]}" data-fk="t${t[0]}">${icon(t[2])} ${t[1]}</button>`).join('')}</div>${body}`;
    },
    input: {
      q: UI.debounce((el, e, { state }) => { state.q = el.value; state.limit = 60; App.render(); }, 180),
      paste(el, e, { state }) { state.paste = el.value; }
    },
    change: {
      role(el, e, { state }) { state.role = el.value; el.blur(); App.render(); },
      async file(el, e, { state }) {
        const f = el.files[0];
        if (!f) return;
        try { loadTable(state, await Xlsx.read(f)); } catch (x) { UI.toast(x.message, 'error'); el.value = ''; }
      },
      async char(el) {
        const c = d().characters.find(x => x.char_id === el.value), on = el.checked;
        c.aktif = on ? 'Y' : 'N';
        el.blur();
        Store.changed(); App.render();
        try { await Store.action('setCharacterActive', { charId: c.char_id, aktif: on }); }
        catch (x) { c.aktif = on ? 'N' : 'Y'; Store.changed(); App.render(); UI.toast(x.message, 'error'); }
      }
    },
    on: {
      tab(el, e, { state }) { state.tab = el.dataset.v; App.render(); },
      more(el, e, { state }) { state.limit = (state.limit || 60) + 100; App.render(); },
      addUser() { userModal(); },
      editUser(el) { userModal(Store.idx().users[el.dataset.id]); },
      async reset(el) {
        const u = Store.idx().users[el.dataset.id];
        let pw = '';
        const ok = await UI.modal({
          title: 'Reset password?', ok: 'Reset Password', body: `<p>${esc(u.nama)} (${esc(u.email)}) will be signed out and receives a new temporary password.</p>`,
          async onOk() { pw = (await Store.action('resetPassword', { userId: u.user_id })).tempPassword; }
        });
        if (ok) showPassword('Password reset', [{ nama: u.nama, email: u.email, password: pw }]);
      },
      template() { Xlsx.download('user-import-template.xlsx', [{ name: 'Users', rows: TEMPLATE }]); },
      usePaste(el, e, { state }) { loadTable(state, Xlsx.parseCsv(state.paste || '')); },
      clear(el, e, { state }) { state.im = null; state.paste = ''; App.render(); },
      run(el, e, { state }) { runImport(state); },
      passwords(el, e, { state }) { showPassword('Imported accounts', state.im.result.created); },
      addGroup(el) { groupModal(el.dataset.v); },
      editGroup(el) { groupModal(el.dataset.v, el.dataset.id); },
      async delGroup(el) {
        const type = el.dataset.v, id = el.dataset.id;
        const ok = await UI.modal({
          title: `Delete ${type === 'class' ? 'class' : 'dormitory'}?`, ok: 'Delete', okClass: 'btn-danger', body: '<p>This is only possible when no student or material belongs to it.</p>',
          async onOk() {
            await Store.action('deleteGroup', { type, id });
            if (type === 'class') d().classes = d().classes.filter(x => x.class_id !== id); else d().dorms = d().dorms.filter(x => x.dorm_id !== id);
            Store.changed();
          }
        });
        if (ok) { UI.toast('Deleted.'); App.render(); }
      }
    },
    submit: {
      async unit(f) {
        const btn = f.querySelector('[type=submit]');
        const data = Object.fromEntries(new FormData(f));
        if (!data.schoolName.trim() || !data.programName.trim() || !data.address.trim() || !data.city.trim()) return UI.toast('School, program, address and city are required.', 'error');
        btn.disabled = true;
        try { const r = await Store.action('saveUnit', data); d().config = r.config; document.activeElement.blur(); Store.changed(); UI.toast('School unit saved.'); App.render(); }
        catch (x) { UI.toast(x.message, 'error'); btn.disabled = false; }
      }
    }
  });
})();

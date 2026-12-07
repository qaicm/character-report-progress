/* Router SPA, kerangka tampilan per peran, login, dan profil */
(function () {
  'use strict';
  const App = window.App = {};
  window.Pages = window.Pages || {};
  const { esc, icon } = UI;
  const $ = id => document.getElementById(id);
  const pages = [];
  let states = {};
  let current = null;
  let shellFor = '';
  let pending = false;
  let loginNotice = '';

  App.page = (name, roles, def) => pages.push({ name, roles, def });

  App.ROLE = {
    superadmin: 'Super Admin', wakasis: 'Vice Principal (Admin)', kaasrama: 'Head of Dormitory', kepsek: 'Principal',
    homeroom: 'Homeroom Teacher', pembina: 'Dorm Supervisor', siswa: 'Student'
  };
  App.LEADER = ['superadmin', 'wakasis', 'kaasrama', 'kepsek'];
  App.TEACHER = ['homeroom', 'pembina'];
  App.STAFF = App.LEADER.concat(App.TEACHER);
  App.ALL = App.STAFF.concat('siswa');

  const NAV = {
    siswa: [['home', 'Home', 'home'], ['progress', 'My Progress', 'bar-chart-2'], ['profile', 'Profile', 'user']],
    teacher: [['dashboard', 'Dashboard', 'layout-dashboard'], ['materials', 'Materials', 'book-open'], ['assessment', 'Assessment Setup', 'clipboard-check', ['superadmin', 'pembina']],
      ['observation', 'Observation', 'eye'], ['reflection', 'Reflection', 'pen-line'], ['recap', 'Recap & Comments', 'file-check-2'],
      ['scores', 'Progress & Recap', 'table-2'], ['analytics', 'Analytics', 'bar-chart-3'], ['followup', 'Follow-Up', 'heart-handshake'], ['print', 'Printable Report', 'printer'], ['profile', 'Profile', 'user']],
    leader: [['dashboard', 'Dashboard', 'layout-dashboard'], ['term-setup', 'Term Setup', 'calendar-range'], ['behaviors', 'Behaviors & Schedule', 'list-checks'],
      ['materials', 'Materials', 'book-open', ['wakasis', 'kaasrama']], ['assessment', 'Assessment Setup', 'clipboard-check', ['wakasis', 'kaasrama']],
      ['approval', 'Verification & Approval', 'badge-check'], ['print', 'Printable Report', 'printer'], ['scores', 'Progress & Recap', 'table-2'],
      ['analytics', 'Analytics', 'bar-chart-3'], ['followup', 'Follow-Up', 'heart-handshake'], ['users', 'Users & Master Data', 'users', ['superadmin', 'wakasis']],
      ['messaging', 'WhatsApp & Email', 'message-circle', ['superadmin', 'wakasis', 'kaasrama']], ['crm', 'CRM Contacts', 'contact'],
      ['migration', 'Data Migration', 'database', ['superadmin', 'wakasis']], ['settings', 'Settings & Security', 'shield', ['superadmin', 'wakasis']], ['profile', 'Profile', 'user']]
  };
  // Super Admin: semua menu pimpinan + menu mengajar untuk semua kelas & asrama ('-' = judul kelompok menu)
  const pick = (list, names) => names.map(n => list.find(x => x[0] === n));
  NAV.super = pick(NAV.leader, ['dashboard', 'term-setup', 'behaviors', 'approval'])
    .concat([['-', 'Teaching']], [['teaching', 'Class Follow-Up', 'bell']], pick(NAV.teacher, ['materials', 'assessment', 'observation', 'reflection', 'recap']),
      [['-', 'Reports']], pick(NAV.leader, ['print', 'scores', 'analytics', 'followup']),
      [['-', 'Administration']], pick(NAV.leader, ['users', 'messaging', 'crm', 'migration', 'settings', 'profile']));
  const BOTTOM = {
    super: ['dashboard', 'approval', 'observation', 'recap'],
    siswa: ['home', 'progress', 'profile'],
    teacher: ['dashboard', 'materials', 'observation', 'recap'],
    leader: ['dashboard', 'approval', 'analytics', 'followup']
  };
  const SHORT = { dashboard: 'Dashboard', approval: 'Approvals', analytics: 'Analytics', followup: 'Follow-Up', materials: 'Materials', observation: 'Observation', recap: 'Recap', home: 'Home', progress: 'My Progress', profile: 'Profile' };
  const PARENT = { learning: 'home', quiz: 'home', action: 'home' };

  const group = role => role === 'siswa' ? 'siswa' : App.LEADER.includes(role) ? 'leader' : 'teacher';
  const menu = role => role === 'superadmin' ? 'super' : group(role);
  const navFor = role => NAV[menu(role)].filter(n => !n[3] || n[3].includes(role));
  App.home = () => Store.data && Store.data.user.role === 'siswa' ? 'home' : 'dashboard';

  // ---------- Rute ----------
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [name, q] = h.split('?');
    return { name: name || '', params: Object.fromEntries(new URLSearchParams(q || '')), key: h };
  }
  App.href = (name, params) => '#/' + name + (params ? '?' + new URLSearchParams(params) : '');
  App.go = (name, params, replace) => {
    const h = App.href(name, params);
    if (replace) { history.replaceState(null, '', h); App.render(); }
    else if (location.hash === h) App.render();
    else location.hash = h;
  };
  App.state = key => states[key] || (states[key] = {});

  // ---------- Kerangka ----------
  function renderShell() {
    const d = Store.data, u = d.user, g = group(u.role);
    const portal = { siswa: 'ICM Student Portal', teacher: 'ICM Teacher Portal', leader: 'ICM Leadership Portal', super: 'ICM Super Admin' }[menu(u.role)];
    const brand = `<div class="px-lg py-lg flex items-center gap-sm border-b border-white/10">
      <div class="w-9 h-9 rounded bg-white/15 flex items-center justify-center">${icon('shield-check', 'w-5 h-5')}</div>
      <div><p class="text-label-lg leading-tight">Character Report</p><p class="text-caption text-white/70">${portal}</p></div></div>`;
    const links = navFor(u.role).map(n => n[0] === '-' ? `<p class="px-lg pt-md pb-xs text-caption uppercase tracking-wide text-white/60">${n[1]}</p>`
      : `<a class="nav-link shrink-0" href="#/${n[0]}" data-nav="${n[0]}">${icon(n[2])}<span>${n[1]}</span></a>`).join('');
    const foot = `<div class="p-md border-t border-white/10 flex items-center gap-sm">
      <div class="w-9 h-9 rounded-full bg-leadership text-on-leadership text-label-md flex items-center justify-center shrink-0">${esc(UI.initials(u.nama))}</div>
      <div class="min-w-0 flex-1"><p class="text-label-md truncate">${esc(u.nama)}</p><p class="text-caption text-white/70 truncate">${esc(App.ROLE[u.role])}</p></div>
      <button type="button" class="btn-icon !text-white hover:!bg-white/10" data-act="logout" aria-label="Log out">${icon('log-out')}</button></div>`;
    const side = `<div class="flex flex-col h-full">${brand}<nav aria-label="Main navigation" class="py-md flex flex-col gap-xs flex-1 overflow-y-auto">${links}</nav>${foot}</div>`;
    const bottomItems = BOTTOM[menu(u.role)].map(name => {
      const n = NAV[menu(u.role)].find(x => x[0] === name);
      return `<a class="bnav" href="#/${name}" data-nav="${name}">${icon(n[2], 'w-5 h-5')}<span>${SHORT[name] || n[1]}</span></a>`;
    }).join('') + (g === 'siswa' ? '' : `<button type="button" class="bnav" data-act="menu">${icon('menu', 'w-5 h-5')}<span>Menu</span></button>`);

    $('app').innerHTML = `
      <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:z-[60] focus:top-2 focus:left-2 btn-primary" data-act="skip">Skip to content</a>
      <aside class="hidden lg:block fixed inset-y-0 left-0 w-64 bg-primary text-on-primary z-30">${side}</aside>
      <div id="drawer" class="hidden fixed inset-0 z-40 lg:hidden"><div class="absolute inset-0 bg-on-surface/50" data-act="menuClose"></div>
        <aside class="relative w-72 max-w-[85vw] h-full bg-primary text-on-primary shadow-lg">${side}</aside></div>
      <div class="lg:pl-64 min-h-screen">
        <div class="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-outline">
          <div class="flex items-center gap-sm px-sm sm:px-md lg:px-xl h-14">
            ${g === 'siswa' ? `<span class="lg:hidden w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center">${icon('shield-check', 'w-5 h-5')}</span>`
        : `<button type="button" class="btn-icon lg:hidden" data-act="menu" aria-label="Open menu">${icon('menu', 'w-5 h-5')}</button>`}
            <label class="flex items-center gap-xs min-w-0"><span class="sr-only">Term</span>
              <select id="term-select" class="input !min-h-[40px] !py-xs max-w-[236px] sm:max-w-xs" data-change="term"></select></label>
            <div class="flex-1"></div>
            <span id="sync" class="text-caption" role="status" aria-live="polite"></span>
            <button type="button" class="btn-icon !text-primary" data-act="install" data-pwa aria-label="Install app" title="Install app" ${PWA.available() ? '' : 'hidden'}>${icon('smartphone', 'w-5 h-5')}</button>
            <button type="button" class="btn-icon" data-act="reload" aria-label="Refresh data">${icon('refresh-cw')}</button>
          </div>
        </div>
        <main id="main" tabindex="-1" class="px-md py-md lg:px-xl lg:py-lg pb-28 lg:pb-xl max-w-[1280px] mx-auto focus:outline-none"></main>
      </div>
      <nav aria-label="Quick navigation" class="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-surface border-t border-outline flex px-xs pb-[env(safe-area-inset-bottom)] min-h-[64px]">${bottomItems}</nav>`;
    shellFor = u.user_id + '|' + u.role + '|' + u.nama;
  }

  function updateChrome(route) {
    const d = Store.data;
    const sel = $('term-select');
    if (sel && document.activeElement !== sel) {
      const opts = d.terms.slice().reverse().map(t => `<option value="${esc(t.term_id)}">Term ${esc(t.term)} · ${esc(t.tahun_ajaran)}${t.status === 'Active' ? '' : ' (' + esc(t.status) + ')'}</option>`).join('') || '<option value="">No term yet</option>';
      if (sel.innerHTML !== opts) sel.innerHTML = opts;
      sel.value = Store.loadingTerm || d.termId;
    }
    const active = PARENT[route] || route;
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    updateSync();
  }

  function updateSync() {
    const el = $('sync');
    if (!el) return;
    const s = Store.syncState, n = Store.outbox.length;
    el.innerHTML = s === 'saving' ? `<span class="inline-flex items-center gap-xs text-on-surface-variant">${icon('loader-2', 'w-4 h-4 spin')}<span class="hidden sm:inline">Saving…</span></span>`
      : s === 'pending' || !navigator.onLine ? `<button type="button" class="badge bg-warning-container text-on-warning-container min-h-[32px]" data-act="syncNow">${icon('cloud-off', 'w-3.5 h-3.5')}${navigator.onLine ? 'Waiting to sync' : 'Offline'}${n ? ' (' + n + ')' : ''}</button>`
        : `<span class="inline-flex items-center gap-xs text-on-surface-variant">${icon('cloud', 'w-4 h-4')}<span class="hidden sm:inline">Saved</span></span>`;
  }

  // ---------- Render ----------
  App.render = () => {
    pending = false;
    const route = parse();
    if (!Store.session) return renderLogin();
    if (!Store.data) {
      $('app').innerHTML = `<div class="max-w-5xl mx-auto p-lg">${UI.skeletonPage()}</div>`;
      shellFor = '';
      return;
    }
    const u = Store.data.user;
    if (shellFor !== u.user_id + '|' + u.role + '|' + u.nama) renderShell();
    let name = route.name;
    let page = pages.find(p => p.name === name && p.roles.includes(u.role));
    if (!page || name === 'login') {
      name = App.home();
      history.replaceState(null, '', '#/' + name);
      route.name = name; route.params = {}; route.key = name;
      page = pages.find(p => p.name === name && p.roles.includes(u.role));
    }
    const main = $('main');
    const changed = !current || current.route.key !== route.key;
    const a = document.activeElement;
    const keep = !changed && a && main.contains(a) && a.dataset.fk ? { fk: a.dataset.fk, s: a.selectionStart, e: a.selectionEnd } : null;
    const ctx = { route, params: route.params, state: App.state(route.name) };
    current = { page, route, ctx };
    let html;
    try {
      html = Store.loadingTerm ? UI.skeletonPage()
        : (u.must_change && name !== 'profile' ? `<a href="#/profile" class="block mb-md">${UI.banner('<strong>Please change your temporary password.</strong> Tap here to open your profile.', 'warning', 'key-round')}</a>` : '') + page.def.render(ctx);
    } catch (e) {
      console.error(e);
      html = UI.empty('This page could not be displayed', 'Press refresh to reload the latest data.', 'alert-triangle', '<button type="button" class="btn-primary" data-act="reload">Refresh</button>');
    }
    main.innerHTML = `<div class="${changed ? 'page-enter ' : ''}flex flex-col gap-lg">${html}</div>`;
    updateChrome(name);
    if (changed) {
      closeMenu();
      window.scrollTo(0, 0);
      const h = main.querySelector('h1');
      document.title = (h ? h.textContent.trim() + ' · ' : '') + 'Character Report';
    }
    if (keep) {
      const el = main.querySelector(`[data-fk="${CSS.escape(keep.fk)}"]`);
      if (el) { el.focus({ preventScroll: true }); try { if (keep.s !== null) el.setSelectionRange(keep.s, keep.e); } catch (e) { /* tipe input tanpa seleksi */ } }
    }
    if (page.def.mounted) page.def.mounted(main, ctx);
  };

  const typing = () => {
    const a = document.activeElement;
    return a && a.closest && a.closest('#main') && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'file'].includes(a.type)) || a.tagName === 'SELECT');
  };
  /** Render ulang akibat data berubah: tunda bila pengguna sedang mengetik. */
  App.dataChanged = () => {
    if (!Store.session) return;
    if (UI.modalOpen() || typing()) { pending = true; return; }
    App.render();
  };
  document.addEventListener('focusout', () => setTimeout(() => { if (pending && !typing() && !UI.modalOpen()) App.render(); }, 120));

  // ---------- Data khusus halaman ----------
  /** Tampilkan salinan terakhir seketika, segarkan dari server di belakang layar. */
  App.remote = (route, key, action, params, ttl = 30000) => {
    const state = App.state(route);
    const slot = state[key] || (state[key] = { remote: true, data: null, error: '', at: 0, sig: '', busy: false });
    const sig = JSON.stringify(params || {});
    if (!slot.busy && (slot.sig !== sig || Date.now() - slot.at > ttl)) {
      slot.busy = true;
      slot.sig = sig;
      API.call(action, params || {}).then(r => { slot.data = r; slot.error = ''; }, e => { slot.error = e.message; })
        .then(() => { slot.at = Date.now(); slot.busy = false; if (states[route] === state) App.update(route); });
    }
    return slot;
  };
  /** Penampung saat data halaman belum ada: kerangka, atau pesan gagal dengan tombol coba lagi. */
  App.waiting = slot => slot.data ? '' : slot.error
    ? UI.empty('Cannot load this data', slot.error, 'cloud-off', '<button type="button" class="btn-primary" data-act="retryRemote">Try again</button>')
    : `<div class="flex flex-col gap-md" aria-busy="true" aria-label="Loading"><div class="skeleton h-24"></div><div class="skeleton h-64"></div></div>`;
  /** Render ulang halaman bila masih dibuka (fokus & posisi kursor dipertahankan). */
  App.update = route => {
    if (!Store.session || !current || current.route.name !== route) return;
    if (UI.modalOpen()) { pending = true; return; }
    App.render();
  };
  App.route = () => current ? current.route.name : '';

  // ---------- Delegasi peristiwa ----------
  const globalActions = {
    logout: () => App.logout(),
    menu: () => { const d = $('drawer'); d.classList.remove('hidden'); const a = d.querySelector('a'); if (a) a.focus(); },
    menuClose: () => closeMenu(),
    reload: async (el) => {
      el.disabled = true;
      const i = el.querySelector('svg');
      if (i) i.classList.add('spin');
      try {
        Store.trendCache = {};
        await Store.flush();
        const state = current && App.state(current.route.name);
        if (state) Object.values(state).forEach(v => { if (v && v.remote) v.at = 0; });
        await Store.refresh(undefined, { full: true, fresh: true });
        UI.toast('Data is up to date.');
        App.render();
      }
      catch (e) { UI.toast(e.message, 'error'); }
      el.disabled = false;
      if (i) i.classList.remove('spin');
    },
    syncNow: () => Store.flush(),
    install: () => PWA.install(),
    retryRemote: () => { const state = current && App.state(current.route.name); if (state) Object.values(state).forEach(v => { if (v && v.remote) v.at = 0; }); App.render(); },
    logoutAll: async () => {
      const ok = await UI.modal({
        title: 'Sign out on all devices?', ok: 'Sign Out Other Devices',
        body: '<p>Every other phone and computer using this account is signed out. You stay signed in here.</p>',
        async onOk() { const r = await Store.action('logoutAll', {}); Store.setToken(r.token); }
      });
      if (ok) UI.toast('Other devices have been signed out.');
    },
    skip: (el, e) => { e.preventDefault(); $('main').focus(); },
    back: () => App.go(App.home())
  };
  function closeMenu() { const d = $('drawer'); if (d) d.classList.add('hidden'); }

  function dispatch(kind, attr, e) {
    const el = e.target.closest && e.target.closest(`[${attr}]`);
    if (!el || el.closest('#modal') || el.disabled) return;
    const name = el.getAttribute(attr);
    const handlers = current && current.page.def[kind];
    if (handlers && handlers[name] && Store.session) handlers[name](el, e, current.ctx);
    else if (kind === 'on' && globalActions[name]) globalActions[name](el, e);
  }
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('#drawer a')) closeMenu();
    // Tombol pasang aplikasi juga ada di halaman login (belum ada sesi)
    if (!Store.session && e.target.closest && e.target.closest('[data-act="install"]')) return PWA.install();
    dispatch('on', 'data-act', e);
  });
  document.addEventListener('input', e => dispatch('input', 'data-input', e));
  document.addEventListener('change', e => {
    if (e.target.id === 'term-select') {
      e.target.blur();
      states = {};
      Store.switchTerm(e.target.value).catch(x => UI.toast(x.message, 'error'));
      return;
    }
    dispatch('change', 'data-change', e);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-submit]');
    if (!f) return;
    e.preventDefault();
    const handlers = current ? current.page.def.submit : null;
    if (f.dataset.submit === 'login') return doLogin(f);
    if (handlers && handlers[f.dataset.submit]) handlers[f.dataset.submit](f, e, current.ctx);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  // ---------- Login ----------
  function renderLogin() {
    shellFor = ''; current = null;
    const ok = API.configured();
    $('app').innerHTML = `<main class="min-h-screen flex flex-col items-center justify-center p-md">
      <div class="w-full max-w-[380px] card shadow-md overflow-hidden page-enter">
        <div class="grid grid-cols-5 h-1.5" aria-hidden="true"><div class="bg-faithful"></div><div class="bg-adab-akhlaq"></div><div class="bg-independence"></div><div class="bg-intelligence"></div><div class="bg-leadership"></div></div>
        <div class="p-lg flex flex-col gap-lg">
          <header class="flex flex-col items-center text-center gap-sm">
            <div class="w-14 h-14 rounded-md bg-primary-container text-primary flex items-center justify-center border border-outline">${icon('shield-check', 'w-8 h-8')}</div>
            <h1 class="text-headline-md">Character Report Progress</h1>
            <p class="page-sub">${esc(window.APP_CONFIG.SCHOOL)}</p>
          </header>
          ${loginNotice ? UI.banner(esc(loginNotice), 'info', 'info') : ''}
          ${ok ? '' : UI.banner('<strong>Backend not configured.</strong> Put your Apps Script <code>/exec</code> URL in <code>js/config.js</code>.', 'warning')}
          <form data-submit="login" class="flex flex-col gap-md" novalidate>
            <div><label class="label" for="email">Email Address</label>
              <input class="input" id="email" name="email" type="email" inputmode="email" autocomplete="username" placeholder="name@domain.com" aria-describedby="email-err">
              <p class="err hidden" id="email-err" role="alert">${icon('alert-circle', 'w-3.5 h-3.5')}<span>Please enter a valid email address</span></p></div>
            <div><label class="label" for="password">Password</label>
              <div class="relative"><input class="input pr-12" id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" aria-describedby="pw-err">
                <button type="button" class="btn-icon absolute right-0 top-0" data-act="togglePw" aria-label="Show password">${icon('eye')}</button></div>
              <p class="err hidden" id="pw-err" role="alert">${icon('alert-circle', 'w-3.5 h-3.5')}<span>Password is required to sign in</span></p></div>
            <p class="err hidden" id="login-err" role="alert"></p>
            <button type="submit" class="btn-primary w-full" ${ok ? '' : 'disabled'}>Sign In ${icon('arrow-right')}</button>
          </form>
          <button type="button" class="btn-secondary w-full" data-act="install" data-pwa ${PWA.available() ? '' : 'hidden'}>${icon('smartphone')} Install App</button>
          <footer class="pt-md border-t border-outline text-center"><p class="text-caption text-on-surface-variant">Forgot your password? Ask the school admin (Vice Principal) to reset it.</p></footer>
        </div>
      </div></main>`;
    document.title = 'Sign In · Character Report';
    API.warmup();
  }
  globalActions.togglePw = (el) => {
    const i = $('password');
    const show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    el.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    el.innerHTML = icon(show ? 'eye-off' : 'eye');
  };

  async function doLogin(f) {
    const email = f.email.value.trim(), password = f.password.value;
    const bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    $('email-err').classList.toggle('hidden', !bad);
    $('pw-err').classList.toggle('hidden', !!password);
    f.email.classList.toggle('input-error', bad);
    f.password.classList.toggle('input-error', !password);
    if (bad || !password) return (bad ? f.email : f.password).focus();
    const btn = f.querySelector('[type=submit]'), err = $('login-err');
    err.classList.add('hidden');
    btn.disabled = true;
    btn.innerHTML = `${icon('loader-2', 'w-4 h-4 spin')} Signing in…`;
    try {
      const res = await API.call('login', { email, password }, { token: '-' });
      loginNotice = '';
      states = {};
      history.replaceState(null, '', '#/' + (res.boot.user.must_change ? 'profile' : res.boot.user.role === 'siswa' ? 'home' : 'dashboard'));
      Store.startSession(res);
      App.render();
    } catch (e) {
      err.innerHTML = `${icon('alert-circle', 'w-3.5 h-3.5')}<span>${esc(e.message)}</span>`;
      err.classList.remove('hidden');
      btn.disabled = false;
      btn.innerHTML = `Sign In ${icon('arrow-right')}`;
    }
  }

  App.logout = async () => {
    if (Store.outbox.length) {
      const ok = await UI.confirm('Unsynced changes', `${Store.outbox.length} change(s) have not reached the server and will be lost if you log out now.`, 'Log out anyway');
      if (!ok) return;
    }
    UI.closeModal(false);
    Store.clear(false);
    states = {};
    history.replaceState(null, '', location.pathname);
    renderLogin();
  };
  App.sessionExpired = () => {
    if (!Store.session) return;
    UI.closeModal(false);
    Store.clear(true);
    states = {};
    loginNotice = 'Your session has ended. Please sign in again.';
    renderLogin();
  };

  // ---------- Profil ----------
  App.page('profile', App.ALL, {
    render() {
      const d = Store.data, u = d.user;
      const s = u.role === 'siswa' ? d.students[0] : null;
      const c = s && Store.idx().classes[s.class_id], a = s && Store.idx().dorms[s.dorm_id];
      const rows = [['Name', u.nama], ['Email', u.email], ['Role', App.ROLE[u.role]]].concat(s ? [['Student ID', s.student_id], ['Class', c ? c.grade + c.nama_kelas : '–'], ['Dormitory', a ? a.nama_asrama : '–']] : []);
      return `${UI.header('Profile', d.config.schoolName)}
        <div class="grid lg:grid-cols-2 gap-lg items-start">
          <section class="card-p flex flex-col gap-sm">
            <div class="flex items-center gap-md"><div class="w-14 h-14 rounded-full bg-primary text-on-primary text-title-md flex items-center justify-center">${esc(UI.initials(u.nama))}</div><h2 class="text-title-md">Account</h2></div>
            <dl class="divide-y divide-outline">${rows.map(r => `<div class="py-sm flex justify-between gap-md"><dt class="text-on-surface-variant">${r[0]}</dt><dd class="font-semibold text-right break-all">${esc(r[1])}</dd></div>`).join('')}</dl>
            <button type="button" class="btn-secondary" data-act="install" data-pwa ${PWA.available() ? '' : 'hidden'}>${icon('smartphone')} Install App on This Device</button>
            <button type="button" class="btn-secondary" data-act="logoutAll">${icon('shield')} Sign Out on All Devices</button>
            <button type="button" class="btn-danger" data-act="logout">${icon('log-out')} Log Out</button>
            <p class="help text-center">${PWA.installed() ? 'Installed app · ' : ''}Version ${esc(d.config.version)}${d.config.helpEmail ? ' · Help: ' + esc(d.config.helpEmail) : ''}</p>
          </section>
          <form class="card-p flex flex-col gap-md" data-submit="password" autocomplete="off">
            <h2 class="text-title-md">Change Password</h2>
            <input type="text" name="username" value="${esc(u.email)}" autocomplete="username" class="hidden" aria-hidden="true" tabindex="-1">
            ${UI.field('Current password', 'oldPassword', '', 'type="password" autocomplete="current-password" required data-fk="oldPassword"')}
            ${UI.field('New password', 'newPassword', '', 'type="password" autocomplete="new-password" required minlength="8" data-fk="newPassword"', 'At least 8 characters.')}
            ${UI.field('Repeat new password', 'repeat', '', 'type="password" autocomplete="new-password" required data-fk="repeat"')}
            <p class="err hidden" data-err role="alert"></p>
            <button type="submit" class="btn-primary">${icon('key-round')} Update Password</button>
          </form>
        </div>`;
    },
    submit: {
      async password(f) {
        const err = f.querySelector('[data-err]'), btn = f.querySelector('[type=submit]');
        const fail = m => { err.textContent = m; err.classList.remove('hidden'); };
        err.classList.add('hidden');
        if (f.newPassword.value.length < 8) return fail('New password must be at least 8 characters.');
        if (f.newPassword.value !== f.repeat.value) return fail('The new passwords do not match.');
        btn.disabled = true;
        try {
          const r = await Store.action('changePassword', { oldPassword: f.oldPassword.value, newPassword: f.newPassword.value });
          Store.setToken(r.token);
          Store.data.user.must_change = false;
          f.reset();
          document.activeElement.blur();
          Store.changed();
          UI.toast('Password updated.');
        } catch (e) { fail(e.message); }
        btn.disabled = false;
      }
    }
  });

  // ---------- Mulai ----------
  App.start = () => {
    Store.on('change', App.dataChanged);
    Store.on('sync', updateSync);
    window.addEventListener('offline', updateSync);
    window.addEventListener('online', updateSync);
    window.addEventListener('hashchange', () => { UI.closeModal(false); App.render(); });
    const resume = () => {
      if (!Store.load()) { if (Store.session) Store.clear(true); App.render(); return; }
      App.render(); // seketika dari cache
      Store.refresh().then(() => Store.flush()).catch(e => {
        if (e.code === 'AUTH') return;
        if (!Store.data) { $('app').innerHTML = `<div class="max-w-lg mx-auto p-lg">${UI.empty('Cannot load data', e.message, 'cloud-off', '<button type="button" class="btn-primary" onclick="location.reload()">Try again</button>')}</div>`; }
        else UI.toast('Showing saved data. ' + e.message, 'info');
      });
    };
    resume();
    // Penyegaran adaptif: tidak ada saat layar tersembunyi, jarang saat ditinggal diam
    let touched = Date.now(), tried = Date.now();
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { touched = Date.now(); }, { passive: true }));
    const refreshOlderThan = age => {
      if (document.hidden || !Store.session || !Store.data || Store.loadingTerm || UI.modalOpen()) return;
      if (Date.now() - Math.max(Store.syncedAt, tried) < age) return;
      tried = Date.now();
      Store.refresh().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => refreshOlderThan(60000));
    setInterval(() => refreshOlderThan(Date.now() - touched > 120000 ? 600000 : 180000), 30000);
    PWA.register();
  };
})();

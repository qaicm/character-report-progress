/* Komponen antarmuka bersama */
(function () {
  'use strict';
  const UI = window.UI = {};

  const esc = v => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  UI.esc = esc;

  UI.icon = (name, cls = 'w-4 h-4') =>
    `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.ICONS || {})[name] || ''}</svg>`;

  // Kelas ditulis utuh agar ikut dikompilasi Tailwind
  UI.VALUES = ['Faithful', 'Adab-Akhlaq', 'Independence', 'Intelligence', 'Leadership'];
  UI.VALUE = {
    'Faithful': { icon: 'heart-handshake', hex: '#26428B', chip: 'bg-faithful-container text-on-faithful-container', solid: 'bg-faithful text-on-faithful', bar: 'bg-faithful', edge: 'border-l-faithful', top: 'border-t-faithful', group: 'Spiritual' },
    'Adab-Akhlaq': { icon: 'sparkles', hex: '#1B8397', chip: 'bg-adab-container text-on-adab-container', solid: 'bg-adab-akhlaq text-on-adab-akhlaq', bar: 'bg-adab-akhlaq', edge: 'border-l-adab-akhlaq', top: 'border-t-adab-akhlaq', group: 'Spiritual' },
    'Independence': { icon: 'compass', hex: '#562C73', chip: 'bg-independence-container text-on-independence-container', solid: 'bg-independence text-on-independence', bar: 'bg-independence', edge: 'border-l-independence', top: 'border-t-independence', group: 'Social' },
    'Intelligence': { icon: 'lightbulb', hex: '#992237', chip: 'bg-intelligence-container text-on-intelligence-container', solid: 'bg-intelligence text-on-intelligence', bar: 'bg-intelligence', edge: 'border-l-intelligence', top: 'border-t-intelligence', group: 'Social' },
    'Leadership': { icon: 'flag', hex: '#85BF43', chip: 'bg-leadership-container text-on-leadership-container', solid: 'bg-leadership text-on-leadership', bar: 'bg-leadership', edge: 'border-l-leadership', top: 'border-t-leadership', group: 'Social' }
  };
  UI.valueChip = (v, extra = '') => {
    const m = UI.VALUE[v] || UI.VALUE.Faithful;
    return `<span class="badge ${m.chip} ${extra}">${UI.icon(m.icon, 'w-3.5 h-3.5')}${esc(v)}</span>`;
  };

  UI.PRED = {
    E: { label: 'Excellent', cls: 'bg-excellent-bg text-excellent-text' },
    VG: { label: 'Very Good', cls: 'bg-very-good-bg text-very-good-text' },
    G: { label: 'Good', cls: 'bg-good-bg text-good-text' },
    NI: { label: 'Need Improvement', cls: 'bg-need-improvement-bg text-need-improvement-text' }
  };
  UI.pred = (code, short) => code ? `<span class="badge ${UI.PRED[code].cls}">${short ? code : UI.PRED[code].label}</span>` : '<span class="badge bg-surface-container text-on-surface-variant">Incomplete</span>';
  UI.score = n => n === null || n === undefined || n === '' ? '<span class="text-on-surface-variant" aria-label="not scored">–</span>' : esc(n);

  UI.STATUS = {
    None: 'bg-surface-container text-on-surface-variant', Draft: 'bg-surface-container text-on-surface-variant',
    Submitted: 'bg-warning-container text-on-warning-container', Verified: 'bg-very-good-bg text-very-good-text',
    Approved: 'bg-approved-bg text-approved-text', Published: 'bg-excellent-bg text-excellent-text',
    Returned: 'bg-need-improvement-bg text-need-improvement-text', Active: 'bg-excellent-bg text-excellent-text',
    Closed: 'bg-surface-container text-on-surface-variant', Open: 'bg-warning-container text-on-warning-container',
    'In Progress': 'bg-very-good-bg text-very-good-text', Done: 'bg-excellent-bg text-excellent-text'
  };
  UI.status = (s, label) => `<span class="badge ${UI.STATUS[s] || UI.STATUS.Draft}">${esc(label || s)}</span>`;

  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  UI.date = (iso, year) => {
    if (!iso) return '–';
    const p = String(iso).slice(0, 10).split('-');
    return `${BULAN[+p[1] - 1]} ${p[2]}${year ? ', ' + p[0] : ''}`;
  };
  UI.longDate = iso => {
    if (!iso) return '';
    const p = iso.split('-');
    const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return `${M[+p[1] - 1]} ${p[2]}, ${p[0]}`;
  };
  UI.initials = n => String(n || '?').replace(/\([^)]*\)/g, '').trim().replace(/^(Ust\.|Ibu|Bapak|Dr\.)\s*/i, '').split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  UI.pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  /** Nomor HP Indonesia: seragamkan ke 08…; '' bila kosong. */
  UI.phone = v => {
    let s = String(v === undefined || v === null ? '' : v).trim().replace(/[\s\-().]/g, '').replace(/^\+/, '');
    if (s.startsWith('62')) s = '0' + s.slice(2); else if (s.startsWith('8')) s = '0' + s;
    return s;
  };
  UI.phoneOk = v => !String(v || '').trim() || /^08\d{8,12}$/.test(UI.phone(v));

  UI.bar = (pct, cls = 'bg-success', label = 'Progress') =>
    `<div class="h-2.5 bg-surface-container rounded-full overflow-hidden" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="h-full ${cls} rounded-full transition-all" style="width:${pct}%"></div></div>`;

  UI.empty = (title, text, icon = 'info', action = '') =>
    `<div class="card p-xl flex flex-col items-center text-center gap-sm">
      <div class="w-12 h-12 rounded-full bg-primary-container text-primary flex items-center justify-center">${UI.icon(icon, 'w-6 h-6')}</div>
      <h2 class="text-title-md">${esc(title)}</h2><p class="page-sub max-w-md">${esc(text)}</p>${action}</div>`;

  UI.banner = (text, tone = 'warning', icon = 'alert-triangle') => {
    const t = { warning: 'bg-warning-container text-on-warning-container', info: 'bg-info-container text-on-info-container', error: 'bg-error-container text-on-error-container', success: 'bg-success-container text-on-success-container' }[tone];
    return `<div class="${t} rounded-md p-md flex items-start gap-sm text-body-md" role="status">${UI.icon(icon, 'w-5 h-5')}<div class="min-w-0">${text}</div></div>`;
  };

  UI.skeletonPage = () => `<div class="flex flex-col gap-md" aria-busy="true" aria-label="Loading"><div class="skeleton h-9 w-2/3 max-w-sm"></div><div class="grid grid-cols-2 lg:grid-cols-4 gap-md">${'<div class="skeleton h-24"></div>'.repeat(4)}</div><div class="skeleton h-64"></div></div>`;

  UI.header = (title, sub, right = '') =>
    `<header class="flex flex-wrap items-end justify-between gap-md"><div class="min-w-0"><h1 class="page-title">${esc(title)}</h1>${sub ? `<p class="page-sub">${esc(sub)}</p>` : ''}</div>${right ? `<div class="flex flex-wrap items-center gap-sm">${right}</div>` : ''}</header>`;

  UI.select = (name, options, value, label, attrs = '') =>
    `<label class="block min-w-0">${label ? `<span class="label">${esc(label)}</span>` : ''}<select class="input" name="${name}" data-fk="${name}" ${attrs} ${label ? '' : `aria-label="${esc(name)}"`}>${options.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(value) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;

  UI.field = (label, name, value = '', attrs = '', help = '') =>
    `<label class="block"><span class="label">${esc(label)}</span><input class="input" name="${name}" value="${esc(value)}" ${attrs}>${help ? `<span class="help block">${esc(help)}</span>` : ''}</label>`;

  // ---------- Toast ----------
  UI.toast = (message, type = 'success') => {
    const root = document.getElementById('toasts');
    const el = document.createElement('div');
    const tone = { success: ['bg-on-surface text-white', 'check-circle-2'], error: ['bg-on-error-container text-white', 'alert-circle'], info: ['bg-primary text-white', 'info'] }[type] || ['bg-on-surface text-white', 'info'];
    el.className = `${tone[0]} rounded-md shadow-lg px-md py-sm flex items-center gap-sm text-body-md pointer-events-auto page-enter max-w-md`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `${UI.icon(tone[1])}<span>${esc(message)}</span>`;
    root.appendChild(el);
    while (root.children.length > 3) root.firstChild.remove();
    setTimeout(() => el.remove(), type === 'error' ? 7000 : 3200);
  };

  // ---------- Modal ----------
  let modalState = null;
  UI.modalOpen = () => !!modalState;
  UI.closeModal = (result) => {
    if (!modalState) return;
    const m = modalState;
    modalState = null;
    const root = document.getElementById('modal');
    root.innerHTML = '';
    document.body.style.overflow = '';
    if (m.opener && document.contains(m.opener)) m.opener.focus();
    m.resolve(result);
    if (m.onClose) m.onClose();
  };
  /**
   * opts: {title, body, ok, okClass, cancel, wide, onOk(formData, rootEl) -> false untuk tetap terbuka, handlers, onClose}
   */
  UI.modal = (opts) => {
    if (modalState) UI.closeModal(false);
    return new Promise(resolve => {
      const root = document.getElementById('modal');
      modalState = { resolve, opts, opener: document.activeElement, onClose: opts.onClose };
      document.body.style.overflow = 'hidden';
      root.innerHTML = `<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-md">
        <div class="absolute inset-0 bg-on-surface/50" data-modal-close></div>
        <form class="relative card w-full ${opts.wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'} max-h-[92vh] flex flex-col rounded-b-none sm:rounded-md page-enter" role="dialog" aria-modal="true" aria-labelledby="modal-title" novalidate>
          <div class="flex items-center justify-between gap-sm px-lg pt-md pb-sm border-b border-outline">
            <h2 id="modal-title" class="text-title-md">${esc(opts.title)}</h2>
            <button type="button" class="btn-icon -mr-sm" data-modal-close aria-label="Close">${UI.icon('x', 'w-5 h-5')}</button>
          </div>
          <div class="px-lg py-md overflow-y-auto flex flex-col gap-md" data-modal-body>${opts.body}</div>
          <p class="err px-lg hidden" role="alert" data-modal-error></p>
          <div class="flex justify-end gap-sm px-lg py-md border-t border-outline">
            ${opts.cancel === false ? '' : `<button type="button" class="btn-secondary" data-modal-close>${esc(opts.cancel || 'Cancel')}</button>`}
            ${opts.ok === false ? '' : `<button type="submit" class="${opts.okClass || 'btn-primary'}">${esc(opts.ok || 'OK')}</button>`}
          </div>
        </form></div>`;
      const form = root.querySelector('form');
      root.querySelectorAll('[data-modal-close]').forEach(b => b.addEventListener('click', () => UI.closeModal(false)));
      form.addEventListener('submit', async e => {
        e.preventDefault();
        if (!opts.onOk) return UI.closeModal(true);
        const btn = form.querySelector('[type=submit]');
        const err = form.querySelector('[data-modal-error]');
        err.classList.add('hidden');
        btn.disabled = true;
        const label = btn.innerHTML;
        btn.innerHTML = `${UI.icon('loader-2', 'w-4 h-4 spin')} Saving…`;
        try {
          const r = await opts.onOk(Object.fromEntries(new FormData(form)), form);
          if (r !== false) return UI.closeModal(true);
        } catch (x) {
          err.textContent = x.message || String(x);
          err.classList.remove('hidden');
        }
        btn.disabled = false;
        btn.innerHTML = label;
      });
      if (opts.mounted) opts.mounted(form);
      const first = form.querySelector('[data-modal-body] input,[data-modal-body] select,[data-modal-body] textarea') || form.querySelector('[type=submit]');
      if (first) first.focus();
    });
  };
  UI.confirm = (title, text, ok = 'Confirm', okClass) => UI.modal({ title, body: `<p class="text-body-md">${esc(text)}</p>`, ok, okClass });
  UI.modalError = (msg) => { throw new Error(msg); };

  document.addEventListener('keydown', e => {
    if (!modalState) return;
    if (e.key === 'Escape') UI.closeModal(false);
    if (e.key === 'Tab') { // fokus tetap di dalam dialog
      const f = [...document.querySelectorAll('#modal form button:not([disabled]),#modal form input:not([disabled]),#modal form select,#modal form textarea,#modal form a[href]')];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  // ---------- Berkas ----------
  UI.saveBlob = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  UI.base64Blob = (b64, mime) => {
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: mime });
  };
  UI.fileBase64 = file => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
  UI.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  UI.uid = (prefix) => {
    const a = new Uint8Array(9);
    crypto.getRandomValues(a);
    return `${prefix}-${[...a].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 14)}`;
  };
})();

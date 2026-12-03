/* PWA: tombol "Install App", petunjuk iPhone, dan pemberitahuan versi baru */
(function () {
  'use strict';
  const PWA = window.PWA = {};
  let prompt = null;
  const media = q => !!(window.matchMedia && window.matchMedia(q).matches);
  PWA.installed = () => media('(display-mode: standalone)') || window.navigator.standalone === true;
  PWA.isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /** Tombol ditampilkan bila browser menawarkan pemasangan, atau di iOS (pemasangan manual). */
  PWA.available = () => !PWA.installed() && (!!prompt || PWA.isIOS());

  function paint() {
    document.querySelectorAll('[data-pwa]').forEach(el => { el.hidden = !PWA.available(); });
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; paint(); });
  window.addEventListener('appinstalled', () => { prompt = null; paint(); if (window.UI) UI.toast('App installed. Open it from your home screen.'); });

  PWA.install = async () => {
    if (prompt) {
      const p = prompt;
      p.prompt();
      const choice = await p.userChoice;
      if (choice && choice.outcome === 'accepted') prompt = null;
      paint();
      return;
    }
    if (PWA.isIOS()) {
      UI.modal({
        title: 'Install on iPhone or iPad', cancel: false, ok: 'Got it',
        body: `<ol class="list-decimal pl-lg flex flex-col gap-sm">
          <li>Open this page in <strong>Safari</strong>.</li>
          <li>Tap the <strong>Share</strong> button ${UI.icon('share', 'w-4 h-4 inline')}.</li>
          <li>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li></ol>`
      });
      return;
    }
    UI.toast('Use the browser menu, then "Install app" or "Add to Home screen".', 'info');
  };

  /** Daftarkan service worker; beri tahu bila versi baru sudah siap. */
  PWA.register = () => {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    const upgrading = !!navigator.serviceWorker.controller;
    let told = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!upgrading || told) return;
      told = true;
      const bar = document.createElement('div');
      bar.id = 'update-bar';
      bar.setAttribute('role', 'status');
      bar.className = 'fixed z-[65] inset-x-md bottom-20 lg:bottom-6 lg:left-auto lg:right-6 lg:max-w-sm card shadow-lg p-md flex items-center gap-md';
      bar.innerHTML = `<p class="flex-1 text-body-md">A new version of the app is ready.</p><button type="button" class="btn-primary">${UI.icon('refresh-cw')} Reload</button>`;
      bar.querySelector('button').addEventListener('click', () => location.reload());
      document.body.appendChild(bar);
    });
    navigator.serviceWorker.register('sw.js').then(reg => {
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - checked > 3600000) { checked = Date.now(); reg.update().catch(() => {}); }
      });
    }).catch(() => {});
  };
})();

/* Rapor A4 resmi: pratinjau, cetak, unduh PDF, dan ekspor Excel */
(function () {
  'use strict';
  const R = window.Report = {};
  const { esc } = UI;

  const title = p => String(p || '').replace(/\s*program$/i, '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

  R.paper = (rep) => {
    const d = Store.data, ix = Store.idx(), cfg = d.config;
    const s = ix.students[rep.student_id] || {}, term = ix.terms[rep.term_id] || {};
    const k = ix.classes[s.class_id] || {};
    const name = id => (ix.users[id] || {}).nama || '';
    const draft = rep.status !== 'Published' && rep.status !== 'Approved';
    const idRow = (a, b, c, e) => `<tr><td style="width:28mm">${a}</td><td style="width:3mm">:</td><td>${esc(b)}</td><td style="width:28mm">${c}</td><td style="width:3mm">:</td><td style="width:26mm">${esc(e)}</td></tr>`;
    const comment = (h, t) => `<table class="komentar"><thead><tr><th>${h}</th></tr></thead><tbody><tr><td>${esc(t) || '-'}</td></tr></tbody></table>`;
    return `<div class="paper">
      <div class="kop">CHARACTER REPORT<br>${esc(String(cfg.schoolName).toUpperCase())}<br>${esc(String(cfg.programName).toUpperCase())}</div>
      <div class="alamat">${esc(cfg.address)}</div>
      ${draft ? '<div class="draf">DRAFT — NOT YET APPROVED</div>' : ''}
      <h2>Character Report</h2>
      <table class="identitas"><tbody>
        ${idRow('Student’s Name', String(s.nama || '').toUpperCase(), 'Academic Year', term.tahun_ajaran || '')}
        ${idRow('Student’s ID', s.student_id || '', 'Semester', term.semester === '1' ? '1 (Satu)' : '2 (Dua)')}
        ${idRow('Grade', `${k.grade || ''} ${k.nama_kelas || ''}`.trim(), 'Term', term.term || '')}
      </tbody></table>
      <table class="nilai"><thead><tr><th rowspan="2" style="width:9mm">No</th><th rowspan="2">Characters</th><th colspan="4">Grading</th></tr><tr><th>E</th><th>VG</th><th>G</th><th>NI</th></tr></thead>
        <tbody>${UI.VALUES.map((v, i) => `<tr><td>${i + 1}</td><td>${v}</td>${['E', 'VG', 'G', 'NI'].map(p => `<td class="c">${(rep.predikat || {})[v] === p ? '✓' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>
      ${comment('Spiritual Comment', rep.spiritual_comment)}
      ${comment('Social Comment', rep.social_comment)}
      <div style="margin-top:4mm;margin-bottom:1mm">Legend</div>
      <table class="legenda"><tbody><tr><td>E = Excellent</td><td>VG = Very Good</td><td>G = Good</td><td>NI = Need Improvement</td></tr></tbody></table>
      <div style="text-align:right;margin-top:9mm">${esc(cfg.city)}, ${esc(UI.longDate(term.tanggal_rapor || term.selesai))}</div>
      <table class="ttd"><tbody>
        <tr><td>Homeroom I</td><td>Homeroom II</td><td>${esc(title(cfg.programName))} Principal</td></tr>
        <tr><td style="height:24mm"></td><td></td><td></td></tr>
        <tr><td>${esc(name(k.homeroom1_id))}</td><td>${esc(name(k.homeroom2_id))}</td><td>${esc(cfg.principalName)}</td></tr>
      </tbody></table>
    </div>`;
  };

  R.preview = rep => `<div class="paper-scale rounded border border-outline-strong shadow-md bg-white mx-auto w-full" data-paper>${R.paper(rep)}</div>`;

  /** Skala pratinjau A4 mengikuti lebar wadah. */
  R.fit = root => (root || document).querySelectorAll('[data-paper]').forEach(box => {
    const p = box.firstElementChild;
    p.style.transform = 'none';
    box.style.maxWidth = '';
    const s = Math.min(1, box.clientWidth / p.offsetWidth);
    p.style.transform = `scale(${s})`;
    box.style.height = p.offsetHeight * s + 'px';
    box.style.maxWidth = p.offsetWidth * s + 2 + 'px';
  });
  window.addEventListener('resize', UI.debounce(() => R.fit(), 150));

  /** Cetak instan dari perangkat (Simpan sebagai PDF tersedia di dialog cetak). */
  R.printHtml = (html, landscape) => {
    const root = document.getElementById('print-root');
    root.innerHTML = html;
    const st = document.getElementById('print-orient');
    st.textContent = landscape ? '@media print{@page{size:A4 landscape;margin:10mm}}' : '';
    const done = () => { root.innerHTML = ''; st.textContent = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 60);
  };
  R.print = reps => R.printHtml(reps.map(R.paper).join(''));

  R.pdf = async (reportId, btn) => {
    const label = btn && btn.innerHTML;
    if (btn) { btn.disabled = true; btn.innerHTML = `${UI.icon('loader-2', 'w-4 h-4 spin')} Preparing PDF…`; }
    try {
      const f = await Store.action('reportPdf', { reportId }, { timeout: 120000 });
      UI.saveBlob(UI.base64Blob(f.base64, 'application/pdf'), f.name);
    } catch (e) { UI.toast(e.message, 'error'); }
    if (btn) { btn.disabled = false; btn.innerHTML = label; }
  };

  /** Tabel sederhana untuk cetak/PDF laporan. */
  R.printTable = (heading, sub, head, rows) => R.printHtml(`<div style="font-family:Helvetica,Arial,sans-serif;font-size:9pt;color:#000">
    <h1 style="font-size:13pt;font-weight:700;margin:0">${esc(heading)}</h1><p style="margin:2px 0 8px">${esc(sub)}</p>
    <table style="width:100%;border-collapse:collapse"><thead><tr>${head.map(h => `<th style="border:1px solid #000;background:#808080;color:#fff;padding:3px 5px;text-align:left">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr style="break-inside:avoid">${r.map(c => `<td style="border:1px solid #000;padding:3px 5px">${esc(c === null || c === undefined ? '' : c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, true);
})();

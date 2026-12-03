/* Grafik SVG ringan (radar, batang, garis) — selalu disertai label & tabel angka */
(function () {
  'use strict';
  const C = window.Charts = {};
  const { esc } = UI;
  const MIN = 60; // skala mulai 60 agar perbedaan terbaca (nilai < 60 menempel di pusat)

  C.radar = (values) => {
    const names = UI.VALUES, cx = 170, cy = 140, R = 90;
    const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    const ring = f => names.map((_, i) => pt(i, R * f).map(n => n.toFixed(1)).join(',')).join(' ');
    const scale = v => v === undefined || v === null ? 0 : Math.max(0, (v - MIN) / (100 - MIN));
    const poly = names.map((n, i) => pt(i, R * scale(values[n])).map(x => x.toFixed(1)).join(',')).join(' ');
    const desc = names.map(n => `${n} ${values[n] === undefined ? 'no score' : values[n]}`).join(', ');
    return `<svg viewBox="0 0 340 285" class="w-full max-w-md mx-auto" role="img" aria-label="Five value profile: ${esc(desc)}">
      ${[.25, .5, .75, 1].map(f => `<polygon points="${ring(f)}" fill="none" stroke="#CBD5E1" stroke-width="1"/>`).join('')}
      ${names.map((_, i) => { const p = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${p[0]}" y2="${p[1]}" stroke="#E2E8F0"/>`; }).join('')}
      <polygon points="${poly}" fill="#26428B" fill-opacity=".18" stroke="#26428B" stroke-width="2.5" stroke-linejoin="round"/>
      ${names.map((n, i) => {
      const p = pt(i, R * scale(values[n])), l = pt(i, R + 20), anchor = i === 0 ? 'middle' : i < 3 ? 'start' : 'end';
      const has = values[n] !== undefined && values[n] !== null;
      return `${has ? `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${UI.VALUE[n].hex}" stroke="#fff" stroke-width="1.5"><title>${esc(n)}: ${values[n]}</title></circle>` : ''}
        <text x="${i === 0 ? l[0] : l[0] + (i < 3 ? -8 : 8)}" y="${l[1] + (i === 0 ? -6 : i === 2 || i === 3 ? 6 : 0)}" text-anchor="${anchor}" font-size="11" font-weight="600" fill="#1F2937">${esc(n)}<tspan x="${i === 0 ? l[0] : l[0] + (i < 3 ? -8 : 8)}" dy="13" font-weight="500" fill="#475569">${values[n] === undefined ? '–' : values[n]}</tspan></text>`;
    }).join('')}
    </svg><p class="help text-center">Scale ${MIN}–100</p>`;
  };

  /** Perbandingan: rows [{label, values:{Value: n}}] */
  C.groupBars = (rows) => `<div class="flex flex-col gap-lg">${UI.VALUES.map(v => `
      <div><div class="mb-sm">${UI.valueChip(v)}</div>
      <div class="flex flex-col gap-xs">${rows.map(r => {
    const n = r.values[v];
    return `<div class="grid grid-cols-[minmax(64px,120px)_1fr_36px] items-center gap-sm"><span class="text-caption truncate" title="${esc(r.label)}">${esc(r.label)}</span>
          <div class="h-4 bg-surface-container rounded overflow-hidden" title="${esc(r.label)} ${v}: ${n === undefined ? 'no data' : n}"><div class="h-full ${UI.VALUE[v].bar}" style="width:${n === undefined ? 0 : n}%"></div></div>
          <span class="text-label-md tabular-nums text-right">${n === undefined ? '–' : n}</span></div>`;
  }).join('')}</div></div>`).join('')}</div>`;

  /** Tren: labels ['Term I',...], series {Value: [n|null]} */
  C.line = (labels, series) => {
    const W = 600, H = 250, L = 34, R = 14, T = 12, B = 28;
    const x = i => labels.length === 1 ? (W + L - R) / 2 : L + 20 + i * (W - L - R - 40) / (labels.length - 1);
    const y = v => T + (100 - Math.max(MIN, v)) / (100 - MIN) * (H - T - B);
    const dash = ['', '6 3', '2 3', '10 4', ''];
    const names = Object.keys(series);
    return `<div class="overflow-x-auto"><svg viewBox="0 0 ${W} ${H}" class="w-full min-w-[420px]" role="img" aria-label="Score trend per term">
      ${[60, 70, 80, 90, 100].map(g => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" stroke="#E2E8F0"/><text x="${L - 6}" y="${y(g) + 4}" text-anchor="end" font-size="11" fill="#475569">${g}</text>`).join('')}
      ${labels.map((l, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#475569">${esc(l)}</text>`).join('')}
      ${names.map((n, k) => {
      const pts = series[n].map((v, i) => v === null || v === undefined ? null : [x(i), y(v), v]).filter(Boolean);
      return `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="${UI.VALUE[n].hex}" stroke-width="2.5" stroke-dasharray="${dash[k % 5]}"/>
          ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${UI.VALUE[n].hex}"><title>${esc(n)}: ${p[2]}</title></circle>`).join('')}`;
    }).join('')}</svg></div>
    <div class="tbl-wrap mt-sm"><table class="tbl"><thead><tr><th>Value</th>${labels.map(l => `<th class="text-center">${esc(l)}</th>`).join('')}</tr></thead>
    <tbody>${names.map(n => `<tr><td>${UI.valueChip(n)}</td>${series[n].map(v => `<td class="text-center">${UI.score(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };

  C.ring = (value, max, label) => {
    const r = 54, c = 2 * Math.PI * r;
    return `<svg viewBox="0 0 140 140" class="w-40 h-40 mx-auto" role="img" aria-label="${esc(label)} ${value} of ${max}">
      <circle cx="70" cy="70" r="${r}" fill="none" stroke="#F1F5F9" stroke-width="12"/>
      <circle cx="70" cy="70" r="${r}" fill="none" stroke="#26428B" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * value / max} ${c}" transform="rotate(-90 70 70)"/>
      <text x="70" y="72" text-anchor="middle" font-size="30" font-weight="700" fill="#1F2937">${value}</text>
      <text x="70" y="94" text-anchor="middle" font-size="12" fill="#475569">of ${max}</text></svg>`;
  };
})();

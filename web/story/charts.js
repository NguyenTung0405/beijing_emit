// Dựng hình từ dữ liệu đã có. Không tính lại bài toán, không đọc mạng.
// Trả về chuỗi HTML/SVG để main.js gắn vào DOM.

import { fmt } from './copy.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));

export const clock = (minutes, startHour) => {
  const total = Math.round((startHour ?? 0) * 60 + minutes);
  const h = Math.floor(total / 60) % 24;
  const m = Math.floor(total % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/* ---------- Chương 1: ô vuông cho từng chuyến ---------- */

export function pipsHTML(snapshot) {
  if (!snapshot) return '';
  const { demand, capacity } = snapshot;
  const row = (label, count, cls, extra = 0, extraCls = 'off', extraLabel = '') => {
    const cells = [];
    for (let i = 0; i < count; i++) cells.push(`<span class="pip ${cls}" aria-hidden="true"></span>`);
    for (let i = 0; i < extra; i++) cells.push(`<span class="pip ${extraCls}" aria-hidden="true"></span>`);
    const total = count + extra;
    return `<div class="pips-row">
      <span class="pips-label">${esc(label)}</span>
      <span class="pips-cells">${cells.join('')}</span>
      <span class="pips-count">${total}${extraLabel}</span>
    </div>`;
  };
  const short = Math.max(0, demand - capacity);
  return [
    row('Nhu cầu mới trong kỳ', demand, 'on'),
    row('Slot còn lại', capacity, 'baseline', short, 'off', short ? ` (thiếu ${short})` : ''),
  ].join('');
}

/* ---------- Chương 1: dải năng lực theo kỳ ---------- */

export function capacityStripHTML({ capacities, normal, tau, startHour, horizon }) {
  const n = Math.max(1, Math.min(horizon || capacities.length, 8));
  const max = Math.max(normal, ...capacities, 1);
  const cells = [];
  for (let t = 0; t < n; t++) {
    const reduced = t < capacities.length;
    const cap = reduced ? capacities[t] : normal;
    const pct = Math.max(6, (cap / max) * 100);
    cells.push(`<div class="cap-cell${reduced ? ' reduced' : ''}">
      <div class="cap-time">${clock(t * tau, startHour)}–${clock((t + 1) * tau, startHour)}</div>
      <div class="cap-val">${cap}<small>chuyến/kỳ</small></div>
      <div class="cap-bar"><i style="width:${pct}%"></i></div>
    </div>`);
  }
  return `<div class="cap-row" style="--n:${n}">${cells.join('')}</div>`;
}

/* ---------- Chương 2: thanh phân bổ ---------- */

export function allocBarsHTML(items) {
  const max = Math.max(1, ...items.map(x => x.value));
  return `<div class="bar-list">${items.map(it => `
    <div class="bar-row">
      <span class="bar-name">${esc(it.name)}</span>
      <span class="bar-track"><span class="bar-fill" style="width:${Math.max(3, (it.value / max) * 100)}%"></span></span>
      <span class="bar-num">${fmt(it.value, 0)}</span>
    </div>`).join('')}</div>`;
}

/* ---------- Chương 2: lưới quota theo kỳ ---------- */

export function quotaGridHTML(corridors, quotas) {
  const cols = Math.max(1, ...quotas.map(q => q.length));
  const head = ['<span></span>'];
  for (let t = 0; t < cols; t++) head.push(`<span class="qh">Kỳ ${t + 1}</span>`);
  const rows = [];
  corridors.forEach((c, i) => {
    rows.push(`<span class="qrow-label">${esc(c.id)}</span>`);
    for (let t = 0; t < cols; t++) {
      const v = quotas[i]?.[t];
      rows.push(`<span class="qcell${v ? '' : ' zero'}" title="${esc(c.id)} · kỳ ${t + 1}: ${v ?? '—'} slot">${v ?? '—'}</span>`);
    }
  });
  return `<div class="quota-grid" style="--cols:${cols}">${head.join('')}${rows.join('')}</div>`;
}

/* ---------- Chương 3: tán xạ chi phí × tổng chậm ---------- */

export function scatterSVG(points) {
  const pts = points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!pts.length) return '<p class="fineprint">Không có điểm nào để vẽ.</p>';
  const W = 430, H = 310, L = 58, R = 26, T = 22, B = 46;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const span = (a, b) => (a === b ? Math.max(Math.abs(a) * 0.2, 1) : b - a);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const dx = span(x0, x1) * 0.18, dy = span(y0, y1) * 0.18;
  const xMin = Math.max(0, x0 - dx), xMax = x1 + dx;
  const yMin = Math.max(0, y0 - dy), yMax = y1 + dy;
  const px = v => L + ((v - xMin) / (xMax - xMin || 1)) * (W - L - R);
  const py = v => H - B - ((v - yMin) / (yMax - yMin || 1)) * (H - T - B);

  const ticks = (min, max, n) => Array.from({ length: n }, (_, i) => min + (i * (max - min)) / (n - 1));

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Chi phí và tổng phút chậm của từng phương án">`;
  for (const v of ticks(yMin, yMax, 4)) {
    const y = py(v);
    svg += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="rgba(125,190,214,.14)" stroke-width="1"/>`;
    svg += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" fill="#78929f" font-size="10">${fmt(v, 0)}</text>`;
  }
  for (const v of ticks(xMin, xMax, 3)) {
    const x = px(v);
    svg += `<text x="${x}" y="${H - B + 18}" text-anchor="middle" fill="#78929f" font-size="10">${fmt(v, 0)}</text>`;
  }
  svg += `<text x="${W - R}" y="${H - 6}" text-anchor="end" fill="#78929f" font-size="10">chi phí chậm →</text>`;
  svg += `<text x="14" y="${T + 2}" fill="#78929f" font-size="10" transform="rotate(-90 14 ${T + 2})" text-anchor="end">tổng phút chậm →</text>`;

  // Vùng "tốt": góc dưới trái
  svg += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="rgba(125,190,214,.28)"/>`;
  svg += `<line x1="${L}" x2="${L}" y1="${T}" y2="${H - B}" stroke="rgba(125,190,214,.28)"/>`;

  // Rate và Need* thường trùng toạ độ: gộp một điểm, gộp luôn nhãn.
  const groups = [];
  for (const p of pts) {
    const x = px(p.x), y = py(p.y);
    const twin = groups.find(g => Math.abs(g.x - x) < 7 && Math.abs(g.y - y) < 7);
    if (twin) {
      twin.labels.push(p.label);
      if (p.tone === 'emit') twin.tone = 'emit';
    } else {
      groups.push({ x, y, labels: [p.label], tone: p.tone });
    }
  }

  for (const g of groups) {
    const color = g.tone === 'emit' ? '#49d6bb' : g.tone === 'alt' ? '#b9a7f0' : '#65b7eb';
    const r = g.tone === 'emit' ? 7 : 5.5;
    const label = g.labels.join(' / ');
    svg += `<circle cx="${g.x}" cy="${g.y}" r="${r}" fill="${color}" stroke="rgba(6,16,26,.85)" stroke-width="2"/>`;
    const anchor = g.x > W - 150 ? 'end' : 'start';
    const tx = anchor === 'end' ? g.x - 11 : g.x + 11;
    svg += `<text x="${tx}" y="${g.y + 4}" text-anchor="${anchor}" fill="#dbeaf2" font-size="11" font-weight="${g.tone === 'emit' ? '650' : '400'}">${esc(label)}</text>`;
  }
  svg += '</svg>';
  return svg;
}

/* ---------- Chương 3: so phút chờ theo hành lang ---------- */

export function mechanismBarsHTML(bars, maxBar) {
  return `<div class="mech-bars">${bars.map(b => `
    <div class="mech-group">
      <div class="mg-title"><b>${esc(b.corridor)}</b><span>E-MIT ${fmt(b.emit, 0)}′ · Rate/Need* ${fmt(b.base, 0)}′</span></div>
      <div class="mech-bar" title="${esc(b.corridor)} · E-MIT ${fmt(b.emit, 0)} phút chờ"><i class="emit" style="width:${Math.max(2, (b.emit / maxBar) * 100)}%"></i></div>
      <div class="mech-bar" title="${esc(b.corridor)} · Rate/Need* ${fmt(b.base, 0)} phút chờ"><i class="base" style="width:${Math.max(2, (b.base / maxBar) * 100)}%"></i></div>
    </div>`).join('')}
    <div class="mech-legend"><span><i class="swatch emit"></i> E-MIT</span><span><i class="swatch base"></i> Rate/Need*</span></div>
  </div>`;
}

/* ---------- Chương 4: biểu đồ theo kỳ ---------- */

export function periodChartSVG(periods, { normal, tau, startHour }) {
  if (!periods?.length) return '';
  const W = 880, H = 300, L = 46, R = 18, T = 24, B = 52;
  const n = periods.length;
  const max = Math.max(1, normal, ...periods.flatMap(p => [p.demand, p.capacity, p.scheduled, p.backlog]));
  const y = v => H - B - (v / max) * (H - T - B);
  const step = (W - L - R) / n;
  const bw = Math.min(26, step * 0.18);

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Nhu cầu mới, năng lực áp dụng, lượt CTOT và tồn cuối kỳ theo từng kỳ">`;
  for (let j = 0; j <= 4; j++) {
    const v = (max * j) / 4, yy = y(v);
    svg += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="rgba(125,190,214,.13)"/>`;
    svg += `<text x="${L - 8}" y="${yy + 4}" text-anchor="end" fill="#78929f" font-size="10">${fmt(v, 0)}</text>`;
  }
  periods.forEach((p, i) => {
    const x0 = L + step * i;
    const isReduced = p.capacity < normal;
    if (isReduced) svg += `<rect x="${x0}" y="${T}" width="${step}" height="${H - B - T}" fill="rgba(244,186,104,.05)"/>`;
    const keys = [
      ['demand', '#8faabd', 'Nhu cầu mới'],
      ['capacity', '#3d6b8f', 'Năng lực áp dụng'],
      ['scheduled', '#2fa596', 'Lượt CTOT'],
    ];
    keys.forEach(([k, color, label], j) => {
      const yy = y(p[k]);
      svg += `<rect x="${x0 + step * 0.18 + j * bw}" y="${yy}" width="${Math.max(2, bw - 3)}" height="${Math.max(0, H - B - yy)}" rx="2" fill="${color}"><title>${esc(clock(i * tau, startHour))} · ${label}: ${p[k]}</title></rect>`;
    });
    svg += `<text x="${x0 + step / 2}" y="${H - B + 18}" text-anchor="middle" fill="#9db6c4" font-size="11">K${i + 1}</text>`;
    svg += `<text x="${x0 + step / 2}" y="${H - B + 33}" text-anchor="middle" fill="#78929f" font-size="10">${esc(clock(i * tau, startHour))}</text>`;
  });

  // Đường tồn cuối kỳ
  const pts = periods.map((p, i) => `${L + step * (i + 0.5)},${y(p.backlog)}`);
  svg += `<polyline points="${pts.join(' ')}" fill="none" stroke="#f4ba68" stroke-width="2"/>`;
  periods.forEach((p, i) => {
    svg += `<circle cx="${L + step * (i + 0.5)}" cy="${y(p.backlog)}" r="3.5" fill="#f4ba68"><title>Tồn cuối kỳ ${i + 1}: ${p.backlog} chuyến</title></circle>`;
  });
  svg += `<text x="${W - R}" y="${T - 6}" text-anchor="end" fill="#78929f" font-size="10">chuyến / kỳ</text>`;
  svg += '</svg>';
  return svg;
}

export function chartLegend() {
  const items = [
    ['#8faabd', 'Nhu cầu mới'],
    ['#3d6b8f', 'Năng lực áp dụng'],
    ['#2fa596', 'Lượt CTOT'],
    ['#f4ba68', 'Tồn cuối kỳ'],
  ];
  return `<div class="mech-legend">${items.map(([c, t]) => `<span><i class="swatch" style="background:${c}"></i> ${t}</span>`).join('')}</div>`;
}

// Điều phối trang báo cáo: một lần gọi /api/run, ba chương cùng đọc một hồ sơ.
// Không tính lại bất kỳ chỉ tiêu nào ở đây; mọi số đến từ Python.

import { problemSnapshot } from '/problem.js';
import { createRunCoordinator } from '/controls.js';
import { problemCopy, processCopy, resultCopy, evidenceCopy, fmt, signedPct } from './copy.js';
import {
  pipsHTML, capacityStripHTML, allocBarsHTML, quotaGridHTML,
  scatterSVG, mechanismBarsHTML, periodChartSVG, chartLegend, clock,
} from './charts.js';

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));

const state = { scenarios: [], bundle: null, current: null };
let generation = 0;

function setStatus(kind, message) {
  const el = $('run-status');
  el.dataset.state = kind;
  el.textContent = message;
}

function renderMeta(s) {
  if (!s) return;
  $('scenario-meta').textContent = `${s.flights.length} chuyến · ${s.capacities.length} kỳ suy giảm · τ = ${s.tau}′`;
}

/* ---------------- Chương 1 ---------------- */

function renderCh1(s, snap) {
  const c = problemCopy(snap);
  $('ch1-headline').textContent = c.headline;
  $('ch1-sub').textContent = c.sub;
  $('ch1-note').textContent = c.note;
  $('ch1-pips').innerHTML = pipsHTML(snap);
  $('ch1-strip').innerHTML = capacityStripHTML({
    capacities: s.capacities,
    normal: s.normal_capacity,
    tau: s.tau,
    startHour: s.start_hour,
    horizon: Math.max(s.capacities.length, s.data_periods),
  });
  const gap = snap?.gap ?? 0;
  $('ch1-stats').innerHTML = [
    `<div class="stat">
       <span class="stat-label">Nhu cầu mới trong kỳ</span>
       <span class="stat-value">${snap ? snap.demand : '—'}</span>
       <span class="stat-unit">chuyến · bình thường ${s.normal_capacity}</span>
     </div>`,
    `<div class="stat">
       <span class="stat-label">Slot còn lại kỳ này</span>
       <span class="stat-value">${snap ? snap.capacity : '—'}</span>
       <span class="stat-unit">chuyến · ${snap && snap.reduced ? 'đang suy giảm' : 'đã hồi phục'}</span>
     </div>`,
    `<div class="stat hero">
       <span class="stat-label">${gap > 0 ? 'Thiếu hụt' : 'Chênh lệch'}</span>
       <span class="stat-value">${snap ? (gap > 0 ? '+' : '') + gap : '—'}</span>
       <span class="stat-unit">${gap > 0 ? 'chuyến không có slot trong kỳ' : 'chuyến · không thiếu slot'}</span>
     </div>`,
  ].join('');
}

/* ---------------- Chương 2 ---------------- */

function pathVisual(p3, scenario) {
  const last = p3?.chosen_path?.[p3.chosen_path.length - 1]?.cumulative_quota || [];
  const T = scenario.capacities.length;
  if (!T) return '';
  const rows = [];
  for (let t = 0; t < T; t++) {
    const need = scenario.capacities[t];
    const got = last[t] ?? 0;
    const ok = got === need;
    const pct = need ? Math.min(100, (got / need) * 100) : 100;
    rows.push(`<div class="bar-row">
      <span class="bar-name">Kỳ ${t + 1}</span>
      <span class="bar-track"><span class="bar-fill${ok ? '' : ' warn'}" style="width:${Math.max(2, pct)}%"></span></span>
      <span class="bar-num">${got}/${need}</span>
    </div>`);
  }
  return `<div class="bar-list">${rows.join('')}</div>`;
}

function renderCh2(bundle) {
  const c = processCopy(bundle);
  const s = bundle.scenario;
  const emit = bundle.results.find(r => r.name === 'E-MIT');
  const trace = emit?.trace || [];
  const p1 = trace.find(p => p.phase === 1);
  const p3 = trace.find(p => p.phase === 3);

  const visuals = [
    p1
      ? allocBarsHTML(s.corridors.map((co, i) => ({ name: co.id, value: p1.allocations[i] })))
      : '<p class="fineprint">Chưa có dữ liệu pha 1 cho đầu vào này.</p>',
    emit?.quotas
      ? quotaGridHTML(s.corridors, emit.quotas)
      : '<p class="fineprint">Chưa có quota từng kỳ.</p>',
    p3 ? pathVisual(p3, s) : '<p class="fineprint">Pha 3 không trả về đường đi.</p>',
  ];

  $('ch2-headline').textContent = c.headline;
  $('ch2-sub').textContent = c.sub;
  $('ch2-steps').innerHTML = c.steps.map((st, i) => `
    <article class="step">
      <div class="step-head"><span class="step-num">${st.n}</span><h3>${esc(st.title)}</h3></div>
      <p>${esc(st.verb)}</p>
      <div class="step-visual">${visuals[i]}</div>
      <div class="step-metric"><span class="chip">${esc(st.metric)}</span><span>${esc(st.chip)}</span></div>
    </article>`).join('');

  const ok = c.verify.status === 'pass';
  $('ch2-verify').innerHTML = `
    <span class="dotok" style="${ok ? '' : 'background:var(--amber);box-shadow:0 0 0 4px rgba(244,186,104,.16)'}"></span>
    <span>${esc(c.verify.text)}</span>
    <span>·</span>
    <span>cùng một đầu vào, cùng SHA <b>${esc(bundle.run.input_sha256.slice(0, 12))}</b></span>
    <span>·</span>
    <span>Python tính mới <b>${esc(bundle.run.elapsed_seconds)}s</b></span>`;
}

/* ---------------- Chương 3 ---------------- */

function verdict(dir) {
  if (dir === 'up') return ['xấu hơn', 'verdict-bad'];
  if (dir === 'down') return ['tốt hơn', 'verdict-good'];
  return ['không đổi', 'verdict-flat'];
}

function renderCh3(bundle) {
  const c = resultCopy(bundle);
  $('ch3-headline').textContent = c.headline;
  $('ch3-sub').textContent = c.sub;

  if (!c.available) {
    $('ch3-hero').innerHTML = `<div class="delta-card bad">
      <div class="delta-label">Không có lịch để so sánh</div>
      <div class="delta-value">—</div>
      <div class="delta-sub">${esc(c.reason || '')}</div>
    </div>`;
    $('ch3-table').innerHTML = '';
    $('ch3-scatter').innerHTML = '';
    $('ch3-mech').hidden = true;
    $('ch3-caveat').hidden = true;
    return;
  }

  $('ch3-hero').innerHTML = c.hero.map(h => `
    <div class="delta-card ${h.tone}">
      <div class="delta-label">${esc(h.label)}</div>
      <div class="delta-value">${esc(h.value)}</div>
      <div class="delta-sub">${h.sub}</div>
    </div>`).join('');

  const head = `<div class="dt-row head"><span>Chỉ số</span><span style="text-align:right">Rate/Need*</span><span style="text-align:right">E-MIT</span><span style="text-align:right">Thay đổi</span><span style="text-align:right">Đánh giá</span></div>`;
  const rows = c.rows.map(r => {
    const [text, cls] = verdict(r.dir);
    const deltaCls = r.dir === 'up' ? 'up-bad' : r.dir === 'down' ? 'down-good' : 'flat';
    return `<div class="dt-row">
      <span class="dt-name">${esc(r.name)}<small>${esc(r.note)}</small></span>
      <span class="dt-base" title="${esc(r.base)}">${fmt(r.base, r.d)}</span>
      <span class="dt-emit" title="${esc(r.emit)}">${fmt(r.emit, r.d)}</span>
      <span class="dt-delta ${deltaCls}" title="${esc(r.diff)}">${signedPct(r.pct)}</span>
      <span class="dt-verdict ${cls}">${text}</span>
    </div>`;
  }).join('');
  $('ch3-table').innerHTML = head + rows;

  const points = bundle.results.filter(r => r.status === 'ok').map(r => ({
    x: r.metrics.cost,
    y: r.metrics.td,
    label: r.name === 'E-MIT' ? 'E-MIT' : r.name === 'Rate-based' ? 'Rate' : 'Need*',
    tone: r.name === 'E-MIT' ? 'emit' : r.name === 'Rate-based' ? 'base' : 'alt',
  }));
  $('ch3-scatter').innerHTML = scatterSVG(points);

  if (c.mechanism) {
    $('ch3-mech').hidden = false;
    $('ch3-mech').innerHTML = `
      <div class="mech-text">
        <p>${c.mechanism.first}</p>
        <p>${c.mechanism.second}</p>
        <p class="fineprint" style="margin-top:12px">Cột mảnh là phút chờ cộng dồn của cả hành lang trong toàn bộ lịch, không phải một kỳ.</p>
      </div>
      ${mechanismBarsHTML(c.mechanism.bars, c.mechanism.maxBar)}`;
  } else {
    $('ch3-mech').hidden = true;
  }

  if (c.caveat) {
    $('ch3-caveat').hidden = false;
    $('ch3-caveat').innerHTML = `<b>Giới hạn phương pháp.</b> ${c.caveat}`;
  } else {
    $('ch3-caveat').hidden = true;
  }
}

/* ---------------- Chương 4 ---------------- */

function renderCh4(bundle) {
  const c = evidenceCopy(bundle);
  const emit = bundle.results.find(r => r.name === 'E-MIT') || bundle.results.find(r => r.status === 'ok');
  const s = bundle.scenario;

  $('ch4-summary').textContent = `${c.summary} ${c.counts}`;

  if (emit?.periods?.length) {
    $('ch4-chart').innerHTML = chartLegend()
      + periodChartSVG(emit.periods, { normal: s.normal_capacity, tau: s.tau, startHour: s.start_hour });
  } else {
    $('ch4-chart').innerHTML = '<p class="fineprint">Không có lịch để vẽ.</p>';
  }

  $('ch4-actions').innerHTML = `
    <button class="btn primary" id="download-story" type="button">↓ Tải hồ sơ JSON</button>
    <a class="btn" href="/">Mở bản kỹ thuật</a>
    <p class="fineprint">Hồ sơ gồm đầu vào, lịch từng chuyến, trace ba pha và kết quả kiểm chứng — đủ để người khác chạy lại.</p>`;
  $('ch4-actions').querySelector('#download-story').addEventListener('click', () => {
    if (!state.bundle) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(state.bundle, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `emit-${s.id || 'custom'}-${bundle.run.input_sha256.slice(0, 8)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  if (!emit?.flights?.length) {
    $('ch4-table').innerHTML = '<p class="fineprint" style="padding:14px 0">Không có lịch chuyến cho phương án này.</p>';
    return;
  }
  const rows = [...emit.flights].sort((a, b) => a.ctot - b.ctot || a.id.localeCompare(b.id, 'en'));
  $('ch4-table').innerHTML = `<table>
    <thead><tr>
      <th>Chuyến</th><th>Hành lang</th><th>Loại</th>
      <th style="text-align:right">ETOT</th><th style="text-align:right">CTOT</th>
      <th style="text-align:right">Chờ (phút)</th><th style="text-align:right">Chi phí</th>
      <th>Khách thường / quan trọng</th>
    </tr></thead>
    <tbody>${rows.map(f => `<tr>
      <td><b>${esc(f.id)}</b></td>
      <td>${esc(f.corridor)}</td>
      <td><span class="tag">${esc(f.type)}</span></td>
      <td class="num">${clock(f.etot, s.start_hour)}</td>
      <td class="num">${clock(f.ctot, s.start_hour)}</td>
      <td class="num">${fmt(f.delay, 0)}</td>
      <td class="num">${fmt(f.cost, 0)}</td>
      <td>${f.ordinary} / ${f.important}</td>
    </tr>`).join('')}</tbody>
  </table>`;
}

/* ---------------- Vòng đời ---------------- */

/* Khi tính thất bại, các chương phải nói rõ thất bại chứ không treo "Đang tính…". */
function failChapters(message) {
  $('ch2-steps').innerHTML = '<p class="fineprint">Chưa tính được ba pha cho đầu vào này.</p>';
  $('ch2-verify').innerHTML = `<span>${esc(message)}</span>`;
  $('ch3-headline').textContent = 'Chưa có kết quả';
  $('ch3-sub').textContent = 'Xem thông báo ở thanh trạng thái rồi thử lại.';
  $('ch3-hero').innerHTML = '';
  $('ch3-table').innerHTML = '';
  $('ch3-scatter').innerHTML = '';
  $('ch3-mech').hidden = true;
  $('ch3-caveat').hidden = true;
  $('ch4-summary').textContent = '';
  $('ch4-chart').innerHTML = '';
  $('ch4-actions').innerHTML = '';
  $('ch4-table').innerHTML = '';
}

function clearChapters() {
  $('ch2-steps').innerHTML = '<p class="fineprint">Đang tính ba pha…</p>';
  $('ch2-verify').innerHTML = '<span>Đang chờ kết quả từ Python…</span>';
  $('ch3-headline').textContent = 'Đang tính…';
  $('ch3-sub').textContent = '';
  $('ch3-hero').innerHTML = '';
  $('ch3-table').innerHTML = '';
  $('ch3-scatter').innerHTML = '';
  $('ch3-mech').hidden = true;
  $('ch3-caveat').hidden = true;
  $('ch4-summary').textContent = '';
  $('ch4-chart').innerHTML = '';
  $('ch4-actions').innerHTML = '';
  $('ch4-table').innerHTML = '';
}

function accept(data) {
  state.bundle = data;
  const s = data.scenario;
  const emit = data.results.find(r => r.name === 'E-MIT');
  const snap = problemSnapshot(s, 0, emit?.periods?.length || 0);
  renderMeta(s);
  renderCh1(s, snap);
  renderCh2(data);
  renderCh3(data);
  renderCh4(data);
  $('provenance').textContent =
    `${s.name} · lõi ${data.model_version} · SHA ${data.run.input_sha256} · Python tính ${data.run.elapsed_seconds}s ` +
    `lúc ${new Date(data.run.computed_at_unix * 1000).toLocaleString('vi-VN')} · mọi số trên trang đọc từ cùng hồ sơ này.`;
  setStatus('ok', `Đã tính trong ${data.run.elapsed_seconds}s · SHA ${data.run.input_sha256.slice(0, 12)} · ${data.app_version || ''}`);
}

const runner = createRunCoordinator({
  execute: async input => {
    let res;
    try {
      res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        cache: 'no-store',
      });
    } catch {
      throw new Error('Không kết nối được Python local · mở lại server bằng MO_WEB.cmd rồi thử lại.');
    }
    let data;
    try { data = await res.json(); } catch { throw new Error('Backend trả về dữ liệu không đọc được. Kiểm tra cửa sổ Python rồi thử lại.'); }
    if (!res.ok) throw new Error(data.error || 'Không tính được.');
    return data;
  },
  onStart: () => setStatus('running', 'Đang tính tại Python: phân bổ quota → chia theo kỳ → chọn tổ hợp → kiểm chứng…'),
  onResult: data => accept(data),
  onError: err => { failChapters(err.message); setStatus('error', err.message); },
  delay: 400,
});

function selectScenario(index, { immediate = false } = {}) {
  const s = state.scenarios[index];
  if (!s) return;
  state.current = s;
  generation += 1;
  runner.invalidate(generation);
  $('scenario-select').value = String(index);
  renderMeta(s);
  clearChapters();
  renderCh1(s, problemSnapshot(s, 0, 0));
  setStatus('running', 'Đang tính…');
  runner.request(s, generation, { immediate });
}

function fillSelect() {
  $('scenario-select').innerHTML = state.scenarios
    .map((s, i) => `<option value="${i}">${esc(s.name)}</option>`)
    .join('');
  $('scenario-select').addEventListener('change', e => selectScenario(Number(e.target.value), { immediate: true }));
}

/* Điều hướng: tô đậm mục đang đọc + phím 1–4 */
function initNav() {
  const links = [...document.querySelectorAll('.steps a')];
  const byId = new Map(links.map(a => [a.dataset.step, a]));
  const sections = links.map(a => document.getElementById(a.dataset.step)).filter(Boolean);
  if (!sections.length) return;

  const setActive = id => { for (const a of links) a.classList.toggle('active', a.dataset.step === id); };
  let frame = 0;
  const update = () => {
    frame = 0;
    const line = window.innerHeight * 0.32;
    let active = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= line) active = section;
    }
    setActive(active.id);
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
  document.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input,select,textarea,summary')) return;
    const n = Number(e.key);
    if (n >= 1 && n <= 4) {
      const a = byId.get(`ch${n}`);
      if (a) { e.preventDefault(); document.getElementById(`ch${n}`).scrollIntoView({ behavior: 'smooth' }); }
    }
  });
}

async function init() {
  initNav();
  try {
    const res = await fetch('/api/scenarios', { cache: 'no-store' });
    const data = await res.json();
    state.scenarios = data.scenarios;
    fillSelect();
    const params = new URLSearchParams(location.search);
    const wanted = params.get('s') || 'recovery';
    let start = state.scenarios.findIndex(s => s.id === wanted);
    if (start < 0) start = 0;
    selectScenario(start, { immediate: true });
    const ch = params.get('ch');
    if (ch) setTimeout(() => document.getElementById(`ch${ch}`)?.scrollIntoView(), 260);
  } catch (err) {
    const message = err instanceof TypeError
      ? 'Không tải được danh sách kịch bản: mất kết nối server · mở lại bằng MO_WEB.cmd rồi nạp lại trang.'
      : 'Không tải được danh sách kịch bản: ' + err.message;
    failChapters(message);
    setStatus('error', message);
  }
}

init();

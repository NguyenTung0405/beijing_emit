import { verifyFrozenModule, selectCase, periodRows, timelineRows, clampPeriod, utilizationFractions, compareRows } from './state.js';

const EMIT = 'EMIT_HUANG_THREE_STAGE_RESTRICTED';
const LABELS = {EMIT_HUANG_THREE_STAGE_RESTRICTED:'E-MIT restricted', RATE_HUANG_INTEGERIZED:'Rate · integerized', NEED_SECTOR_SHARE_TSN_STAR:'Need* · TSN adaptation'};
const WINDOWS = {FULL_HORIZON:'Toàn bộ chân trời', DEGRADED:'Giai đoạn suy giảm', RECOVERY:'Giai đoạn phục hồi'};
const METRIC_LABELS = {TD_all_min:'TD_all · phút',Cost_all:'Cost_all · đơn vị proxy',L:'L · quota²',J:'J · đơn vị hỗn hợp'};
const e = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const number = (value, digits = 2) => value === null || value === undefined || !Number.isFinite(value) ? 'N/A' : new Intl.NumberFormat('vi-VN', {maximumFractionDigits:digits}).format(value);
const percent = value => value === null || value === undefined ? 'N/A' : `${number(value * 100, 2)}%`;
const noteText = value => Array.isArray(value) ? value.join(' · ') : typeof value === 'object' && value ? JSON.stringify(value) : String(value ?? '');
const label = id => LABELS[id] ?? id;
const phaseLabel = period => period < 2 ? 'Trước suy giảm' : period < 4 ? 'Suy giảm năng lực' : 'Sau phục hồi năng lực';

function metricCard(title, value, unit, description = '') {
  return `<div class="metric-card"><span class="metric-label">${e(title)}</span><strong>${number(value)}</strong><span class="metric-unit">${e(unit)}</span>${description ? `<small>${e(description)}</small>` : ''}</div>`;
}

function groupCards(item, period) {
  return periodRows(item, period).map(row => `<article class="group-card${row.quota === 0 ? ' zero-quota' : ''}"><div class="group-card-title"><h3>${e(row.group_id)}</h3>${row.quota === 0 ? '<span>q = 0</span>' : '<span>Nhóm đầu vào</span>'}</div><div class="group-primary"><div><strong>${number(row.new_demand)}</strong><span>D · nhu cầu mới</span></div><div><strong>${number(row.quota)}</strong><span>q · quota</span></div><div><strong>${number(row.admitted)}</strong><span>n · được nhận</span></div><div class="backlog-value"><strong>${number(row.backlog_end)}</strong><span>B · tồn cuối kỳ</span></div></div><dl class="group-secondary"><div><dt>Tồn đầu kỳ</dt><dd>${number(row.backlog_begin)}</dd></div><div><dt>Khoảng slot nguồn</dt><dd>${number(row.slot_span_min)} phút</dd></div></dl></article>`).join('');
}

function timelineChart(item, group, selectedPeriod) {
  const rows = timelineRows(item, group);
  const width = 650, height = 230, left = 40, right = 16, top = 18, bottom = 33;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const max = Math.max(1, ...rows.flatMap(row => [row.quota, row.admitted, row.backlog_end]));
  const x = period => left + (period / 11) * plotWidth;
  const y = value => top + plotHeight - value / max * plotHeight;
  const series = [{field:'quota',color:'#245eaa',dash:'',name:'q quota'}, {field:'admitted',color:'#087f83',dash:'6 3',name:'n được nhận'}, {field:'backlog_end',color:'#c58116',dash:'2 3',name:'B tồn cuối kỳ'}];
  const grid = [0, 0.5, 1].map(part => `<line x1="${left}" x2="${width-right}" y1="${y(max*part)}" y2="${y(max*part)}" class="chart-grid"/><text x="${left-9}" y="${y(max*part)+4}" text-anchor="end">${number(max*part,1)}</text>`).join('');
  const lines = series.map(serie => `<polyline fill="none" stroke="${serie.color}" stroke-width="2.6" ${serie.dash ? `stroke-dasharray="${serie.dash}"` : ''} points="${rows.map(row => `${x(row.period_id)},${y(row[serie.field])}`).join(' ')}"/>${rows.map(row => `<circle cx="${x(row.period_id)}" cy="${y(row[serie.field])}" r="${row.period_id === selectedPeriod ? 4 : 2.5}" fill="${serie.color}"><title>${e(group)} · kỳ ${row.period_id} · ${serie.name}: ${number(row[serie.field])}</title></circle>`).join('')}`).join('');
  return `<article class="timeline-card"><h3>${e(group)} — q, n và tồn đọng</h3><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Biểu đồ nguồn ${e(group)}: quota, số được nhận và tồn cuối kỳ từ kỳ 0 đến 11"><title>${e(group)} · Kết quả nguồn theo 12 kỳ</title><desc>Đường xanh dương là quota; xanh ngọc nét đứt là số được nhận; vàng nét chấm là tồn cuối kỳ. Các giá trị chi tiết nằm trong bảng dữ liệu bên dưới.</desc><rect x="${x(1.5)}" y="${top}" width="${x(3.5)-x(1.5)}" height="${plotHeight}" fill="#fff4d8"/>${grid}<line x1="${x(selectedPeriod)}" x2="${x(selectedPeriod)}" y1="${top}" y2="${height-bottom}" stroke="#5d6b7c" stroke-dasharray="3 4"/>${lines}${rows.map(row => `<text x="${x(row.period_id)}" y="${height-12}" text-anchor="middle">${row.period_id}</text>`).join('')}<text x="${width-right}" y="${height-1}" text-anchor="end" class="axis-title">Kỳ</text></svg></article>`;
}

function comparisonChart(rows, field) {
  const width = 720, left = 205, right = 95, height = 170;
  const max = Math.max(1, ...rows.map(row => row.metrics[field]));
  return `<svg class="comparison-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="So sánh ${e(METRIC_LABELS[field])} của ba phương pháp, từ chỉ số toàn bộ chân trời"><title>${e(METRIC_LABELS[field])} · 3 phương pháp</title>${rows.map((row, i) => `<text x="${left-14}" y="${36+i*48}" text-anchor="end">${e(label(row.method))}</text><rect x="${left}" y="${18+i*48}" width="${(width-left-right)*row.metrics[field]/max}" height="27" rx="3" fill="${['#245eaa','#5986a8','#c58116'][i]}"/><text x="${left+(width-left-right)*row.metrics[field]/max+10}" y="${36+i*48}">${number(row.metrics[field])}</text>`).join('')}</svg>`;
}

function recoveryCards(item) {
  const r = item.recovery;
  return `<div class="recovery-grid"><article><span class="definition-number">A</span><div><h3>Lần đầu tồn cuối kỳ bằng 0</h3><p>Mốc đầu tiên sau phục hồi mà tồn cuối kỳ bằng 0, theo định nghĩa trong nguồn.</p><strong>${number(r.first_zero_duration_from_restore_min)} <small>phút từ phục hồi</small></strong><p class="source-boundary">Biên thời gian: ${number(r.first_zero_backlog_end_boundary_min)} phút</p></div></article><article><span class="definition-number">B</span><div><h3>Hết phần tồn đọng vượt nền bền vững</h3><p>Mốc phần tồn đọng vượt nền đã hết và không tái xuất hiện trong phần quan sát còn lại, theo nguồn.</p><strong>${number(r.excess_recovery_duration_min)} <small>phút từ phục hồi</small></strong><p class="source-boundary">Biên thời gian: ${number(r.sustained_excess_clear_boundary_min)} phút</p></div></article></div><p class="caption">Năng lực phục hồi tại phút ${number(r.capacity_restored_min)}. Mốc lịch cuối được quan sát: phút ${number(r.last_observed_scheduled_min)}. Hai định nghĩa trả lời hai câu hỏi khác nhau; không thay thế cho nhau.</p>`;
}

function utilizationTable(item) {
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="Bảng tỷ lệ sử dụng"><table><caption>Tỷ lệ nguồn theo cửa sổ quan sát</caption><thead><tr><th scope="col">Cửa sổ</th><th scope="col">n / tổng q</th><th scope="col">Sử dụng quota</th><th scope="col">n / năng lực sector</th><th scope="col">Sử dụng sector</th></tr></thead><tbody>${item.utilization.map(row => { const ratio = utilizationFractions(row); return `<tr><th scope="row">${e(WINDOWS[row.window] ?? row.window)}</th><td>${number(ratio.quota.numerator)} / ${number(ratio.quota.denominator)}</td><td>${percent(ratio.quota.ratio)}</td><td>${number(ratio.sector.numerator)} / ${number(ratio.sector.denominator)}</td><td>${percent(ratio.sector.ratio)}</td></tr>`; }).join('')}</tbody></table></div><p class="caption">Tử số, mẫu số và tỷ lệ đều lấy từ nguồn. “N/A” là giá trị nguồn không xác định; không được coi là 0%.</p>`;
}

function scenarioDifferences(data) {
  const a = data.scenario_definitions.E1, b = data.scenario_definitions.E2;
  const emit2 = selectCase(data, 'E2', EMIT);
  const g4 = emit2.groups.find(row => row.group_id === 'G4'), g5 = emit2.groups.find(row => row.group_id === 'G5');
  return `<section class="panel" aria-labelledby="scenario-title"><div class="section-heading"><div><p class="eyebrow">04 / ĐỌC ĐÚNG KỊCH BẢN</p><h2 id="scenario-title">Điều gì thay đổi giữa E1 và E2?</h2></div></div><div class="table-wrap" tabindex="0" role="region" aria-label="So sánh cấu hình E1 và E2"><table><caption>Cấu hình tổng hợp được cố định trong snapshot</caption><thead><tr><th scope="col">Đặc điểm</th><th scope="col">E1</th><th scope="col">E2</th></tr></thead><tbody><tr><th scope="row">D theo G1 → G5</th><td>${a.demand_by_group.map(value => number(value)).join(' / ')}</td><td>${b.demand_by_group.map(value => number(value)).join(' / ')}</td></tr><tr><th scope="row">Số chuyến theo G1 → G5</th><td>${a.flights_by_group.map(value => number(value)).join(' / ')}</td><td>${b.flights_by_group.map(value => number(value)).join(' / ')}</td></tr><tr><th scope="row">Số cohort chịu điều tiết</th><td>${number(a.cohort_count)}</td><td>${number(b.cohort_count)}</td></tr><tr><th scope="row">ATR72 theo G1 → G5</th><td>${a.atr_by_group.map(value => number(value)).join(' / ')}</td><td>${b.atr_by_group.map(value => number(value)).join(' / ')}</td></tr><tr><th scope="row">Trần nhóm G1 → G5</th><td>${a.group_caps.map(value => number(value)).join(' / ')}</td><td>${b.group_caps.map(value => number(value)).join(' / ')}</td></tr><tr><th scope="row">Cơ cấu máy bay</th><td>A320: ${number(a.aircraft_counts?.A320)} · ATR72: ${number(a.aircraft_counts?.ATR72)}</td><td>A320: ${number(b.aircraft_counts?.A320)} · ATR72: ${number(b.aircraft_counts?.ATR72)}</td></tr></tbody></table></div><div class="explanation"><h3>Đọc riêng E2 / E-MIT restricted: G4 và G5</h3><p>Trong giai đoạn suy giảm, G4 có ${number(g4.zero_quota_minutes_degraded)} phút quota bằng 0 và độ trễ lớn nhất ${number(g4.max_delay_all_min)} phút; G5 có ${number(g5.zero_quota_minutes_degraded)} phút quota bằng 0 và độ trễ lớn nhất ${number(g5.max_delay_all_min)} phút. Quota bằng 0 là kết quả phân bổ của trường hợp này, không đồng nghĩa nhu cầu bằng 0. Tồn đọng và độ trễ phải được đọc cùng nhau.</p><p>Sử dụng quota suy giảm của G4: ${percent(g4.quota_utilization_degraded)} · G5: ${percent(g5.quota_utilization_degraded)}. Khi tổng quota bằng 0, tỷ lệ nguồn là N/A.</p></div></section>`;
}

export function renderDashboard(data, state) {
  const item = selectCase(data, state.scenario, state.method);
  const period = clampPeriod(state.period), rows = periodRows(item, period), sourcePeriod = rows[0];
  const sector = item.sector_periods.find(row => row.period_id === period);
  const definition = data.scenario_definitions[state.scenario];
  const method = data.methods.find(row => row.id === state.method);
  const groups = state.group === 'all' ? ['G1','G2','G3','G4','G5'] : [state.group];
  const comparisons = compareRows(data, state.scenario);
  const field = Object.hasOwn(METRIC_LABELS, state.compareMetric) ? state.compareMetric : 'TD_all_min';
  return `<section class="period-results" aria-labelledby="period-title"><div class="section-heading"><div><p class="eyebrow">SỐ LIỆU CỦA KỲ ĐANG CHỌN</p><h2 id="period-title">Kỳ ${period} · ${number(sourcePeriod.period_start_min)}–${number(sourcePeriod.period_end_min)} phút</h2><p>Số liệu của kỳ đang chọn · ${e(phaseLabel(period))}</p></div><div class="sector-summary"><span>Năng lực sector</span><strong>${number(sector.sector_capacity)} <small>chuyến / kỳ</small></strong></div></div><p class="case-description">${e(state.scenario)} · ${e(definition.label)} — ${e(definition.description)}</p><div class="group-grid">${groupCards(item, period)}</div><p class="caption">D = nhu cầu mới, q = quota, n = số được nhận, B = tồn cuối kỳ. Tất cả là số chuyến của đúng kỳ đang chọn. Khoảng slot là giá trị từ nguồn.</p><div class="period-totals"><span>D sector <strong>${number(sector.new_demand)}</strong></span><span>q sector <strong>${number(sector.quota_total)}</strong></span><span>n sector <strong>${number(sector.admitted)}</strong></span><span>B cuối kỳ <strong>${number(sector.backlog_end)}</strong></span></div></section>
  <section class="panel" aria-labelledby="timeline-title"><div class="section-heading"><div><p class="eyebrow">DIỄN BIẾN TỪ NGUỒN</p><h2 id="timeline-title">Diễn biến theo từng nhóm</h2></div><span class="subtle-tag">Kỳ đang chọn: ${period}</span></div><div class="chart-legend"><span><i class="legend-q"></i>q · quota</span><span><i class="legend-n"></i>n · được nhận</span><span><i class="legend-b"></i>B · tồn cuối kỳ</span><span><i class="legend-phase"></i>Kỳ suy giảm 2–3</span></div><div class="timeline-grid${groups.length === 1 ? ' single' : ''}">${groups.map(group => timelineChart(item, group, period)).join('')}</div><p class="caption">Mỗi biểu đồ tự chia thang dọc theo dữ liệu nhóm; so sánh nhóm bằng giá trị nguồn, không chỉ bằng độ cao đường. Đường nối giúp đọc các quan sát rời rạc theo kỳ.</p><details><summary>Xem dữ liệu biểu đồ ${state.group === 'all' ? 'của tất cả nhóm' : e(state.group)}</summary><div class="table-wrap" tabindex="0" role="region" aria-label="Dữ liệu theo kỳ của biểu đồ"><table><thead><tr><th scope="col">Nhóm</th><th scope="col">Kỳ</th><th scope="col">D</th><th scope="col">q</th><th scope="col">n</th><th scope="col">B đầu</th><th scope="col">B cuối</th></tr></thead><tbody>${timelineRows(item,state.group).map(row => `<tr${row.period_id === period ? ' class="selected-row"' : ''}><th scope="row">${e(row.group_id)}</th><td>${row.period_id}</td><td>${number(row.new_demand)}</td><td>${number(row.quota)}</td><td>${number(row.admitted)}</td><td>${number(row.backlog_begin)}</td><td>${number(row.backlog_end)}</td></tr>`).join('')}</tbody></table></div></details></section>
  <section class="panel horizon-panel" aria-labelledby="metrics-title"><div class="section-heading"><div><p class="eyebrow">02 / TOÀN BỘ TRƯỜNG HỢP</p><h2 id="metrics-title">Chỉ số toàn bộ chân trời</h2><p>${e(state.scenario)} / ${e(label(state.method))} · Không đổi khi chọn kỳ</p></div><span class="subtle-tag">${number(item.metrics.flights_all)} chuyến</span></div><div class="metric-grid">${metricCard('Cost_ctl', item.metrics.Cost_ctl,'đơn vị proxy · tập chịu điều tiết')}${metricCard('Cost_all', item.metrics.Cost_all,'đơn vị proxy · mọi chuyến')}${metricCard('TD_all', item.metrics.TD_all_min,'phút · tổng độ trễ mọi chuyến')}${metricCard('L', item.metrics.L,'quota² · biến động theo thời gian')}${metricCard('J', item.metrics.J,'đơn vị hỗn hợp · theo hàm mục tiêu')}${metricCard('Độ trễ lớn nhất', item.metrics.max_delay_all_min,'phút · mọi chuyến')}${metricCard('AF_ctl / AF_all', item.metrics.AF_ctl_count,`chuyến chịu trễ / ${number(item.metrics.AF_all_count)} chuyến mọi tập`)}${metricCard('Chưa hoàn tất', item.metrics.unfinished_count,'chuyến trong kết quả nguồn')}</div><p class="caption">Cost là chi phí proxy, không phải tiền. L mô tả biến động quota theo thời gian, gồm bước phục hồi đầu; không đo công bằng giữa nhóm. J kết hợp các đại lượng khác đơn vị; α = ${number(item.metrics.alpha)}, β = ${number(item.metrics.beta)}. Cohort chịu điều tiết: ${number(item.metrics.cohort_count)}. TD_ctl: ${number(item.metrics.TD_ctl_min)} phút · độ trễ trung bình toàn bộ: ${number(item.metrics.mean_all_min,3)} phút.</p><div class="method-note"><strong>${e(label(state.method))}</strong><p>${e(noteText(method.notes))}</p><p>Need* là bản thích nghi theo chia sẻ năng lực sector cho TSN; cần phân biệt với thuật toán Need nguyên bản. E-MIT restricted chưa được chứng minh tối ưu toàn cục.</p></div><h3 class="subsection-title">Hai cách đọc phục hồi</h3>${recoveryCards(item)}<h3 class="subsection-title">Mức sử dụng</h3>${utilizationTable(item)}<details><summary>Chỉ số toàn bộ từng nhóm</summary><div class="table-wrap" tabindex="0" role="region" aria-label="Kết quả toàn bộ theo nhóm"><table><thead><tr><th scope="col">Nhóm</th><th scope="col">N_all / N_ctl</th><th scope="col">TD_all (phút)</th><th scope="col">Cost_all (proxy)</th><th scope="col">Trễ TB / lớn nhất (phút)</th><th scope="col">Tồn cuối lớn nhất</th><th scope="col">q = 0 khi suy giảm (phút)</th><th scope="col">Dùng q khi suy giảm</th></tr></thead><tbody>${item.groups.map(group => `<tr><th scope="row">${e(group.group_id)}</th><td>${number(group.N_all)} / ${number(group.N_ctl)}</td><td>${number(group.TD_all_min)}</td><td>${number(group.Cost_all)}</td><td>${number(group.mean_all_min)} / ${number(group.max_delay_all_min)}</td><td>${number(group.max_backlog_end_count)}</td><td>${number(group.zero_quota_minutes_degraded)}</td><td>${percent(group.quota_utilization_degraded)}</td></tr>`).join('')}</tbody></table></div></details></section>
  <section class="panel" aria-labelledby="compare-title"><div class="section-heading"><div><p class="eyebrow">03 / ĐỐI CHIẾU CÙNG KỊCH BẢN</p><h2 id="compare-title">Ba phương pháp · ${e(state.scenario)}</h2><p>Chỉ số toàn bộ chân trời · ${e(METRIC_LABELS[field])}</p></div></div>${comparisonChart(comparisons,field)}<div class="table-wrap" tabindex="0" role="region" aria-label="Bảng so sánh ba phương pháp"><table class="comparison-table"><caption>Các giá trị lấy trực tiếp từ sáu kết quả đóng băng</caption><thead><tr><th scope="col">Phương pháp</th><th scope="col">Cost_ctl (proxy)</th><th scope="col">Cost_all (proxy)</th><th scope="col">TD_all (phút)</th><th scope="col">L (quota²)</th><th scope="col">J (hỗn hợp)</th><th scope="col">Trễ lớn nhất (phút)</th><th scope="col">Phục hồi A / B (phút)</th></tr></thead><tbody>${comparisons.map(row => `<tr${row.method === state.method ? ' class="selected-row"' : ''}><th scope="row">${e(label(row.method))}${row.method === state.method ? '<span class="table-selected">Đang chọn</span>' : ''}</th><td>${number(row.metrics.Cost_ctl)}</td><td>${number(row.metrics.Cost_all)}</td><td>${number(row.metrics.TD_all_min)}</td><td>${number(row.metrics.L)}</td><td>${number(row.metrics.J)}</td><td>${number(row.metrics.max_delay_all_min)}</td><td>${number(row.recovery.first_zero_duration_from_restore_min)} / ${number(row.recovery.excess_recovery_duration_min)}</td></tr>`).join('')}</tbody></table></div><div class="comparison-note"><strong>Giới hạn của đối chiếu</strong><p>Trong E1, Rate và Need* cho kết quả trùng nhau trong bản benchmark này. Kết quả E1/E2 là bằng chứng có điều kiện của mô hình tổng hợp; không suy ra ưu thế tổng quát, công bằng hay năng lực vận hành thực tế của phương pháp.</p></div><details><summary>Truy vết chỉ số của trường hợp đang chọn</summary><dl class="source-list"><div><dt>Tệp nguồn</dt><dd>${e(item.metrics.source_file)}</dd></div><div><dt>SHA-256 nguồn</dt><dd><code>${e(item.metrics.source_sha256)}</code></dd></div><div><dt>Con trỏ dữ liệu</dt><dd><code>${e(item.metrics.source_pointer)}</code></dd></div><div><dt>Objective signature</dt><dd><code>${e(noteText(item.metrics.objective_signature))}</code></dd></div></dl></details></section>${scenarioDifferences(data)}`;
}

async function start() {
  const status = document.getElementById('load-status');
  const dashboard = document.getElementById('dashboard');
  try {
    const {default: info} = await import('./snapshot-info.js');
    const response = await fetch(new URL('./frozen-data.js', import.meta.url), {cache:'no-store', credentials:'same-origin'});
    if (!response.ok) throw new Error(`Không tải được dữ liệu đóng băng (HTTP ${response.status}).`);
    const data = await verifyFrozenModule(await response.text(), info);
    const state = {scenario:'E1',method:EMIT,period:0,group:'all',compareMetric:'TD_all_min'};
    const controls = Object.fromEntries(['scenario','method','period','group','compare-metric','previous','next','period-output','period-announcement'].map(id => [id,document.getElementById(id)]));
    controls.scenario.innerHTML = ['E1','E2'].map(id => `<option value="${id}">${id} · ${e(data.scenario_definitions[id].label)}</option>`).join('');
    controls.method.innerHTML = data.methods.map(method => `<option value="${e(method.id)}">${e(label(method.id))}</option>`).join('');
    controls.method.value = state.method;
    for (const name of ['scenario','method','period']) controls[name].disabled = false;
    const existingWarnings = new Set(Array.from(document.querySelectorAll('#warnings li'), node => node.textContent));
    for (const warning of data.warnings) {
      if (!existingWarnings.has(warning)) { const node = document.createElement('li'); node.textContent = warning; document.getElementById('warnings').append(node); existingWarnings.add(warning); }
    }
    document.getElementById('provenance').innerHTML = `<dl class="source-list"><div><dt>Benchmark</dt><dd><code>${e(data.benchmark_id)}</code></dd></div><div><dt>Snapshot SHA-256</dt><dd><code>${e(info.data_sha256)}</code></dd></div>${Object.entries(data.sources).map(([name, source]) => `<div><dt>${e(name)}</dt><dd>${e(source.path)}<br><code>${e(source.sha256)}</code></dd></div>`).join('')}</dl>`;
    const render = () => {
      document.getElementById('results').innerHTML = renderDashboard(data,state);
      controls.period.value = String(state.period);
      controls['period-output'].value = `${state.period} / 11`;
      controls.period.setAttribute('aria-valuetext', `Kỳ ${state.period} trên 11`);
      controls['period-announcement'].textContent = `Kỳ ${state.period} · ${phaseLabel(state.period)}`;
      controls.previous.disabled = state.period === 0;
      controls.next.disabled = state.period === 11;
    };
    controls.scenario.addEventListener('change', () => {state.scenario=controls.scenario.value; render();});
    controls.method.addEventListener('change', () => {state.method=controls.method.value; render();});
    controls.period.addEventListener('input', () => {state.period=clampPeriod(controls.period.value); render();});
    controls.group.addEventListener('change', () => {state.group=controls.group.value; render();});
    controls['compare-metric'].addEventListener('change', () => {state.compareMetric=controls['compare-metric'].value; render();});
    controls.previous.addEventListener('click', () => {state.period=clampPeriod(state.period-1); render();});
    controls.next.addEventListener('click', () => {state.period=clampPeriod(state.period+1); render();});
    render();
    dashboard.hidden = false;
    status.classList.add('verified');
    status.textContent = 'SHA-256 đã xác minh · 6 trường hợp đóng băng · Chỉ đọc';
  } catch (error) {
    dashboard.hidden = true;
    document.getElementById('results').replaceChildren();
    status.classList.add('error');
    status.setAttribute('role','alert');
    status.textContent = `Dừng hiển thị: ${error.message} Không có dữ liệu chưa xác minh được hiển thị.`;
  }
}

if (typeof document !== 'undefined') start();

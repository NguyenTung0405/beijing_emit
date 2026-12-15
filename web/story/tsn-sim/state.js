const BENCHMARK = 'TSN_SIM_BENCHMARK_V1_CONDITIONAL_20261027';
const METHOD_IDS = ['EMIT_HUANG_THREE_STAGE_RESTRICTED', 'RATE_HUANG_INTEGERIZED', 'NEED_SECTOR_SHARE_TSN_STAR'];
const METRICS = ['Cost_ctl', 'Cost_all', 'TD_ctl_min', 'TD_all_min', 'AF_ctl_count', 'AF_all_count', 'L', 'J', 'alpha', 'beta', 'cohort_count', 'flights_all', 'max_delay_all_min', 'mean_all_min', 'unfinished_count'];
function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}
function requireFinite(record, fields, context) {
  for (const field of fields) requireValue(typeof record?.[field] === 'number' && Number.isFinite(record[field]), `${context}: ${field} không hợp lệ.`);
}

export function parseFrozenModule(raw) {
  requireValue(typeof raw === 'string' && raw.startsWith('export default ') && raw.endsWith(';\n'), 'Frozen module wrapper không hợp lệ.');
  try { return JSON.parse(raw.slice('export default '.length, -2)); }
  catch { throw new Error('Frozen module phải chứa JSON thuần.'); }
}

export async function verifyFrozenModule(raw, info, subtle = globalThis.crypto?.subtle) {
  requireValue(subtle?.digest, 'WebCrypto không khả dụng. Không hiển thị dữ liệu chưa xác minh.');
  requireValue(info?.file === 'frozen-data.js' && /^[a-f0-9]{64}$/i.test(info?.data_sha256 ?? ''), 'Thông tin SHA-256 không hợp lệ.');
  requireValue(info.benchmark_id === BENCHMARK, 'Snapshot benchmark không hợp lệ.');
  const bytes = new TextEncoder().encode(raw);
  const digest = await subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  requireValue(actual === info.data_sha256.toLowerCase(), 'SHA-256 không khớp. Dữ liệu đã bị chặn.');
  const data = validateSnapshot(parseFrozenModule(raw));
  requireValue(data.benchmark_id === info.benchmark_id, 'Payload benchmark không khớp.');
  return data;
}

export function validateSnapshot(data) {
  requireValue(data?.schema_version === 'TSN_FROZEN_WEB_V1' && data.benchmark_id === BENCHMARK, 'Schema hoặc benchmark không hợp lệ.');
  requireValue(data.research_status === 'EXPLORATORY_NOT_FINAL' && data.release_scope === 'DRAFT_SUPERVISOR_DISCUSSION_ONLY', 'Phạm vi nghiên cứu không hợp lệ.');
  requireValue(Array.isArray(data.warnings) && data.warnings.every(item => typeof item === 'string'), 'Cảnh báo nguồn không hợp lệ.');
  for (const name of ['report_data', 'scientific', 'audit']) {
    const source = data.sources?.[name];
    requireValue(typeof source?.path === 'string' && /^[a-f0-9]{64}$/i.test(source.sha256), `Nguồn ${name} không hợp lệ.`);
  }
  requireValue(Array.isArray(data.methods) && data.methods.length === 3 && METHOD_IDS.every(id => data.methods.some(method => method.id === id)), 'Danh sách phương pháp không hợp lệ.');
  requireValue(Array.isArray(data.cases) && data.cases.length === 6, 'Snapshot phải có six (6) cases.');
  const caseKeys = new Set();
  for (const scenario of ['E1', 'E2']) {
    const definition = data.scenario_definitions?.[scenario];
    requireValue(definition && ['demand_by_group', 'flights_by_group', 'group_caps', 'atr_by_group'].every(key => Array.isArray(definition[key]) && definition[key].length === 5 && definition[key].every(Number.isFinite)), `Định nghĩa ${scenario} không hợp lệ.`);
    requireValue(Array.isArray(definition.capacity_by_period) && definition.capacity_by_period.length === 12 && definition.capacity_by_period.every(Number.isFinite), 'Capacity theo kỳ không hợp lệ.');
    requireFinite(definition, ['cohort_count', 'period_minutes'], scenario);
  }
  for (const item of data.cases) {
    const caseKey = `${item.scenario}/${item.method}`;
    requireValue(['E1', 'E2'].includes(item.scenario) && METHOD_IDS.includes(item.method) && !caseKeys.has(caseKey), 'Case bị trùng hoặc không hợp lệ.');
    caseKeys.add(caseKey);
    requireFinite(item.metrics, METRICS, caseKey);
    requireValue(Array.isArray(item.group_periods) && item.group_periods.length === 60, `${caseKey}: phải có 60 group-period rows.`);
    const periods = new Set();
    for (const row of item.group_periods) {
      const key = `${row.group_id}/${row.period_id}`;
      requireValue(/^G[1-5]$/.test(row.group_id) && Number.isInteger(row.period_id) && row.period_id >= 0 && row.period_id <= 11 && !periods.has(key), `${caseKey}: group-period không hợp lệ hoặc trùng kỳ.`);
      periods.add(key);
      requireFinite(row, ['new_demand', 'quota', 'admitted', 'backlog_begin', 'backlog_end', 'period_start_min', 'period_end_min'], key);
    }
    requireValue(Array.isArray(item.groups) && item.groups.length === 5 && new Set(item.groups.map(group => group.group_id)).size === 5, `${caseKey}: danh sách nhóm không hợp lệ.`);
    for (const group of item.groups) {
      requireValue(/^G[1-5]$/.test(group.group_id), `${caseKey}: group_id không hợp lệ.`);
      requireFinite(group, ['N_all', 'N_ctl', 'TD_all_min', 'Cost_all', 'mean_all_min', 'max_delay_all_min', 'max_backlog_end_count', 'zero_quota_minutes_degraded'], `${caseKey}/group`);
    }
    requireValue(Array.isArray(item.sector_periods) && item.sector_periods.length === 12 && new Set(item.sector_periods.map(row => row.period_id)).size === 12, `${caseKey}: sector-period không hợp lệ.`);
    for (const row of item.sector_periods) requireFinite(row, ['period_id', 'new_demand', 'quota_total', 'admitted', 'backlog_begin', 'backlog_end', 'sector_capacity'], caseKey);
    requireValue(item.recovery && typeof item.recovery === 'object', `${caseKey}: thiếu recovery.`);
    for (const field of ['first_zero_backlog_end_boundary_min', 'first_zero_duration_from_restore_min', 'sustained_excess_clear_boundary_min', 'excess_recovery_duration_min', 'last_observed_scheduled_min', 'capacity_restored_min']) {
      requireValue(item.recovery[field] === null || Number.isFinite(item.recovery[field]), `${caseKey}: recovery ${field} không hợp lệ.`);
    }
    requireValue(Array.isArray(item.utilization) && item.utilization.length === 3 && ['FULL_HORIZON', 'DEGRADED', 'RECOVERY'].every(window => item.utilization.some(row => row.window === window)), `${caseKey}: utilization không hợp lệ.`);
    for (const row of item.utilization) {
      requireFinite(row, ['quota_total', 'admitted_total', 'sector_capacity_total'], caseKey);
      for (const field of ['quota_utilization', 'sector_utilization']) requireValue(row[field] === null || Number.isFinite(row[field]), `${caseKey}: ${field} không hợp lệ.`);
    }
  }
  return data;
}

export function selectCase(data, scenario, method) {
  const result = data.cases.find(item => item.scenario === scenario && item.method === method);
  requireValue(result, 'Không tìm thấy trường hợp (case).');
  return result;
}
export function clampPeriod(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.min(11, Math.trunc(numeric))) : 0;
}
export function periodRows(item, period) {
  return item.group_periods.filter(row => row.period_id === clampPeriod(period)).sort((a, b) => a.group_id.localeCompare(b.group_id));
}
export function timelineRows(item, group) {
  return item.group_periods.filter(row => group === 'all' || row.group_id === group).sort((a, b) => a.group_id.localeCompare(b.group_id) || a.period_id - b.period_id);
}
export function utilizationFractions(row) {
  return {quota: {numerator: row.admitted_total, denominator: row.quota_total, ratio: row.quota_utilization}, sector: {numerator: row.admitted_total, denominator: row.sector_capacity_total, ratio: row.sector_utilization}};
}
export function compareRows(data, scenario) {
  return data.methods.map(method => selectCase(data, scenario, method.id));
}

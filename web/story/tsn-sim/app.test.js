import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash } from 'node:crypto';
import {
  parseFrozenModule, verifyFrozenModule, validateSnapshot, selectCase,
  periodRows, timelineRows, clampPeriod, utilizationFractions, compareRows,
} from './state.js';
import { renderDashboard } from './app.js';

const methods = ['EMIT_HUANG_THREE_STAGE_RESTRICTED', 'RATE_HUANG_INTEGERIZED', 'NEED_SECTOR_SHARE_TSN_STAR'];
function fixture() {
  const cases = ['E1', 'E2'].flatMap(scenario => methods.map((method, m) => ({
    scenario, method,
    metrics: { Cost_ctl: 2 + m, Cost_all: 3 + m, TD_ctl_min: 4, TD_all_min: 5 + m,
      AF_ctl_count: 2, AF_all_count: 3, L: 6, J: 8, alpha: 1, beta: 1,
      cohort_count: scenario === 'E1' ? 113 : 112, flights_all: 144,
      max_delay_all_min: 7, mean_all_min: 5 / 144, unfinished_count: 0,
      objective_signature: 'fixture', source_file: 'fixture', source_sha256: '0'.repeat(64), source_pointer: '/metrics' },
    group_periods: Array.from({length: 60}, (_, i) => ({ group_id: `G${Math.floor(i / 12) + 1}`,
      period_id: i % 12, new_demand: 1, quota: i % 12 === 2 ? 0 : 2,
      admitted: i % 12 === 2 ? 0 : 1, backlog_begin: 0, backlog_end: i % 12 === 2 ? 1 : 0,
      slot_span_min: 30, period_start_min: (i % 12) * 60, period_end_min: (i % 12 + 1) * 60 })),
    groups: Array.from({length: 5}, (_, i) => ({ group_id: `G${i + 1}`, N_all: 32,
      N_ctl: 24, TD_all_min: 5, Cost_all: 3, mean_all_min: 1, max_delay_all_min: 7,
      max_backlog_end_count: 1, zero_quota_minutes_degraded: 0, quota_utilization_degraded: 0.5 })),
    recovery: { first_zero_backlog_end_boundary_min: 300, first_zero_duration_from_restore_min: 60,
      sustained_excess_clear_boundary_min: 360, excess_recovery_duration_min: 120,
      last_observed_scheduled_min: 600, capacity_restored_min: 240 },
    utilization: [{window: 'FULL_HORIZON', quota_total: 120, admitted_total: 60,
      sector_capacity_total: 150, quota_utilization: 0.5, sector_utilization: 0.4},
      {window: 'DEGRADED', quota_total: 20, admitted_total: 10, sector_capacity_total: 24, quota_utilization: 0.5, sector_utilization: 10 / 24},
      {window: 'RECOVERY', quota_total: 80, admitted_total: 40, sector_capacity_total: 100, quota_utilization: 0.5, sector_utilization: 0.4}],
    sector_periods: Array.from({length: 12}, (_, i) => ({period_id: i, phase: i < 2 ? 'BASELINE' : i < 4 ? 'DEGRADED' : 'RECOVERY', new_demand: 5, quota_total: 10, admitted: 5, backlog_begin: 0, backlog_end: 0, sector_capacity: i === 2 || i === 3 ? 12 : 23, quota_utilization: 0.5})),
    group_recovery: [], stage1_totals: {}, source: {},
  })));
  const definition = (demand, cohorts) => ({label: 'Fixture', description: 'Frozen research fixture',
    demand_by_group: demand, flights_by_group: demand.map(x => x * 8),
    group_caps: [5,5,5,4,4], cohort_count: cohorts, aircraft_counts: {A320:128, ATR72:16},
    atr_by_group:[4,3,3,3,3], capacity_by_period:[23,23,12,12,23,23,23,23,23,23,23,23], period_minutes:60});
  return {schema_version:'TSN_FROZEN_WEB_V1', benchmark_id:'TSN_SIM_BENCHMARK_V1_CONDITIONAL_20261027',
    research_status:'EXPLORATORY_NOT_FINAL', release_scope:'DRAFT_SUPERVISOR_DISCUSSION_ONLY',
    warnings:['Synthetic'], sources:{report_data:{path:'fixture',sha256:'0'.repeat(64)}, scientific:{path:'fixture',sha256:'0'.repeat(64)},audit:{path:'fixture',sha256:'0'.repeat(64)}},
    scenario_definitions:{E1:definition([4,4,4,3,3],113), E2:definition([5,5,5,2,1],112)},
    methods: methods.map(id => ({id,label:id,notes:'Frozen'})), cases};
}

test('accepts only an exact JSON data module wrapper and never executes JavaScript', () => {
  assert.deepEqual(parseFrozenModule('export default {"safe":true};\n'), {safe:true});
  assert.throws(() => parseFrozenModule('export default (globalThis.pwned = true);\n'), /JSON/);
  assert.throws(() => parseFrozenModule('export default {"safe":true};\nalert(1)'), /wrapper/);
  assert.throws(() => parseFrozenModule('export default {"safe":true};'), /wrapper/);
});

test('checks the exact fetched bytes before exposing valid payload data', async () => {
  const raw = 'export default ' + JSON.stringify(fixture()) + ';\n';
  const sha256 = createHash('sha256').update(raw).digest('hex');
  const info = {file:'frozen-data.js', data_sha256:sha256, benchmark_id:'TSN_SIM_BENCHMARK_V1_CONDITIONAL_20261027'};
  assert.equal((await verifyFrozenModule(raw, info, webcrypto.subtle)).cases.length, 6);
  await assert.rejects(verifyFrozenModule(raw.replace('Synthetic', 'Changed'), info, webcrypto.subtle), /SHA-256/);
  await assert.rejects(verifyFrozenModule(raw, {...info, benchmark_id:'wrong'}, webcrypto.subtle), /benchmark/);
  await assert.rejects(verifyFrozenModule(raw, info, null), /WebCrypto/);
});

test('rejects incomplete case grids, duplicated period rows and nonfinite scientific metrics', () => {
  const data = fixture();
  assert.equal(validateSnapshot(data), data);
  const incomplete = fixture(); incomplete.cases.pop();
  assert.throws(() => validateSnapshot(incomplete), /six|6/);
  const duplicate = fixture(); duplicate.cases[0].group_periods[1].period_id = 0;
  assert.throws(() => validateSnapshot(duplicate), /period|kỳ/);
  const nonfinite = fixture(); nonfinite.cases[0].metrics.J = Infinity;
  assert.throws(() => validateSnapshot(nonfinite), /J/);
});

test('selects five period rows without mixing scenarios, methods or horizon metrics', () => {
  const item = selectCase(fixture(), 'E2', methods[1]);
  assert.equal(item.metrics.Cost_all, 4);
  assert.deepEqual(periodRows(item, 2).map(row => [row.group_id,row.period_id,row.quota]), [['G1',2,0],['G2',2,0],['G3',2,0],['G4',2,0],['G5',2,0]]);
  assert.equal(item.metrics.TD_all_min, 6);
  assert.throws(() => selectCase(fixture(), 'E3', methods[0]), /case|trường hợp/);
});

test('prepares ordered source timelines and bounds replay to periods 0 through 11', () => {
  const item = fixture().cases[0];
  item.group_periods.reverse();
  assert.deepEqual(timelineRows(item, 'G4').map(row => row.period_id), [0,1,2,3,4,5,6,7,8,9,10,11]);
  assert.equal(timelineRows(item, 'all').length, 60);
  assert.deepEqual([-2,0,5,11,20,NaN].map(clampPeriod), [0,0,5,11,11,0]);
});

test('preserves source utilization ratios rather than recomputing rounded source values', () => {
  const row = {window:'DEGRADED', admitted_total:7, quota_total:9, sector_capacity_total:12, quota_utilization:0.7778, sector_utilization:0.5833};
  assert.deepEqual(utilizationFractions(row), {quota:{numerator:7,denominator:9,ratio:0.7778}, sector:{numerator:7,denominator:12,ratio:0.5833}});
  assert.deepEqual(utilizationFractions({...row, quota_total:0, quota_utilization:null}).quota, {numerator:7,denominator:0,ratio:null});
});

test('comparison uses whole-case source values in method order', () => {
  const rows = compareRows(fixture(), 'E2');
  assert.deepEqual(rows.map(row => [row.method,row.metrics.Cost_all]), [[methods[0],3],[methods[1],4],[methods[2],5]]);
});

test('renders a source-only period view beside clearly labelled whole-horizon results', () => {
  const output = renderDashboard(fixture(), {scenario:'E2',method:methods[0],period:2,group:'G4',compareMetric:'TD_all_min'});
  assert.match(output, /Kỳ 2 · 120–180 phút/);
  assert.match(output, /Số liệu của kỳ đang chọn/);
  assert.match(output, /Chỉ số toàn bộ chân trời/);
  assert.match(output, /G4 — q, n và tồn đọng/);
  assert.equal((output.match(/<article class="group-card/g) || []).length, 5);
  assert.match(output, /0<\/strong><span>q · quota/);
  assert.match(output, /Cost_all[\s\S]*?3<\/strong>/);
});

test('escapes source labels and marks absent source ratios N/A', () => {
  const data = fixture();
  data.scenario_definitions.E1.description = '<img src=x onerror=alert(1)>';
  data.cases[0].utilization[0].quota_utilization = null;
  const output = renderDashboard(data, {scenario:'E1',method:methods[0],period:0,group:'all',compareMetric:'Cost_all'});
  assert.match(output, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(output, /<img/);
  assert.match(output, /N\/A/);
  assert.equal((output.match(/q, n và tồn đọng<\/h3>/g) || []).length, 5);
});

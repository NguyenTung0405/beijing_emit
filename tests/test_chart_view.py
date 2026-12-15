"""Charts must preserve the Python ledger, including underused capacity and stock counts."""
import json
import shutil
import subprocess
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
NODE_SETUP = r"""
import assert from 'node:assert/strict';
let chunks=[];for await(const c of process.stdin)chunks.push(c);
const p=JSON.parse(Buffer.concat(chunks));
// The time helper is unrelated to chart projection; avoid absolute browser imports in Node.
const source=p.source.replace(/^import [^;]+;\r?\n/gm,'');
const {demandChartProjection,demandMarkup}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const deepFreeze=x=>{if(x&&typeof x==='object'){Object.freeze(x);for(const value of Object.values(x))deepFreeze(value);}return x;};
"""


@unittest.skipUnless(shutil.which('node'), 'Node is needed for presentation chart checks.')
class ChartViewTests(unittest.TestCase):
    def node(self, script, **payload):
        payload['source'] = (ROOT / 'web/simulation-view.js').read_text(encoding='utf-8')
        return subprocess.run(
            ['node', '--input-type=module', '-e', NODE_SETUP + script],
            input=json.dumps(payload), text=True, encoding='utf-8', capture_output=True,
            check=True, timeout=20,
        )

    def test_all_evidence_ledgers_are_projected_without_recalculating_service(self):
        bundles = [json.loads(path.read_text(encoding='utf-8')) for path in
                   (ROOT / 'evidence/review-2026-10-15').glob('run-*.json')]
        self.assertTrue(bundles)
        self.node(r"""
for(const b of p.bundles){deepFreeze(b);for(const r of b.results){if(r.status!=='ok')continue;
  for(const minute of [0,30,b.scenario.tau*r.periods.length]){
    const c=demandChartProjection(b.scenario,r,minute);
    assert.deepEqual(c.rows.map(q=>[q.demand,q.scheduled,q.capacity,q.backlog,q.backlogIn]),r.periods.map((q,i)=>[q.demand,q.scheduled,q.capacity,q.backlog,q.backlog_in??r.periods[i-1]?.backlog??0]));
    assert(c.clockX>=c.left&&c.clockX<=c.right);
    assert(c.rows.every(q=>Number.isFinite(c.y(q.backlog))));
  }
}}
// A deliberately non-work-conserving ledger must remain authoritative to the view.
const s=deepFreeze({tau:60,normal_capacity:8});
const r=deepFreeze({periods:[{period:0,demand:3,capacity:5,scheduled:1,backlog:2}],flights:[]});
assert.deepEqual(demandChartProjection(s,r).rows.map(q=>[q.demand,q.scheduled,q.capacity,q.backlog]),[[3,1,5,2]]);
const custom={periods:[{period:0,demand:0,capacity:8,scheduled:1,backlog:12,backlog_in:13},{period:1,demand:0,capacity:8,scheduled:1,backlog:11}],flights:[]};
const c=demandChartProjection(s,custom);
assert.deepEqual(c.rows.map(q=>q.backlogIn),[13,12]);assert(c.maximum>=13);
""", bundles=bundles)

    def test_cursor_period_boundaries_and_selected_flight_use_actual_times(self):
        self.node(r"""
const s=deepFreeze({tau:60,normal_capacity:7});
const r=deepFreeze({periods:[{period:0,demand:5,capacity:3,scheduled:3,backlog:2},{period:1,demand:0,capacity:7,scheduled:2,backlog:0}],flights:[{id:'A03',etot:2,ctot:60,delay:58}]});
for(const [time,period] of [[-1,0],[0,0],[59.999,0],[60,1],[120,1],[1000,1]])assert.equal(demandChartProjection(s,r,time).selected,period);
const a=demandChartProjection(s,r,0,'A03'),b=demandChartProjection(s,r,60,'A03'),z=demandChartProjection(s,r,120,'A03');
assert.equal(a.clockX,a.left);assert.equal(b.clockX,(a.left+a.right)/2);assert.equal(z.clockX,z.right);
assert.equal(a.flight,r.flights[0]);assert.equal(a.x(a.flight.ctot),(a.left+a.right)/2);
assert.equal(demandChartProjection(s,r,0,'missing').flight,undefined);
""")

    def test_empty_zero_capacity_and_long_horizons_are_finite_and_accessible(self):
        self.node(r"""
const s={tau:60,normal_capacity:7},empty={periods:[],flights:[]};
assert.equal(demandChartProjection(s,empty).selected,-1);assert.match(demandMarkup(s,empty,0,String),/Chưa có sổ kỳ/);
const r={periods:Array.from({length:120},(_,period)=>({period,demand:period===0?5:0,capacity:period<3?0:7,scheduled:period===3?5:0,backlog:period<3?5:0})),flights:[{id:'A<&"',etot:0,ctot:180,delay:180}]};
const html=demandMarkup(s,r,60,String,{selectedFlight:'A<&"',visibleSeries:['backlog']});
assert(!/NaN|Infinity/.test(html));assert.match(html,/data-chart-period="119"/);
assert.match(html,/data-chart-layer="scheduled" hidden/);assert.match(html,/data-chart-series="backlog" aria-pressed="true"/);
assert.match(html,/A&lt;&amp;&quot;/);assert.match(html,/data-chart-clock/);
assert.equal((html.match(/role="button" tabindex="0" aria-label="Xem kỳ/g)||[]).length,120);
""")


if __name__ == '__main__':
    unittest.main()

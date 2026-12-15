"""Huang charts preserve computed values, search limits, and export provenance."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest


WEB = Path(__file__).resolve().parents[1] / 'web'
SETUP = r"""
import assert from 'node:assert/strict';
let chunks=[];for await(const c of process.stdin)chunks.push(c);
const p=JSON.parse(Buffer.concat(chunks));
const {huangChartProjection,chartMarkup,huangCsv}=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));
const method=(name,status,value,verification='pass')=>({name,status,verification_status:verification,metrics:{cost:value,td:value/2,af:2,ad:value/4,load:3,objective:value+3,cost_exact:'301/3',objective_exact:'310/3'},quotas:[[1,2],[2,1]]});
const caseAt=(x,status='ok',value=100,verification='pass')=>({id:'duration-'+x,suite:'duration',label:'Ca '+x,x,capacities:Array(x).fill(31),input_sha256:'abc',elapsed_seconds:.25,methods:[method('E-MIT',status,value,verification),method('Rate-based','ok',value+10),method('Need-based','ok',value+20)]});
"""


@unittest.skipUnless(shutil.which('node'), 'Node is needed to verify research chart projections.')
class HuangViewTests(unittest.TestCase):
    def node(self, code):
        return subprocess.run(
            ['node', '--input-type=module', '-e', SETUP + code],
            input=json.dumps({'source': (WEB / 'huang.js').read_text(encoding='utf-8')}),
            text=True, encoding='utf-8', capture_output=True, check=True, timeout=20,
        )

    def test_limits_are_gaps_and_unknown_oracle_does_not_erase_actual_schedule(self):
        self.node(r"""
const rows=[caseAt(2),caseAt(3,'ok',120,'unknown'),caseAt(4,'resource_limit',999),caseAt(5,'resource_limit',999)];
const before=JSON.stringify(rows),chart=huangChartProjection(rows,'cost');
assert.deepEqual(chart.series[0].points.map(v=>v.value),[100,120,null,null]);
assert.deepEqual(chart.series[1].points.map(v=>v.value),[110,130,1009,1009]);
assert.equal(JSON.stringify(rows),before);
assert(chart.series.flatMap(s=>s.points).every(q=>Number.isFinite(q.x)&&(q.y===null||Number.isFinite(q.y))));
""")

    def test_render_never_connects_across_missing_or_failed_verification(self):
        self.node(r"""
const rows=[caseAt(2),caseAt(3,'resource_limit',999),caseAt(4,'ok',130),caseAt(5,'ok',140,'fail')];
const html=chartMarkup(rows,'cost','duration-2');
const paths=[...html.matchAll(/<path d="([^"]+)"[^>]+stroke="#49d6bb"/g)].map(m=>m[1]);
assert.equal(paths.length,2);assert(paths.every(path=>!path.includes('L')));
assert.equal(huangChartProjection(rows).series[0].points[3].value,null);
assert(html.includes('Need-based*'));assert(html.includes('tabindex="0"'));
assert(!html.includes('NaN'));assert(!html.includes('Infinity'));
""")

    def test_empty_and_zero_results_have_finite_scale(self):
        self.node(r"""
for(const rows of [[],[caseAt(2,'ok',0)],[caseAt(2,'resource_limit',0)]]){
const p=huangChartProjection(rows);assert(p.max>p.min);assert(Number.isFinite(p.max));
assert(!chartMarkup(rows,'cost',null).includes('NaN'));
}
assert(chartMarkup([],'cost',null).includes('Chạy thí nghiệm'));
""")

    def test_csv_keeps_numeric_precision_provenance_and_limit_status(self):
        self.node(r"""
const c=caseAt(2,'ok',100.33333333333333);c.id='case,"quoted"';
const missing=caseAt(4,'resource_limit',999);delete missing.methods[0].metrics;delete missing.methods[0].quotas;
const csv=huangCsv([c,missing]);
assert(csv.startsWith('\uFEFFsuite,case_id,capacities,input_sha256'));
assert(csv.includes('100.33333333333333'));assert(csv.includes('301/3'));assert(csv.includes('abc'));
const quote=String.fromCharCode(34);assert(csv.includes(quote+'case,'+quote.repeat(2)+'quoted'+quote.repeat(3)));assert(csv.includes('resource_limit'));
assert(!csv.includes('undefined'));assert(!csv.includes('NaN'));
assert.equal(csv.split('\r\n').length,7);
""")


if __name__ == '__main__':
    unittest.main()

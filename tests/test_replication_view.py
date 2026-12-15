"""A numerical match must not become a claim of original-author replication."""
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
const {inspectReplicationText,replicationProjection,replicationResultMarkup}=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));
"""


@unittest.skipUnless(shutil.which('node'), 'Node is needed for replication view checks.')
class ReplicationViewTests(unittest.TestCase):
    def node(self, code):
        return subprocess.run(
            ['node', '--input-type=module', '-e', SETUP + code],
            input=json.dumps({'source': (WEB / 'replication.js').read_text(encoding='utf-8')}),
            text=True, encoding='utf-8', capture_output=True, check=True, timeout=20,
        )

    def test_bom_packet_and_plain_input_are_inspected_without_mutating_raw_text(self):
        self.node(r"""
const packet={schema_version:'huang-replication-v1',scenario:{flights:[{id:'A'}]},provenance:{kind:'author_provided'}};
const raw='\uFEFF'+JSON.stringify(packet,null,2).replaceAll('\n','\r\n'),before=raw;
const input=inspectReplicationText(raw);
assert.equal(input.flights,1);assert.equal(input.kind,'author_provided');assert.equal(raw,before);
const plain=inspectReplicationText('{"flights":[]}');assert.equal(plain.kind,'unknown');assert.equal(plain.flights,0);
for(const text of ['null','[]','{'])assert.throws(()=>inspectReplicationText(text));
""")

    def test_matching_numbers_and_client_claims_never_promote_replication_verdict(self):
        self.node(r"""
const report={status:'blocked_missing_original_data',summary:'Thiếu dữ liệu gốc',original:true,
  gates:{internal:{status:'pass',detail:'Đúng phép tính'},source:{status:'unknown',detail:'Nguồn chưa xác minh'}},
  numeric:{status:'match_at_reported_precision',rows:[{key:'cost',label:'Cost',published:123,computed:123,computed_exact:'123',match_at_reported_precision:true}]}};
const before=JSON.stringify(report),projection=replicationProjection(report),html=replicationResultMarkup(report);
assert.equal(projection.status,'blocked_missing_original_data');assert(projection.verdict.includes('Chưa xác nhận'));
assert(html.includes('Khớp mức hiển thị'));assert(html.includes('chưa xác minh nguồn'));
assert(!html.includes('Đã tái lập'));assert.equal(JSON.stringify(report),before);
assert(replicationProjection({status:'pass'}).verdict.includes('Chưa đủ căn cứ'));
""")

    def test_missing_result_does_not_invent_zero_or_enable_replay(self):
        self.node(r"""
const report={status:'blocked_configuration',numeric:{rows:[{key:'cost',label:'Cost',published:99,computed:null,replay:null}]}};
const projection=replicationProjection(report),html=replicationResultMarkup(report);
assert.equal(projection.rows[0].computed,null);assert.equal(projection.rows[0].replay,null);
assert(html.includes('id="replication-replay" disabled'));assert(html.includes('>—</td>'));
assert(!html.includes('NaN'));assert(!html.includes('Infinity'));assert(!html.includes('undefined'));
""")

    def test_backend_values_exact_deltas_and_untrusted_text_are_preserved_safely(self):
        self.node(r"""
const report={status:'blocked_missing_original_data',summary:'<script>bad()</script>',input_sha256:'abc',dataset_sha256:'def',
  submitted_document:{sha256:'raw123'},bundle:{scenario:{}},
  numeric:{rule_note:'Quy ước hiển thị',rows:[{key:'cost',label:'<b>Cost</b>',published:101,computed:100.33333333333333,
  computed_exact:'301/3',computed_delta_exact:'-2/3',computed_reported:'100',match_at_reported_precision:false,
  replay:102.66666666666667,replay_exact:'308/3',replay_delta_exact:'5/3'}]}};
const html=replicationResultMarkup(report);
assert(html.includes('100,333333'));assert(html.includes('301/3'));assert(html.includes('-2/3'));assert(html.includes('raw123'));
assert(html.includes('Khác mức hiển thị'));assert(html.includes('Hậu kiểm riêng'));
assert(html.includes('&lt;script&gt;'));assert(!html.includes('<script>'));assert(html.includes('&lt;b&gt;Cost&lt;/b&gt;'));
""")


if __name__ == '__main__':
    unittest.main()

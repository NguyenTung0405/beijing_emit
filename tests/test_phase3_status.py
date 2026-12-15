"""Real limited/infeasible bundles must not be presented as the same verdict."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which('node'), 'Node needed for the presentation regression.')
class Phase3StatusTests(unittest.TestCase):
    def test_actual_limited_and_infeasible_results_have_different_claims(self):
        source = (ROOT / 'web/academy.js').read_text(encoding='utf-8')
        source = '\n'.join(line for line in source.splitlines() if not line.startswith('import '))
        limited = json.loads((ROOT / 'evidence/huang-2026-10-20/engine-suite/cases/duration-4.json').read_text(encoding='utf-8'))
        from beijing_emit.scenarios import get_scenarios
        from beijing_emit.solver import run
        small = run(get_scenarios()[1])
        empty = run(get_scenarios()[4])
        payload = {'source': source, 'limited': limited['results'][0], 'small': small['results'][0], 'empty': empty['results'][0]}
        script = r'''
import assert from 'node:assert/strict';
let chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);
const p=JSON.parse(Buffer.concat(chunks));
const {phase3State}=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));
const limit=phase3State(p.limited,null),empty=phase3State(p.empty,null);
assert.equal(limit.kind,'unfinished');assert.equal(limit.hasPath,false);
assert(limit.message.includes('Chưa thể kết luận'));assert(!limit.message.includes('Không có đường'));
assert.equal(empty.kind,'infeasible');assert(empty.message.includes('tập ứng viên'));
const chosen=phase3State(p.small,p.small.trace.find(t=>t.phase===3));
assert.equal(chosen.kind,'chosen');assert.equal(chosen.hasPath,true);
'''
        subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(payload),
                       text=True, encoding='utf-8', capture_output=True, check=True, timeout=20)


if __name__ == '__main__':
    unittest.main()

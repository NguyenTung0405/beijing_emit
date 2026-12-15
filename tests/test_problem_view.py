"""Check presentation semantics against source ETOT and the immutable result ledger."""
import copy
import hashlib
import json
import shutil
import subprocess
import unittest
from fractions import Fraction
from pathlib import Path
from beijing_emit.scenarios import get_scenarios

ROOT=Path(__file__).resolve().parents[1]
NODE='''let chunks=[];for await(const c of process.stdin)chunks.push(c);
const p=JSON.parse(Buffer.concat(chunks));
const {problemSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));
process.stdout.write(JSON.stringify(p.cases.map(c=>problemSnapshot(c.s,c.time,c.periods))));'''

@unittest.skipUnless(shutil.which('node'),'Node is optional and only needed for presentation JS tests.')
class ProblemViewTests(unittest.TestCase):
    def evaluate(self,cases):
        payload={'source':(ROOT/'web/problem.js').read_text(encoding='utf-8'),'cases':cases}
        r=subprocess.run(['node','--input-type=module','-e',NODE],input=json.dumps(payload),text=True,encoding='utf-8',capture_output=True,check=True)
        return json.loads(r.stdout)

    def test_all_scenarios_and_periods_match_source_and_solver_ledger(self):
        cases=[];expected=[]
        for s in get_scenarios():
            bundle=json.loads((ROOT/'evidence/review-2026-10-15'/('run-'+s['id']+'.json')).read_text(encoding='utf-8'))
            for r in bundle['results']:
                if r['status']!='ok':continue
                for p in r['periods']:
                    t=p['period'];count=sum(t*s['tau']<=Fraction(str(f['etot']))<(t+1)*s['tau'] for f in s['flights'])
                    self.assertEqual(count,p['demand'])
                    cases.append({'s':s,'time':t*s['tau'],'periods':len(r['periods'])})
                    expected.append((s['normal_capacity'],count,p['capacity'],count-p['capacity'],p['corridors']))
        for got,(cn,d,ct,gap,corridors) in zip(self.evaluate(cases),expected):
            self.assertEqual((got['normal'],got['demand'],got['capacity'],got['gap']),(cn,d,ct,gap))
            self.assertEqual([c['demand'] for c in got['corridors']],[c['demand'] for c in corridors])

    def test_preview_boundary_recovery_and_final_scrub(self):
        s=get_scenarios()[1]
        got=self.evaluate([{'s':s,'time':t,'periods':2} for t in (0,59.999999,60,120)])
        self.assertEqual([(x['period'],x['normal'],x['demand'],x['capacity'],x['gap']) for x in got],
                         [(0,7,5,3,2),(0,7,5,3,2),(1,7,0,7,-7),(1,7,0,7,-7)])
        self.assertEqual([c['normal'] for c in got[0]['corridors']],[4,3])
        self.assertEqual([c['demand'] for c in got[0]['corridors']],[3,2])
        self.assertEqual(self.evaluate([{'s':s,'time':0,'periods':0}])[0]['gap'],2)

    def test_edits_and_invalid_input_never_reuse_old_values(self):
        s=copy.deepcopy(get_scenarios()[1]);s['flights'][1]['etot']=60;s['data_periods']=2;s['capacities']=[2]
        got=self.evaluate([{'s':s,'time':t,'periods':0} for t in (0,60)])
        self.assertEqual([(x['demand'],x['capacity'],x['gap']) for x in got],[(4,2,2),(1,7,-6)])
        invalid=copy.deepcopy(s);invalid['flights'][0]['etot']='bad'
        self.assertEqual(self.evaluate([{'s':x,'time':0,'periods':0} for x in (None,{},invalid)]),[None,None,None])

    def test_v012_scientific_core_bytes_unchanged(self):
        baseline=json.loads((ROOT/'evidence/ui-problem-2026-10-16/baseline.json').read_text(encoding='utf-8'))
        for name,digest in baseline['core_sha256'].items():
            with self.subTest(file=name):self.assertEqual(hashlib.sha256((ROOT/name).read_bytes()).hexdigest(),digest)

if __name__=='__main__':unittest.main()

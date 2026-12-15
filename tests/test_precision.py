"""Mutation tests against independent arithmetic, not tests mirroring solver code."""
import copy
import json
import math
import unittest
from fractions import Fraction
from pathlib import Path
from beijing_emit.scenarios import get_scenarios,scenario,flight
from beijing_emit.solver import run
from beijing_emit.verifier import verify_result,trace_numeric_audit,global_audit,verify_bundle

def numeric_mutations(base):
    for method in [base]:
        for group,key in [('metrics','cost'),('metrics','td'),('metrics','objective'),('flight','ctot'),('flight','cost')]:
            original=method['metrics'][key] if group=='metrics' else method['flights'][-1][key]
            for size in (0.1,0.001,0.00001,0.000000001,'one_ulp'):
                for sign in (-1,1):
                    mutant=copy.deepcopy(method); target=mutant['metrics'] if group=='metrics' else mutant['flights'][-1]
                    value=math.nextafter(float(original),math.inf*sign) if size=='one_ulp' else original+sign*size
                    if value==original: continue # Addition smaller than binary64 resolution is not observable.
                    target[key]=value
                    yield {'field':group+'.'+key,'size':str(size),'sign':sign,'original':original,'mutated':value},mutant

class PrecisionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scenarios={s['id']:s for s in get_scenarios()};cls.bundle=run(cls.scenarios['huang'])

    def test_representable_mutations_all_methods(self):
        for base in self.bundle['results']:
            for info,mutant in numeric_mutations(base):
                with self.subTest(method=base['name'],**info):
                    self.assertTrue(any(c['status']=='fail' for c in verify_result(self.scenarios['huang'],mutant)))

    def test_exact_fields_detect_changes_smaller_than_ulp(self):
        base=self.bundle['results'][0]
        for group,key in [('metrics','cost_exact'),('metrics','objective_exact'),('flight','ctot_exact'),('flight','delay_exact'),('flight','cost_exact')]:
            r=copy.deepcopy(base);target=r['metrics'] if group=='metrics' else r['flights'][-1]
            old=Fraction(target[key]);new=old+Fraction(1,10**30);self.assertEqual(float(old),float(new))
            target[key]=str(new)
            with self.subTest(group=group,key=key): self.assertTrue(any(c['status']=='fail' for c in verify_result(self.scenarios['huang'],r)))

    def test_nonfinite_and_missing_numbers_fail_without_crashing(self):
        for val in (math.inf,-math.inf,math.nan,None,True,'930942.2646475257'):
            r=copy.deepcopy(self.bundle['results'][0]);r['metrics']['cost']=val
            self.assertTrue(any(c['status']=='fail' for c in verify_result(self.scenarios['huang'],r)))
        r=copy.deepcopy(self.bundle['results'][0]);del r['flights'][0]['ctot']
        self.assertTrue(any(c['status']=='fail' for c in verify_result(self.scenarios['huang'],r)))

    def test_trace_numeric_mutations(self):
        s=self.scenarios['huang'];base=self.bundle['results'][0]
        for path in [('trace',0,'surrogate_cost'),('trace',0,'dp',4,'52'),('trace',1,'corridors',0,'candidates',0,'cost'),
                     ('trace',1,'corridors',0,'candidates',0,'weight'),('trace',2,'chosen_path',0,'edge_weight'),('trace',2,'objective')]:
            r=copy.deepcopy(base);target=r
            for part in path[:-1]:target=target[part]
            target[path[-1]]=math.nextafter(target[path[-1]],math.inf)
            with self.subTest(path=path):self.assertEqual(trace_numeric_audit(s,r)['status'],'fail')

    def test_positive_subthreshold_delay_counts_as_affected(self):
        s=scenario('precision','precision',[3],[1],[flight('TINY','COR1',59.999999999,'L',0)],1,'Test precision only','Not a presentation benchmark')
        b=run(s);self.assertEqual(b['results'][0]['metrics']['af'],1)
        self.assertEqual(Fraction(b['results'][0]['flights'][0]['delay_exact']),Fraction(1,10**9))
        self.assertEqual(b['verification']['methods'][0]['status'],'pass')

    def test_tiny_positive_gap_is_not_optimum(self):
        s=copy.deepcopy(self.scenarios['balanced']);s['beta']=1e-12
        b=run(s);g=b['verification']['global']
        self.assertEqual(Fraction(g['gap_exact']),Fraction(1,500000000000))
        self.assertFalse(g['emit_globally_optimal'])

    def test_v011_six_inputs_and_results_unchanged(self):
        root=Path(__file__).resolve().parents[1]/'evidence'
        for key,s in self.scenarios.items():
            old_input=json.loads((root/'inputs'/f'{key}.json').read_text(encoding='utf-8'));self.assertEqual(s,old_input)
            old=json.loads((root/f'run-{key}.json').read_text(encoding='utf-8'));new=run(s)
            for a,b in zip(old['results'],new['results']):
                with self.subTest(scenario=key,method=a['name']):
                    self.assertEqual(a,b) # No changes to quota, schedule, costs or trace for existing inputs.

if __name__=='__main__':unittest.main()

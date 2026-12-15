import copy
import random
import unittest
from unittest.mock import patch
from fractions import Fraction
from beijing_emit.model import validate, mit, load, schedule_corridor, evaluate, InputError, Infeasible
from beijing_emit.scenarios import get_scenarios, scenario, flight
from beijing_emit.solver import run, binary_baffles, phase3, ResourceLimit
from beijing_emit.verifier import verify_result

class ResearchTests(unittest.TestCase):
    def setUp(self): self.fixtures={s['id']:s for s in get_scenarios()}

    def test_hand_computation(self):
        bundle=run(self.fixtures['hand']); r=bundle['results'][0]
        self.assertEqual(r['quotas'],[[2],[1]])
        self.assertEqual({x['id']:x['ctot'] for x in r['flights']}, {'A01':0,'A02':30,'A03':60,'B01':0,'B02':60})
        self.assertAlmostEqual(r['metrics']['td'],146)
        self.assertEqual(r['metrics']['af'],3)
        self.assertAlmostEqual(r['metrics']['cost'],146*208/60)
        self.assertEqual(r['metrics']['load'],8)
        self.assertEqual(bundle['verification']['methods'][0]['status'],'pass')

    def test_exact_slots_figure4(self):
        s=scenario('x','x',[8],[4,3,4],[flight(f'f{i+1}','COR1',e,'L',0) for i,e in enumerate([0,7,14,21,28,35,42,49,56,60,70,80,81])],3,'synthetic','')
        rows,_=schedule_corridor(s,s['corridors'][0],[4,3,4])
        self.assertEqual([r['ctot'] for r in rows[:12]],[0,15,30,45,60,80,100,120,135,150,165,180])
        self.assertEqual(rows[12]['ctot'],187.5) # paper's 7 minutes is not used

    def test_figure6_exact_six(self):
        qs=[q for bits,q in binary_baffles(3,3)]
        self.assertEqual(qs,[[0,1,2],[0,2,1],[1,1,1],[0,3,0],[1,2,0],[2,1,0]])
        self.assertNotIn([3,0,0],qs)

    def test_mit_distinct_from_slot(self):
        self.assertEqual(mit(60,8),4)
        self.assertEqual(mit(60,7),5)
        self.assertEqual(mit(60,9),4)
        self.assertEqual(mit(60,30),Fraction(109,60))
        self.assertIsNone(mit(60,0))

    def test_table2_orientation_after_ceiling(self):
        self.assertEqual(mit(15,8,'M','L'),Fraction(88,60))
        self.assertEqual(mit(15,8,'L','M'),1) # ceiling 1 minute dominates 59 seconds

    def test_load_has_recovery(self):
        self.assertEqual(load([8,8],16),64)

    def test_zero_capacity(self):
        b=run(self.fixtures['zero']); r=b['results'][0]
        self.assertTrue(all(x['ctot']>=60 for x in r['flights']))
        self.assertEqual(r['periods'][0]['scheduled'],0)
        self.assertEqual(b['verification']['methods'][0]['status'],'pass')

    def test_empty_baffles_and_global_feasibility(self):
        b=run(self.fixtures['baffle-empty'])
        self.assertEqual(b['results'][0]['status'],'infeasible_candidates')
        self.assertEqual(len(b['results'][0]['trace']),2)
        self.assertEqual(b['verification']['global']['matrices'],1)
        self.assertIsNotNone(b['verification']['global']['best'])

    def test_recalculate_changed_input(self):
        s=copy.deepcopy(self.fixtures['hand']); first=run(s)['results'][0]
        s['flights'][0]['important']=20; changed=run(s)['results'][0]
        # A zero-delay first flight is unaffected: change a delayed flight as well.
        s['flights'][1]['important']=20; last=run(s)['results'][0]
        self.assertNotEqual(first['metrics']['objective'],last['metrics']['objective'])
        self.assertEqual(first['metrics']['objective'],changed['metrics']['objective'])

    def test_mutated_result_is_rejected(self):
        s=self.fixtures['hand']; r=run(s)['results'][0]
        r['flights'][1]['ctot']=-1
        self.assertTrue(any(c['status']=='fail' for c in verify_result(s,r)))

    def test_mutated_cost_is_rejected(self):
        s=self.fixtures['recovery']; r=run(s)['results'][0]
        r['metrics']['cost']+=100
        self.assertTrue(any(c['status']=='fail' for c in verify_result(s,r)))

    def test_invalid_inputs_and_strict_bound(self):
        for mutate,exc in [
            (lambda s:s['capacities'].__setitem__(0,6),Infeasible),
            (lambda s:s['flights'][0].__setitem__('etot',60),InputError),
            (lambda s:s['flights'][0].__setitem__('ordinary',-1),InputError),
            (lambda s:s['flights'][0].__setitem__('id',s['flights'][1]['id']),InputError),
            (lambda s:s.__setitem__('alpha',float('nan')),InputError),
            (lambda s:s.__setitem__('normal_capacity',10),InputError),
        ]:
            s=copy.deepcopy(self.fixtures['hand']); mutate(s)
            with self.assertRaises(exc): validate(s)

    def test_midnight_and_boundary(self):
        s=scenario('x','x',[4],[1],[flight('f','COR1',60,'L',0)],2,'synthetic','')
        r=run(s)['results'][0]
        self.assertEqual(r['flights'][0]['period'],1)
        self.assertEqual(r['flights'][0]['ctot'],60)
        self.assertEqual(r['periods'][0]['demand'],0)

    def test_no_flights(self):
        s=copy.deepcopy(self.fixtures['hand']); s['flights']=[]
        b=run(s); r=b['results'][0]
        self.assertEqual(r['metrics']['ad'],0)
        self.assertEqual(r['metrics']['af'],0)
        self.assertEqual(b['verification']['methods'][0]['status'],'pass')

    def test_huang_inputs_and_oracles(self):
        b=run(self.fixtures['huang'])
        self.assertEqual(len(self.fixtures['huang']['flights']),184)
        self.assertEqual(b['results'][0]['status'],'ok')
        self.assertEqual(b['verification']['methods'][0]['status'],'pass')
        self.assertTrue(all(x['status']=='pass' for x in b['verification']['methods']))

    def test_random_small_independent_enumeration(self):
        rng=random.Random(2019)
        for index in range(40):
            T=rng.choice([1,2,3]); caps=[rng.randrange(0,5) for _ in range(T)]
            fs=[flight(f'R{j}',f'COR{rng.randrange(1,3)}',rng.randrange(T*60),'H' if j%3==0 else 'M',j*2,j%2) for j in range(rng.randrange(0,10))]
            s=scenario('random','random',[3,3],caps,fs,T,'generated','seed=2019')
            b=run(s)
            self.assertFalse(any(m['status']=='fail' for m in b['verification']['methods']),f'case {index}: {b["verification"]}')
            self.assertEqual(b['verification']['global']['status'],'pass')

    def test_candidate_graph_needs_capacity_state(self):
        s=copy.deepcopy(self.fixtures['recovery']); s['capacities']=[2,2]
        candidates=[
            [{'quota':[2,0],'weight':Fraction(0)}, {'quota':[0,2],'weight':Fraction(10)}],
            [{'quota':[2,0],'weight':Fraction(1)}, {'quota':[0,2],'weight':Fraction(4)}],
        ]
        q,trace=phase3(s,candidates)
        self.assertEqual(q,[[2,0],[0,2]])
        self.assertEqual(trace['objective'],4)

    def test_count_recovery_differs_from_slot_recovery(self):
        s=scenario('late','late',[3],[1],[flight('late','COR1',59,'L',0)],1,'synthetic','')
        b=run(s); m=b['results'][0]['metrics']
        self.assertEqual(m['recovery_count'],[0])
        self.assertEqual(m['recovery_schedule'],[1])
        self.assertEqual(b['verification']['methods'][0]['status'],'pass')

    def test_search_limit_never_claims_optimum(self):
        with patch('beijing_emit.solver.MAX_SEARCH_NODES',0):
            b=run(self.fixtures['hand'])
        self.assertEqual(b['results'][0]['status'],'resource_limit')
        self.assertNotIn('metrics',b['results'][0])

    def test_combination_limit_never_truncates(self):
        with patch('beijing_emit.solver.MAX_CANDIDATES',0):
            b=run(self.fixtures['hand'])
        self.assertEqual(b['results'][0]['status'],'resource_limit')
        self.assertNotIn('metrics',b['results'][0])

    def test_no_path_preserves_infeasible_state(self):
        s=copy.deepcopy(self.fixtures['recovery']); s['capacities']=[2,2]
        candidates=[[{'quota':[2,0],'weight':Fraction(0)}],[{'quota':[2,0],'weight':Fraction(0)}]]
        with self.assertRaises(Infeasible): phase3(s,candidates)

    def test_deterministic_same_input(self):
        self.assertEqual(run(self.fixtures['huang']),run(self.fixtures['huang']))

    def test_halfhour_unit_conversion(self):
        s=copy.deepcopy(self.fixtures['hand']); s['tau']=30
        b=run(s); r=b['results'][0]
        self.assertAlmostEqual(r['metrics']['td'],71)
        self.assertAlmostEqual(r['metrics']['cost'],71*208/60)
        self.assertEqual(b['verification']['methods'][0]['status'],'pass')

    def test_wrong_but_feasible_baseline_choice_is_rejected(self):
        s=self.fixtures['recovery']; b=run(s)
        fake={**evaluate(s,b['results'][0]['quotas'],'Rate-based'),'status':'ok'}
        checks=verify_result(s,fake)
        self.assertTrue(any(c['key']=='Quy tắc đối chứng / làm tròn độc lập' and c['status']=='fail' for c in checks))
        self.assertTrue(any(c['key']=='CTOT / RBS / slot (8)' and c['status']=='pass' for c in checks))

if __name__=='__main__': unittest.main()

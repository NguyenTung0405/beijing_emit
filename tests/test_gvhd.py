"""Scientific regression, explanations, input derivation and HTTP boundaries."""
import copy
import hashlib
import json
import shutil
import subprocess
import threading
import unittest
import urllib.error
import urllib.request
from fractions import Fraction
from http.server import ThreadingHTTPServer
from pathlib import Path
from beijing_emit.scenarios import get_scenarios
from beijing_emit.solver import run
from beijing_emit.model import InputError
from beijing_emit.teaching import teaching_summary,value_probe,manual_evaluation
from beijing_emit.server import Handler

ROOT=Path(__file__).resolve().parents[1]

class QuietHandler(Handler):
    def log_message(self,*args):pass


class GvhdResearchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scenarios=get_scenarios();cls.bundles={s['id']:run(s) for s in cls.scenarios}

    def test_all_six_full_results_equal_accepted_v012_ui(self):
        for key,b in self.bundles.items():
            old=json.loads((ROOT/'evidence/ui-problem-2026-10-16'/('api-run-'+key+'.json')).read_text(encoding='utf-8'))
            with self.subTest(scenario=key):self.assertEqual(b['results'],old['results'])

    def test_four_scientific_core_files_unchanged(self):
        record=json.loads((ROOT/'evidence/v0.1.3-GVHD/baseline.json').read_text(encoding='utf-8'))
        for name,digest in record['protected_core_sha256'].items():
            self.assertEqual(hashlib.sha256((ROOT/name).read_bytes()).hexdigest(),digest,name)

    def test_pooled_value_probe_reconstructs_every_flight_and_exact_sum(self):
        s=self.bundles['recovery']['scenario']
        for corridor,n,cost in [('COR1',6,Fraction(73223,15)),('COR2',1,Fraction(21350,3))]:
            p=value_probe(s,corridor,n)
            self.assertEqual(Fraction(p['cost_exact']),cost)
            self.assertEqual(sum((Fraction(f['cost_exact']) for f in p['flights']),Fraction(0)),cost)
            for f in p['flights']:
                self.assertEqual(f['unit_rate'],f['aircraft_rate']+50*f['ordinary']+100*f['important'])
                self.assertEqual(Fraction(f['cost_exact']),Fraction(f['delay_exact'])*f['unit_rate']/60)
        final=next(f for f in self.bundles['recovery']['results'][0]['flights'] if f['id']=='B01')
        pooled=next(f for f in value_probe(s,'COR2',1)['flights'] if f['id']=='B01')
        self.assertEqual(final['ctot']-pooled['ctot'],60)

    def test_invalid_value_probes_rejected(self):
        s=self.scenarios[1]
        for cid,n in [('missing',0),('COR1',-1),('COR1',True),('COR1',9999)]:
            with self.assertRaises(InputError):value_probe(s,cid,n)

    def test_baffles_and_small_graph_explanations_keep_solver_decisions(self):
        for key,b in self.bundles.items():
            t=teaching_summary(b['scenario'],b)
            for path in t['paths']:
                self.assertEqual(path['feasible'],path['quota_sums']==b['scenario']['capacities'])
                if path['chosen']:
                    self.assertTrue(path['feasible'])
                    self.assertEqual(path['objective_exact'],b['results'][0]['metrics']['objective_exact'])
            if t['paths'] and b['results'][0]['status']=='ok':
                chosen=next(p for p in t['paths'] if p['chosen'])
                self.assertEqual(chosen['objective'],min(p['objective'] for p in t['paths'] if p['feasible']))
        empty=teaching_summary(self.bundles['baffle-empty']['scenario'],self.bundles['baffle-empty'])
        self.assertEqual(empty['paths'],[])

    def test_post_evaluation_never_reoptimizes_or_hides_losing_metrics(self):
        b=self.bundles['hand'];before=copy.deepcopy(b);t=teaching_summary(b['scenario'],b)
        self.assertEqual(b,before)
        self.assertEqual([(x['with_recovery'],x['imbalance_only']) for x in t['load_post_evaluation']],[(8,0)]*3)
        s=self.bundles['balanced'];rows=teaching_summary(s['scenario'],s)['comparison']
        self.assertFalse(next(r for r in rows['objective'] if r['method']=='E-MIT')['best'])
        self.assertTrue(all(r['percent_from_rate'] is None for r in rows['cost']))

    def test_manual_quota_evaluation_is_independent_and_verified(self):
        s=self.bundles['hand']['scenario'];before=copy.deepcopy(self.bundles['hand'])
        m=manual_evaluation(s,[[3],[0]])
        self.assertEqual(m['verification']['status'],'pass')
        self.assertEqual(m['result']['name'],'Quota thủ công')
        self.assertEqual(Fraction(m['result']['metrics']['cost_exact']),Fraction(10192,15))
        self.assertEqual(m['result']['metrics']['load'],10)
        self.assertEqual(self.bundles['hand'],before)
        for qs in ([[3],[1]],[[4],[-1]],[[True],[2]],[[2]],[[1.5],[1.5]],[[2,0],[1]]):
            with self.assertRaises(InputError):manual_evaluation(s,qs)

    def test_backend_ledgers_separate_gap_backlog_and_empty_slots(self):
        b=self.bundles['recovery'];t=teaching_summary(b['scenario'],b)
        p=t['period_ledgers']['E-MIT'][1]
        self.assertEqual((p['demand'],p['capacity'],p['backlog_in'],p['scheduled'],p['backlog']),(4,4,2,3,3))
        self.assertEqual(p['available_demand'],6)
        s=copy.deepcopy(self.bundles['hand']['scenario']);s['flights']=[];s['capacities']=[0]
        z=run(s)
        self.assertTrue(all(r['status']=='ok' for r in z['results']))
        self.assertTrue(all(r['metrics']['cost']==0 for r in z['results']))


@unittest.skipUnless(shutil.which('node'),'Node needed for input-selection JS test only.')
class GvhdSelectionTests(unittest.TestCase):
    def test_deterministic_subsets_preserve_all_flight_fields_and_reset(self):
        source=(ROOT/'web/controls.js').read_text(encoding='utf-8')
        payload={'source':source,'scenarios':get_scenarios()}
        js='''let a=[];for await(const c of process.stdin)a.push(c);let p=JSON.parse(Buffer.concat(a));
const {balancedCounts,deriveScenario,flightBuckets}=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));
let out=p.scenarios.map(s=>[0,Math.min(1,s.flights.length),Math.floor(s.flights.length/2),s.flights.length].map(n=>{
let counts=balancedCounts(s,n),r=deriveScenario(s,counts,s.capacities);return {n,r,counts};}));process.stdout.write(JSON.stringify(out));'''
        completed=subprocess.run(['node','--input-type=module','-e',js],input=json.dumps(payload),text=True,encoding='utf-8',capture_output=True,check=True)
        for base,cases in zip(payload['scenarios'],json.loads(completed.stdout)):
            for case in cases:
                derived=case['r'];self.assertEqual(len(derived['flights']),case['n'])
                self.assertEqual(len({f['id'] for f in derived['flights']}),case['n'])
                for flight in derived['flights']:self.assertIn(flight,base['flights'])
                if case['n']==len(base['flights']):self.assertEqual(derived,base)
                elif base['flights']:
                    self.assertEqual(set(derived['derivation']['retained_ids'])|set(derived['derivation']['excluded_ids']),{f['id'] for f in base['flights']})

    def test_playback_time_units_and_schematic_positions(self):
        source=(ROOT/'web/playback.js').read_text(encoding='utf-8')
        js="""const {advanceMinutes,flightVisualState}=await import('data:text/javascript;base64,'+Buffer.from(process.argv[1]).toString('base64'));
let f={etot:10,ctot:20};process.stdout.write(JSON.stringify({one:advanceMinutes(0,1000,1,100),fast:advanceMinutes(0,1000,15,100),end:advanceMinutes(9,60000,30,10),states:[0,10,14,17,20].map(t=>flightVisualState(f,t))}));"""
        r=json.loads(subprocess.check_output(['node','--input-type=module','-e',js,source],text=True))
        self.assertEqual(r['one'],1/60);self.assertEqual(r['fast'],0.25);self.assertEqual(r['end'],10)
        self.assertEqual([x['state'] for x in r['states']],['future','waiting','waiting','moving','assigned'])
        self.assertEqual(r['states'][3]['progress'],0.5)


class GvhdHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),QuietHandler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()
        cls.base=f'http://127.0.0.1:{cls.server.server_port}'
    @classmethod
    def tearDownClass(cls):cls.server.shutdown();cls.server.server_close();cls.thread.join()
    def request(self,path,data=None,origin=None):
        headers={'Content-Type':'application/json'}
        if origin:headers['Origin']=origin
        request=urllib.request.Request(self.base+path,data=json.dumps(data).encode() if data is not None else None,headers=headers)
        return urllib.request.urlopen(request,timeout=30)
    def test_offline_assets_and_reference_sources_are_local_and_available(self):
        for path,mime in [('/academy.js','javascript'),('/controls.js','javascript'),('/playback.js','javascript'),('/references/huang.pdf','application/pdf'),('/references/audit.md','text/plain'),('/references/spec.md','text/plain'),('/references/checklist.md','text/plain')]:
            with self.request(path) as r:self.assertEqual(r.status,200);self.assertIn(mime,r.headers['Content-Type'])
        with self.request('/api/research-notes') as r:self.assertEqual(len(json.load(r)['notes']),25)
        html=(ROOT/'web/index.html').read_text(encoding='utf-8')
        self.assertNotIn('cdn.',html);self.assertNotIn('fonts.googleapis',html)
    def test_live_probe_bound_to_input_sha_and_immutable_original_run(self):
        s=get_scenarios()[1]
        with self.request('/api/run',s) as r:b=json.load(r)
        self.assertEqual(b['app_version'],'0.1.3-GVHD');self.assertIn('teaching',b)
        data={'scenario':s,'input_sha256':b['run']['input_sha256'],'corridor':'COR1','resource':2}
        with self.request('/api/value-probe',data) as r:p=json.load(r)
        self.assertEqual(p['input_sha256'],b['run']['input_sha256'])
        data['scenario']=copy.deepcopy(s);data['scenario']['flights']=s['flights'][:-1]
        with self.assertRaises(urllib.error.HTTPError) as error:self.request('/api/value-probe',data)
        self.assertEqual(error.exception.code,422)
        error.exception.close()
    def test_new_endpoint_rejects_cross_origin_and_bad_resource(self):
        s=get_scenarios()[1]
        data={'scenario':s,'input_sha256':hashlib.sha256(json.dumps(s,sort_keys=True,ensure_ascii=False).encode()).hexdigest(),'corridor':'COR1','resource':True}
        with self.assertRaises(urllib.error.HTTPError) as error:self.request('/api/value-probe',data,origin='https://example.invalid')
        self.assertEqual(error.exception.code,403)
        error.exception.close()
        with self.assertRaises(urllib.error.HTTPError) as error:self.request('/api/value-probe',data)
        self.assertEqual(error.exception.code,422)
        error.exception.close()

    def test_manual_endpoint_rejects_stale_hash_and_bad_quota(self):
        s=get_scenarios()[1]
        data={'scenario':s,'input_sha256':hashlib.sha256(json.dumps(s,sort_keys=True,ensure_ascii=False).encode()).hexdigest(),'quotas':[[3],[0]]}
        with self.request('/api/evaluate-quota',data) as response:b=json.load(response)
        self.assertEqual(b['verification']['status'],'pass');self.assertIn('quota_sha256',b)
        for field,value in [('input_sha256','stale'),('quotas',[[3],[1]])]:
            invalid={**data,field:value}
            with self.assertRaises(urllib.error.HTTPError) as error:self.request('/api/evaluate-quota',invalid)
            self.assertEqual(error.exception.code,422);error.exception.close()

    @unittest.skipUnless(shutil.which('node'),'Node needed for source-level DOM shim.')
    def test_frontend_source_state_against_live_http_without_browser(self):
        report=frontend_source_check(self.base)
        self.assertGreaterEqual(len(report['checks']),12)
        self.assertFalse(report['visual_acceptance'])


def frontend_source_check(base):
    """Execute app modules with a documented DOM shim and real local HTTP API."""
    payload={'base':base,'html':(ROOT/'web/index.html').read_text(encoding='utf-8'),
             'modules':{p.name:p.read_text(encoding='utf-8') for p in (ROOT/'web').glob('*.js')}}
    completed=subprocess.run(['node',str(ROOT/'tests/dom_harness.mjs')],input=json.dumps(payload),text=True,encoding='utf-8',capture_output=True,timeout=90)
    if completed.returncode:raise AssertionError(completed.stderr)
    return json.loads(completed.stdout)

if __name__=='__main__':unittest.main()

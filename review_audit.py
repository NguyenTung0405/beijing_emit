"""Evidence for the 15 October review, using immutable v0.1.1 as control."""
import copy
import hashlib
import json
import math
import types
import zipfile
from fractions import Fraction
from pathlib import Path
from .scenarios import get_scenarios
from .solver import run
from .verifier import verify_result,trace_numeric_audit
from .tests.test_precision import numeric_mutations

ROOT=Path(__file__).resolve().parent
OUT=ROOT/'evidence'/'review-2026-10-15'

def save(name,data):
    (OUT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8',newline='\n')

def failed(checks):return any(c['status']=='fail' for c in checks)

def main():
    OUT.mkdir(exist_ok=True)
    archives=(ROOT.parent/'BAN_LUU'/'v0.1.1'/'beijing_emit-0.1.1.zip',
              ROOT.parent/'beijing_emit-0.1.1.zip')
    archive=next((path for path in archives if path.is_file()),None)
    if archive is None:raise FileNotFoundError('Missing v0.1.1 archive: use BAN_LUU/v0.1.1 or the project parent directory.')
    baseline=json.loads((OUT/'baseline.json').read_text(encoding='utf-8'))
    assert hashlib.sha256(archive.read_bytes()).hexdigest()==baseline['zip_sha256'],'Baseline archive changed.'
    for filename,digest in baseline['inputs_sha256'].items():
        assert hashlib.sha256((ROOT/'evidence'/'inputs'/filename).read_bytes()).hexdigest()==digest,'Baseline input changed: '+filename
    with zipfile.ZipFile(archive) as z:old_source=z.read('beijing_emit/verifier.py')
    legacy=types.ModuleType('v011_verifier');exec(compile(old_source,'v0.1.1/verifier.py','exec'),legacy.__dict__)
    bundles={s['id']:run(s) for s in get_scenarios()};b=bundles['huang'];s=b['scenario']
    mutations=[]
    for base in b['results']:
        for info,mutant in numeric_mutations(base):
            checks=verify_result(s,mutant)
            mutations.append({**info,'method':base['name'],'legacy_detected':failed(legacy.verify_result(s,mutant)),
                              'detected':failed(checks),'failed_checks':[c['key'] for c in checks if c['status']=='fail']})
    exact=[]
    for group,key in [('metrics','cost_exact'),('metrics','objective_exact'),('flight','ctot_exact'),('flight','delay_exact'),('flight','cost_exact')]:
        r=copy.deepcopy(b['results'][0]);target=r['metrics'] if group=='metrics' else r['flights'][-1]
        before=Fraction(target[key]);target[key]=str(before+Fraction(1,10**30))
        exact.append({'field':group+'.'+key,'before':str(before),'after':target[key],
                      'same_binary64':float(before)==float(Fraction(target[key])),'detected':failed(verify_result(s,r))})
    traces=[]
    for path in [('trace',0,'surrogate_cost'),('trace',0,'dp',4,'52'),('trace',1,'corridors',0,'candidates',0,'cost'),
                 ('trace',1,'corridors',0,'candidates',0,'weight'),('trace',2,'chosen_path',0,'edge_weight'),('trace',2,'objective')]:
        r=copy.deepcopy(b['results'][0]);target=r
        for part in path[:-1]:target=target[part]
        before=target[path[-1]];target[path[-1]]=math.nextafter(before,math.inf)
        traces.append({'path':list(path),'before':before,'after':target[path[-1]],'detected':trace_numeric_audit(s,r)['status']=='fail'})
    save('mutations.json',{'legacy_source_sha256':hashlib.sha256(old_source).hexdigest(),'float_cases':mutations,
                          'exact_cases':exact,'trace_cases':traces,'summary':{'float_total':len(mutations),'float_detected':sum(x['detected'] for x in mutations),
                          'legacy_float_detected':sum(x['legacy_detected'] for x in mutations),'exact_detected':sum(x['detected'] for x in exact),
                          'trace_detected':sum(x['detected'] for x in traces)}})
    regression=[]
    for key,now in bundles.items():
        old=json.loads((ROOT/'evidence'/f'run-{key}.json').read_text(encoding='utf-8'))
        original=json.loads((ROOT/'evidence'/'inputs'/f'{key}.json').read_text(encoding='utf-8'))
        regression.append({'scenario':key,'input_equal':now['scenario']==original,'full_results_equal':now['results']==old['results']})
    save('baseline-regression.json',{'zip_sha256_now':hashlib.sha256(archive.read_bytes()).hexdigest(),
                                   'baseline_record':baseline,'comparisons':regression})
    assert all(x['detected'] for x in mutations+exact+traces)
    assert all(x['input_equal'] and x['full_results_equal'] for x in regression)
    print(f"Mutations: {len(mutations)} float, {len(exact)} exact, {len(traces)} trace detected; legacy detects {sum(x['legacy_detected'] for x in mutations)}/{len(mutations)} float. Six fixtures unchanged.")

if __name__=='__main__':main()

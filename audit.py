"""Recompute fixtures, tests and evidence. Does not feed prerecorded data to web."""
import json
import unittest
import argparse
from pathlib import Path
from .scenarios import get_scenarios
from .solver import run

ROOT=Path(__file__).resolve().parent

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir',default='evidence/v0.1.2',help='Relative to project; keep v0.1.1 evidence intact.')
    args=parser.parse_args()
    evidence=(ROOT/args.output_dir).resolve()
    if evidence==ROOT/'evidence': parser.error('Choose a separate output directory to preserve baseline evidence.')
    evidence.mkdir(parents=True,exist_ok=True)
    fixtures=evidence/'inputs'; fixtures.mkdir(exist_ok=True)
    summary=[]
    for s in get_scenarios():
        b=run(s)
        for p,data in [(fixtures/(s['id']+'.json'),s),(evidence/('run-'+s['id']+'.json'),b)]:
            p.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
        e=b['results'][0]
        summary.append({'scenario':s['id'],'emit_status':e['status'],'quotas':e.get('quotas'),'metrics':e.get('metrics'),
                        'methods':b['verification']['methods'],'global':b['verification']['global']})
    (evidence/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
    suite=unittest.defaultTestLoader.discover(str(ROOT/'tests'),top_level_dir=str(ROOT.parent))
    with (evidence/'unittest.txt').open('w',encoding='utf-8') as stream:
        r=unittest.TextTestRunner(stream=stream,verbosity=2).run(suite)
    print(f'{r.testsRun} tests; failures={len(r.failures)}, errors={len(r.errors)}. Evidence saved to the chosen output directory.')
    if not r.wasSuccessful(): raise SystemExit(1)

if __name__=='__main__': main()

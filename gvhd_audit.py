"""Reproducible automated acceptance. Does not automate or certify a browser."""
import argparse
import hashlib
import json
import shutil
import subprocess
import threading
import time
import unittest
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from .server import Handler
from .scenarios import get_scenarios
from .tests.test_gvhd import frontend_source_check

ROOT=Path(__file__).resolve().parent


class QuietHandler(Handler):
    def log_message(self,*args):pass


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir',default='evidence/v0.1.3-GVHD')
    args=parser.parse_args();out=(ROOT/args.output_dir).resolve()
    if not out.is_relative_to(ROOT/'evidence') or out==ROOT/'evidence':
        parser.error('Use a separate directory inside project/evidence.')
    out.mkdir(parents=True,exist_ok=True)
    save=lambda name,data:(out/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
    baseline=json.loads((ROOT/'evidence/v0.1.3-GVHD/baseline.json').read_text(encoding='utf-8'))
    for name,digest in baseline['protected_core_sha256'].items():
        assert hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==digest,name
    server=ThreadingHTTPServer(('127.0.0.1',0),QuietHandler)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    base=f'http://127.0.0.1:{server.server_port}'
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def request(path,data=None):
        req=urllib.request.Request(base+path,data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json'})
        with opener.open(req,timeout=60) as response:return json.load(response)
    regression=[];numbers=[];bundles={}
    try:
        for s in get_scenarios():
            b=request('/api/run',s);bundles[s['id']]=b;save('api-'+s['id']+'.json',b)
            old=json.loads((ROOT/'evidence/ui-problem-2026-10-16'/('api-run-'+s['id']+'.json')).read_text(encoding='utf-8'))
            equal=b['results']==old['results'];assert equal,s['id']
            regression.append({'scenario':s['id'],'full_results_equal_v012_ui':equal,'input_sha256':b['run']['input_sha256'],
                               'emit_status':b['results'][0]['status'],'verification':[{'name':r['name'],'status':r['status']} for r in b['verification']['methods']]})
            for r in b['results']:
                if r['status']!='ok':continue
                for p in b['teaching']['period_ledgers'][r['name']]:
                    numbers.append({'scenario':s['id'],'method':r['name'],'input_sha256':b['run']['input_sha256'],
                                    'normal':s['normal_capacity'],'gap':p['demand']-p['capacity'],**p})
        save('api-regression.json',regression);save('display-proof.json',numbers)
        b=bundles['recovery']
        for cid,resource in [('COR1',6),('COR2',1)]:
            save('pooled-'+cid+'.json',request('/api/value-probe',{'scenario':b['scenario'],'input_sha256':b['run']['input_sha256'],'corridor':cid,'resource':resource}))
        b=bundles['hand']
        for i,q in enumerate(([[1],[2]],[[2],[1]],[[3],[0]])):
            save('manual-hand-'+str(i)+'.json',request('/api/evaluate-quota',{'scenario':b['scenario'],'input_sha256':b['run']['input_sha256'],'quotas':q}))
        if not shutil.which('node'):raise RuntimeError('Node is required for full automated acceptance, not app runtime.')
        save('frontend-source-check.json',frontend_source_check(base))
        syntax=[]
        for path in sorted((ROOT/'web').glob('*.js')):
            subprocess.run(['node','--check',str(path)],capture_output=True,text=True,check=True)
            syntax.append(path.name)
        save('syntax-check.json',{'all_passed':True,'files':syntax})
    finally:server.shutdown();server.server_close();thread.join()
    suite=unittest.defaultTestLoader.discover(str(ROOT/'tests'),top_level_dir=str(ROOT.parent))
    with (out/'unittest.txt').open('w',encoding='utf-8',newline='\n') as stream:
        result=unittest.TextTestRunner(stream=stream,verbosity=2).run(suite)
    summary={'app_version':'0.1.3-GVHD','baseline_version':'v0.1.2-ui','scientific_core_sha256_unchanged':True,
             'tests':{'run':result.testsRun,'failures':len(result.failures),'errors':len(result.errors),'skipped':len(result.skipped)},
             'six_full_results_equal_baseline':all(x['full_results_equal_v012_ui'] for x in regression),
             'method_period_states':len(numbers),'automated_status':'pass' if result.wasSuccessful() and not result.skipped else 'incomplete',
             'visual_acceptance':'pending_user_edge_checklist','browser_automation_used':False,
             'manual_required':['Edge1920x1080','Edge1366x768','radar motion and click targets','chart/legend and tooltips','keyboard focus','offline real browser','console and import/export downloads'],
             'release_status':'packaged_for_manual_acceptance; not fully accepted',
             'computed_at_unix':time.time()}
    save('automated-acceptance.json',summary)
    print(f"{result.testsRun} tests; failures={len(result.failures)}, errors={len(result.errors)}, skipped={len(result.skipped)}. Browser acceptance pending.")
    if not result.wasSuccessful() or result.skipped:raise SystemExit(1)


if __name__=='__main__':main()

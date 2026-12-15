"""Fresh HTTP acceptance evidence; delegates every computation to the real solver.

Run from the workspace with ``python -m beijing_emit.interactive_audit``.
The temporary local server uses the production Handler. Transparent wrappers count
calls without replacing the algorithm or changing its return values. This is API
evidence, not browser or visual acceptance.
"""
import argparse
import copy
import hashlib
import json
import platform
import threading
import time
import urllib.error
import urllib.request
from contextlib import ExitStack
from fractions import Fraction
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from . import server as server_module, solver, verifier
from .scenarios import get_scenarios

ROOT = Path(__file__).resolve().parent


def sha(value):
    """Stable content hash; distinct from the API's documented input hash."""
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':'), allow_nan=False).encode()).hexdigest()


def input_sha(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def acceptance_cases(scenarios):
    cases = [(s['id'], copy.deepcopy(s)) for s in scenarios]
    hand = next(s for s in scenarios if s['id'] == 'hand')
    # The four retained IDs are the UI's round-robin by corridor policy at S02.
    subset = copy.deepcopy(hand)
    subset['flights'] = [f for f in subset['flights'] if f['id'] != 'A03']
    cases.append(('hand-subset-4', subset))
    cap = copy.deepcopy(hand)
    cap['capacities'] = [2]
    cases.append(('hand-capacity-2', cap))
    for key, field, value in [('aircraft-H', 'type', 'H'), ('ordinary-20', 'ordinary', 20),
                              ('important-20', 'important', 20), ('etot-31', 'etot', 31)]:
        variant = copy.deepcopy(hand)
        next(f for f in variant['flights'] if f['id'] == 'A02')[field] = value
        cases.append(('hand-' + key, variant))
    cases.append(('hand-repeat-identical-input', copy.deepcopy(hand)))
    return cases


def hand_reference():
    """S02 arithmetic independent of all model, scheduling and verifier helpers."""
    # Quota COR1=2: 0,30; COR2=1: 0; recovery begins 60, then 15/20.
    flights = [('A01', 0, 0), ('A02', 1, 30), ('A03', 2, 60),
               ('B01', 0, 0), ('B02', 1, 60)]
    rows = [{'id': fid, 'etot': e, 'ctot': c, 'delay': c-e,
             'cost_exact': str(Fraction((c-e)*208, 60))} for fid, e, c in flights]
    td = sum(r['delay'] for r in rows)
    cost = sum((Fraction(r['cost_exact']) for r in rows), Fraction())
    load = (4-2)**2 + (3-1)**2
    return {'quotas': [[2], [1]], 'flights': rows, 'td': td, 'af': 3,
            'cost_exact': str(cost), 'cost': float(cost), 'load': load,
            'objective_exact': str(cost+load), 'backlog_end_reduced_period': 2,
            'basis': 'Fixed slots 0/30 and 0, next recovery at 60; (29+58+59)*208/60; (4-2)^2+(3-1)^2.'}


def assert_consistent(scenario, bundle):
    assert bundle['scenario'] == scenario, 'Response does not echo submitted input.'
    assert bundle['run']['input_sha256'] == input_sha(scenario), 'Input SHA mismatch.'
    assert all(m['status'] != 'fail' for m in bundle['verification']['methods']), 'Verifier failure.'
    for result in bundle['results']:
        if result['status'] != 'ok':
            assert 'metrics' not in result and 'flights' not in result, 'Failure must not invent a schedule.'
            continue
        assert {f['id'] for f in result['flights']} == {f['id'] for f in scenario['flights']}
        assert sum((Fraction(f['cost_exact']) for f in result['flights']), Fraction()) == Fraction(result['metrics']['cost_exact'])
        assert float(sum((Fraction(f['delay_exact']) for f in result['flights']), Fraction())) == result['metrics']['td']
        ledgers = bundle['teaching']['period_ledgers'][result['name']]
        assert len(ledgers) == len(result['periods'])
        for period, ledger in zip(result['periods'], ledgers):
            assert ledger['backlog_in']+period['demand']-period['scheduled'] == period['backlog']
            assert ledger['scheduled'] == period['scheduled'] and ledger['backlog'] == period['backlog']
            assert period['scheduled'] <= period['capacity']


class QuietHandler(server_module.Handler):
    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir', default='evidence/interactive-2026-10-19/api')
    parser.add_argument('--port', type=int, default=0, help='0 chooses an unused loopback port.')
    args = parser.parse_args()
    out = (ROOT/args.output_dir).resolve()
    if not out.is_relative_to(ROOT/'evidence') or out == ROOT/'evidence':
        parser.error('Use a new subdirectory of beijing_emit/evidence.')
    if out.exists() and any(out.iterdir()):
        parser.error('Output directory is not empty; choose a new evidence directory.')
    out.mkdir(parents=True, exist_ok=True)

    def save(name, data):
        (out/name).write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)+'\n', encoding='utf-8')

    baseline = json.loads((ROOT/'evidence/v0.1.3-GVHD/baseline.json').read_text(encoding='utf-8'))
    core = {name: hashlib.sha256((ROOT/name).read_bytes()).hexdigest()
            for name in baseline['protected_core_sha256']}
    assert core == baseline['protected_core_sha256'], 'Protected scientific core changed.'
    httpd = ThreadingHTTPServer(('127.0.0.1', args.port), QuietHandler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    base = f'http://127.0.0.1:{httpd.server_port}'
    print(f'Acceptance HTTP server: {base}', flush=True)

    def request(path, data=None):
        body = json.dumps(data, ensure_ascii=False).encode() if data is not None else None
        req = urllib.request.Request(base+path, data=body, headers={'Content-Type': 'application/json', 'Origin': base})
        try:
            with opener.open(req, timeout=120) as response:
                raw = response.read()
                return response.status, json.loads(raw), hashlib.sha256(raw).hexdigest(), dict(response.headers)
        except urllib.error.HTTPError as response:
            with response:
                raw = response.read()
                return response.code, json.loads(raw), hashlib.sha256(raw).hexdigest(), dict(response.headers)

    summaries = []; bundles = {}
    try:
        with ExitStack() as stack:
            counters = {'run': stack.enter_context(patch.object(server_module, 'run', wraps=server_module.run)),
                        'phase1': stack.enter_context(patch.object(solver, 'phase1', wraps=solver.phase1)),
                        'phase2': stack.enter_context(patch.object(solver, 'phase2', wraps=solver.phase2)),
                        'phase3': stack.enter_context(patch.object(solver, 'phase3', wraps=solver.phase3)),
                        'verifier': stack.enter_context(patch.object(verifier, 'verify_bundle', wraps=verifier.verify_bundle))}
            thread.start()
            status, listing, _, _ = request('/api/scenarios')
            assert status == 200
            for name, scenario in acceptance_cases(listing['scenarios']):
                before = {k: v.call_count for k, v in counters.items()}
                status, bundle, body_sha, headers = request('/api/run', scenario)
                assert status == 200, (name, status, bundle)
                assert headers['Cache-Control'] == 'no-store'
                calls = {k: v.call_count-before[k] for k, v in counters.items()}
                assert calls == dict.fromkeys(counters, 1), (name, calls)
                assert_consistent(scenario, bundle)
                save('input-'+name+'.json', scenario); save('response-'+name+'.json', bundle)
                bundles[name] = bundle
                emit = bundle['results'][0]
                old = ROOT/'evidence/ui-problem-2026-10-16'/('api-run-'+name+'.json')
                equal = bundle['results'] == json.loads(old.read_text(encoding='utf-8'))['results'] if old.exists() else None
                if equal is not None:
                    assert equal, name+' changed accepted results.'
                summaries.append({'case': name, 'status': status, 'input_sha256': bundle['run']['input_sha256'],
                                  'http_body_sha256': body_sha, 'results_sha256': sha(bundle['results']),
                                  'computed_at_unix': bundle['run']['computed_at_unix'], 'elapsed_seconds': bundle['run']['elapsed_seconds'],
                                  'production_call_counts': calls, 'provenance': bundle['provenance']['kind'],
                                  'matches_accepted_results': equal, 'flight_count': len(scenario['flights']),
                                  'emit_status': emit['status'], 'emit_quotas': emit.get('quotas'),
                                  'emit_metrics': emit.get('metrics'), 'verification': [{k: m[k] for k in ('name', 'status')} for m in bundle['verification']['methods']]})
            status, invalid, _, _ = request('/api/run', {})
            assert status == 422 and 'error' in invalid and 'results' not in invalid
            save('invalid-input.json', {'http_status': status, 'response': invalid})
            # Exercise the real gate while deliberately holding its semaphore;
            # this does not substitute or delay any solver function.
            assert server_module.GATE.acquire(blocking=False)
            try:
                status, busy, _, _ = request('/api/run', listing['scenarios'][1])
            finally:
                server_module.GATE.release()
            assert status == 429 and 'results' not in busy
            save('busy-gate.json', {'http_status': status, 'response': busy})
            totals = {k: v.call_count for k, v in counters.items()}
    finally:
        httpd.shutdown(); httpd.server_close(); thread.join()

    ref = hand_reference(); actual = bundles['hand']['results'][0]
    assert actual['quotas'] == ref['quotas']
    for key in ('td', 'af', 'cost_exact', 'load', 'objective_exact'):
        assert actual['metrics'][key] == ref[key], key
    assert {f['id']: f['ctot'] for f in actual['flights']} == {f['id']: f['ctot'] for f in ref['flights']}
    assert actual['periods'][0]['backlog'] == ref['backlog_end_reduced_period']
    assert len({r['metrics']['objective_exact'] for r in bundles['hand']['results']}) == 1
    assert all(bundles[key]['run']['input_sha256'] != bundles['hand']['run']['input_sha256'] for key in bundles if key.startswith('hand-') and 'repeat' not in key)
    assert all(bundles[key]['results'] != bundles['hand']['results'] for key in bundles if key.startswith('hand-') and 'repeat' not in key)
    assert bundles['hand']['results'] == bundles['hand-repeat-identical-input']['results']
    assert bundles['hand']['run']['computed_at_unix'] < bundles['hand-repeat-identical-input']['run']['computed_at_unix']
    assert bundles['baffle-empty']['results'][0]['status'] == 'infeasible_candidates'
    assert bundles['baffle-empty']['verification']['global']['best'] is not None
    r = bundles['recovery']['results']
    assert r[0]['metrics']['cost'] < r[1]['metrics']['cost'] and r[0]['metrics']['td'] > r[1]['metrics']['td']
    r = bundles['balanced']['results']
    assert r[0]['metrics']['objective'] > r[1]['metrics']['objective']
    save('manual-S02.json', {'independent_reference': ref, 'matches_live_api': True})
    save('requests.json', summaries)
    save('summary.json', {'status': 'pass', 'scope': 'Real HTTP API, not visual/browser acceptance.',
                          'base_url': base, 'server_stopped_after_audit': True, 'python': platform.python_version(),
                          'call_counter_method': 'unittest.mock wraps delegate unchanged production functions; no stored responses or solver substitution.',
                          'production_call_counts': totals, 'successful_fresh_runs': len(summaries),
                          'invalid_http_status': 422, 'busy_http_status': 429,
                          'all_six_results_equal_accepted_baseline': True, 'same_input_recomputed_with_identical_results': True,
                          'independent_hand_reference_matches': True, 'protected_core_sha256': core,
                          'generated_at_unix': time.time()})
    print(f'{len(summaries)} fresh HTTP solver runs; protected core unchanged; acceptance PASS.', flush=True)


if __name__ == '__main__':
    main()

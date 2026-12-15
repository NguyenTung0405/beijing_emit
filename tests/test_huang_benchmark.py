"""Certificates and failure modes of the optional complete-quota benchmark."""
import ast
import copy
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from beijing_emit import huang_benchmark
from beijing_emit.scenarios import get_scenarios
from beijing_emit.solver import run


class HuangBenchmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scenarios = {s['id']: s for s in get_scenarios()}
        cls.bundles = {key: run(cls.scenarios[key]) for key in ('balanced', 'hand', 'recovery', 'baffle-empty')}

    def test_agrees_with_existing_full_oracle_and_exact_gaps(self):
        for key in ('balanced', 'hand', 'recovery'):
            s = copy.deepcopy(self.scenarios[key])
            original = copy.deepcopy(s)
            bundle = self.bundles[key]
            report = huang_benchmark.audit(s, bundle['results'][0])
            expected = bundle['verification']['global']
            with self.subTest(scenario=key):
                self.assertEqual(report['status'], 'pass')
                self.assertTrue(report['complete'])
                self.assertEqual(report['examined'], expected['matrices'])
                self.assertEqual(report['best'], expected['best'])
                self.assertEqual(report['best_quotas'], [list(q) for q in expected['best_quotas']])
                self.assertEqual(report['gap_exact'], expected['gap_exact'])
                self.assertEqual(report['emit_globally_optimal'], expected['emit_globally_optimal'])
                self.assertEqual(s, original)
                json.dumps(report, allow_nan=False)
        recovery = huang_benchmark.audit(self.scenarios['recovery'], self.bundles['recovery']['results'][0])
        self.assertFalse(recovery['emit_globally_optimal'])
        self.assertEqual(recovery['gap_exact'], '2008/3')

    def test_infeasible_candidate_set_is_distinct_from_global_feasibility(self):
        report = huang_benchmark.audit(self.scenarios['baffle-empty'],
                                       self.bundles['baffle-empty']['results'][0])
        self.assertEqual(report['status'], 'pass')
        self.assertEqual(report['examined'], 1)
        self.assertEqual(report['best_quotas'], [[0, 0, 0], [0, 0, 0]])
        self.assertIsNone(report['gap_exact'])
        self.assertIsNone(report['emit_globally_optimal'])

    def test_tampered_emit_result_is_not_given_a_valid_gap(self):
        emit = copy.deepcopy(self.bundles['hand']['results'][0])
        emit['metrics']['objective_exact'] = '0'
        report = huang_benchmark.audit(self.scenarios['hand'], emit)
        self.assertEqual(report['status'], 'fail')
        self.assertTrue(report['complete'])
        self.assertIsNone(report['gap_exact'])
        self.assertTrue(any(c['status'] == 'fail' for c in report['emit_checks']))

    def test_matrix_and_calendar_limits_never_claim_a_partial_optimum(self):
        for name, value in [('MAX_MATRICES', 2), ('MAX_CALENDARS', 1), ('MAX_PERIOD_ALLOCATIONS', 1)]:
            with self.subTest(limit=name), patch.object(huang_benchmark, name, value):
                report = huang_benchmark.audit(self.scenarios['hand'], self.bundles['hand']['results'][0])
                self.assertEqual(report['status'], 'unknown')
                self.assertFalse(report['complete'])
                self.assertEqual(report['examined'], 0)
                self.assertIsNone(report['best_exact'])
                self.assertIsNone(report['emit_globally_optimal'])

    def test_progress_does_not_require_unbounded_updates(self):
        updates = []
        report = huang_benchmark.audit(self.scenarios['hand'], self.bundles['hand']['results'][0], updates.append)
        self.assertEqual(updates[0]['stage'], 'counting')
        self.assertEqual(updates[-1]['stage'], 'completed')
        self.assertEqual(updates[-1]['examined'], report['matrices'])
        self.assertLess(len(updates), 10)

    def test_empty_full_domain_and_bad_input_are_explicit(self):
        s = copy.deepcopy(self.scenarios['hand'])
        s['capacities'] = [6]
        report = huang_benchmark.audit(s, None)
        self.assertEqual(report['status'], 'pass')
        self.assertTrue(report['complete'])
        self.assertEqual(report['matrices'], 0)
        self.assertIsNone(report['best_exact'])
        self.assertEqual(huang_benchmark.audit({}, None)['status'], 'fail')

    def test_benchmark_does_not_import_production_solver_or_model(self):
        tree = ast.parse(Path(huang_benchmark.__file__).read_text(encoding='utf-8'))
        imports = [node.module or '' for node in ast.walk(tree) if isinstance(node, ast.ImportFrom)]
        self.assertFalse(any(name.endswith(('solver', 'model')) for name in imports))
        self.assertEqual(huang_benchmark.MAX_MATRICES, 1_000_000)


if __name__ == '__main__':
    unittest.main()

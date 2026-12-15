"""Research configurations must never rewrite the frozen flight fixture."""
from copy import deepcopy
import csv
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from beijing_emit.huang_experiments import (
    build_case, catalog, export_suite, input_sha256, iter_cases, run_case, summarize_case,
)
from beijing_emit.model import validate
from beijing_emit.scenarios import TABLE4, get_scenarios


class HuangConfigurationsTests(unittest.TestCase):
    def test_cases_follow_paper_sweeps_and_retain_all_flight_records(self):
        original = next(s for s in get_scenarios() if s['id'] == 'huang')
        self.assertEqual(len(iter_cases('all')), 16)
        self.assertEqual([c['capacities'] for c in iter_cases('capacity')], [[30, cap] for cap in range(25, 36)])
        self.assertEqual([c['capacities'] for c in iter_cases('duration')], [[31] * periods for periods in range(2, 6)])
        for case in iter_cases('all'):
            with self.subTest(case=case['id']):
                scenario = build_case(case['suite'], case['id'])
                validate(scenario)
                self.assertEqual(scenario['flights'], original['flights'])
                for key in ('corridors', 'tau', 'start_hour', 'normal_capacity', 'data_periods', 'alpha', 'beta', 'profile'):
                    self.assertEqual(scenario[key], original[key])
        self.assertEqual(build_case('main', 'main-24-28'), original)

    def test_cases_and_catalog_are_isolated_and_data_origin_is_explicit(self):
        first = build_case('capacity', 'capacity-25')
        first['flights'][0]['etot'] = 999
        first['capacities'][0] = 0
        self.assertEqual(build_case('capacity', 'capacity-25')['capacities'], [30, 25])
        self.assertEqual(build_case('capacity', 'capacity-25')['flights'][0]['etot'], 0)
        metadata = catalog()
        self.assertEqual(metadata['fixture']['table4'], TABLE4)
        self.assertEqual(metadata['fixture']['flight_count'], 184)
        self.assertEqual(metadata['source_status'], 'synthetic_table4')
        self.assertEqual(metadata['special_case']['status'], 'separate_method_pending')
        self.assertEqual(len(metadata['fixture']['source_hashes']), 4)
        for bad_suite, bad_case in [('all', 'main-24-28'), ('capacity', 'duration-2'), ('unknown', 'anything')]:
            with self.assertRaises(ValueError):
                build_case(bad_suite, bad_case)


class HuangRunTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bundle = run_case('main', 'main-24-28')

    def test_main_real_solver_is_identical_to_original_scientific_fixture(self):
        bundle = self.bundle
        scenario = build_case('main', 'main-24-28')
        self.assertEqual(bundle['run']['input_sha256'], input_sha256(scenario))
        self.assertEqual(bundle['experiment']['source_kind'], 'synthetic_table4')
        self.assertEqual(bundle['experiment']['paper_reference_status'], 'not_quantitatively_reproduced')
        self.assertIn('teaching', bundle)
        emit = bundle['results'][0]
        self.assertEqual(emit['quotas'], [[8, 10], [1, 9], [13, 5], [2, 4]])
        self.assertEqual(emit['metrics']['served'], 184)
        self.assertEqual(emit['metrics']['backlog_end'], 0)
        self.assertEqual(emit['metrics']['td'], 7339.25)
        summary = summarize_case(bundle, 'main', 'main-24-28')
        self.assertEqual(summary['verification_status'], 'pass')
        self.assertEqual(summary['global']['status'], 'unknown')
        self.assertEqual(summary['methods'][0]['candidate_oracle']['feasible_paths'], 289)

    def test_summary_preserves_resource_limit_and_never_invents_metrics(self):
        bundle = deepcopy(self.bundle)
        bundle['results'][0] = {'name': 'E-MIT', 'status': 'resource_limit', 'error': 'Declared search cap', 'trace': []}
        bundle['verification']['methods'][0]['status'] = 'unknown'
        summary = summarize_case(bundle, 'main', 'main-24-28')
        self.assertEqual(summary['completion'], 'partial')
        self.assertEqual(summary['status'], 'resource_limit')
        self.assertNotIn('metrics', summary['methods'][0])
        self.assertEqual(summary['methods'][0]['error'], 'Declared search cap')
        self.assertIn('metrics', summary['methods'][1])

    def test_export_saves_roundtrippable_inputs_bundles_and_csv_with_exact_values(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch('beijing_emit.huang_experiments.run_case', return_value=deepcopy(self.bundle)):
                payload = export_suite('main', directory)
            output = Path(directory)
            self.assertEqual(payload['status'], 'completed')
            stored = json.loads((output / 'cases' / 'main-24-28.json').read_text(encoding='utf-8'))
            scenario = json.loads((output / 'inputs' / 'main-24-28.json').read_text(encoding='utf-8'))
            self.assertEqual(stored['scenario'], scenario)
            self.assertEqual(input_sha256(scenario), stored['run']['input_sha256'])
            with (output / 'summary.csv').open(encoding='utf-8-sig', newline='') as handle:
                rows = list(csv.DictReader(handle))
            self.assertEqual(len(rows), 3)
            self.assertEqual(rows[0]['cost_exact'], stored['results'][0]['metrics']['cost_exact'])
            self.assertEqual(json.loads(rows[0]['quotas']), stored['results'][0]['quotas'])

    def test_late_failure_checkpoints_completed_cases_and_propagates(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch('beijing_emit.huang_experiments.run_case', side_effect=[deepcopy(self.bundle), RuntimeError('second case failed')]):
                with self.assertRaisesRegex(RuntimeError, 'second case failed'):
                    export_suite('all', directory)
            output = Path(directory)
            saved = json.loads((output / 'summary.json').read_text(encoding='utf-8'))
            self.assertEqual(saved['status'], 'failed')
            self.assertEqual(saved['completed_cases'], 1)
            self.assertEqual(saved['cases'][0]['id'], 'main-24-28')
            self.assertEqual(saved['error']['type'], 'RuntimeError')
            self.assertIn('finished_at_unix', saved)
            self.assertTrue((output / 'cases' / 'main-24-28.json').is_file())
            self.assertTrue((output / 'summary.csv').is_file())

    def test_export_refuses_to_mix_with_previous_output(self):
        with tempfile.TemporaryDirectory() as directory:
            previous = Path(directory) / 'summary.json'
            previous.write_text('{"status":"previous_run"}', encoding='utf-8')
            with patch('beijing_emit.huang_experiments.run_case') as compute:
                with self.assertRaises(FileExistsError):
                    export_suite('main', directory)
                compute.assert_not_called()
            self.assertEqual(json.loads(previous.read_text(encoding='utf-8'))['status'], 'previous_run')


if __name__ == '__main__':
    unittest.main()

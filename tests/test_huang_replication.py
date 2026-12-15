"""Numeric agreement and self-declared metadata must never certify an origin."""
from copy import deepcopy
from fractions import Fraction
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from beijing_emit.huang_replication import (
    SCHEMA_VERSION, _dataset_sha, _numeric, _round_half_up, evaluate_packet, intake_template, status, template,
)
from beijing_emit.scenarios import get_scenarios


class ReplicationIntakeTests(unittest.TestCase):
    def test_templates_are_explicit_and_never_synthesize_missing_original_fields(self):
        original = next(s for s in get_scenarios() if s['id'] == 'huang')
        self.assertEqual(template()['scenario'], original)
        self.assertEqual(template()['provenance']['kind'], 'synthetic')
        blank = intake_template()
        self.assertEqual(blank['scenario']['flights'], [])
        self.assertIsNone(blank['scenario']['alpha'])
        self.assertIsNone(blank['scenario']['beta'])
        with patch('beijing_emit.huang_replication.run') as solve:
            report = evaluate_packet(blank)
        solve.assert_not_called()
        self.assertEqual(report['gates']['input']['status'], 'fail')
        self.assertEqual(status()['trusted_original_datasets'], 0)

    def test_table4_requires_each_cell_not_just_total_and_does_not_solve_mismatch(self):
        packet = template()
        packet['scenario']['flights'][0]['etot'] = 60
        self.assertEqual(len(packet['scenario']['flights']), 184)
        with patch('beijing_emit.huang_replication.run') as solve:
            report = evaluate_packet(packet)
        solve.assert_not_called()
        self.assertEqual(report['gates']['input']['status'], 'pass')
        self.assertEqual(report['gates']['table4']['status'], 'fail')
        self.assertEqual(len(report['gates']['table4']['mismatches']), 2)
        self.assertIsNone(report['bundle'])
        self.assertEqual(report['status'], 'blocked_configuration')

    def test_no_silent_mapping_defaults_or_unsupported_profile(self):
        for change in ('type', 'ordinary', 'important', 'etot', 'profile', 'schema', 'order', 'capacity'):
            with self.subTest(change=change):
                packet = template()
                if change in ('type', 'ordinary', 'important', 'etot'):
                    packet['scenario']['flights'][0].pop(change)
                elif change == 'profile':
                    packet['scenario']['profile'] = 'unsupported'
                elif change == 'schema':
                    packet['schema_version'] = 'other'
                elif change == 'order':
                    packet['scenario']['corridors'].reverse()
                else:
                    packet['scenario']['capacities'] = [25, 27]
                with patch('beijing_emit.huang_replication.run') as solve:
                    report = evaluate_packet(packet)
                solve.assert_not_called()
                self.assertEqual(report['status'], 'blocked_configuration')
                self.assertIsNone(report['bundle'])

    def test_nonfinite_metadata_is_rejected_and_report_is_serializable(self):
        packet = template()
        packet['provenance']['invalid_number'] = float('nan')
        with patch('beijing_emit.huang_replication.run') as solve:
            report = evaluate_packet(packet)
        solve.assert_not_called()
        self.assertEqual(report['gates']['input']['status'], 'fail')
        json.dumps(report, allow_nan=False)


class ReplicationResultTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = evaluate_packet(template())

    def test_synthetic_comparison_is_computed_but_author_reproduction_is_blocked(self):
        report = self.report
        self.assertEqual(report['gates']['input']['status'], 'pass')
        self.assertEqual(report['gates']['table4']['status'], 'pass')
        self.assertEqual(report['gates']['internal']['status'], 'pass')
        self.assertTrue(report['gates']['source']['detected_synthetic'])
        self.assertEqual(report['status'], 'blocked_missing_original_data')
        self.assertFalse(report['author_replication_established'])
        self.assertEqual(report['bundle']['results'][0]['quotas'], [[8, 10], [1, 9], [13, 5], [2, 4]])
        self.assertEqual(report['numeric']['quotas_published'], [[8, 5], [4, 9], [9, 11], [3, 3]])
        self.assertFalse(report['numeric']['quotas_match'])
        self.assertEqual(report['bundle']['run']['input_sha256'], report['input_sha256'])
        cost = next(row for row in report['numeric']['rows'] if row['key'] == 'cost')
        self.assertEqual(cost['computed_reported'], '930942')
        self.assertEqual(cost['published'], 1069118)
        self.assertNotEqual(cost['computed_exact'], str(cost['published']))

    def test_forged_origin_renamed_metadata_reordered_records_and_numeric_match_do_not_open_gate(self):
        packet = template()
        packet['scenario']['name'] = 'Declared original author file'
        packet['scenario']['id'] = 'author-claimed'
        packet['scenario']['source'] = 'Author data claimed by user'
        packet['scenario']['flights'].reverse()
        packet['provenance'] = {'kind': 'original', 'author_data_confirmed': True,
                                'raw_file_sha256': '0' * 64, 'conventions': {'all_confirmed': True}}
        numeric_match = deepcopy(self.report['numeric'])
        numeric_match['all_metrics_match_at_reported_precision'] = True
        numeric_match['quotas_match'] = True
        for row in numeric_match['rows']:
            row['match_at_reported_precision'] = True
        with patch('beijing_emit.huang_replication._numeric', return_value=numeric_match):
            report = evaluate_packet(packet)
        self.assertTrue(report['gates']['source']['detected_synthetic'])
        self.assertEqual(report['gates']['source']['status'], 'blocked')
        self.assertEqual(report['gates']['conventions']['status'], 'unknown')
        self.assertEqual(report['status'], 'blocked_missing_original_data')
        self.assertFalse(report['author_replication_established'])
        self.assertEqual(report['dataset_sha256'], self.report['dataset_sha256'])
        self.assertNotEqual(report['input_sha256'], self.report['input_sha256'])
        self.assertEqual(report['declared_raw_file_sha256'], '0' * 64)

    def test_plain_scenario_and_client_computed_fields_cannot_replace_new_results(self):
        packet = template()
        packet['results'] = [{'name': 'E-MIT', 'metrics': {'cost': 1069118}}]
        packet['verification'] = {'status': 'pass'}
        report = evaluate_packet(packet)
        self.assertEqual(report['bundle']['results'][0]['metrics']['cost'],
                         self.report['bundle']['results'][0]['metrics']['cost'])
        self.assertFalse(report['numeric']['all_metrics_match_at_reported_precision'])
        plain = evaluate_packet(template()['scenario'])
        self.assertEqual(plain['input_sha256'], self.report['input_sha256'])
        self.assertTrue(plain['gates']['source']['detected_synthetic'])

    def test_published_quota_replay_remains_separate_from_solver_and_ilp_not_run(self):
        report = self.report
        replay = report['paper_quota_replay']
        self.assertEqual(replay['result']['quotas'], report['numeric']['quotas_published'])
        self.assertEqual(replay['verification']['status'], 'pass')
        self.assertNotEqual(replay['result']['quotas'], report['bundle']['results'][0]['quotas'])
        self.assertNotEqual(replay['result']['name'], 'E-MIT')
        ilp = next(item for item in report['comparisons'] if item['name'] == 'ILP')
        need = next(item for item in report['comparisons'] if item['name'] == 'Need-based')
        self.assertIsNone(ilp['computed'])
        self.assertEqual(ilp['equivalence_status'], 'not_evaluable_frozen_domain')
        self.assertEqual(need['equivalence_status'], 'declared_variant')

    def test_non_synthetic_supported_input_still_needs_verified_origin(self):
        packet = template()
        packet['scenario']['flights'][0]['important'] += 1
        packet['provenance']['kind'] = 'original'
        report = evaluate_packet(packet)
        self.assertFalse(report['gates']['source']['detected_synthetic'])
        self.assertEqual(report['gates']['source']['status'], 'unknown')
        self.assertEqual(report['status'], 'blocked_missing_original_data')

    def test_browser_integral_float_serialization_cannot_disguise_synthetic_records(self):
        packet = template()
        original = deepcopy(packet)
        # Mirrors JSON.stringify: integral-valued Number values omit '.0'.
        for flight in packet['scenario']['flights']:
            if float(flight['etot']).is_integer():
                flight['etot'] = int(flight['etot'])
        packet = json.loads(json.dumps(packet))
        report = evaluate_packet(packet)
        self.assertTrue(report['gates']['source']['detected_synthetic'])
        self.assertEqual(report['dataset_sha256'], self.report['dataset_sha256'])
        self.assertEqual(report['status'], 'blocked_missing_original_data')
        # Fingerprint processing never changes either submitted scenario.
        self.assertEqual(template(), original)
        self.assertIsInstance(report['bundle']['scenario']['flights'][0]['etot'], int)

    def test_fingerprint_numeric_forms_share_exact_value_but_do_not_round_real_changes(self):
        original = template()['scenario']
        a = deepcopy(original)
        b = deepcopy(original)
        c = deepcopy(original)
        # Decimal and exponent JSON notation parse to the same supported value.
        a['flights'][0]['etot'] = json.loads('1.2500')
        b['flights'][0]['etot'] = json.loads('125e-2')
        c['flights'][0]['etot'] = json.loads('1.2500000000000002')
        self.assertEqual(_dataset_sha(a), _dataset_sha(b))
        self.assertNotEqual(_dataset_sha(a), _dataset_sha(c))
        integral = deepcopy(original)
        integral['flights'][0]['etot'] = json.loads('0e3')
        self.assertEqual(_dataset_sha(integral), _dataset_sha(original))
        before = deepcopy(c)
        _dataset_sha(c)
        self.assertEqual(c, before)

    def test_unfinished_solver_remains_unknown_and_has_no_numeric_optimized_value(self):
        bundle = deepcopy(self.report['bundle'])
        bundle['results'][0] = {'name': 'E-MIT', 'status': 'resource_limit', 'trace': [], 'error': 'search cap'}
        bundle['verification']['methods'][0].update(status='unknown', candidate_oracle=None)
        with patch('beijing_emit.huang_replication.run', return_value=bundle):
            report = evaluate_packet(template())
        self.assertEqual(report['status'], 'blocked_internal')
        self.assertEqual(report['gates']['internal']['status'], 'unknown')
        self.assertEqual(report['numeric']['status'], 'not_run')
        self.assertTrue(all(row['computed'] is None for row in report['numeric']['rows']))
        self.assertEqual(report['paper_quota_replay']['status'], 'ok')

    def test_replay_verifier_failure_is_not_presented_as_valid_numeric_result(self):
        replay = deepcopy(self.report['paper_quota_replay'])
        replay['verification']['status'] = 'fail'
        with patch('beijing_emit.huang_replication.manual_evaluation', return_value=replay):
            report = evaluate_packet(template())
        self.assertEqual(report['gates']['internal']['status'], 'fail')
        self.assertEqual(report['status'], 'blocked_internal')
        self.assertEqual(report['paper_quota_replay']['status'], 'fail')
        self.assertTrue(all(row['replay'] is None for row in report['numeric']['rows']))


class ReportingPrecisionTests(unittest.TestCase):
    def test_half_up_is_exact_and_af_not_rounded(self):
        self.assertEqual(_round_half_up(Fraction(3, 2), 0), '2')
        self.assertEqual(_round_half_up(Fraction(5, 4), 1), '1.3')
        self.assertEqual(_round_half_up(Fraction(149999999999999999, 100000000000000000), 0), '1')
        self.assertEqual(_round_half_up(Fraction(3, 2), None), '3/2')
        result = {'status': 'ok', 'quotas': [[8, 5], [4, 9], [9, 11], [3, 3]],
                  'metrics': {'cost_exact': '1069118', 'af': 118}, 'flights': [{'delay_exact': '4852'}]}
        numeric = _numeric(result, None)
        self.assertTrue(numeric['all_metrics_match_at_reported_precision'])
        self.assertEqual(numeric['rows'][3]['computed_exact'], '2426/59')
        self.assertEqual(numeric['rows'][3]['computed_reported'], '41.1')

    def test_cli_exports_blocked_diagnostic_and_refuses_overwrite(self):
        root = Path(__file__).resolve().parents[2]
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'new'
            command = [sys.executable, '-m', 'beijing_emit.huang_replication', '--output', str(output)]
            first = subprocess.run(command, cwd=root, capture_output=True, text=True, timeout=30)
            self.assertEqual(first.returncode, 0, first.stderr)
            report = json.loads((output / 'report.json').read_text(encoding='utf-8'))
            self.assertEqual(report['status'], 'blocked_missing_original_data')
            self.assertTrue((output / 'bundle.json').is_file())
            self.assertEqual(json.loads((output / 'intake-template.json').read_text(encoding='utf-8'))['scenario']['flights'], [])
            original = (output / 'report.json').read_bytes()
            second = subprocess.run(command, cwd=root, capture_output=True, text=True, timeout=10)
            self.assertNotEqual(second.returncode, 0)
            self.assertEqual((output / 'report.json').read_bytes(), original)

    def test_cli_preserves_original_bytes_with_bom_and_line_endings(self):
        root = Path(__file__).resolve().parents[2]
        with tempfile.TemporaryDirectory() as directory:
            file = Path(directory) / 'author-claimed.json'
            output = Path(directory) / 'report'
            raw = b'\xef\xbb\xbf' + (json.dumps(intake_template(), ensure_ascii=False, indent=2) + '\r\n').encode('utf-8')
            file.write_bytes(raw)
            result = subprocess.run([sys.executable, '-m', 'beijing_emit.huang_replication', '--input', str(file),
                                     '--output', str(output)], cwd=root, capture_output=True, text=True, timeout=10)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual((output / 'submitted-original.json').read_bytes(), raw)
            report = json.loads((output / 'report.json').read_text(encoding='utf-8'))
            self.assertEqual(report['submitted_document']['byte_length'], len(raw))
            self.assertEqual(report['submitted_document']['file'], 'submitted-original.json')


if __name__ == '__main__':
    unittest.main()

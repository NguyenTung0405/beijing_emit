"""Audit evidence itself must keep field variants separate and hand arithmetic exact."""
import unittest
from beijing_emit.interactive_audit import acceptance_cases, hand_reference, input_sha, sha
from beijing_emit.scenarios import get_scenarios


class InteractiveAuditTests(unittest.TestCase):
    def test_evidence_covers_isolated_edits_and_identical_recompute(self):
        fixtures = get_scenarios()
        cases = dict(acceptance_cases(fixtures))
        original = next(s for s in fixtures if s['id'] == 'hand')
        self.assertEqual(len(cases), 13)
        self.assertEqual(cases['hand'], original)
        self.assertEqual(cases['hand-repeat-identical-input'], original)
        self.assertEqual([f['id'] for f in cases['hand-subset-4']['flights']], ['A01', 'A02', 'B01', 'B02'])
        for name in ('hand-aircraft-H', 'hand-ordinary-20', 'hand-important-20', 'hand-etot-31'):
            self.assertNotEqual(input_sha(cases[name]), input_sha(original))
            self.assertEqual(cases[name]['capacities'], original['capacities'])
            self.assertEqual(len(cases[name]['flights']), 5)
        self.assertEqual(fixtures, get_scenarios(), 'Audit must not mutate fixtures.')

    def test_manual_s02_uses_exact_cost_and_recovery_load(self):
        ref = hand_reference()
        self.assertEqual((ref['td'], ref['cost_exact'], ref['load'], ref['objective_exact']), (146, '7592/15', 8, '7712/15'))
        self.assertEqual(sum(f['delay'] for f in ref['flights']), ref['td'])

    def test_content_hash_stable_across_object_key_order(self):
        self.assertEqual(sha({'a': 1, 'b': 2}), sha({'b': 2, 'a': 1}))
        self.assertNotEqual(sha({'a': 1}), sha({'a': 2}))


if __name__ == '__main__':
    unittest.main()

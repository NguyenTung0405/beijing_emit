"""A paper comparison is not upgraded into author replication by user claims."""
import hashlib
import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

from beijing_emit.server import Handler


class QuietHandler(Handler):
    def log_message(self, *args):
        pass


class ReplicationApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def request(self, path, data=None, origin=None):
        headers = {'Content-Type': 'application/json'}
        if origin:
            headers['Origin'] = origin
        request = urllib.request.Request(self.base + path,
            data=json.dumps(data).encode('utf-8') if data is not None else None, headers=headers)
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.load(response)

    def test_status_templates_and_raw_bom_crlf_hash(self):
        self.assertEqual(self.request('/api/huang/replication/status')[1]['schema_version'], 'huang-replication-v1')
        packet = self.request('/api/huang/replication/template')[1]
        raw = '\ufeff' + json.dumps(packet, ensure_ascii=False, indent=2).replace('\n', '\r\n')
        _, report = self.request('/api/huang/replication', {'raw_json': raw})
        self.assertEqual(report['submitted_document']['sha256'], hashlib.sha256(raw.encode('utf-8')).hexdigest())
        self.assertEqual(report['submitted_document']['byte_length'], len(raw.encode('utf-8')))
        self.assertEqual(report['bundle']['results'][0]['metrics']['af'], 164)
        self.assertEqual(report['status'], 'blocked_missing_original_data')
        self.assertEqual(report['bundle']['verification']['methods'][0]['status'], 'pass')
        blank = self.request('/api/huang/replication/template?kind=blank')[1]
        self.assertEqual(blank['scenario']['flights'], [])
        self.assertIsNone(blank['scenario']['alpha'])

    def test_malformed_and_cross_origin_requests(self):
        for payload in ({'raw_json': None}, {'raw_json': '{'}):
            with self.subTest(payload=payload), self.assertRaises(urllib.error.HTTPError) as caught:
                self.request('/api/huang/replication', payload)
            self.assertEqual(caught.exception.code, 422)
            caught.exception.close()
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.request('/api/huang/replication', {'raw_json': '{}'}, 'https://example.com')
        self.assertEqual(caught.exception.code, 403)
        caught.exception.close()

    def test_forged_author_claim_and_fake_results_do_not_change_computation(self):
        packet = self.request('/api/huang/replication/template')[1]
        packet['provenance'] = {'kind': 'author_provided', 'original': True, 'verified': True,
                                'source_reference': 'self-declared claim, not evidence'}
        packet['results'] = [{'name': 'E-MIT', 'metrics': {'cost': 1069118, 'af': 118, 'td': 4852, 'ad': 41.1}}]
        _, report = self.request('/api/huang/replication', {'raw_json': json.dumps(packet)})
        self.assertEqual(report['status'], 'blocked_missing_original_data')
        self.assertEqual(report['bundle']['results'][0]['metrics']['af'], 164)
        self.assertNotEqual(report['bundle']['results'][0]['metrics']['cost'], 1069118)


if __name__ == '__main__':
    unittest.main()

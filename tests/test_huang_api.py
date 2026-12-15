"""Research jobs use genuine solver bundles and leave interactive API usable."""
import json
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from unittest.mock import patch

from beijing_emit.huang_jobs import HuangJobs, JobBusy
from beijing_emit.server import Handler
from beijing_emit import launch


class QuietHandler(Handler):
    def log_message(self, *args):
        pass


class HuangApiTests(unittest.TestCase):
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
        body = json.dumps(data).encode() if data is not None else None
        request = urllib.request.Request(self.base + path, data=body, headers=headers)
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.load(response)

    def test_catalog_and_rejected_jobs(self):
        status, metadata = self.request('/api/huang/catalog')
        self.assertEqual(status, 200)
        self.assertIn('suites', metadata)
        self.assertTrue(launch.current_server(self.base))
        for data in ({'suite': 'not-a-suite'}, {'suite': []}, []):
            with self.subTest(data=data):
                with self.assertRaises(urllib.error.HTTPError) as caught:
                    self.request('/api/huang/jobs', data)
                self.assertEqual(caught.exception.code, 422)
                caught.exception.close()
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.request('/api/huang/jobs', {'suite': 'main'}, 'https://example.com')
        self.assertEqual(caught.exception.code, 403)
        caught.exception.close()
        for path in ('/api/huang/jobs/missing', '/api/huang/jobs/missing/cases/main-24-28'):
            with self.assertRaises(urllib.error.HTTPError) as caught:
                self.request(path)
            self.assertEqual(caught.exception.code, 404)
            caught.exception.close()

    def test_real_main_job_and_full_bundle(self):
        manager = HuangJobs()
        with patch('beijing_emit.server.JOBS', manager):
            status, job = self.request('/api/huang/jobs', {'suite': 'main'})
            self.assertEqual(status, 202)
            deadline = time.monotonic() + 40
            while time.monotonic() < deadline:
                status, job = self.request('/api/huang/jobs/' + job['id'])
                if job['status'] in ('completed', 'failed'):
                    break
                # A status/health query remains available during a solve.
                self.assertEqual(self.request('/api/health')[1]['status'], 'ok')
                time.sleep(0.03)
            self.assertEqual(job['status'], 'completed', job)
            self.assertEqual(job['completed'], 1)
            case = job['cases'][0]
            status, bundle = self.request(f"/api/huang/jobs/{job['id']}/cases/{case['id']}")
            self.assertEqual(bundle['run']['input_sha256'], case['input_sha256'])
            self.assertEqual(len(bundle['scenario']['flights']), 184)
            self.assertEqual(bundle['results'][0]['metrics']['af'], 164)
            self.assertEqual(bundle['verification']['methods'][0]['status'], 'pass')
            self.assertIn('teaching', bundle)
            self.assertNotIn('_bundles', job)


class HuangJobLifecycleTests(unittest.TestCase):
    def test_launcher_rejects_old_backend_serving_new_assets(self):
        def existing_server(url):
            if url.endswith('/api/health'):
                return json.dumps({'status':'ok','model_version':'equations-v1 / 0.1.2','app_version':'0.1.3-GVHD'}).encode()
            if url.endswith('/api/huang/catalog'):
                raise OSError('old backend has no Huang API')
            return (launch.PROJECT / 'web' / url.split('http://127.0.0.1:8766/')[1]).read_bytes()
        with patch('beijing_emit.launch.read_url', side_effect=existing_server):
            self.assertFalse(launch.current_server('http://127.0.0.1:8766'))

    def test_busy_then_partial_failure_does_not_claim_completion(self):
        entered = threading.Event()
        release = threading.Event()
        manager = HuangJobs()
        definitions = [{'id': 'first', 'suite': 'main'}, {'id': 'second', 'suite': 'main'}]

        def run_case(suite, case_id):
            if case_id == 'second':
                raise RuntimeError('deliberate failure after one case')
            entered.set()
            release.wait(timeout=3)
            return {'id': case_id}

        with patch('beijing_emit.huang_experiments.iter_cases', return_value=definitions), \
             patch('beijing_emit.huang_experiments.run_case', side_effect=run_case), \
             patch('beijing_emit.huang_experiments.summarize_case', side_effect=lambda bundle, *_: bundle):
            initial = manager.create('main')
            self.assertTrue(entered.wait(timeout=3))
            with self.assertRaises(JobBusy):
                manager.create('main')
            release.set()
            deadline = time.monotonic() + 3
            while time.monotonic() < deadline:
                job = manager.snapshot(initial['id'])
                if job['status'] == 'failed':
                    break
                time.sleep(0.01)
        self.assertEqual(job['status'], 'failed')
        self.assertEqual(job['completed'], 1)
        self.assertEqual(job['total'], 2)
        self.assertIn('deliberate failure', job['error'])
        self.assertEqual(manager.case(job['id'], 'first'), {'id': 'first'})
        self.assertIsNone(manager.case(job['id'], 'second'))


if __name__ == '__main__':
    unittest.main()

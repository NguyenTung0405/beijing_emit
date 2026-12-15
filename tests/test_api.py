import json
import threading
import unittest
import urllib.request
import urllib.error
from http.server import ThreadingHTTPServer
from beijing_emit.server import Handler
from beijing_emit.scenarios import get_scenarios

class QuietHandler(Handler):
    def log_message(self,*args): pass

class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),QuietHandler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True); cls.thread.start()
        cls.base=f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close(); cls.thread.join()

    def test_static_and_live_api(self):
        with urllib.request.urlopen(self.base+'/') as r:
            self.assertEqual(r.status,200); self.assertIn(b'/app.js',r.read())
        with urllib.request.urlopen(self.base+'/problem.js') as r:
            self.assertIn('text/javascript',r.headers['Content-Type']);self.assertIn(b'problemSnapshot',r.read())
        with urllib.request.urlopen(self.base+'/api/scenarios') as r: s=json.load(r)['scenarios'][1]
        def compute(data):
            req=urllib.request.Request(self.base+'/api/run',data=json.dumps(data).encode(),headers={'Content-Type':'application/json'})
            with urllib.request.urlopen(req) as r: return json.load(r)
        first=compute(s); s['flights'][1]['important']=20; second=compute(s)
        self.assertNotEqual(first['run']['input_sha256'],second['run']['input_sha256'])
        self.assertNotEqual(first['results'][0]['metrics']['cost'],second['results'][0]['metrics']['cost'])

    def test_invalid_request(self):
        for data in [b'{',b'{}']:
            req=urllib.request.Request(self.base+'/api/run',data=data,headers={'Content-Type':'application/json'})
            with self.assertRaises(urllib.error.HTTPError) as cm: urllib.request.urlopen(req)
            self.assertEqual(cm.exception.code,422)
            self.assertIn('error',json.load(cm.exception))
            cm.exception.close()

    def test_origin_and_path_boundary(self):
        req=urllib.request.Request(self.base+'/api/run',data=json.dumps(get_scenarios()[1]).encode(),headers={'Origin':'https://unrelated.example'})
        with self.assertRaises(urllib.error.HTTPError) as cm: urllib.request.urlopen(req)
        self.assertEqual(cm.exception.code,403)
        cm.exception.close()
        with self.assertRaises(urllib.error.HTTPError) as cm: urllib.request.urlopen(self.base+'/../model.py')
        self.assertEqual(cm.exception.code,404)
        cm.exception.close()

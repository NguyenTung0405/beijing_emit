"""Trang báo cáo ba chương: cấu trúc, ranh giới trình bày và câu chữ sinh từ dữ liệu.

Không kiểm tra lại toán học — việc đó thuộc test_gvhd/test_research. Ở đây chỉ chặn
ba lỗi hay gặp khi làm giao diện báo cáo: id mồ côi, số hard-code, và câu kết luận
không khớp hồ sơ thật.
"""
import json
import re
import shutil
import socket
import subprocess
import threading
import unittest
import urllib.error
import urllib.request
from collections import Counter
from html.parser import HTMLParser
from http.server import ThreadingHTTPServer
from pathlib import Path

from beijing_emit.server import Handler

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
STORY = WEB / 'story'
EVIDENCE = ROOT / 'evidence' / 'v0.1.3-GVHD'
FIXTURES = ['balanced', 'hand', 'recovery', 'zero', 'baffle-empty', 'huang']


class Elements(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.elements = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))


class StoryStructureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (WEB / 'story.html').read_text(encoding='utf-8')
        cls.elements = Elements(cls.html).elements
        cls.ids = Counter(a['id'] for _, a in cls.elements if 'id' in a)
        cls.js = (STORY / 'main.js').read_text(encoding='utf-8')

    def test_ids_are_unique(self):
        self.assertEqual([k for k, v in self.ids.items() if v != 1], [])

    def test_every_id_lookup_exists(self):
        for id_ in re.findall(r"\$\('([^']+)'\)", self.js):
            with self.subTest(id=id_):
                self.assertEqual(self.ids[id_], 1, f'story.html thiếu id {id_}')

    def test_anchors_point_at_real_sections(self):
        anchors = {a['href'].lstrip('#') for t, a in self.elements if t == 'a' and a.get('href', '').startswith('#')}
        self.assertTrue(anchors)
        for anchor in anchors:
            with self.subTest(anchor=anchor):
                self.assertIn(anchor, self.ids, f'#{anchor} không trỏ tới id nào')

    def test_scenario_picker_is_a_select(self):
        select = next(a for t, a in self.elements if t == 'select' and a.get('id') == 'scenario-select')
        self.assertTrue(select)

    def test_lab_header_still_links_to_story(self):
        """Điểm chèn số 4: nếu ai đó viết lại header của bản lab, test này đỏ ngay."""
        lab = (WEB / 'index.html').read_text(encoding='utf-8')
        self.assertIn('class="story-link"', lab)
        self.assertIn('href="/story"', lab)

    def test_server_routes_are_registered(self):
        """Điểm chèn số 1–2: route /story và thư mục tĩnh web/story/."""
        source = (ROOT / 'server.py').read_text(encoding='utf-8')
        self.assertIn("'/story':'story.html'", source)
        self.assertIn("path.startswith('/story/')", source)

    def test_no_external_assets(self):
        for name in ('story.html', 'story/story.css', 'story/main.js', 'story/copy.js', 'story/charts.js'):
            text = (WEB / name).read_text(encoding='utf-8')
            with self.subTest(file=name):
                self.assertNotIn('http://', text)
                self.assertNotIn('https://', text)
                self.assertNotIn('cdn.', text)

    def test_referenced_story_assets_exist(self):
        for ref in re.findall(r'"(/story/[^"]+)"', self.html):
            with self.subTest(ref=ref):
                self.assertTrue((WEB / ref.lstrip('/')).is_file(), f'thiếu tệp {ref}')

    def test_copy_layer_has_no_dom_or_network(self):
        text = (STORY / 'copy.js').read_text(encoding='utf-8')
        for banned in ('document.', 'window.', 'fetch(', 'localStorage'):
            with self.subTest(banned=banned):
                self.assertNotIn(banned, text)

    def test_no_fixture_numbers_hardcoded(self):
        # Những con số chỉ được phép xuất hiện trong hồ sơ JSON, không được viết vào giao diện.
        magic = ('13706', '20921', '13042', '1156187', '4981', '669,33', '669.33')
        for name in ('story/main.js', 'story/copy.js', 'story/charts.js', 'story.html'):
            text = (WEB / name).read_text(encoding='utf-8')
            for value in magic:
                with self.subTest(file=name, value=value):
                    self.assertNotIn(value, text)


NODE_SCRIPT = r'''
let chunks=[];for await(const c of process.stdin)chunks.push(c);
const p=JSON.parse(Buffer.concat(chunks));
const mod=await import('data:text/javascript;base64,'+Buffer.from(p.source).toString('base64'));
const out=p.bundles.map(b=>{
  const r=mod.resultCopy(b);
  const s=mod.processCopy(b);
  return {id:b.scenario.id,available:r.available,headline:r.headline,
          rows:r.rows.map(x=>({key:x.key,base:x.base,emit:x.emit,pct:x.pct,dir:x.dir})),
          steps:s.steps.length,verify:s.verify.status};
});
const pr=p.snaps.map(sn=>mod.problemCopy(sn));
process.stdout.write(JSON.stringify({out,pr}));
'''


@unittest.skipUnless(shutil.which('node'), 'Node chỉ cần cho kiểm thử lớp trình bày.')
class StoryCopyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bundles = {f: json.loads((EVIDENCE / f'api-{f}.json').read_text(encoding='utf-8')) for f in FIXTURES}
        payload = {
            'source': (STORY / 'copy.js').read_text(encoding='utf-8'),
            'bundles': [cls.bundles[f] for f in FIXTURES],
            'snaps': [
                {'period': 0, 'horizon': 2, 'start': 0, 'end': 60, 'reduced': True, 'normal': 7,
                 'demand': 5, 'capacity': 3, 'gap': 2, 'reductionEnd': 60, 'totalFlights': 5, 'scale': 7},
                {'period': 1, 'horizon': 2, 'start': 60, 'end': 120, 'reduced': False, 'normal': 7,
                 'demand': 0, 'capacity': 7, 'gap': -7, 'reductionEnd': 60, 'totalFlights': 5, 'scale': 7},
            ],
        }
        result = subprocess.run(
            ['node', '--input-type=module', '-e', NODE_SCRIPT],
            input=json.dumps(payload), text=True, encoding='utf-8', capture_output=True, check=True,
        )
        cls.data = json.loads(result.stdout)
        cls.by_id = {row['id']: row for row in cls.data['out']}

    def test_every_fixture_returns_a_verdict(self):
        self.assertEqual(len(self.data['out']), len(FIXTURES))
        for fid in FIXTURES:
            with self.subTest(fixture=fid):
                self.assertIn(fid, self.by_id)

    def test_numbers_come_from_the_bundle(self):
        for fid, bundle in self.bundles.items():
            row = self.by_id[fid]
            if not row['available']:
                continue
            base = next((r for r in bundle['results'] if r['name'] == 'Rate-based' and r['status'] == 'ok'), None)
            emit = next((r for r in bundle['results'] if r['name'] == 'E-MIT' and r['status'] == 'ok'), None)
            if not base or not emit:
                continue
            cost = next(x for x in row['rows'] if x['key'] == 'cost')
            with self.subTest(fixture=fid):
                self.assertAlmostEqual(cost['base'], base['metrics']['cost'], places=6)
                self.assertAlmostEqual(cost['emit'], emit['metrics']['cost'], places=6)

    def test_recovery_reports_the_tradeoff(self):
        row = self.by_id['recovery']
        self.assertTrue(row['available'])
        self.assertIn('Chi phí giảm', row['headline'])
        self.assertIn('tổng phút chậm tăng', row['headline'])
        td = next(x for x in row['rows'] if x['key'] == 'td')
        self.assertEqual(td['dir'], 'up')

    def test_hand_is_a_tie_not_a_win(self):
        row = self.by_id['hand']
        self.assertTrue(row['available'])
        self.assertEqual(row['headline'], 'Ba phương án cho cùng một lịch.')

    def test_balanced_does_not_hide_a_worse_objective(self):
        row = self.by_id['balanced']
        self.assertTrue(row['available'])
        self.assertIn('kém hơn', row['headline'])
        self.assertNotIn('cùng một lịch.', row['headline'])

    def test_empty_candidate_set_is_not_reported_as_success(self):
        row = self.by_id['baffle-empty']
        self.assertFalse(row['available'])
        self.assertIn('không có lịch', row['headline'].lower())

    def test_problem_copy_counts_do_not_drift(self):
        first, second = self.data['pr']
        self.assertIn('5 chuyến', first['headline'])
        self.assertIn('thiếu 2', first['headline'])
        self.assertIn('còn dư 7', second['headline'])


class QuietHandler(Handler):
    def log_message(self, *args):
        pass


class StoryHttpTests(unittest.TestCase):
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

    def test_story_and_its_assets_are_served(self):
        with urllib.request.urlopen(self.base + '/story', timeout=10) as response:
            self.assertEqual(response.status, 200)
            self.assertIn(b'/story/story.css', response.read())
        for path, mime in [('/story/story.css', 'text/css'), ('/story/main.js', 'javascript'),
                           ('/story/copy.js', 'javascript'), ('/story/charts.js', 'javascript')]:
            with self.subTest(path=path):
                with urllib.request.urlopen(self.base + path, timeout=10) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(mime, response.headers['Content-Type'])

    def test_lab_entry_is_untouched(self):
        with urllib.request.urlopen(self.base + '/', timeout=10) as response:
            self.assertIn(b'/app.js', response.read())

    def test_story_assets_cannot_escape_their_folder(self):
        with socket.create_connection(('127.0.0.1', self.server.server_port), timeout=5) as sock:
            sock.sendall(b'GET /story/../model.py HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n')
            head = sock.recv(200)
        self.assertIn(b'404', head.split(b'\r\n')[0], head[:80])

    def test_launcher_checks_story_assets(self):
        from beijing_emit import launch
        for name in ('story.html', 'story/story.css', 'story/main.js', 'story/copy.js', 'story/charts.js'):
            with self.subTest(name=name):
                self.assertIn(name, launch.ASSETS)

    @unittest.skipUnless(shutil.which('node'), 'Node chỉ cần cho kiểm thử lớp trình bày.')
    def test_page_renders_against_live_backend(self):
        modules = {
            'problem.js': (WEB / 'problem.js').read_text(encoding='utf-8'),
            'controls.js': (WEB / 'controls.js').read_text(encoding='utf-8'),
            'story/main.js': (STORY / 'main.js').read_text(encoding='utf-8'),
            'story/copy.js': (STORY / 'copy.js').read_text(encoding='utf-8'),
            'story/charts.js': (STORY / 'charts.js').read_text(encoding='utf-8'),
        }
        payload = {'base': self.base, 'html': (WEB / 'story.html').read_text(encoding='utf-8'),
                   'modules': modules, 'search': ''}
        completed = subprocess.run(
            ['node', str(ROOT / 'tests' / 'story_harness.mjs')],
            input=json.dumps(payload), text=True, encoding='utf-8', capture_output=True, timeout=180,
        )
        if completed.returncode:
            raise AssertionError(completed.stderr[-4000:])
        report = json.loads(completed.stdout)
        self.assertGreaterEqual(len(report['checks']), 5)
        self.assertFalse(report['visual_acceptance'])


if __name__ == '__main__':
    unittest.main()

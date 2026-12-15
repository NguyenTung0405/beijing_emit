"""Prevent ambiguous controls and broken label/tab references without a browser."""
import re
import unittest
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

class Elements(HTMLParser):
    def __init__(self,text):
        super().__init__();self.elements=[];self.feed(text)
    def handle_starttag(self,tag,attrs): self.elements.append((tag,dict(attrs)))

class WebStructureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.web=Path(__file__).resolve().parents[1]/'web'
        cls.elements=Elements((cls.web/'index.html').read_text(encoding='utf-8')).elements
        cls.ids=Counter(a['id'] for _,a in cls.elements if 'id' in a)

    def test_ids_labels_and_tabs_unambiguous(self):
        self.assertEqual([k for k,v in self.ids.items() if v!=1],[])
        for _,a in self.elements:
            for key in ('for','data-tab'):
                if key in a:self.assertEqual(self.ids[a[key]],1)
        self.assertIn(('select',next(a for t,a in self.elements if t=='select' and a.get('id')=='scenario-select')),self.elements)

    def test_all_direct_javascript_id_lookups_exist(self):
        js=(self.web/'app.js').read_text(encoding='utf-8')
        for id_ in re.findall(r"\$\('([^']+)'\)",js):
            with self.subTest(id=id_):self.assertEqual(self.ids[id_],1)

if __name__=='__main__':unittest.main()

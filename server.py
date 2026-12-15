"""Local Windows-friendly HTTP server with live solver API, stdlib only."""
import argparse
import hashlib
import json
import time
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from threading import BoundedSemaphore
from .scenarios import get_scenarios, PAPER
from .solver import run
from .model import InputError, Infeasible, ResourceLimit
from .teaching import APP_VERSION, teaching_summary, value_probe, manual_evaluation
from .huang_jobs import JOBS, JobBusy

WEB=Path(__file__).resolve().parent/'web'
GATE=BoundedSemaphore(1)

class Handler(BaseHTTPRequestHandler):
    def respond(self,status,payload):
        body=json.dumps(payload,ensure_ascii=False,allow_nan=False).encode('utf-8')
        self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)

    def do_GET(self):
        if self.path=='/favicon.ico':
            self.send_response(204); self.end_headers(); return
        if self.path=='/api/scenarios': return self.respond(200,{'scenarios':get_scenarios(),'paper':PAPER})
        if self.path=='/api/health': return self.respond(200,{'status':'ok','model_version':'equations-v1 / 0.1.2','app_version':APP_VERSION})
        if self.path=='/api/huang/catalog':
            from .huang_experiments import catalog
            return self.respond(200,catalog())
        if self.path=='/api/huang/replication/status':
            from .huang_replication import status
            return self.respond(200,status())
        if self.path in ('/api/huang/replication/template','/api/huang/replication/template?kind=blank'):
            from .huang_replication import template, intake_template
            return self.respond(200,intake_template() if self.path.endswith('?kind=blank') else template())
        if self.path.startswith('/api/huang/jobs/'):
            parts=self.path.split('/')
            if len(parts)==5:
                result=JOBS.snapshot(parts[4])
            elif len(parts)==7 and parts[5]=='cases':
                result=JOBS.case(parts[4],parts[6])
            else: result=None
            return self.respond(200,result) if result is not None else self.respond(404,{'error':'Không còn hồ sơ thí nghiệm này; chạy lại để tạo hồ sơ mới.'})
        if self.path=='/api/research-notes':
            from .research_notes import NOTES
            return self.respond(200,{'notes':NOTES,'source':'docs/references/v013/DOI_CHIEU_HUANG_E_MIT_V012_UI_2026-10-19.md'})
        path=self.path.split('?')[0]
        files={'/':'index.html','/index.html':'index.html','/lab':'index.html','/story':'story.html','/story.html':'story.html',
               '/app.js':'app.js','/styles.css':'styles.css','/problem.js':'problem.js','/academy.js':'academy.js','/controls.js':'controls.js','/playback.js':'playback.js','/simulation-view.js':'simulation-view.js'}
        files['/huang.js']='huang.js'
        files['/replication.js']='replication.js'
        files.update({'/references/audit.md':'../docs/references/v013/DOI_CHIEU_HUANG_E_MIT_V012_UI_2026-10-19.md',
                      '/references/spec.md':'../docs/references/v013/DAC_TA_CODEX_E_MIT_V013_GVHD_TUONG_TAC_GEMINI.md',
                      '/references/checklist.md':'../docs/CHECKLIST_EDGE_TUONG_TAC_2026-10-19.md',
                      '/references/science.md':'../docs/KIEM_CHUNG_KHOA_HOC_2026-10-19.md',
                      '/references/acceptance.md':'../docs/NGHIEM_THU_TUONG_TAC_2026-10-19.md',
                      '/references/huang.pdf':'../docs/references/v013/pdf_download_F9D5DCA3-93E0-4B2F-AD15-BB3AA4C78590.pdf'})
        p=None
        if path in files: p=WEB/files[path]
        elif path.startswith('/story/'):
            # Trang báo cáo tách riêng: chỉ phục vụ tệp nằm trong web/story.
            candidate=(WEB/path.lstrip('/')).resolve()
            if WEB in candidate.parents and candidate.is_file(): p=candidate
        if p is None: return self.respond(404,{'error':'Không tìm thấy.'})
        body=p.read_bytes()
        self.send_response(200); self.send_header('Content-Type',{'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8','md':'text/plain; charset=utf-8','pdf':'application/pdf'}[p.suffix[1:]])
        self.send_header('Content-Length',str(len(body))); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        if self.path not in ('/api/run','/api/value-probe','/api/evaluate-quota','/api/huang/jobs','/api/huang/benchmark','/api/huang/replication'): return self.respond(404,{'error':'Không tìm thấy.'})
        origin=self.headers.get('Origin')
        if origin and origin not in (f'http://127.0.0.1:{self.server.server_port}',f'http://localhost:{self.server.server_port}'):
            return self.respond(403,{'error':'API chỉ nhận yêu cầu từ web cục bộ.'})
        try: size=int(self.headers.get('Content-Length','0'))
        except ValueError: return self.respond(400,{'error':'Content-Length không hợp lệ.'})
        if not 0<size<=1000000: return self.respond(413,{'error':'JSON đầu vào tối đa 1 MB.'})
        if self.path in ('/api/huang/jobs','/api/huang/benchmark'):
            try:
                data=json.loads(self.rfile.read(size))
                if not isinstance(data,dict): raise ValueError('Yêu cầu thí nghiệm phải là JSON object.')
                return self.respond(202,JOBS.create(data.get('suite','main'),benchmark=self.path.endswith('/benchmark')))
            except JobBusy as e: return self.respond(409,{'error':str(e),'status':'research_busy'})
            except (ValueError,KeyError,TypeError) as e: return self.respond(422,{'error':str(e),'status':'invalid_research_request'})
        if not GATE.acquire(blocking=False): return self.respond(429,{'error':'Bộ giải đang tính; hãy đợi lần chạy hiện tại.'})
        try:
            data=json.loads(self.rfile.read(size)); started=time.perf_counter()
            if self.path=='/api/huang/replication':
                from .huang_replication import evaluate_packet
                submitted=None
                if isinstance(data,dict) and 'raw_json' in data:
                    raw=data['raw_json']
                    if not isinstance(raw,str): raise InputError('raw_json phải là văn bản JSON UTF-8.')
                    encoded=raw.encode('utf-8')
                    submitted={'sha256':hashlib.sha256(encoded).hexdigest(),'byte_length':len(encoded),
                               'kind':'submitted_json_text','note':'SHA văn bản JSON đã nộp; không chứng minh nguồn tác giả.'}
                    data=json.loads(raw.lstrip('\ufeff'))
                result=evaluate_packet(data)
                if submitted is not None: result['submitted_document']=submitted
                return self.respond(200,result)
            if self.path in ('/api/value-probe','/api/evaluate-quota'):
                scenario=data['scenario']
                fingerprint=hashlib.sha256(json.dumps(scenario,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
                if data.get('input_sha256')!=fingerprint:raise InputError('SHA đầu vào khác lần chạy đang giải thích; cần tính lại.')
                result=value_probe(scenario,data['corridor'],data['resource']) if self.path=='/api/value-probe' else manual_evaluation(scenario,data['quotas'])
                result['input_sha256']=fingerprint
                if self.path=='/api/evaluate-quota':
                    result['quota_sha256']=hashlib.sha256(json.dumps(data['quotas'],separators=(',',':')).encode()).hexdigest()
                    result['computed_at_unix']=time.time()
                return self.respond(200,result)
            result=run(data)
            fingerprint=hashlib.sha256(json.dumps(data,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
            result['run']={'input_sha256':fingerprint,'elapsed_seconds':round(time.perf_counter()-started,4),'computed_at_unix':time.time()}
            result['app_version']=APP_VERSION
            result['teaching']=teaching_summary(data,result)
            self.respond(200,result)
        except (ValueError,KeyError,TypeError,StopIteration) as e:
            self.respond(422,{'error':str(e),'status':'invalid_or_infeasible_input'})
        finally: GATE.release()

def main():
    parser=argparse.ArgumentParser(); parser.add_argument('--port',type=int,default=8766)
    args=parser.parse_args(); server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    # ASCII startup text also works in Windows consoles using CP1252.
    print(f'E-MIT Beijing: http://127.0.0.1:{args.port}',flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()

if __name__=='__main__': main()

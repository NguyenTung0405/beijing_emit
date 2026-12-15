"""Bounded background research jobs; ordinary simulation remains available.

The frozen solver is pure with respect to its inputs. A single research worker
may therefore run beside the existing single interactive request, without
changing its algorithm, search limits, or verification result.
"""
from copy import deepcopy
from threading import Lock, Thread
import time
from uuid import uuid4


class JobBusy(ValueError):
    pass


class HuangJobs:
    MAX_RETAINED = 3

    def __init__(self):
        self._lock = Lock()
        self._jobs = {}

    def create(self, suite='main', *, benchmark=False):
        from .huang_experiments import iter_cases
        if not isinstance(suite, str):
            raise ValueError('Nhóm thí nghiệm phải là tên main, capacity, duration hoặc all.')
        definitions = iter_cases('main' if benchmark else suite)
        if benchmark:
            definitions = definitions[:1]
        with self._lock:
            active = next((j for j in self._jobs.values() if j['status'] in ('queued', 'running')), None)
            if active is not None:
                raise JobBusy('Một thí nghiệm đang chạy. Đợi hoàn tất trước khi bắt đầu nhóm khác.')
            while len(self._jobs) >= self.MAX_RETAINED:
                self._jobs.pop(next(iter(self._jobs)))
            job_id = uuid4().hex
            job = {'id': job_id, 'kind': 'benchmark' if benchmark else 'suite',
                   'suite': 'main' if benchmark else suite, 'status': 'queued',
                   'completed': 0, 'total': len(definitions), 'cases': [],
                   'created_at_unix': time.time(), 'updated_at_unix': time.time(),
                   'current_case': None, 'error': None, '_bundles': {}}
            self._jobs[job_id] = job
            initial = self._public(job)
        Thread(target=self._work, args=(job_id, definitions, benchmark),
               daemon=True, name='huang-research').start()
        return initial

    @staticmethod
    def _public(job):
        return deepcopy({k: v for k, v in job.items() if not k.startswith('_')})

    def snapshot(self, job_id):
        with self._lock:
            job = self._jobs.get(job_id)
            return self._public(job) if job is not None else None

    def case(self, job_id, case_id):
        with self._lock:
            job = self._jobs.get(job_id)
            # Completed bundles are never mutated. Avoid copying the entire trace
            # under the lock while status polling is in progress.
            return job['_bundles'].get(case_id) if job is not None else None

    def _update(self, job_id, **changes):
        with self._lock:
            self._jobs[job_id].update(changes, updated_at_unix=time.time())

    def _work(self, job_id, definitions, benchmark):
        from .huang_experiments import run_case, summarize_case
        self._update(job_id, status='running')
        try:
            for definition in definitions:
                self._update(job_id, current_case=definition)
                bundle = run_case(definition['suite'], definition['id'])
                summary = summarize_case(bundle, definition['suite'], definition['id'])
                with self._lock:
                    job = self._jobs[job_id]
                    job['_bundles'][definition['id']] = bundle
                    job['cases'].append(summary)
                    job['completed'] = len(job['cases'])
                    job['updated_at_unix'] = time.time()
                if benchmark:
                    from .huang_benchmark import audit
                    emit = next(r for r in bundle['results'] if r['name'] == 'E-MIT')
                    result = audit(bundle['scenario'], emit,
                                   progress=lambda info: self._update(job_id, progress=info))
                    self._update(job_id, benchmark=result)
            self._update(job_id, status='completed', current_case=None,
                         finished_at_unix=time.time())
        except Exception as exc:
            # A failed research job must not kill the HTTP server or turn the
            # already completed cases into successful missing results.
            self._update(job_id, status='failed', error=f'{type(exc).__name__}: {exc}',
                         finished_at_unix=time.time())


JOBS = HuangJobs()

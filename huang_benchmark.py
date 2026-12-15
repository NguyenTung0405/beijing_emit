"""Independent complete-quota benchmark for the frozen E-MIT model.

This is a research certificate for the model used by this application, not a
reimplementation of Huang's unpublished ILP.  It does not change the 50,000
matrix limit of the normal verifier or the E-MIT candidate domain.
"""
from fractions import Fraction
from itertools import product
from math import isfinite, lcm, prod
import hashlib
import json
import time

from .verifier import (allocation_count, allocations, calendar, check, frac,
                       reference_metrics, verify_result)


MAX_MATRICES = 1_000_000
MAX_CALENDARS = 20_000
MAX_PERIOD_ALLOCATIONS = 20_000


def audit(scenario, emit_result, progress=None):
    """Enumerate every feasible integer quota matrix, with exact comparisons.

    Per-corridor calendars are reconstructed by the independent verifier and
    cached.  Their rational weights are converted to integers using a shared
    denominator before enumeration; no tolerance or floating-point ranking is
    used.  A nonzero E-MIT gap is a result, not a failed certificate.
    """
    started = time.perf_counter()
    report = {
        'status': 'unknown', 'matrices': 0, 'examined': 0,
        'limit': MAX_MATRICES, 'calendar_limit': MAX_CALENDARS,
        'period_allocation_limit': MAX_PERIOD_ALLOCATIONS,
        'complete': False, 'best': None, 'best_exact': None,
        'best_quotas': None, 'gap': None, 'gap_exact': None,
        'emit_globally_optimal': None, 'checks': [],
        'scope': 'Toàn bộ quota nguyên 0 ≤ K_w < K_n của mô hình đã chốt; '
                 'cùng Fctl, RBS, chi phí và L có bước hồi phục. '
                 'Không phải cột ILP nguyên bản Huang.',
        'numeric_policy': 'Lịch và trọng số hữu tỷ; quy đồng mẫu số để so sánh '
                          'số nguyên chính xác, không dùng dung sai.',
    }

    def update(stage, **extra):
        if progress:
            progress({'stage': stage, 'examined': report['examined'],
                      'matrices': report['matrices'],
                      'calendars': report.get('cached_calendars', 0), **extra})

    def finish(detail, status=None):
        if status:
            report['status'] = status
        report['detail'] = detail
        report['elapsed_seconds'] = round(time.perf_counter() - started, 6)
        return report

    try:
        s = scenario
        capacities = s['capacities']
        corridors = s['corridors']
        if (not isinstance(capacities, list) or not 1 <= len(capacities) <= 6
                or not isinstance(corridors, list) or not 1 <= len(corridors) <= 6):
            raise ValueError('Cần 1–6 hành lang và 1–6 kỳ suy giảm.')
        normals = [c['normal'] for c in corridors]
        if any(type(n) is not int or not 1 <= n <= 100 for n in normals):
            raise ValueError('Năng lực hành lang phải là số nguyên dương ≤100.')
        if any(type(k) is not int or k < 0 for k in capacities):
            raise ValueError('Năng lực kỳ phải là số nguyên không âm.')
        if any(isinstance(s[k], bool) or not isinstance(s[k], (int, float))
               or not isfinite(s[k]) or s[k] < 0 for k in ('alpha', 'beta')):
            raise ValueError('Trọng số phải hữu hạn và không âm.')
        report['input_sha256'] = hashlib.sha256(json.dumps(
            s, sort_keys=True, ensure_ascii=False, allow_nan=False).encode()).hexdigest()
        bounds = tuple(n - 1 for n in normals)
        counts = [allocation_count(cap, bounds) for cap in capacities]
        report['period_allocations'] = counts
        report['matrices'] = prod(counts)
        update('counting')
        if report['matrices'] > MAX_MATRICES:
            return finish(f"{report['matrices']} ma trận vượt giới hạn công khai "
                          f'{MAX_MATRICES}; chưa chạy vét cạn, chưa có chứng nhận optimum.')
        if any(count > MAX_PERIOD_ALLOCATIONS for count in counts):
            return finish('Số phân bổ trong một kỳ vượt giới hạn bộ nhớ công khai; '
                          'chưa có chứng nhận optimum.')
        if not report['matrices']:
            report['complete'] = True
            report['checks'].append(check('Toàn tập rỗng', True,
                'Không có phân bổ nguyên thỏa năng lực kỳ và miền quota nghiêm ngặt.'))
            return finish('Đã xác nhận toàn bộ miền quota rỗng; không có optimum.', 'pass')

        by_period = [list(allocations(cap, bounds)) for cap in capacities]
        n = len(corridors)
        T = len(capacities)
        # Periods have independent capacity constraints, so each Cartesian
        # corridor sequence below occurs in at least one complete matrix.
        domains = [[sorted({row[i] for row in period}) for period in by_period]
                   for i in range(n)]
        calendar_count = sum(prod(len(d) for d in domain) for domain in domains)
        report['required_calendars'] = calendar_count
        report['cached_calendars'] = 0
        if calendar_count > MAX_CALENDARS:
            return finish(f'{calendar_count} lịch hành lang vượt giới hạn công khai '
                          f'{MAX_CALENDARS}; chưa có chứng nhận optimum.')
        cache = []
        denominator = 1
        alpha, beta = frac(s['alpha']), frac(s['beta'])
        for c, domain in zip(corridors, domains):
            weights = {}
            for q in product(*domain):
                rows = calendar(s, c, q)
                cost = sum((r['cost'] for r in rows.values()), Fraction(0))
                extended = q + (c['normal'],)
                load = sum((extended[t + 1] - extended[t]) ** 2 for t in range(T))
                value = alpha * cost + beta * load
                weights[q] = value
                denominator = lcm(denominator, value.denominator)
                report['cached_calendars'] += 1
                if report['cached_calendars'] % 32 == 0:
                    update('calendars', total_calendars=calendar_count)
            cache.append(weights)
        scaled = [{q: w.numerator * (denominator // w.denominator)
                   for q, w in weights.items()} for weights in cache]
        report['comparison_denominator'] = str(denominator)
        update('enumerating', total_calendars=calendar_count)
        best = None
        best_quotas = None
        for by_time in product(*by_period):
            quotas = tuple(tuple(row[i] for row in by_time) for i in range(n))
            value = sum(scaled[i][q] for i, q in enumerate(quotas))
            if best is None or value < best:
                best = value
                best_quotas = quotas
            report['examined'] += 1
            if report['examined'] % 4096 == 0:
                update('enumerating', total_calendars=calendar_count)
        exact_best = Fraction(best, denominator)
        report['complete'] = report['examined'] == report['matrices']
        report['best'] = float(exact_best)
        report['best_exact'] = str(exact_best)
        report['best_quotas'] = [list(q) for q in best_quotas]
        entries, metrics = reference_metrics(s, best_quotas)
        report['metrics'] = {k: float(v) if isinstance(v, Fraction) else v
                             for k, v in metrics.items()}
        report['metrics'].update(cost_exact=str(metrics['cost']),
                                  objective_exact=str(metrics['objective']), served=len(entries))
        report['checks'].extend([
            check('Vét cạn đầy đủ', report['complete'],
                  f"Đã xét {report['examined']}/{report['matrices']} ma trận khả thi; "
                  'không giới hạn theo A_w hoặc baffles.'),
            check('Quota optimum', all(sum(q[t] for q in best_quotas) == capacities[t]
                  for t in range(T)) and all(all(0 <= k < c['normal'] for k in q)
                  for c, q in zip(corridors, best_quotas)),
                  'Tổng quota bằng năng lực từng kỳ; quota nguyên trong miền nghiêm ngặt.'),
            check('Tính lại optimum độc lập', metrics['objective'] == exact_best,
                  'Tính lại toàn bộ lịch optimum bằng reference_metrics; khớp trọng số vét cạn.'),
        ])
        if emit_result and emit_result.get('status') == 'ok':
            emit_checks = verify_result(s, emit_result)
            report['emit_checks'] = emit_checks
            report['checks'].append(check('Lịch E-MIT để đối chiếu',
                all(c['status'] == 'pass' for c in emit_checks),
                'Lịch/quota/số học E-MIT phải khớp oracle trước khi diễn giải gap.'))
            if all(c['status'] == 'pass' for c in emit_checks):
                emit_objective = reference_metrics(s, emit_result['quotas'])[1]['objective']
                gap = emit_objective - exact_best
                report['gap'] = float(gap)
                report['gap_exact'] = str(gap)
                report['emit_globally_optimal'] = gap == 0
                report['relative_gap_percent'] = float(gap / exact_best * 100) if exact_best else None
                report['emit_objective_exact'] = str(emit_objective)
                report['checks'].append(check('Cận dưới toàn tập', gap >= 0,
                    'Objective của lịch E-MIT hợp lệ không nhỏ hơn optimum toàn tập.'))
        status = 'pass' if report['complete'] and all(
            c['status'] == 'pass' for c in report['checks']) else 'fail'
        update('completed')
        comparison = ('E-MIT đạt optimum chính xác trong toàn tập trên đầu vào này.'
                      if report['emit_globally_optimal'] is True else
                      'E-MIT có gap khác 0 với optimum toàn tập; đây là kết quả đối chiếu '
                      'phương pháp, không tự động là lỗi triển khai.'
                      if report['emit_globally_optimal'] is False else
                      'Chưa có lịch E-MIT hợp lệ để diễn giải gap.')
        return finish(f"Đã liệt kê đủ {report['examined']} ma trận khả thi. " + comparison, status)
    except (KeyError, ValueError, TypeError, IndexError, ZeroDivisionError,
            OverflowError, StopIteration) as error:
        return finish(f'Không thể chứng nhận benchmark: {type(error).__name__}: {error}', 'fail')

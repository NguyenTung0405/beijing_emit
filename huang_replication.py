"""Honest Table 5 reproduction diagnostics around the frozen E-MIT model.

Matching published numbers is an observation, never proof of author provenance.
No source is currently registered as independently verified original data.
"""
import argparse
from copy import deepcopy
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import sys
import time

from .huang_experiments import input_sha256, source_hashes
from .model import validate
from .scenarios import PAPER, TABLE4, get_scenarios
from .solver import run
from .teaching import APP_VERSION, manual_evaluation, teaching_summary

SCHEMA_VERSION = 'huang-replication-v1'
SOURCE_URL = 'https://onlinelibrary.wiley.com/doi/10.1155/2019/6059608'
METRICS = [('cost', 'Chi phí chậm', 0), ('td', 'Tổng chậm TD', 0),
           ('af', 'Chuyến bị chậm AF', None), ('ad', 'Chậm trung bình AD', 1)]
RULE_NOTE = ('So ở độ chính xác Bảng 5: Cost/TD 0 chữ số thập phân, AD 1, AF nguyên chính xác. '
             'Phép hiển thị dùng half-up hữu tỷ; tác giả chưa xác nhận quy tắc làm tròn. '
             'Không dùng ngưỡng phần trăm; khớp hiển thị không xác nhận dữ liệu gốc hoặc quy ước tương đương.')
CONVENTIONS = [
    {'id': 'fctl', 'label': 'Tập chuyến Fctl và chân trời tính chi phí', 'current': 'Mọi chuyến nhập; đuôi nhu cầu 0'},
    {'id': 'weights', 'label': 'Trọng số alpha/beta', 'current': 'Dùng đúng giá trị khai báo trong scenario'},
    {'id': 'load', 'label': 'L và bước hồi phục', 'current': 'Có chuyển từ quota cuối về năng lực bình thường'},
    {'id': 'quota', 'label': 'Miền quota', 'current': 'Số nguyên 0 <= K_w < K_n'},
    {'id': 'baffles', 'label': 'Baffles, bound và khởi tạo DP', 'current': 'Giữ thuật toán đã chốt; không mở miền'},
    {'id': 'tie_break', 'label': 'Đồng hạng và thứ tự chuyến', 'current': 'ETOT rồi ID; tie solver giữ quy tắc hiện hữu'},
    {'id': 'baselines', 'label': 'Đối chứng và làm tròn', 'current': 'Need-based* bổ sung; ILP nguyên bản chưa chạy'},
]


def _sha(value):
    raw = json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def _fixture():
    return next(s for s in get_scenarios() if s['id'] == 'huang')


def _dataset_sha(scenario):
    # Input SHA retains record order. This separate identity hash recognises the
    # same records after a harmless list reorder or JSON numeric presentation
    # change (JS serialises 0.0 as 0). RBS itself uses Fraction(str(ETOT)).
    # Normalisation is only in copied fingerprint data, never the input/model.
    records = [{**flight, 'etot': str(Fraction(str(flight['etot'])))}
               for flight in scenario['flights']]
    return _sha(sorted(records, key=lambda f: f['id']))


def status():
    return {
        'schema_version': SCHEMA_VERSION, 'original_data_status': 'not_found_publicly',
        'note': 'Chưa tìm thấy dữ liệu từng chuyến hoặc mã tác giả công khai được xác thực; '
                'không kết luận chúng không tồn tại. Paper cho biết có thể yêu cầu dữ liệu từ tác giả.',
        'source_url': SOURCE_URL, 'trusted_original_datasets': 0,
        'requirements': [
            {'id': 'source', 'label': 'Dữ liệu cấp chuyến có nguồn kiểm tra được',
             'detail': 'ETOT, hành lang, loại tàu bay, số/loại hành khách; file gốc và SHA'},
            {'id': 'counts', 'label': 'Khớp cấu hình và từng ô Bảng 4',
             'detail': 'COR1..COR4 đúng thứ tự; 6 kỳ từ 20h; 184 chuyến; năng lực 24/28'},
            {'id': 'conventions', 'label': 'Xác nhận quy ước tác giả',
             'detail': 'Fctl, trọng số, L, miền quota, baffles, đồng hạng và đối chứng'},
            {'id': 'numeric', 'label': 'Tính mới và đối chiếu Bảng 5',
             'detail': 'Quota cùng Cost/TD/AF/AD; lịch và chỉ số phải qua kiểm chứng độc lập'},
        ],
    }


def template():
    return {
        'schema_version': SCHEMA_VERSION, 'scenario': _fixture(),
        'provenance': {'kind': 'synthetic', 'source_reference': 'Bảng 4 Huang: số đếm; '
                       'ETOT, loại tàu bay và hành khách do nhóm tạo',
                       'author_data_confirmed': False, 'evidence': []},
        'notes': ['Đây là dữ liệu tổng hợp giữ nguyên của S06, không phải dữ liệu từng chuyến tác giả.',
                  'Không tinh chỉnh bản ghi để ép khớp các chỉ số Bảng 5.'],
    }


def intake_template():
    scenario = _fixture()
    scenario.update(id='huang-original-intake', name='Hồ sơ Huang chưa đủ dữ liệu',
                    flights=[], alpha=None, beta=None,
                    source='Chưa có dữ liệu cấp chuyến được xác thực',
                    note='Điền từ nguồn có bằng chứng; không tự tạo ETOT, loại tàu bay hoặc hành khách.')
    return {
        'schema_version': SCHEMA_VERSION, 'scenario': scenario,
        'provenance': {'kind': 'unknown', 'source_reference': '', 'author_data_confirmed': False,
                       'evidence': [], 'conventions': {}},
        'notes': ['Mẫu tiếp nhận cố ý chưa hoàn chỉnh: flights rỗng, alpha/beta chưa biết.',
                  'Các giá trị cấu hình đã điền lấy từ Bảng 4–5; profile là mô hình hiện tại.',
                  'Khai báo nguồn hoặc đổi author_data_confirmed không tự xác thực dữ liệu tác giả.'],
    }


def _gate(state, detail, **extra):
    return {'status': state, 'detail': detail, **extra}


def _round_half_up(value, places):
    """Exact nonnegative rational rounding; does not use float or Python ties-even."""
    if places is None:
        return str(value.numerator) if value.denominator == 1 else str(value)
    scale = 10 ** places
    scaled = value * scale
    rounded = (2 * scaled.numerator + scaled.denominator) // (2 * scaled.denominator)
    if places == 0:
        return str(rounded)
    return f'{rounded // scale}.{rounded % scale:0{places}d}'


def _exact_metrics(result):
    if not result or result.get('status') != 'ok':
        return None
    metrics = result['metrics']
    td = sum((Fraction(row['delay_exact']) for row in result['flights']), Fraction())
    af = metrics['af']
    return {'cost': Fraction(metrics['cost_exact']), 'td': td, 'af': Fraction(af),
            'ad': td / af if af else Fraction()}


def _numeric(emit, replay):
    current = _exact_metrics(emit)
    fixed = _exact_metrics(replay)
    published = PAPER['table5']['E-MIT']
    rows = []
    for key, label, places in METRICS:
        target = Fraction(str(published[key]))
        row = {'key': key, 'label': label, 'published': published[key],
               'computed': None, 'computed_exact': None, 'computed_reported': None,
               'computed_delta_exact': None, 'match_at_reported_precision': None,
               'replay': None, 'replay_exact': None, 'replay_reported': None,
               'replay_delta_exact': None, 'replay_match_at_reported_precision': None}
        for values, prefix in ((current, 'computed'), (fixed, 'replay')):
            if values is None:
                continue
            value = values[key]
            row[prefix] = float(value)
            row[prefix + '_exact'] = str(value)
            row[prefix + '_reported'] = _round_half_up(value, places)
            row[prefix + '_delta_exact'] = str(value - target)
            match = value == target if places is None else _round_half_up(value, places) == _round_half_up(target, places)
            row['match_at_reported_precision' if prefix == 'computed' else 'replay_match_at_reported_precision'] = match
        rows.append(row)
    return {'status': 'compared' if current else 'not_run', 'rows': rows,
            'quotas_published': deepcopy(published['quotas']),
            'quotas_computed': deepcopy(emit.get('quotas')) if current else None,
            'quotas_match': emit.get('quotas') == published['quotas'] if current else None,
            'all_metrics_match_at_reported_precision': all(r['match_at_reported_precision'] is True for r in rows) if current else None,
            'rule_note': RULE_NOTE,
            'ties_note': 'Quota khác chưa được coi là đồng hạng. Cần bằng chứng cùng dữ liệu, quy ước và mục tiêu; '
                         'không tự đổi quota hoặc nhận đồng hạng chỉ vì Cost/TD/AF/AD khớp.'}


def _table4(scenario):
    expected_ids = ['COR1', 'COR2', 'COR3', 'COR4']
    config = {
        'corridor_order': [c['id'] for c in scenario['corridors']] == expected_ids,
        'normal': [c['normal'] for c in scenario['corridors']] == PAPER['normal'],
        'normal_capacity': scenario['normal_capacity'] == 48,
        'capacities': scenario['capacities'] == [24, 28], 'tau': scenario['tau'] == 60,
        'start_hour': scenario['start_hour'] == 20, 'data_periods': scenario['data_periods'] == 6,
        'flight_count': len(scenario['flights']) == 184,
    }
    counts = [[sum(f['corridor'] == cid and t * 60 <= f['etot'] < (t + 1) * 60
                   for f in scenario['flights']) for cid in expected_ids] for t in range(6)]
    mismatches = [{'period': t + 1, 'corridor': expected_ids[i], 'expected': TABLE4[t][i], 'actual': counts[t][i]}
                  for t in range(6) for i in range(4) if counts[t][i] != TABLE4[t][i]]
    match = all(config.values()) and not mismatches
    return _gate('pass' if match else 'fail',
                 'Khớp cấu hình và từng ô Bảng 4; chưa chứng minh dữ liệu từng chuyến tương đương.' if match else
                 'Chưa khớp cấu hình hoặc từng ô Bảng 4; không chạy đối chiếu Bảng 5 với cấu hình khác.',
                 checks=config, actual_counts=counts, expected_counts=deepcopy(TABLE4), mismatches=mismatches,
                 corridor_mapping='COR1, COR2, COR3, COR4 đúng thứ tự; không suy đoán hoặc tự ánh xạ tên khác')


def evaluate_packet(packet):
    """Compute a diagnostic, never promote self-declared origin to replication."""
    invalid_document = None
    try:
        _sha(packet)  # Reject NaN/Infinity or non-JSON metadata, not just numeric model fields.
    except (ValueError, TypeError, OverflowError) as error:
        invalid_document = str(error)
    metadata = packet if invalid_document is None and isinstance(packet, dict) and 'scenario' in packet else {}
    scenario = deepcopy(metadata.get('scenario', packet)) if invalid_document is None else None
    provenance = metadata.get('provenance', {})
    if not isinstance(provenance, dict):
        provenance = {}
    report = {
        'schema_version': SCHEMA_VERSION, 'status': 'blocked_configuration',
        'summary': 'Chưa đủ điều kiện đối chiếu Bảng 5.', 'requirements': status()['requirements'],
        'source_url': SOURCE_URL, 'input_sha256': None, 'dataset_sha256': None,
        'dataset_hash_note': 'SHA ngữ nghĩa bản ghi chuyến: bỏ ảnh hưởng thứ tự danh sách và cách viết '
                             'số JSON của ETOT bằng Fraction(str(ETOT)); không làm tròn hoặc đổi đầu vào.',
        'declared_raw_file_sha256': provenance.get('raw_file_sha256'),
        'raw_hash_note': 'SHA tự khai không xác thực nguồn. Hash văn bản nhập, nếu có, do lớp HTTP tính riêng.',
        'source_hashes': source_hashes(), 'bundle': None,
        'provenance_declared': deepcopy(provenance), 'gates': {
            'input': _gate('blocked', 'Chưa xác thực đầu vào.'),
            'table4': _gate('blocked', 'Cần đầu vào hợp lệ để đếm.'),
            'source': _gate('unknown', 'Chưa có nguồn dữ liệu tác giả được xác thực độc lập.'),
            'conventions': _gate('unknown', 'Chưa xác nhận tương đương quy ước tác giả.', items=deepcopy(CONVENTIONS)),
            'internal': _gate('blocked', 'Chưa chạy solver.'),
        },
        'numeric': _numeric(None, None),
        'paper_quota_replay': {'status': 'not_run', 'label': 'Đánh giá quota E-MIT công bố trên dữ liệu nhập; không phải nghiệm solver'},
        'comparisons': [], 'author_replication_established': False,
    }
    try:
        if invalid_document is not None:
            raise ValueError('Văn bản phải là JSON hữu hạn có thể lưu nguyên vẹn: ' + invalid_document)
        if metadata.get('schema_version', SCHEMA_VERSION) != SCHEMA_VERSION:
            raise ValueError('Schema hồ sơ đối chiếu không được hỗ trợ.')
        validate(scenario)
        report['input_sha256'] = input_sha256(scenario)
        report['dataset_sha256'] = _dataset_sha(scenario)
    except (ValueError, KeyError, TypeError, OverflowError) as error:
        report['gates']['input'] = _gate('fail', f'Đầu vào bị từ chối; không tự điền trường: {error}')
        return report
    report['gates']['input'] = _gate('pass', 'Qua validator mô hình đã chốt; không điền, sinh hoặc chuẩn hóa dữ liệu.')
    synthetic = report['dataset_sha256'] == _dataset_sha(_fixture())
    report['gates']['source'] = _gate('blocked' if synthetic else 'unknown',
        'Phát hiện đúng các bản ghi chuyến tổng hợp S06, dù tên hoặc khai báo nguồn đã đổi.' if synthetic else
        'Nguồn mới chỉ do người nhập khai báo; chưa có dữ liệu gốc/receipt được kiểm tra độc lập trong registry.',
        detected_synthetic=synthetic, declared_kind=provenance.get('kind', 'unknown'),
        trusted_registry_matches=0)
    report['gates']['table4'] = _table4(scenario)
    if report['gates']['table4']['status'] != 'pass':
        return report

    started = time.perf_counter()
    bundle = run(scenario)
    bundle['run'] = {'input_sha256': report['input_sha256'],
                     'elapsed_seconds': round(time.perf_counter() - started, 4), 'computed_at_unix': time.time()}
    bundle['app_version'] = APP_VERSION
    bundle['teaching'] = teaching_summary(scenario, bundle)
    report['bundle'] = bundle
    emit = next(r for r in bundle['results'] if r['name'] == 'E-MIT')
    verification = next(r for r in bundle['verification']['methods'] if r['name'] == 'E-MIT')
    internally_passed = emit['status'] == 'ok' and verification['status'] == 'pass'
    any_failure = any(r['status'] == 'fail' for r in bundle['verification']['methods'])
    report['gates']['internal'] = _gate('fail' if any_failure else 'pass' if internally_passed else 'unknown',
        'Lịch và lựa chọn được kiểm chứng trong tập ứng viên ba pha; không phải chứng nhận tái lập tác giả.' if internally_passed and not any_failure else
        'Chưa đủ chứng nhận nội bộ hoàn tất; giữ trạng thái solver và oracle, không trả nghiệm thay thế.',
        solver_status=emit['status'], verification_status=verification['status'],
        checks=deepcopy(verification.get('checks', [])))

    replay = manual_evaluation(scenario, deepcopy(PAPER['table5']['E-MIT']['quotas']))
    replay_ok = replay['verification']['status'] == 'pass'
    report['paper_quota_replay'].update(status='ok' if replay_ok else 'fail',
        result=replay['result'], verification=replay['verification'],
        scope='Quota Bảng 5 cố định, tính mới bằng RBS/chi phí hiện hành. Không thay quota E-MIT do solver chọn.')
    if not replay_ok:
        any_failure = True
        report['gates']['internal'] = _gate('fail', 'Chẩn đoán quota công bố không qua kiểm chứng; '
                                           'không sử dụng số đó như kết quả đối chiếu hợp lệ.')
    report['numeric'] = _numeric(emit, replay['result'] if replay_ok else None)
    for name, label, equivalence in [('E-MIT', 'E-MIT ba pha tính mới', 'not_established'),
                                     ('Rate-based', 'Rate-based hiện hành', 'not_established'),
                                     ('Need-based', 'Need-based* hiện hành', 'declared_variant')]:
        result = next(r for r in bundle['results'] if r['name'] == name)
        report['comparisons'].append({'name': name, 'label': label,
            'scope': 'Cùng đầu vào; kết quả tính mới trong mô hình đã chốt',
            'computed': deepcopy(result.get('metrics')), 'quotas': deepcopy(result.get('quotas')),
            'solver_status': result['status'], 'published': deepcopy(PAPER['table5'][name]),
            'equivalence_status': equivalence})
    report['comparisons'].append({'name': 'ILP', 'label': 'ILP tác giả công bố',
        'scope': 'Chỉ tham chiếu Bảng 5; chưa chạy bộ giải ILP nguyên bản',
        'computed': None, 'published': deepcopy(PAPER['table5']['ILP']),
        'equivalence_status': 'not_evaluable_frozen_domain',
        'detail': 'Quota công bố có 16 bằng K_n=16; ngoài miền K_w<K_n đã chốt. Không tự nới miền để chạy.'})
    report['status'] = 'blocked_missing_original_data' if internally_passed and not any_failure else 'blocked_internal'
    report['summary'] = ('Đã tính và đối chiếu trên đầu vào khai báo; chưa xác lập tái lập Bảng 5 do thiếu nguồn '
                         'dữ liệu tác giả và quy ước tương đương. Khớp số, nếu có, không tự mở các cổng này.')
    return report


def _write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False, indent=2) + '\n', encoding='utf-8')


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(errors='backslashreplace')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, help='Hồ sơ JSON hoặc scenario; mặc định chỉ chẩn đoán synthetic S06.')
    parser.add_argument('--output', type=Path, required=True, help='Thư mục mới hoặc rỗng để giữ hồ sơ.')
    args = parser.parse_args()
    if args.output.exists() and any(args.output.iterdir()):
        parser.error('Thư mục xuất không rỗng; chọn nơi mới để không ghi đè lần trước.')
    raw = args.input.read_bytes() if args.input else None
    packet = json.loads(raw.decode('utf-8-sig')) if raw is not None else template()
    report = evaluate_packet(packet)
    if raw is not None:
        report['submitted_document'] = {'sha256': hashlib.sha256(raw).hexdigest(), 'byte_length': len(raw),
                                        'kind': 'submitted_json_file_bytes', 'file': 'submitted-original.json'}
    args.output.mkdir(parents=True, exist_ok=True)
    if raw is not None:
        (args.output / 'submitted-original.json').write_bytes(raw)
    _write(args.output / 'report.json', report)
    # Invalid non-JSON metadata cannot be reserialised honestly. The original
    # bytes (when supplied) and diagnostic remain available instead.
    try:
        _sha(packet)
    except (ValueError, TypeError, OverflowError):
        pass
    else:
        _write(args.output / 'input.json', packet)
    _write(args.output / 'synthetic-template.json', template())
    _write(args.output / 'intake-template.json', intake_template())
    if report['bundle'] is not None:
        _write(args.output / 'bundle.json', report['bundle'])
    print(report['status'], flush=True)
    print('Author reproduction established: false; diagnostic files saved.', flush=True)


if __name__ == '__main__':
    main()

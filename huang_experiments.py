"""Reproducible Huang research runs around the frozen E-MIT implementation.

Table 4 supplies counts only.  Every run deliberately retains the declared
synthetic per-flight fixture; this module does not reconstruct the authors'
unpublished flight records or alter any modelling convention.
"""
import argparse
import csv
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import sys
import time

from .scenarios import PAPER, TABLE4, get_scenarios
from .solver import run
from .teaching import APP_VERSION, teaching_summary


SCHEMA_VERSION = 'huang-research-v1'
MODEL_VERSION = 'equations-v1 / 0.1.2'
ROOT = Path(__file__).resolve().parent
FROZEN_FILES = ('model.py', 'solver.py', 'verifier.py', 'scenarios.py')
SOURCE_NOTE = 'Bảng 4 Huang: số đếm công bố; ETOT, loại tàu bay và hành khách tổng hợp.'
PAPER_URL = 'https://doi.org/10.1155/2019/6059608'


def input_sha256(scenario):
    """Use exactly the fingerprint convention of the existing /api/run API."""
    return hashlib.sha256(json.dumps(scenario, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def source_hashes():
    return {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in FROZEN_FILES}


def _fixture():
    return next(s for s in get_scenarios() if s['id'] == 'huang')


def iter_cases(suite):
    """Return independent case definitions in the paper's experiment order."""
    definitions = {
        'main': [
            {'id': 'main-24-28', 'suite': 'main', 'label': 'Bảng 5 · 24 / 28', 'x': 28,
             'capacities': [24, 28], 'paper_section': '6.1–6.2', 'paper_figure': 'Bảng 4–5'},
        ],
        'capacity': [
            {'id': f'capacity-{cap}', 'suite': 'capacity', 'label': f'C₁ = 30 · C₂ = {cap}', 'x': cap,
             'capacities': [30, cap], 'paper_section': '6.3', 'paper_figure': 'Hình 9'}
            for cap in range(25, 36)
        ],
        'duration': [
            {'id': f'duration-{periods}', 'suite': 'duration', 'label': f'{periods} kỳ · 31 chuyến/kỳ', 'x': periods,
             'capacities': [31] * periods, 'paper_section': '6.4', 'paper_figure': 'Hình 10'}
            for periods in range(2, 6)
        ],
    }
    if suite == 'all':
        return deepcopy([case for cases in definitions.values() for case in cases])
    if suite not in definitions:
        raise ValueError('Bộ thí nghiệm phải là main, capacity, duration hoặc all.')
    return deepcopy(definitions[suite])


def _definition(suite, case_id):
    if suite == 'all':
        raise ValueError('Một ca cần có suite cụ thể: main, capacity hoặc duration.')
    case = next((case for case in iter_cases(suite) if case['id'] == case_id), None)
    if case is None:
        raise ValueError(f'Không có ca {case_id!r} trong bộ {suite!r}.')
    return case


def build_case(suite, case_id):
    """Change capacities only; never regenerate, subset, or retime flights.

    The main case remains byte-equivalent as JSON to the original fixture.
    Derived runs add a source declaration without changing any flight record,
    time horizon, corridor normal, objective weight, or model profile.
    """
    case = _definition(suite, case_id)
    scenario = _fixture()
    if suite == 'main':
        return scenario
    original_sha = input_sha256(scenario)
    original_capacities = list(scenario['capacities'])
    scenario['capacities'] = list(case['capacities'])
    scenario['id'] = 'huang-' + case_id
    scenario['name'] = 'S06 · Huang · ' + case['label']
    scenario['source'] = SOURCE_NOTE + f" Cấu hình thí nghiệm §{case['paper_section']} ({case['paper_figure']})."
    scenario['derivation'] = {
        'from_fixture': 'huang', 'from_input_sha256': original_sha,
        'suite': suite, 'case_id': case_id,
        'policy': 'capacity_only_same_all_184_flight_records',
        'capacities_before': original_capacities,
        'capacities_after': list(case['capacities']),
        'flight_records_unchanged': True,
    }
    return scenario


def catalog():
    fixture = _fixture()
    return {
        'schema_version': SCHEMA_VERSION,
        'title': 'S06 · Thí nghiệm Huang',
        'app_version': APP_VERSION, 'model_version': MODEL_VERSION,
        'source_status': 'synthetic_table4',
        'note': SOURCE_NOTE + ' Chưa tái lập định lượng Bảng 5 vì thiếu dữ liệu từng chuyến gốc và quy ước tác giả.',
        'fixture': {
            'id': 'huang', 'flight_count': len(fixture['flights']),
            'tau': fixture['tau'], 'start_hour': fixture['start_hour'],
            'data_periods': fixture['data_periods'],
            'normal_capacity': fixture['normal_capacity'],
            'normal': [c['normal'] for c in fixture['corridors']],
            'capacities': fixture['capacities'],
            'alpha': fixture['alpha'], 'beta': fixture['beta'],
            'table4': deepcopy(TABLE4), 'input_sha256': input_sha256(fixture),
            'source_hashes': source_hashes(),
        },
        'suites': [
            {'id': 'main', 'label': 'Thí nghiệm chính', 'reference': '§6.1–6.2 · Bảng 4–5',
             'x_label': 'Thí nghiệm chính', 'cases': iter_cases('main'), 'total_cases': 1},
            {'id': 'capacity', 'label': 'Thay đổi năng lực', 'reference': '§6.3 · Hình 9',
             'x_label': 'Năng lực kỳ 2 (chuyến/kỳ)', 'cases': iter_cases('capacity'), 'total_cases': 11},
            {'id': 'duration', 'label': 'Kéo dài suy giảm', 'reference': '§6.4 · Hình 10',
             'x_label': 'Số kỳ suy giảm', 'cases': iter_cases('duration'), 'total_cases': 4},
        ],
        'paper': deepcopy(PAPER), 'paper_url': PAPER_URL,
        'paper_reference_status': 'not_quantitatively_reproduced',
        'limitations': [
            'Bảng 4 chỉ cung cấp số đếm. ETOT, H/M/L và hành khách là dữ liệu tổng hợp giữ nguyên của S06.',
            'Mọi chuyến nhập thuộc Fctl; α=β=1 và L gồm bước hồi phục là quy ước mô hình đã chốt, chưa xác nhận tác giả.',
            'Need-based* bảo toàn năng lực bằng C_w × tỷ lệ nhu cầu mới; làm tròn có chặn K_n−1. Khác công thức Need bản in.',
            'ILP Bảng 5 là số tác giả công bố. Quota bằng K_n trong bảng khác miền nghiêm ngặt K_w<K_n hiện tại.',
            'Resource limit và oracle unknown được giữ nguyên; không dùng nghiệm tìm dở hay đổi thuật toán để làm đẹp đồ thị.',
            'Không ép dữ liệu tổng hợp khớp Bảng 5 và không đặt tiêu chí E-MIT thắng mọi chỉ số.',
        ],
        'special_case': {
            'status': 'separate_method_pending', 'reference': '§5, §6.5 · Bảng 6–7',
            'note': 'DP với quota không đổi giữa các kỳ là phương pháp riêng. Chưa triển khai; cần giải quyết quy ước L trước khi đối chiếu Bảng 6–7.',
        },
        'metrics': [
            {'key': 'cost', 'label': 'Chi phí chậm', 'unit': 'đơn vị chi phí'},
            {'key': 'td', 'label': 'Tổng chậm', 'unit': 'phút'},
            {'key': 'af', 'label': 'Chuyến bị chậm', 'unit': 'chuyến'},
            {'key': 'ad', 'label': 'Chậm trung bình', 'unit': 'phút/chuyến chậm'},
            {'key': 'load', 'label': 'Biến động quota', 'unit': 'proxy'},
            {'key': 'objective', 'label': 'Mục tiêu J', 'unit': 'αCost + βL'},
        ],
    }


def run_case(suite, case_id):
    case = _definition(suite, case_id)
    scenario = build_case(suite, case_id)
    started = time.perf_counter()
    bundle = run(scenario)
    bundle['run'] = {
        'input_sha256': input_sha256(scenario),
        'elapsed_seconds': round(time.perf_counter() - started, 4),
        'computed_at_unix': time.time(),
    }
    bundle['app_version'] = APP_VERSION
    bundle['teaching'] = teaching_summary(scenario, bundle)
    bundle['experiment'] = {
        **case, 'schema_version': SCHEMA_VERSION,
        'source_kind': 'synthetic_table4', 'source_note': SOURCE_NOTE,
        'paper_reference_status': 'not_quantitatively_reproduced',
        'paper_url': PAPER_URL, 'source_hashes': source_hashes(),
        'flight_records_unchanged': True,
    }
    return bundle


def summarize_case(bundle, suite, case_id):
    case = _definition(suite, case_id)
    reports = {report['name']: report for report in bundle['verification']['methods']}
    methods = []
    for result in bundle['results']:
        report = reports.get(result['name'], {})
        method = {
            'name': result['name'], 'status': result['status'],
            'verification_status': report.get('status', 'unknown'),
            'candidate_oracle': deepcopy(report.get('candidate_oracle')),
            'verification_notes': deepcopy([check for check in report.get('checks', []) if check.get('status') != 'pass']),
        }
        if result.get('error'):
            method['error'] = result['error']
        if result['status'] == 'ok':
            method['quotas'] = deepcopy(result['quotas'])
            method['metrics'] = deepcopy(result['metrics'])
        methods.append(method)
    verification_status = ('fail' if any(m['verification_status'] == 'fail' for m in methods)
                           else 'unknown' if any(m['verification_status'] == 'unknown' for m in methods) else 'pass')
    complete = all(m['status'] == 'ok' for m in methods) and verification_status == 'pass'
    return {
        **case, 'input_sha256': bundle['run']['input_sha256'],
        'elapsed_seconds': bundle['run']['elapsed_seconds'],
        'computed_at_unix': bundle['run']['computed_at_unix'],
        'methods': methods, 'status': methods[0]['status'],
        'verification_status': verification_status,
        'completion': 'complete' if complete else 'partial',
        'global': deepcopy(bundle['verification']['global']),
        'source_kind': 'synthetic_table4',
        'paper_reference_status': 'not_quantitatively_reproduced',
        'source_hashes': deepcopy(bundle.get('experiment', {}).get('source_hashes', source_hashes())),
    }


def _write_json(path, payload):
    temporary = path.with_name(path.name + '.tmp')
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    temporary.replace(path)


def _write_csv(path, cases):
    fields = ['case_id', 'suite', 'label', 'x', 'capacities', 'method', 'status', 'verification_status',
              'cost', 'td', 'af', 'ad', 'load', 'objective', 'served', 'backlog_end', 't_rec',
              'cost_exact', 'objective_exact', 'quotas', 'input_sha256', 'elapsed_seconds', 'error']
    with path.open('w', encoding='utf-8-sig', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for case in cases:
            for method in case.get('methods', []):
                metrics = method.get('metrics', {})
                row = {
                    'case_id': case['id'], 'suite': case['suite'], 'label': case['label'], 'x': case['x'],
                    'capacities': json.dumps(case['capacities']), 'method': method['name'],
                    'status': method['status'], 'verification_status': method['verification_status'],
                    'quotas': json.dumps(method.get('quotas', [])),
                    'input_sha256': case['input_sha256'], 'elapsed_seconds': case['elapsed_seconds'],
                    'error': method.get('error', ''),
                }
                row.update({key: metrics.get(key, '') for key in fields if key in metrics})
                writer.writerow(row)


def _write_readme(output):
    (output / 'README.txt').write_text(
        'S06 · Thí nghiệm Huang\n'
        'Nguồn: ' + SOURCE_NOTE + '\n'
        'summary.csv: các phương pháp dùng chung đầu vào cho mỗi ca; ô số trống khi không có nghiệm.\n'
        'cases/: hồ sơ Python đầy đủ gồm lịch, trace ba pha, kiểm chứng và SHA đầu vào.\n'
        'inputs/: đầu vào chính xác của từng ca. summary.json: tổng hợp và khai báo nguồn.\n'
        'Resource limit là kết quả chưa hoàn tất E-MIT, không phải giá trị bằng 0.\n'
        'Oracle toàn tập unknown không có nghĩa E-MIT đã đạt tối ưu toàn cục.\n'
        'Các số Table 5/ILP trong catalog là số tác giả công bố, không phải kết quả bộ giải đã chạy.\n'
        'Phương pháp DP đặc biệt §5/§6.5 được ghi riêng là chưa triển khai.\n', encoding='utf-8')


def export_suite(suite, output, progress=None):
    """Save every completed case and checkpoint the summary after each run."""
    definitions = iter_cases(suite)
    output = Path(output)
    if output.exists() and any(output.iterdir()):
        raise FileExistsError('Thư mục xuất không rỗng. Chọn thư mục mới để không trộn các lần thí nghiệm.')
    output.mkdir(parents=True, exist_ok=True)
    case_dir = output / 'cases'
    input_dir = output / 'inputs'
    case_dir.mkdir(exist_ok=True)
    input_dir.mkdir(exist_ok=True)
    payload = {
        'schema_version': SCHEMA_VERSION, 'suite': suite, 'status': 'running',
        'created_at_unix': time.time(), 'catalog': catalog(), 'cases': [],
        'total_cases': len(definitions), 'completed_cases': 0,
        'source_kind': 'synthetic_table4', 'paper_reference_status': 'not_quantitatively_reproduced',
    }
    _write_json(output / 'summary.json', payload)
    try:
        for case in definitions:
            scenario = build_case(case['suite'], case['id'])
            _write_json(input_dir / (case['id'] + '.json'), scenario)
            bundle = run_case(case['suite'], case['id'])
            _write_json(case_dir / (case['id'] + '.json'), bundle)
            summary = summarize_case(bundle, case['suite'], case['id'])
            payload['cases'].append(summary)
            payload['completed_cases'] = len(payload['cases'])
            _write_json(output / 'summary.json', payload)
            _write_csv(output / 'summary.csv', payload['cases'])
            if progress:
                progress(summary, payload['completed_cases'], len(definitions))
        _write_readme(output)
        payload['status'] = 'completed' if all(c['completion'] == 'complete' for c in payload['cases']) else 'completed_with_limits'
        payload['finished_at_unix'] = time.time()
        _write_json(output / 'summary.json', payload)
    except (Exception, KeyboardInterrupt) as error:
        payload['status'] = 'interrupted' if isinstance(error, KeyboardInterrupt) else 'failed'
        payload['error'] = {'type': type(error).__name__, 'message': str(error)}
        payload['finished_at_unix'] = time.time()
        # Preserve completed cases even if a later solver or export fails.
        # A full disk can also prevent this checkpoint; never mask that failure.
        try:
            _write_json(output / 'summary.json', payload)
        except OSError:
            pass
        raise
    return payload


def main():
    # Windows consoles may use CP1252 even when workspace paths are Vietnamese.
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(errors='backslashreplace')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--suite', choices=('all', 'main', 'capacity', 'duration'), default='all')
    parser.add_argument('--output', type=Path, required=True, help='Thư mục lưu JSON, CSV và hồ sơ từng ca.')
    args = parser.parse_args()
    def progress(case, completed, total):
        print(f"[{completed}/{total}] {case['id']}: E-MIT={case['status']}; verify={case['verification_status']}", flush=True)
    result = export_suite(args.suite, args.output, progress=progress)
    print(f"{result['status']}: {args.output.resolve()}", flush=True)


if __name__ == '__main__':
    main()

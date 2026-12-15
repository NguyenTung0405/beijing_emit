// Sinh câu chữ tiếng Việt từ hồ sơ backend. Hàm thuần, không DOM, test được bằng Node.
// Nguyên tắc: không hard-code số của bất kỳ kịch bản nào; mọi con số đọc từ bundle.

const MINUS = '\u2212';

export function fmt(x, decimals = 1) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  return Number(x).toLocaleString('vi-VN', { maximumFractionDigits: decimals });
}

export function signedPct(x, decimals = 1) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  const sign = x > 0 ? '+' : x < 0 ? MINUS : '';
  return sign + fmt(Math.abs(x), decimals) + '%';
}

export function signed(x, decimals = 1) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  const sign = x > 0 ? '+' : x < 0 ? MINUS : '';
  return sign + fmt(Math.abs(x), decimals);
}

/** Số tiền/điểm: luôn hai chữ số thập phân, kể cả khi phần lẻ bằng 0. */
export function fmt2(x) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  return Number(x).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const emitOf = bundle => bundle?.results?.find(r => r.name === 'E-MIT');
const baseOf = bundle => bundle?.results?.find(r => r.name === 'Rate-based' && r.status === 'ok')
  || bundle?.results?.find(r => r.name === 'Need-based' && r.status === 'ok');

/* ---------------- Chương 1 ---------------- */

export function problemCopy(snapshot) {
  if (!snapshot) {
    return { headline: 'Chưa đọc được đầu vào.', sub: '', note: '' };
  }
  const { demand, capacity, gap, normal, reduced, start, end } = snapshot;
  const minutes = Math.round((end ?? 0) - (start ?? 0));

  let headline;
  if (gap > 0) headline = `${demand} chuyến cần đi, ${capacity} slot còn lại — thiếu ${gap}.`;
  else if (gap === 0) headline = `${demand} chuyến cần đi, ${capacity} slot — vừa đủ.`;
  else headline = `${demand} chuyến cần đi, ${capacity} slot — còn dư ${-gap}.`;

  const sub = reduced
    ? `Năng lực bình thường là ${normal} chuyến mỗi kỳ. Kỳ này thời tiết xấu kéo xuống còn ${capacity}${minutes ? ` trong ${minutes} phút` : ''}.`
    : `Năng lực đã trở lại ${normal} chuyến mỗi kỳ; kỳ này không còn suy giảm.`;

  const note = gap > 0
    ? 'Đây là số đếm trong một kỳ, chưa phải tồn đọng. Tồn đọng chỉ hình thành sau khi lịch được lập — xem chương 4.'
    : 'Kỳ này không thiếu slot, nhưng E-MIT vẫn phải chọn giờ cất cánh cho từng chuyến.';

  return { headline, sub, note };
}

/* ---------------- Chương 2 ---------------- */

export function processCopy(bundle) {
  const emit = emitOf(bundle);
  const trace = emit?.trace || [];
  const p1 = trace.find(p => p.phase === 1);
  const p2 = trace.find(p => p.phase === 2);
  const p3 = trace.find(p => p.phase === 3);
  const corridors = bundle?.scenario?.corridors || [];
  const T = bundle?.scenario?.capacities?.length || 0;

  const steps = [
    {
      n: '01',
      title: 'Chia năng lực cho từng hành lang',
      verb: 'Quy hoạch động chia tổng số slot của cả giai đoạn suy giảm cho các hành lang, sao cho tổng chi phí chờ ước lượng nhỏ nhất.',
      metric: p1 ? corridors.map((c, i) => `${c.id} ${p1.allocations[i]}`).join(' · ') : '—',
      chip: p1 ? `Σ ${p1.SC} slot` : 'chưa có',
    },
    {
      n: '02',
      title: 'Chia phần đó theo từng kỳ',
      verb: 'Mỗi hành lang tách phần của mình thành quota từng kỳ. Tổ hợp nào cho quota bằng hoặc vượt năng lực hành lang đều bị loại.',
      metric: p2 ? p2.corridors.map(c => `${c.corridor} ${c.feasible_candidates}/${c.raw_combinations}`).join(' · ') : '—',
      chip: p2 ? `${T} kỳ` : 'chưa có',
    },
    {
      n: '03',
      title: 'Chọn tổ hợp và lập giờ cất cánh',
      verb: 'Ghép một tổ hợp của mỗi hành lang sao cho tổng quota từng kỳ đúng bằng năng lực, rồi lập CTOT theo khe thời gian cố định.',
      metric: p3 ? `${p3.stats.visited.toLocaleString('vi-VN')} trạng thái đã xét` : (emit?.error || '—'),
      chip: p3 ? 'đã chọn 1 đường' : 'không có nghiệm',
    },
  ];

  const report = bundle?.verification?.methods?.find(r => r.name === 'E-MIT');
  const checks = report?.checks || [];
  const passed = checks.filter(c => c.status === 'pass').length;
  const verify = {
    status: report?.status || 'unknown',
    checks: checks.length,
    passed,
    text: report?.status === 'pass'
      ? `Kiểm chứng độc lập: đạt ${passed}/${checks.length} phép kiểm`
      : report?.status === 'fail'
        ? `Kiểm chứng độc lập: không đạt (${passed}/${checks.length})`
        : 'Chưa có kết quả kiểm chứng cho lần chạy này',
  };

  return {
    headline: 'Ba pha biến năng lực ít ỏi thành lịch cất cánh',
    sub: 'Ba pha chỉ quyết định quota và thời điểm. Kiểm chứng là bước thứ tư, chạy độc lập với bộ giải.',
    steps,
    verify,
  };
}

/* ---------------- Chương 3 ---------------- */

const ROWS = [
  { key: 'cost', name: 'Chi phí chậm', note: 'đơn vị chi phí', d: 0 },
  { key: 'td', name: 'Tổng phút chậm', note: 'TD · phút', d: 0 },
  { key: 'ad', name: 'Chậm trung bình', note: 'AD · phút mỗi chuyến chậm', d: 1 },
  { key: 'af', name: 'Chuyến bị chậm', note: 'AF · chuyến', d: 0 },
  { key: 'load', name: 'Biến động quota', note: 'L · chỉ số phụ', d: 0 },
];

function corridorStats(result) {
  const map = new Map();
  for (const f of result?.flights || []) {
    const cur = map.get(f.corridor) || { delay: 0, cost: 0, n: 0 };
    cur.delay += Number(f.delay) || 0;
    cur.cost += Number(f.cost) || 0;
    cur.n += 1;
    map.set(f.corridor, cur);
  }
  return map;
}

export function resultCopy(bundle) {
  const emit = emitOf(bundle);
  const base = baseOf(bundle);
  const scenarioName = bundle?.scenario?.name || '';

  if (!emit || emit.status !== 'ok') {
    return {
      available: false,
      headline: 'E-MIT không có lịch trong miền ba pha.',
      sub: 'Điều này không có nghĩa bài toán vô nghiệm trên mọi cách chia quota — chỉ là ba pha không tìm được ứng viên cho đầu vào này.',
      reason: emit?.error || 'Không rõ lý do.',
      hero: [], rows: [], mechanism: null, caveat: null,
    };
  }
  if (!base) {
    return {
      available: true, headline: 'Có lịch E-MIT nhưng thiếu phương án đối chứng.',
      sub: 'Không thể tính chênh lệch khi baseline không chạy được.',
      hero: [], rows: [], mechanism: null, caveat: null,
    };
  }

  const m = emit.metrics;
  const b = base.metrics;
  const rows = ROWS.map(({ key, name, note, d }) => {
    const baseVal = b[key];
    const emitVal = m[key];
    const diff = emitVal - baseVal;
    // Baseline bằng 0: chênh lệch tuyệt đối vẫn so được, phần trăm thì không.
    const pct = baseVal ? (diff / baseVal) * 100 : (Math.abs(diff) < 1e-9 ? 0 : null);
    const dir = Math.abs(diff) < 1e-9 ? 'flat' : diff < 0 ? 'down' : 'up';
    return { key, name, note, base: baseVal, emit: emitVal, diff, pct, dir, d };
  });
  const costRow = rows.find(r => r.key === 'cost');
  const tdRow = rows.find(r => r.key === 'td');

  let headline;
  if (costRow.pct === null) headline = 'Không đủ dữ liệu để so sánh chi phí.';
  else if (costRow.dir === 'flat' && tdRow.dir === 'flat') {
    // Cùng lịch nhưng quota có thể lệch hơn — không được gọi là đồng hạng tuyệt đối.
    const worse = rows.filter(r => r.dir === 'up' && r.key !== 'cost' && r.key !== 'td');
    headline = worse.length
      ? 'Cùng một lịch, nhưng E-MIT để lại quota lệch hơn — điểm tổng hợp kém hơn.'
      : 'Ba phương án cho cùng một lịch.';
  }
  else if (costRow.dir === 'down' && tdRow.dir === 'up')
    headline = `Chi phí giảm ${fmt(Math.abs(costRow.pct))}% nhưng tổng phút chậm tăng ${fmt(Math.abs(tdRow.pct))}%.`;
  else if (costRow.dir === 'down')
    headline = `Chi phí giảm ${fmt(Math.abs(costRow.pct))}% và tổng phút chậm cũng giảm.`;
  else if (costRow.dir === 'up')
    headline = `Chi phí cao hơn Rate/Need* ${fmt(Math.abs(costRow.pct))}% — E-MIT không thắng ở kịch bản này.`;
  else headline = `Chi phí gần như không đổi; tổng phút chậm ${tdRow.dir === 'up' ? 'tăng' : 'giảm'} ${fmt(Math.abs(tdRow.pct || 0))}%.`;

  const sub = `So với Rate/Need* trên cùng đầu vào, cùng lịch RBS và cùng cách tính chi phí${scenarioName ? ` · ${scenarioName}` : ''}.`;

  const hero = [
    {
      label: 'Chi phí chậm',
      value: costRow.pct === null ? '—' : signedPct(costRow.pct),
      tone: costRow.dir === 'down' ? 'good' : costRow.dir === 'up' ? 'bad' : 'flat',
      sub: `Rate/Need* <b>${fmt(b.cost, 0)}</b> → E-MIT <b>${fmt(m.cost, 0)}</b> đơn vị`,
    },
    {
      label: 'Tổng phút chậm',
      value: tdRow.pct === null ? '—' : signedPct(tdRow.pct),
      tone: tdRow.dir === 'up' ? 'bad' : tdRow.dir === 'down' ? 'good' : 'flat',
      sub: `Rate/Need* <b>${fmt(b.td, 0)}</b> → E-MIT <b>${fmt(m.td, 0)}</b> phút`,
    },
  ];

  // Cơ chế: so phút chờ theo từng hành lang, quy ra đơn vị chi phí mỗi phút.
  const es = corridorStats(emit);
  const bs = corridorStats(base);
  const bars = [];
  const ids = new Set([...es.keys(), ...bs.keys()]);
  for (const id of ids) {
    const e = es.get(id) || { delay: 0, cost: 0 };
    const b2 = bs.get(id) || { delay: 0, cost: 0 };
    bars.push({
      corridor: id,
      emit: Math.round(e.delay * 10) / 10,
      base: Math.round(b2.delay * 10) / 10,
      emitIntensity: e.delay > 0 ? e.cost / e.delay : null,
      baseIntensity: b2.delay > 0 ? b2.cost / b2.delay : null,
    });
  }
  bars.sort((x, y) => y.emit + y.base - (x.emit + x.base));
  const maxBar = Math.max(1, ...bars.map(x => Math.max(x.emit, x.base)));

  const saved = bars.filter(x => x.emit < x.base).sort((a, c) => (c.base - c.emit) - (a.base - a.emit))[0];
  const paid = bars.filter(x => x.emit > x.base).sort((a, c) => (c.emit - c.base) - (a.emit - a.base))[0];

  let mechanism = null;
  if (saved && paid) {
    const iSaved = saved.emitIntensity ?? saved.baseIntensity;
    const iPaid = paid.emitIntensity ?? paid.baseIntensity;
    let second;
    if (iSaved && iPaid && iSaved > 0 && iPaid > 0) {
      const ratio = iSaved / iPaid;
      second = `Một phút chờ ở <b>${saved.corridor}</b> tốn khoảng <b>${fmt(iSaved, 0)}</b> đơn vị chi phí, còn ở <b>${paid.corridor}</b> chỉ <b>${fmt(iPaid, 0)}</b> — đắt gấp <b>${fmt(ratio, 1)} lần</b>. Đổi như vậy rẻ hơn, nên chi phí giảm dù tổng phút chờ tăng.`;
    } else {
      second = 'Hai hành lang có cơ cấu tàu bay khác nhau nên một phút chờ không có giá trị như nhau.';
    }
    mechanism = {
      bars, maxBar,
      first: `E-MIT rút <b>${fmt(saved.base - saved.emit, 0)} phút</b> chờ khỏi <b>${saved.corridor}</b> và đẩy <b>${fmt(paid.emit - paid.base, 0)} phút</b> sang <b>${paid.corridor}</b>.`,
      second,
    };
  } else if (bars.length) {
    mechanism = {
      bars, maxBar,
      first: 'Phút chờ theo từng hành lang thay đổi không đáng kể giữa E-MIT và Rate/Need*.',
      second: 'Với kịch bản này, đánh đổi nằm ở chi tiết từng chuyến chứ không ở tổng theo hành lang.',
    };
  }

  // Giới hạn phương pháp: khoảng cách tới phương án tốt nhất trong toàn bộ miền quota.
  const g = bundle?.verification?.global;
  let caveat = null;
  if (g && g.status === 'pass' && typeof g.best === 'number') {
    if (Math.abs(g.gap || 0) < 1e-9) {
      caveat = `Bộ kiểm chứng liệt kê đủ <b>${g.matrices}</b> tổ hợp quota và E-MIT đạt chi phí nhỏ nhất trong miền đó. Kết luận chỉ đúng cho đầu vào này, không phải bảo đảm của phương pháp.`;
    } else {
      const pctGap = g.gap / g.best * 100;
      caveat = `Bộ kiểm chứng liệt kê đủ <b>${g.matrices}</b> tổ hợp quota: chi phí nhỏ nhất <b>${fmt2(g.best)}</b>, E-MIT <b>${fmt2(m.objective)}</b> — cách <b>${fmt2(g.gap)}</b> (${fmt(pctGap, 1)}%). Pha 1 khoá phân bổ trước khi tối ưu, nên ba pha không quét lại toàn bộ miền. Đây là giới hạn đã biết, không phải lỗi tính toán.`;
    }
  } else if (g) {
    caveat = `Bộ kiểm chứng toàn tập báo “${g.status}”, nên chưa thể kết luận E-MIT đạt hay không đạt mức tốt nhất.`;
  }

  return { available: true, headline, sub, hero, rows, mechanism, caveat };
}

/* ---------------- Chương 4 ---------------- */

export function evidenceCopy(bundle) {
  const emit = emitOf(bundle) || bundle?.results?.[0];
  if (!emit) return { summary: 'Chưa có hồ sơ.', counts: '' };
  const okResults = (bundle?.results || []).filter(r => r.status === 'ok');
  const periods = emit.periods?.length || 0;
  const flights = emit.flights?.length || 0;
  const corridors = bundle?.scenario?.corridors?.length || 0;
  const served = emit.metrics?.served ?? 0;
  return {
    summary: `${bundle?.scenario?.name || ''} · ${flights} chuyến · ${corridors} hành lang · ${periods} kỳ dữ liệu · ${okResults.length}/3 phương án có lịch.`,
    counts: `Đã xếp ${served}/${flights} chuyến · tồn cuối kỳ ${emit.metrics?.backlog_end ?? 0} · hồi phục ${emit.metrics?.t_rec ?? 0} kỳ`,
  };
}

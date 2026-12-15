"""Independent oracle: never imports solver/model or their constants/functions.

Reconstructs slot calendars, costs and candidate domains directly from source inputs.
Uses integer enumeration instead of DP and product enumeration instead of graph search.
"""
from fractions import Fraction as F
from itertools import product
from math import prod, isfinite
from functools import lru_cache

ORACLE_LIMIT=50000

def frac(x): return F(str(x))
def close(a,b):
    """Exact equality of canonical binary64 projections, NOT relative tolerance.

    Both implementations compute with Fraction before float conversion. JSON
    round-trips preserve binary64, so every representable change must be caught.
    Rational strings are checked separately, including differences below one ULP.
    """
    if isinstance(a,bool) or isinstance(b,bool): return False
    if not isinstance(a,(int,float,F)) or not isinstance(b,(int,float,F)): return False
    try: return isfinite(float(a)) and isfinite(float(b)) and float(a)==float(b)
    except (OverflowError,ValueError): return False
def check(key,ok,detail): return {'key':key,'status':'pass' if ok else 'fail','detail':detail}
def unknown(key,detail): return {'key':key,'status':'unknown','detail':detail}

class NumericAudit:
    def __init__(self): self.mismatches=[]; self.checked=0
    def number(self,path,actual,expected):
        self.checked+=1
        if not close(actual,expected): self.bad(path,actual,expected,'Không bằng phép chiếu binary64 chuẩn từ oracle hữu tỷ.')
    def exact(self,path,actual,expected):
        self.checked+=1
        try: ok=isinstance(actual,str) and F(actual)==expected
        except (ValueError,ZeroDivisionError): ok=False
        if not ok: self.bad(path,actual,expected,'Trường phân số không bằng oracle chính xác.')
    def bad(self,path,actual,expected,reason):
        self.mismatches.append({'path':path,'actual':repr(actual),'expected_exact':str(expected),'reason':reason})
    def report(self,key):
        return {**check(key,not self.mismatches,
                        f'{self.checked} giá trị được đối chiếu; {len(self.mismatches)} sai khác. Không dùng dung sai tương đối theo độ lớn Cost/CTOT.'),
                'mismatches':self.mismatches[:30],'mismatch_count':len(self.mismatches)}

def flight_numeric_audit(s,result,expected,metrics):
    audit=NumericAudit(); inputs={f['id']:f for f in s['flights']}; cors={c['id']:(i,c) for i,c in enumerate(s['corridors'])}
    for row in result['flights']:
        fid=row['id']; ref=expected[fid]; source=inputs[fid]; prefix=f'flights[{fid}]'
        for key in ('ctot','delay','cost'):
            audit.number(f'{prefix}.{key}',row.get(key),ref[key])
            audit.exact(f'{prefix}.{key}_exact',row.get(key+'_exact'),ref[key])
        for key in ('corridor','type','ordinary','important','etot'):
            if row.get(key)!=source[key]: audit.bad(f'{prefix}.{key}',row.get(key),source[key],'Thông tin chuyến không khớp đầu vào.')
        i,c=cors[source['corridor']]; t=int(ref['ctot']//s['tau'])
        k=result['quotas'][i][t] if t<len(s['capacities']) else c['normal']
        slot=(ref['ctot']-t*s['tau'])*k/s['tau']
        for key,val in [('period',t),('quota',k),('slot_index',slot),('slot_span',F(s['tau'],k))]:
            audit.number(f'{prefix}.{key}',row.get(key),val)
    for key,val in metrics.items(): audit.number('metrics.'+key,result['metrics'].get(key),val)
    for key in ('cost','objective'): audit.exact('metrics.'+key+'_exact',result['metrics'].get(key+'_exact'),metrics[key])
    audit.number('metrics.served',result['metrics'].get('served'),len(inputs))
    return audit.report('Số học hữu tỷ / binary64 / lịch từng chuyến')

def trace_numeric_audit(s,result):
    """Check arithmetic certificates, not the reported count of search/prune events."""
    audit=NumericAudit(); trace=result.get('trace',[])
    if not trace: return unknown('Số học trace','Chưa có trace để đối chiếu.')
    T=len(s['capacities']); SC=sum(s['capacities']); p1=trace[0]; tables=[]
    for i,c in enumerate(s['corridors']):
        expected=[sum((r['cost'] for r in calendar(s,c,[],aggregate=a).values()),F(0)) for a in range(min(SC,T*(c['normal']-1))+1)]
        tables.append(expected); actual=p1['value_tables'][i]['values']
        if len(actual)!=len(expected): audit.bad(f'trace.1.values[{i}].length',len(actual),len(expected),'Thiếu/thừa giá trị cost.')
        for a,v in enumerate(expected): audit.number(f'trace.1.values[{i}][{a}]',actual[a] if a<len(actual) else None,v)
    previous={0:F(0)}
    for i,table in enumerate(tables):
        current={}
        for j in range(SC+1):
            choices=[previous[m]+table[j-m] for m in previous if 0<=j-m<len(table)]
            if choices: current[j]=min(choices)
        got=p1['dp'][i+1]
        if set(got)!=set(map(str,current)): audit.bad(f'trace.1.dp[{i+1}].keys',list(got),list(current),'Trạng thái DP không khớp miền đạt được.')
        for j,v in current.items():
            audit.number(f'trace.1.dp[{i+1}][{j}]',got.get(str(j)),v)
            m=p1['parents'][i].get(str(j))
            if m not in previous or not 0<=j-m<len(table) or previous[m]+table[j-m]!=v:
                audit.bad(f'trace.1.parents[{i}][{j}]',m,v,'Parent không chứng nhận một phép chuyển đạt min.')
        previous=current
    audit.number('trace.1.surrogate_cost',p1['surrogate_cost'],previous[SC])
    audit.exact('trace.1.surrogate_cost_exact',p1['surrogate_cost_exact'],previous[SC])
    weights={}
    if len(trace)>1:
        for i,(c,group) in enumerate(zip(s['corridors'],trace[1]['corridors'])):
            for j,node in enumerate(group['candidates']):
                q=node['quota']; values=calendar(s,c,q); cost=sum((r['cost'] for r in values.values()),F(0))
                ext=q+[c['normal']]; L=sum((ext[t+1]-ext[t])**2 for t in range(T)); weight=frac(s['alpha'])*cost+frac(s['beta'])*L
                prefix=f'trace.2[{i}].candidates[{j}]'; weights[(i,j)]=weight
                for key,val in [('cost',cost),('load',L),('weight',weight)]: audit.number(prefix+'.'+key,node[key],val)
                audit.exact(prefix+'.cost_exact',node['cost_exact'],cost)
    if len(trace)>2 and result['status']=='ok':
        path=trace[2]['chosen_path']; total=F(0); used=[0]*T
        for i,step in enumerate(path):
            w=weights[(i,step['candidate_index'])]; total+=w; used=[a+b for a,b in zip(used,step['quota'])]
            audit.number(f'trace.3.path[{i}].edge_weight',step['edge_weight'],w)
            if step['cumulative_quota']!=used: audit.bad(f'trace.3.path[{i}].cumulative_quota',step['cumulative_quota'],used,'Tổng quota prefix sai.')
        audit.number('trace.3.objective',trace[2]['objective'],total)
        for j,improvement in enumerate(trace[2]['improvements']):
            value=sum((weights[(i,index)] for i,index in enumerate(improvement['path'])),F(0))
            audit.number(f'trace.3.improvements[{j}].objective',improvement['objective'],value)
    return audit.report('Số học trace DP / node / đường')

def calendar(s,c,q,aggregate=None):
    """Reference first-available fixed-grid allocator, separate implementation."""
    T=len(s['capacities']); tau=s['tau']; n=c['normal']
    flights=sorted([f for f in s['flights'] if f['corridor']==c['id']],key=lambda f:(frac(f['etot']),f['id']))
    instants=[]
    if aggregate is not None:
        instants=[F(T*tau*j,aggregate) for j in range(aggregate)]
    else:
        for t,quota in enumerate(q):
            for j in range(quota): instants.append(F(t*tau)+F(tau*j,quota))
    end=max(T,s['data_periods'])+(len(flights)+n-1)//n+3
    for t in range(T,end):
        for j in range(n): instants.append(F(t*tau)+F(tau*j,n))
    prev=F(-1); out={}
    for f in flights:
        # Chronological slots strictly after the last occupied slot and >= ETOT.
        at=next(x for x in instants if x>prev and x>=frac(f['etot']))
        prev=at; dt=at-frac(f['etot'])
        hourly={'H':4167,'M':2916,'L':208}[f['type']]+f['ordinary']*50+f['important']*100
        out[f['id']]={'ctot':at,'delay':dt,'cost':dt*hourly/F(60)}
    return out

def reference_metrics(s,qs):
    entries={}
    for c,q in zip(s['corridors'],qs): entries.update(calendar(s,c,q))
    cost=sum((r['cost'] for r in entries.values()),F(0)); td=sum((r['delay'] for r in entries.values()),F(0))
    af=sum(r['delay']>0 for r in entries.values()); L=0
    for c,q in zip(s['corridors'],qs):
        for j in range(len(q)):
            nxt=q[j+1] if j+1<len(q) else c['normal']; L+=(nxt-q[j])**2
    return entries,{'cost':cost,'td':td,'af':af,'ad':td/af if af else F(0),'load':L,
                    'objective':frac(s['alpha'])*cost+frac(s['beta'])*L}

def allocations(total,bounds):
    if not bounds:
        if total==0: yield ()
        return
    low=max(0,total-sum(bounds[1:])); high=min(total,bounds[0])
    for v in range(low,high+1):
        for rest in allocations(total-v,bounds[1:]): yield (v,)+rest

def allocation_count(total,bounds):
    @lru_cache(None)
    def count(left,i):
        if i==len(bounds): return int(left==0)
        if left<0 or any(v<0 for v in bounds): return 0
        return sum(count(left-v,i+1) for v in range(max(0,left-sum(bounds[i+1:])),min(left,bounds[i])+1))
    return count(total,0)

def candidate_domain(A,T,bound):
    # No binary-combination helper shared with solver. Interior periods need >=1.
    for q in allocations(A,[bound]*T):
        if all(q[i]>0 for i in range(1,T-1)): yield q

def phase_audit(s,result):
    trace=result.get('trace',[]); checks=[]; T=len(s['capacities']); SC=sum(s['capacities'])
    if not trace: return [unknown('Pha 1 độc lập','Không có đầu ra pha 1.')],None
    p1=trace[0]; aw=p1['allocations']; bounds=[T*(c['normal']-1) for c in s['corridors']]
    possibilities=[]
    for a in allocations(SC,bounds):
        possibilities.append(a)
        if len(possibilities)>ORACLE_LIMIT: break
    if len(possibilities)>ORACLE_LIMIT:
        checks.append(unknown('DP: liệt kê độc lập','Vượt 50000 phân bổ scalar; không tuyên bố đã kiểm chứng lựa chọn pha 1 bằng vét cạn.'))
    else:
        cache={}
        def scalar(i,a):
            key=(i,a)
            if key not in cache: cache[key]=sum((x['cost'] for x in calendar(s,s['corridors'][i],[],aggregate=a).values()),F(0))
            return cache[key]
        best=min(sum((scalar(i,a) for i,a in enumerate(xs)),F(0)) for xs in possibilities)
        chosen=sum((scalar(i,a) for i,a in enumerate(aw)),F(0))
        table_ok=all(close(v,scalar(i,a)) for i,table in enumerate(p1['value_tables']) for a,v in enumerate(table['values']))
        checks.append(check('DP: chi phí và lựa chọn độc lập',chosen==best and close(best,p1['surrogate_cost']) and table_ok,
                            f'Liệt kê {len(possibilities)} phân bổ scalar; min={float(best):.6f}. Đây là mục tiêu surrogate §4.1.'))
    if len(trace)<2:
        checks.append(unknown('Pha 2/3','Không có tập ứng viên để kiểm tra.')); return checks,None
    domain_counts=[allocation_count(a-max(0,T-2),tuple(c['normal']-1-(1 if 0<t<T-1 else 0) for t in range(T))) for a,c in zip(aw,s['corridors'])]
    if max(domain_counts,default=0)>ORACLE_LIMIT:
        checks.append(unknown('Pha 2/3 độc lập',f'Tập ứng viên quá lớn để liệt kê ({domain_counts}); oracle dừng trước khi cấp phát.'))
        return checks,None
    domains=[list(candidate_domain(a,T,c['normal']-1)) for a,c in zip(aw,s['corridors'])]
    p2=trace[1]; match=True
    for c,expected in zip(p2['corridors'],domains):
        got=[tuple(x['quota']) for x in c['candidates']]
        match &= len(got)==len(set(got)) and set(got)==set(expected)
    checks.append(check('0–1: tập ứng viên độc lập',match,'Tạo quota trực tiếp bằng số nguyên có tổng A_w; kỳ giữa ≥1; so toàn bộ tập, không gọi Algorithm 2.'))
    size=prod(len(x) for x in domains)
    if size>ORACLE_LIMIT:
        checks.append(unknown('Pha 3: vét cạn độc lập',f'{size} đường ứng viên, vượt giới hạn {ORACLE_LIMIT}.')); return checks,None
    cache={}; best=None; feasible=0
    def weight(i,q):
        key=(i,q)
        if key not in cache:
            cost=sum((x['cost'] for x in calendar(s,s['corridors'][i],q).values()),F(0))
            extended=q+(s['corridors'][i]['normal'],)
            L=sum((extended[j+1]-extended[j])**2 for j in range(T))
            cache[key]=frac(s['alpha'])*cost+frac(s['beta'])*L
        return cache[key]
    for qs in product(*domains):
        if any(sum(q[t] for q in qs)!=s['capacities'][t] for t in range(T)): continue
        feasible+=1; w=sum((weight(i,q) for i,q in enumerate(qs)),F(0))
        if best is None or w<best: best=w
    if best is None:
        checks.append(check('Pha 3: bất khả thi xác minh độc lập',result['status']=='infeasible_candidates',f'Liệt kê {size} đường; không có đường thỏa năng lực.'))
    elif result['status']=='ok':
        path_ok=all(tuple(q) in domain and sum(q)==a for q,domain,a in zip(result['quotas'],domains,aw))
        if len(trace)>=3:
            road=trace[2]['chosen_path']
            path_ok &= len(road)==len(domains) and all(tuple(step['quota'])==tuple(q) and
                tuple(p2['corridors'][i]['candidates'][step['candidate_index']]['quota'])==tuple(q)
                for i,(step,q) in enumerate(zip(road,result['quotas'])))
        checks.append(check('Đường chọn / A_w / trace',path_ok,'Quota đầu ra thuộc đúng tập node và A_w đã chọn; đường backtracking có cùng quota và chỉ số node.'))
        selected_exact=reference_metrics(s,result['quotas'])[1]['objective']
        checks.append(check('Pha 3: tối ưu tập ứng viên độc lập',selected_exact==best and close(result['metrics']['objective'],selected_exact),
                            f'Liệt kê {size} đường, {feasible} khả thi; objective nhỏ nhất {float(best):.6f}.'))
    elif result['status']=='resource_limit':
        checks.append(unknown('Pha 3: chưa hoàn tất tìm kiếm','Oracle có đường khả thi; solver đã công bố dừng do giới hạn tài nguyên. Chưa có nghiệm để đối chiếu lựa chọn.'))
    else: checks.append(check('Pha 3: nghiệm bị bỏ sót',False,'Oracle tìm thấy đường khả thi nhưng solver báo không có đường.'))
    return checks,{'paths':size,'feasible_paths':feasible,'best':float(best) if best is not None else None}

def global_audit(s,result):
    # Cover the FULL integer quota set, independent of phase 1 and baffles.
    bounds=[c['normal']-1 for c in s['corridors']]
    size=prod(allocation_count(cap,tuple(bounds)) for cap in s['capacities'])
    if size>ORACLE_LIMIT:
        return {'status':'unknown','matrices':size,'limit':ORACLE_LIMIT,
                'detail':f'{size} ma trận trong toàn tập; vượt giới hạn oracle. Chưa đủ chứng cứ tối ưu toàn cục.'}
    periods=[list(allocations(cap,bounds)) for cap in s['capacities']]
    best=None; bestq=None; cache={}; T=len(periods)
    for bytime in product(*periods):
        qs=[tuple(row[i] for row in bytime) for i in range(len(bounds))]; w=F(0)
        for i,q in enumerate(qs):
            key=(i,q)
            if key not in cache:
                values=calendar(s,s['corridors'][i],q)
                cost=sum((v['cost'] for v in values.values()),F(0))
                ext=q+(s['corridors'][i]['normal'],)
                L=sum((ext[j+1]-ext[j])**2 for j in range(T))
                cache[key]=frac(s['alpha'])*cost+frac(s['beta'])*L
            w+=cache[key]
        if best is None or w<best: best=w; bestq=qs
    if best is None: return {'status':'pass','matrices':size,'detail':'Toàn bộ tập rỗng: bài toán bất khả thi.'}
    exact_gap=reference_metrics(s,result['quotas'])[1]['objective']-best if result['status']=='ok' else None
    gap=float(exact_gap) if exact_gap is not None else None
    optimal=exact_gap==0 if exact_gap is not None else None
    return {'status':'pass','matrices':size,'best':float(best),'best_quotas':bestq,'gap':gap,'gap_exact':str(exact_gap) if exact_gap is not None else None,'emit_globally_optimal':optimal,
            'detail':f'Liệt kê đủ {size} ma trận quota nguyên theo (7), cùng Fctl/RBS/chi phí. '+
                     ('E-MIT bằng optimum chính xác trên kịch bản này.' if optimal else 'Chưa có lịch E-MIT để đối chiếu với optimum toàn tập.' if exact_gap is None else
                      'Gap hữu tỷ khác 0: E-MIT không đạt optimum toàn tập. Đây là giới hạn phương pháp, không tự động là lỗi triển khai.')}

def _verify_result(s,result):
    if result['status']!='ok': return [unknown('Lịch/quota/chi phí',result.get('error','Không có lịch.'))]
    qs=result['quotas']; rows=result['flights']; byid={r['id']:r for r in rows}; T=len(s['capacities']); tau=s['tau']
    expected,metrics=reference_metrics(s,qs)
    checks=[check('Bảo toàn danh tính chuyến',len(rows)==len(byid)==len(s['flights']) and set(byid)==set(expected),'Mỗi chuyến nhập được cấp đúng một CTOT; không mất/trùng chuyến.')]
    checks.append(flight_numeric_audit(s,result,expected,metrics))
    quota_ok=all(sum(q[t] for q in qs)==s['capacities'][t] for t in range(T)) and all(all(isinstance(k,int) and 0<=k<c['normal'] for k in q) for c,q in zip(s['corridors'],qs))
    checks.append(check('Quota (7)',quota_ok,'Σ quota từng kỳ = C_w; 0 ≤ K_w < K_n.'))
    if result['name'] in ('Rate-based','Need-based'):
        expected_q=[[] for _ in s['corridors']]
        for t,cap in enumerate(s['capacities']):
            demand=[sum(f['corridor']==c['id'] and t*tau<=f['etot']<(t+1)*tau for f in s['flights']) for c in s['corridors']]
            if result['name']=='Rate-based' or sum(demand)==0:
                raw=[F(cap*c['normal'],s['normal_capacity']) for c in s['corridors']]
            else: raw=[F(cap*d,sum(demand)) for d in demand]
            q=[min(x.numerator//x.denominator,c['normal']-1) for x,c in zip(raw,s['corridors'])]
            # Independently rank ALL remaining integer seats by marginal remainder.
            # Solver instead repeatedly chooses an eligible corridor in a while loop.
            priorities=sorted([(raw[i]-j,-i,i) for i,c in enumerate(s['corridors']) for j in range(q[i],c['normal']-1)],reverse=True)
            for _,_,i in priorities[:cap-sum(q)]: q[i]+=1
            for i,k in enumerate(q): expected_q[i].append(k)
        checks.append(check('Quy tắc đối chứng / làm tròn độc lập',qs==expected_q,
                            'Oracle xếp thứ tự toàn bộ residual seats từ tỷ lệ raw, có chặn K_n−1; kiểm tra lựa chọn Rate/Need, không chỉ kiểm tra tính khả thi.'))
    calendar_ok=all(fid in byid and close(byid[fid]['ctot'],ref['ctot']) and byid[fid]['ctot']>=next(f['etot'] for f in s['flights'] if f['id']==fid) for fid,ref in expected.items())
    checks.append(check('CTOT / RBS / slot (8)',calendar_ok,'Oracle tự dựng lịch slot và chọn slot đầu tiên chưa dùng ≥ ETOT; không làm tròn thời gian.'))
    costs_ok=all(fid in byid and close(byid[fid]['delay'],r['delay']) and close(byid[fid]['cost'],r['cost']) for fid,r in expected.items())
    checks.append(check('Delay / đơn vị / chi phí (9–11)',costs_ok,'Chi phí = (CTOT−ETOT)/60 × (hệ số H/M/L + 50 khách thường + 100 khách quan trọng).'))
    checks.append(check('Chỉ tiêu (6), (12), (15)',all(close(result['metrics'][k],v) for k,v in metrics.items()),'Tính độc lập Cost, TD, AF, AD, L có bước hồi phục và objective. AD=0 khi AF=0.'))
    count_ok=True; wake_ok=True; period_ok=True
    sep={'L':{'L':59,'M':88,'H':109},'M':{'L':59,'M':61,'H':109},'H':{'L':59,'M':61,'H':90}}
    for c,q in zip(s['corridors'],qs):
        cr=sorted([r for r in rows if r['corridor']==c['id']],key=lambda r:r['ctot'])
        for a,b in zip(cr,cr[1:]):
            at=F(a['ctot_exact']);bt=F(b['ctot_exact']);gap=bt-at;wake=F(sep[b['type']][a['type']],60)
            wake_ok &= gap>=wake
            if int(at//tau)==int(bt//tau):
                t=int(at//tau); k=q[t] if t<T else c['normal']
                wake_ok &= gap>=max((tau+2*k-1)//(2*k),wake)
        for p in result['periods']:
            t=p['period']; k=q[t] if t<T else c['normal']
            scheduled=sum(t*tau<=r['ctot']<(t+1)*tau for r in cr)
            demand=sum(f['corridor']==c['id'] and t*tau<=f['etot']<(t+1)*tau for f in s['flights'])
            backlog=sum(f['corridor']==c['id'] and f['etot']<(t+1)*tau and byid[f['id']]['ctot']>=(t+1)*tau for f in s['flights'])
            got=next(x for x in p['corridors'] if x['id']==c['id'])
            count_ok &= scheduled<=k
            period_ok &= got['demand']==demand and got['scheduled']==scheduled and got['backlog']==backlog and got['quota']==k
            period_ok &= (got['slot_span'] is None and got['mit'] is None) if k==0 else close(got['slot_span'],tau/k) and close(got['mit'],max((tau+2*k-1)//(2*k),109/60))
    for p in result['periods']:
        t=p['period']; cap=s['capacities'][t] if t<T else s['normal_capacity']
        count_ok &= p['scheduled']<=cap and p['quota']==cap and p['capacity']==cap
        period_ok &= all(p[k]==sum(x[k] for x in p['corridors']) for k in ('demand','scheduled','backlog','quota'))
    checks.append(check('MIT (5) / Table 2',wake_ok,'Ceiling chỉ áp dụng τ/(2K); trailing là hàng, leading là cột; MIT trong kỳ và wake cả qua biên.'))
    checks.append(check('Năng lực / phục vụ',count_ok,'Lượt CTOT trong kỳ không vượt quota hành lang và năng lực sector.'))
    checks.append(check('Sổ kỳ / tồn đọng / MIT hiển thị',period_ok and result['metrics']['backlog_end']==0,'Oracle tính từ từng ETOT/CTOT; backlog cuối kỳ là chuyến ETOT trước biên và CTOT chưa trước biên.'))
    end=len(result['periods']); rec=[]; counts=[]
    for c,q in zip(s['corridors'],qs):
        backlog=lambda t:sum(f['corridor']==c['id'] and f['etot']<(t+1)*tau and expected[f['id']]['ctot']>=(t+1)*tau for f in s['flights'])
        rec.append(next((t+1-T for t in range(T-1,end) if backlog(t)==0),end-T))
        demand=[sum(f['corridor']==c['id'] and t*tau<=f['etot']<(t+1)*tau for f in s['flights']) for t in range(end)]
        debt=sum(demand[:T])-sum(q); r=0; spare=0
        while spare<debt and r<end-T: spare+=c['normal']-demand[T+r]; r+=1
        counts.append(r)
    m=result['metrics']
    checks.append(check('Hồi phục (1–4) và lịch',m['recovery_schedule']==rec and m['recovery_count']==counts and m['t_rec']==max(rec) and m['t_fc']==T+max(rec),
                        'Kiểm tra riêng r nhỏ nhất theo tổng số đếm và kỳ đầu sạch backlog theo lịch slot.'))
    return checks

VERIFY_ERRORS=(KeyError,ValueError,TypeError,IndexError,ZeroDivisionError,OverflowError,StopIteration)

def verify_result(s,result):
    try: return _verify_result(s,result)
    except VERIFY_ERRORS as e:
        return [check('Cấu trúc kết quả / số học',False,f'Kết quả không thể được chứng nhận: {type(e).__name__}: {e}')]

def verify_bundle(s,results):
    reports=[]
    for result in results:
        checks=verify_result(s,result); phase_info=None
        if result['name']=='E-MIT':
            try:
                more,phase_info=phase_audit(s,result); checks.extend(more)
                checks.append(trace_numeric_audit(s,result))
            except VERIFY_ERRORS as e:
                checks.append(check('Cấu trúc / số học trace',False,f'Trace không thể được chứng nhận: {type(e).__name__}: {e}'))
        status='fail' if any(x['status']=='fail' for x in checks) else 'unknown' if any(x['status']=='unknown' for x in checks) else 'pass'
        reports.append({'name':result['name'],'status':status,'checks':checks,'candidate_oracle':phase_info})
    try: global_report=global_audit(s,results[0])
    except VERIFY_ERRORS as e: global_report={'status':'fail','detail':f'Kết quả không hợp lệ để đối chiếu toàn tập: {type(e).__name__}: {e}'}
    return {'independence':'verifier.py không import model.py/solver.py; dựng slot, hệ số và phép liệt kê độc lập.',
            'numeric_policy':'Oracle dùng Fraction; số float phải bằng phép chiếu binary64 chuẩn, phân số _exact phải bằng chính xác. Phát hiện mọi thay đổi biểu diễn được; thay đổi nhỏ hơn ULP cần trường _exact để quan sát.',
            'methods':reports,'global':global_report,'oracle_limit':ORACLE_LIMIT}

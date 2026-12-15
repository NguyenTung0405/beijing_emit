"""Three phases: scalar-resource DP -> binary baffles -> constrained path/backtracking.

The optimum of phase 3 is only over candidates with phase-1 fixed resources.
No resource limit ever silently returns a partial search as optimal.
"""
from fractions import Fraction
from math import comb
from .model import validate, schedule_corridor, evaluate, load, num, Infeasible, ResourceLimit

MAX_CANDIDATES=20000
MAX_SEARCH_NODES=250000

def phase1(s):
    T=len(s['capacities']); SC=sum(s['capacities']); cs=s['corridors']
    values=[]
    for c in cs:
        table=[]
        for a in range(min(SC,T*(c['normal']-1))+1):
            _,cost=schedule_corridor(s,c,[],aggregate=(a,T))
            table.append(cost)
        values.append(table)
    # A zero-resource corridor still incurs real delay; the empty prefix costs zero.
    dp=[{0:Fraction(0)}]; parents=[]
    for table in values:
        next_dp={}; parent={}
        for j in range(SC+1):
            for m,old in sorted(dp[-1].items()):
                a=j-m
                if 0<=a<len(table):
                    v=old+table[a]
                    if j not in next_dp or v<next_dp[j]: next_dp[j]=v; parent[j]=m
        dp.append(next_dp); parents.append(parent)
    if SC not in dp[-1]: raise Infeasible('Pha 1: không phân bổ được tổng năng lực.')
    j=SC; aw=[]; road=[]
    for i in range(len(cs)-1,-1,-1):
        m=parents[i][j]; aw.append(j-m); road.append({'corridor':cs[i]['id'],'j':j,'m':m,'allocated':j-m}); j=m
    aw.reverse(); road.reverse()
    return aw,{'phase':1,'method':'Dynamic Programming · (13), Algorithm 1 / §4.1',
               'SC':SC,'allocations':aw,'surrogate_cost':float(dp[-1][SC]),'surrogate_cost_exact':str(dp[-1][SC]),
               'value_tables':[{ 'corridor':c['id'],'values':[float(x) for x in v]} for c,v in zip(cs,values)],
               'dp':[{str(j):float(v) for j,v in row.items()} for row in dp],
               'parents':[{str(j):m for j,m in row.items()} for row in parents],'backtrack':road,
               'note':'DP dùng slot T_imb × τ / A_w trên cả khối suy giảm; không dùng L và không tối ưu trực tiếp lịch theo từng kỳ.'}

def binary_baffles(N,T):
    """Algorithm 2 prose, corrected 10->01 transition; reproduce Figure 6 order.

    Distinct baffles among N+1 positions: ends may be zero; interiors >=1.
    """
    if T==1:
        yield [],[N]; return
    r=T-1; size=N+1
    if r>size: return
    bits=[1]*r+[0]*(size-r)
    while True:
        ps=[i for i,b in enumerate(bits) if b]
        q=[ps[0]]+[b-a for a,b in zip(ps,ps[1:])]+[N-ps[-1]]
        yield list(bits),q
        p=next((i for i in range(size-1) if bits[i]==1 and bits[i+1]==0),None)
        if p is None: break
        left=sum(bits[:p]); bits[p]=0; bits[p+1]=1
        bits[:p]=[1]*left+[0]*(p-left)

def phase2(s,aw):
    T=len(s['capacities']); candidates=[]; summaries=[]
    for c,a in zip(s['corridors'],aw):
        count=1 if T==1 else comb(a+1,T-1) if a+1>=T-1 else 0
        if count>MAX_CANDIDATES:
            raise ResourceLimit(f'Pha 2: {count} tổ hợp ở {c["id"]}, vượt giới hạn công khai {MAX_CANDIDATES}. Giảm quy mô; không cắt bớt rồi nhận tối ưu.')
        nodes=[]
        for bits,q in binary_baffles(a,T):
            if any(k>=c['normal'] for k in q): continue
            _,cost=schedule_corridor(s,c,q); L=load(q,c['normal'])
            nodes.append({'bits':bits,'quota':q,'cost':cost,'load':L,'weight':num(s['alpha'])*cost+num(s['beta'])*L})
        candidates.append(nodes)
        summaries.append({'corridor':c['id'],'A_w':a,'raw_combinations':count,'feasible_candidates':len(nodes),
                          'candidates':[{'index':i,'bits':n['bits'],'quota':n['quota'],'cost':float(n['cost']),
                                         'cost_exact':str(n['cost']),'load':n['load'],'weight':float(n['weight'])} for i,n in enumerate(nodes)]})
    return candidates,{'phase':2,'method':'0–1 Combination · Algorithm 2 / Hình 6','corridors':summaries,
                       'note':'Baffles khác vị trí; không mở rộng thành toàn bộ weak compositions. T=1 dùng trực tiếp [N].'}

def phase3(s,candidates):
    if any(not cs for cs in candidates): raise Infeasible('Pha 2 có tập ứng viên rỗng; không thay đổi A_w hay mở rộng baffles tự động.')
    T=len(s['capacities']); target=s['capacities']; n=len(candidates)
    suffix_min=[Fraction(0)]*(n+1); suffix_lo=[[0]*T for _ in range(n+1)]; suffix_hi=[[0]*T for _ in range(n+1)]
    for i in range(n-1,-1,-1):
        suffix_min[i]=suffix_min[i+1]+min(x['weight'] for x in candidates[i])
        for t in range(T):
            suffix_lo[i][t]=suffix_lo[i+1][t]+min(x['quota'][t] for x in candidates[i])
            suffix_hi[i][t]=suffix_hi[i+1][t]+max(x['quota'][t] for x in candidates[i])
    incumbent=None; path=None; stats={'visited':0,'capacity_prunes':0,'bound_prunes':0,'state_prunes':0,'complete_paths':0}
    memo={}; improvements=[]
    def backtrack(i,used,cost,selected):
        nonlocal incumbent,path
        stats['visited']+=1
        if stats['visited']>MAX_SEARCH_NODES: raise ResourceLimit('Pha 3 vượt 250000 trạng thái; không trả nghiệm tìm dở như nghiệm tối ưu.')
        if any(used[t]+suffix_lo[i][t]>target[t] or used[t]+suffix_hi[i][t]<target[t] for t in range(T)):
            stats['capacity_prunes']+=1; return
        if incumbent is not None and cost+suffix_min[i]>=incumbent:
            stats['bound_prunes']+=1; return
        key=(i,tuple(used))
        if key in memo and memo[key]<=cost: stats['state_prunes']+=1; return
        memo[key]=cost
        if i==n:
            stats['complete_paths']+=1; incumbent=cost; path=list(selected)
            if len(improvements)<100: improvements.append({'objective':float(cost),'path':list(selected)})
            return
        ordered=sorted(enumerate(candidates[i]),key=lambda p:(p[1]['weight'],p[1]['quota']))
        for index,node in ordered:
            backtrack(i+1,[a+b for a,b in zip(used,node['quota'])],cost+node['weight'],selected+[index])
    backtrack(0,[0]*T,Fraction(0),[])
    if path is None: raise Infeasible('Không có đường s→t thỏa tổng quota từng kỳ với A_w do pha 1 chọn. Có thể tồn tại nghiệm ở phân bổ A_w khác.')
    selected=[candidates[i][j]['quota'] for i,j in enumerate(path)]
    cumulative=[0]*T; road=[]
    for i,j in enumerate(path):
        node=candidates[i][j]; cumulative=[a+b for a,b in zip(cumulative,node['quota'])]
        road.append({'layer':i+1,'corridor':s['corridors'][i]['id'],'candidate_index':j,'quota':node['quota'],
                     'cumulative_quota':list(cumulative),'edge_weight':float(node['weight'])})
    return selected,{'phase':3,'method':'Modified shortest path + backtracking · §4.3 / Hình 7',
                     'stats':stats,'improvements':improvements,'chosen_path':road,'objective':float(incumbent),
                     'scope':'Tối ưu trong tập ứng viên cố định sau pha 1, không phải tuyên bố tối ưu toàn cục.',
                     'detail':'Đồ thị phân lớp; trạng thái mang tổng quota đã dùng. Backtracking với cận dưới chi phí suffix và cận quota; nhớ prefix tốt nhất mỗi trạng thái. Paper không cung cấp pseudocode pha 3.'}

def solve_emit(s):
    trace=[]
    try:
        aw,p1=phase1(s); trace.append(p1)
        cs,p2=phase2(s,aw); trace.append(p2)
        qs,p3=phase3(s,cs); trace.append(p3)
        return {**evaluate(s,qs,'E-MIT'),'status':'ok','trace':trace}
    except (Infeasible,ResourceLimit) as e:
        return {'name':'E-MIT','status':'resource_limit' if isinstance(e,ResourceLimit) else 'infeasible_candidates',
                'error':str(e),'trace':trace}

def apportion(raw,total,limits):
    # Bounded largest remainder; exact totals; deterministic corridor-order ties.
    q=[min(int(x),hi) for x,hi in zip(raw,limits)]
    while sum(q)<total:
        eligible=[i for i in range(len(q)) if q[i]<limits[i]]
        if not eligible: raise Infeasible('Không thể làm tròn quota với các giới hạn hiện tại.')
        i=max(eligible,key=lambda i:(raw[i]-q[i],-i)); q[i]+=1
    return q

def baselines(s):
    cs=s['corridors']; T=len(s['capacities']); limits=[c['normal']-1 for c in cs]
    output=[]
    for method in ('Rate-based','Need-based'):
        qs=[[] for _ in cs]; raw_trace=[]
        for t,cap in enumerate(s['capacities']):
            demand=[sum(f['corridor']==c['id'] and t*s['tau']<=f['etot']<(t+1)*s['tau'] for f in s['flights']) for c in cs]
            if method=='Rate-based' or sum(demand)==0:
                raw=[Fraction(cap*c['normal'],s['normal_capacity']) for c in cs]
            else: raw=[Fraction(cap*d,sum(demand)) for d in demand]
            q=apportion(raw,cap,limits)
            printed=[Fraction(d*c['normal'],sum(demand)) if sum(demand) else None for d,c in zip(demand,cs)]
            raw_trace.append({'period':t,'raw':[float(v) for v in raw],'rounded':q,
                              'printed_need':[float(v) if v is not None else None for v in printed],
                              'printed_need_sum':float(sum(v for v in printed if v is not None)),
                              'zero_demand_fallback':sum(demand)==0})
            for i,k in enumerate(q): qs[i].append(k)
        result=evaluate(s,qs,method); result['status']='ok'; result['trace']=raw_trace
        result['convention']='Rate: C_w K_n / C_n; Need bổ sung: C_w × tỷ lệ nhu cầu mới (không cộng backlog). Largest remainder có chặn K_n−1; nhu cầu 0 dùng tỷ lệ K_n. Cùng RBS/Fctl/chi phí với E-MIT.'
        output.append(result)
    return output

def run(s):
    validate(s)
    from .verifier import verify_bundle
    from .scenarios import get_scenarios
    original=next((x for x in get_scenarios() if x['id']==s.get('id')),None)
    core_fields=('tau','start_hour','normal_capacity','corridors','capacities','data_periods','alpha','beta','flights','profile')
    modified=original is not None and any(s.get(k)!=original[k] for k in core_fields)
    results=[solve_emit(s),*baselines(s)]
    verification=verify_bundle(s,results)
    return {'scenario':s,'results':results,'verification':verification,'model_version':'equations-v1 / 0.1.2',
            'provenance':{'kind':'modified_fixture' if modified else 'fixture_unchanged' if original else 'user_input',
                          'note':'Dữ liệu đã khác fixture gốc; nguồn/giả định do người nhập khai báo cần được cập nhật.' if modified else
                                 'Đầu vào fixture giữ nguyên.' if original else 'Dữ liệu người dùng nhập; nguồn do người nhập khai báo.'},
            'conventions':[
                '(7): K_w < K_n, quotas nguyên không âm; Σ quota = C_w. K_n hồi phục đúng mức bình thường.',
                '(12): gồm chuyển từ quota kỳ suy giảm cuối sang K_n; L chỉ là proxy, không đo workload thực.',
                '(8): slot τ/K chính xác; MIT (5) = max(ceil(τ/(2K)), phân cách Table 2), hiển thị bảo thủ 109 giây.',
                'Mọi chuyến nhập thuộc Fctl; ngoài chân trời dữ liệu chỉ thêm nhu cầu 0, năng lực bình thường. Chi phí cả Fctl.',
                'Hồi phục số đếm (4) dùng tổng chênh lệch; hồi phục lịch dùng backlog sau RBS. Khác nhau khi slot bỏ trống.',
                'Đồng hạng ETOT dùng mã chuyến; không tối ưu lại thứ tự. H/M/L ánh xạ heavy/large/small cho Table 2.',
                'Đơn vị chi phí của paper không chỉ định tiền tệ. α=β=1 là giá trị nghiên cứu công khai, cho phép sửa.',
                'Pha 3 là hiện thực chính xác đồ thị §4.3 với backtracking; không khẳng định giống code C chưa công bố.',
            ]}

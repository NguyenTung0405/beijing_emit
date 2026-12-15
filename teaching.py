"""Explanations of the frozen solver. Never changes its decisions or results."""
from fractions import Fraction
from itertools import islice, product
from math import prod
from .model import validate, schedule_corridor, unit_rate, num, InputError, evaluate
from .solver import binary_baffles

APP_VERSION='0.1.3-GVHD'


def manual_evaluation(s,quotas):
    """Evaluate a user-specified valid quota, never label it E-MIT optimization."""
    validate(s)
    T=len(s['capacities'])
    if not isinstance(quotas,list) or len(quotas)!=len(s['corridors']):
        raise InputError('Cần một dãy quota cho mỗi hành lang.')
    for corridor,q in zip(s['corridors'],quotas):
        if not isinstance(q,list) or len(q)!=T:
            raise InputError('Quota cần đủ các kỳ suy giảm.')
        if any(isinstance(k,bool) or not isinstance(k,int) or not 0<=k<corridor['normal'] for k in q):
            raise InputError('Quota phải là số nguyên không âm, nhỏ hơn K_n theo (7).')
    if any(sum(q[t] for q in quotas)!=cap for t,cap in enumerate(s['capacities'])):
        raise InputError('Tổng quota từng kỳ phải bằng C_w; không tự chuẩn hóa.')
    result={**evaluate(s,quotas,'Quota thủ công'),'status':'ok'}
    from .verifier import verify_result
    checks=verify_result(s,result)
    return {'result':result,'verification':{'checks':checks,'status':'fail' if any(c['status']=='fail' for c in checks) else 'pass'},
            'scope':'Đánh giá quota người dùng chỉ định bằng RBS/chi phí baseline. Không phải nghiệm E-MIT và không tuyên bố tối ưu.',
            'app_version':APP_VERSION}


def value_probe(s,corridor_id,resource):
    validate(s)
    corridor=next((c for c in s['corridors'] if c['id']==corridor_id),None)
    if corridor is None:raise InputError('Hành lang của ô DP không tồn tại.')
    T=len(s['capacities']);limit=min(sum(s['capacities']),T*(corridor['normal']-1))
    if isinstance(resource,bool) or not isinstance(resource,int) or not 0<=resource<=limit:
        raise InputError(f'Tài nguyên ô v phải là số nguyên từ 0 đến {limit}.')
    rows,cost=schedule_corridor(s,corridor,[],aggregate=(resource,T))
    return {'source':'backend: model.schedule_corridor(aggregate=(A,T))',
            'paper':'§4.1, (8)–(11), (13), trang 4–6',
            'corridor':corridor_id,'resource':resource,'T':T,'tau':s['tau'],
            'pooled_slot_exact':str(Fraction(T*s['tau'],resource)) if resource else None,
            'cost':float(cost),'cost_exact':str(cost),
            'flights':[{**r,'unit_rate':unit_rate(r),'aircraft_rate':unit_rate({**r,'ordinary':0,'important':0}),
                        'ordinary_rate':50*r['ordinary'],'important_rate':100*r['important']} for r in rows],
            'note':'Surrogate v_i^j: lưới slot trên toàn khối Tτ, sau đó hồi phục theo baseline. Không phải lịch cuối pha 3.'}


def teaching_summary(s,bundle):
    emit=bundle['results'][0];trace=emit.get('trace',[])
    p1=next((p for p in trace if p['phase']==1),None)
    p2=next((p for p in trace if p['phase']==2),None)
    p3=next((p for p in trace if p['phase']==3),None)
    baffles=[]
    if p1:
        for c,a in zip(s['corridors'],p1['allocations']):
            steps=[]
            for index,(bits,q) in enumerate(islice(binary_baffles(a,len(s['capacities'])),128)):
                rejected=any(k>=c['normal'] for k in q)
                steps.append({'step':index,'bits':bits,'quota':q,'accepted':not rejected,
                              'reason':f'Có quota ≥ K_n={c["normal"]}; loại theo (7).' if rejected else 'Thỏa 0 ≤ quota < K_n từng kỳ.'})
            raw=next((x['raw_combinations'] for x in (p2 or {}).get('corridors',[]) if x['corridor']==c['id']),None)
            baffles.append({'corridor':c['id'],'A_w':a,'steps':steps,'raw_combinations':raw,
                            'display_limit':128,'truncated':raw is None or raw>len(steps)})
    paths=[];path_count=prod(len(c['candidates']) for c in p2['corridors']) if p2 else 0
    if p2 and path_count<=512:
        lists=[c['candidates'] for c in p2['corridors']]
        chosen=[x['candidate_index'] for x in p3['chosen_path']] if p3 else None
        for indices in product(*(range(len(x)) for x in lists)):
            nodes=[lists[i][j] for i,j in enumerate(indices)]
            used=[sum(n['quota'][t] for n in nodes) for t in range(len(s['capacities']))]
            cost=sum((num(n['cost_exact']) for n in nodes),Fraction(0));load=sum(n['load'] for n in nodes)
            objective=num(s['alpha'])*cost+num(s['beta'])*load
            paths.append({'indices':list(indices),'quota_sums':used,'feasible':used==s['capacities'],
                          'cost':float(cost),'load':load,'objective':float(objective),'objective_exact':str(objective),
                          'chosen':list(indices)==chosen})
    post=[]
    for result in bundle['results']:
        if result['status']!='ok':continue
        without=sum(sum((b-a)**2 for a,b in zip(q,q[1:])) for q in result['quotas'])
        with_recovery=result['metrics']['load']
        post.append({'method':result['name'],'with_recovery':with_recovery,'imbalance_only':without,
                     'recovery_term':with_recovery-without,
                     'recovery_count':result['metrics']['recovery_count'],
                     'recovery_schedule':result['metrics']['recovery_schedule']})
    valid=[r for r in bundle['results'] if r['status']=='ok']
    comparison={}
    for key in ('cost','td','af','ad','load','objective'):
        rows=[{'method':r['name'],'value':r['metrics'][key]} for r in valid]
        best=min((r['value'] for r in rows),default=None)
        rate=next((r['value'] for r in rows if r['method']=='Rate-based'),None)
        for row in rows:
            row['best']=row['value']==best
            row['difference_from_rate']=row['value']-rate if rate is not None else None
            row['percent_from_rate']=(row['value']-rate)/rate*100 if rate else None
        comparison[key]=rows
    ledgers={r['name']:[{**p,'backlog_in':r['periods'][i-1]['backlog'] if i else 0,
                        'available_demand':p['demand']+(r['periods'][i-1]['backlog'] if i else 0)}
                       for i,p in enumerate(r['periods'])] for r in valid}
    return {'source':'backend Python; kết quả lõi không đổi','app_version':APP_VERSION,'comparison':comparison,'period_ledgers':ledgers,
            'baffles':baffles,'paths':paths,'path_count':path_count,'path_display_limit':512,
            'graph_note':'Đồ thị ứng viên dựng lại từ trace; bảng đường liệt kê riêng khi ≤512 tổ hợp. Đường tô là solver chọn. Không phải phát lại từng trạng thái visited của code C.',
            'load_post_evaluation':post,
            'load_note':'Đánh giá trên quota đã cố định. L chỉ suy giảm không dùng để tái tối ưu; mặc định vẫn gồm bước phục hồi.',
            'global_oracle':bundle['verification']['global']}

"""Equations (5), (8)-(12), (15), and ration-by-schedule, in minutes.

Cost coefficients are per hour. Currency is unspecified by the paper.
All supplied flights are the declared Fctl; the tail has no new demand.
"""
from fractions import Fraction
from math import isfinite, ceil

RATES={'H':4167,'M':2916,'L':208}
# Table 2: rows trailing, columns leading. H/M/L maps heavy/large/small.
SEP={'L':{'L':59,'M':88,'H':109},'M':{'L':59,'M':61,'H':109},'H':{'L':59,'M':61,'H':90}}

class InputError(ValueError): pass
class Infeasible(ValueError): pass
class ResourceLimit(ValueError): pass

def num(x): return Fraction(str(x))

def validate(s):
    def integer(x, name, lo, hi):
        if isinstance(x,bool) or not isinstance(x,int) or not lo<=x<=hi:
            raise InputError(f'{name}: cần số nguyên từ {lo} đến {hi}.')
    if not isinstance(s,dict): raise InputError('Kịch bản phải là một JSON object.')
    if s.get('profile')!='equations-v1': raise InputError('Chỉ hỗ trợ hồ sơ đã chốt equations-v1.')
    integer(s.get('tau'),'τ (phút)',15,60)
    if s['tau'] not in (15,30,60): raise InputError('τ phải bằng 15, 30 hoặc 60 phút.')
    integer(s.get('start_hour'),'Giờ bắt đầu',0,23)
    cors=s.get('corridors'); caps=s.get('capacities'); fs=s.get('flights')
    if not isinstance(cors,list) or not 1<=len(cors)<=6: raise InputError('Cần 1–6 hành lang.')
    if not isinstance(caps,list) or not 1<=len(caps)<=6: raise InputError('Cần 1–6 kỳ suy giảm.')
    ids=[]
    for c in cors:
        if not isinstance(c,dict) or not isinstance(c.get('id'),str) or not c['id'] or len(c['id'])>30:
            raise InputError('Tên hành lang phải là chuỗi 1–30 ký tự.')
        ids.append(c['id']); integer(c.get('normal'),'Năng lực hành lang',1,100)
        # A conservative supported domain guarantees Table 2 at every slot boundary.
        if Fraction(s['tau'],c['normal'])<Fraction(109,60):
            raise InputError('τ/K_n nhỏ hơn 109 giây: ngoài miền RBS hỗ trợ; không tự sửa CTOT để vượt kiểm tra phân cách.')
    if len(set(ids))!=len(ids): raise InputError('Tên hành lang bị trùng.')
    integer(s.get('normal_capacity'),'C_n',1,600)
    if sum(c['normal'] for c in cors)!=s['normal_capacity']:
        raise InputError('Σ K_n phải bằng C_n để phục hồi không vượt năng lực sector trong miền hỗ trợ.')
    for k in caps:
        integer(k,'C_w',0,s['normal_capacity'])
        if k>sum(c['normal']-1 for c in cors):
            raise Infeasible('C_w vượt Σ(K_n − 1), không thỏa bất đẳng thức nghiêm ngặt (7).')
    integer(s.get('data_periods'),'Số kỳ dữ liệu',len(caps),48)
    for field in ('alpha','beta'):
        x=s.get(field)
        if isinstance(x,bool) or not isinstance(x,(int,float)) or not isfinite(x) or not 0<=x<=100000:
            raise InputError(f'{field} phải là số hữu hạn không âm, ≤ 100000.')
    if not isinstance(fs,list) or len(fs)>1000: raise InputError('Tối đa 1000 chuyến.')
    fids=set()
    for f in fs:
        if not isinstance(f,dict) or not isinstance(f.get('id'),str) or not f['id'] or len(f['id'])>40 or f['id'] in fids:
            raise InputError('Mã chuyến phải khác nhau, 1–40 ký tự.')
        fids.add(f['id'])
        if f.get('corridor') not in ids or f.get('type') not in RATES: raise InputError('Hành lang hoặc loại H/M/L không hợp lệ.')
        e=f.get('etot')
        if isinstance(e,bool) or not isinstance(e,(int,float)) or not isfinite(e) or not 0<=e<s['tau']*s['data_periods']:
            raise InputError('ETOT cần là phút từ mốc bắt đầu, nằm trong kỳ dữ liệu (ranh giới cuối không thuộc kỳ trước).')
        for field in ('ordinary','important'): integer(f.get(field),field,0,1000)
    return s

def unit_rate(f): return RATES[f['type']]+50*f['ordinary']+100*f['important']

def mit(tau,k,leading='H',trailing='L'):
    return None if k==0 else max(Fraction(ceil(Fraction(tau,2*k))),Fraction(SEP[trailing][leading],60))

def load(quotas,normal):
    q=list(quotas)+[normal]
    return sum((b-a)**2 for a,b in zip(q,q[1:]))

def schedule_corridor(s,c,quotas,aggregate=None):
    """Fixed-grid RBS; unused slots are not moved. aggregate=(N,T) for phase 1."""
    tau=s['tau']; T=len(s['capacities']); normal=c['normal']
    flights=sorted((f for f in s['flights'] if f['corridor']==c['id']),key=lambda f:(num(f['etot']),f['id']))
    if aggregate is not None:
        n,periods=aggregate
        slots=[(Fraction(j*periods*tau,n),None,j,n) for j in range(n)] if n else []
    else:
        slots=[(Fraction(t*tau)+Fraction(j*tau,k),t,j,k) for t,k in enumerate(quotas) for j in range(k)]
    # Enough empty-demand recovery slots for every supplied flight, even late ETOT.
    end=max(s['data_periods'],T)+len(flights)//normal+3
    for t in range(T,end):
        slots.extend((Fraction(t*tau)+Fraction(j*tau,normal),t,j,normal) for j in range(normal))
    index=0; rows=[]; total=Fraction(0)
    for f in flights:
        e=num(f['etot'])
        while index<len(slots) and slots[index][0]<e: index+=1
        if index==len(slots): raise Infeasible('Không đủ slot phục hồi trong miền tính toán.')
        ct,t,j,k=slots[index]; index+=1
        delay=ct-e; cost=delay*unit_rate(f)/60
        rows.append({**f,'ctot':float(ct),'delay':float(delay),'cost':float(cost),
                     'period':int(ct//tau),'slot_index':j,'quota':k,
                     'slot_span':float(Fraction(tau,k)) if aggregate is None or ct>=T*tau else float(Fraction(T*tau,k)),
                     'ctot_exact':str(ct),'delay_exact':str(delay),'cost_exact':str(cost)})
        total+=cost
    return rows,total

def evaluate(s,quotas,name):
    rows=[]; cost=Fraction(0); L=0
    for c,q in zip(s['corridors'],quotas):
        r,v=schedule_corridor(s,c,q); rows.extend(r); cost+=v; L+=load(q,c['normal'])
    td=sum((num(r['delay_exact']) for r in rows),Fraction(0)); af=sum(num(r['delay_exact'])>0 for r in rows)
    T=len(s['capacities']); tau=s['tau']
    end=max(s['data_periods'],T,1+max((r['period'] for r in rows),default=-1))
    periods=[]
    for t in range(end):
        by=[]
        for c,q in zip(s['corridors'],quotas):
            crows=[r for r in rows if r['corridor']==c['id']]
            k=q[t] if t<T else c['normal']
            by.append({'id':c['id'],'quota':k,'slot_span':tau/k if k else None,'mit':float(mit(tau,k)) if k else None,
                       'demand':sum(t*tau<=r['etot']<(t+1)*tau for r in crows),
                       'scheduled':sum(r['period']==t for r in crows),
                       'backlog':sum(r['etot']<(t+1)*tau and r['ctot']>=(t+1)*tau for r in crows)})
        periods.append({'period':t,'capacity':s['capacities'][t] if t<T else s['normal_capacity'],
                        **{key:sum(c[key] for c in by) for key in ('quota','demand','scheduled','backlog')},'corridors':by})
    def recovery_event(cid):
        return next((t+1-T for t in range(T-1,end) if next(c['backlog'] for c in periods[t]['corridors'] if c['id']==cid)==0),end-T)
    rec=[recovery_event(c['id']) for c in s['corridors']]
    # Equation (4) count balance. Correct recovery range is T+1 ... T+r (1-based).
    count_rec=[]
    for c,q in zip(s['corridors'],quotas):
        demand=[sum(f['corridor']==c['id'] and t*tau<=f['etot']<(t+1)*tau for f in s['flights']) for t in range(end)]
        debt=sum(demand[:T])-sum(q); r=0; spare=0
        while spare<debt and r<end-T:
            spare+=c['normal']-demand[T+r]; r+=1
        count_rec.append(r)
    objective=num(s['alpha'])*cost+num(s['beta'])*L
    return {'name':name,'quotas':quotas,'flights':sorted(rows,key=lambda r:(r['ctot'],r['id'])),
            'periods':periods,'metrics':{'cost':float(cost),'td':float(td),'af':af,'ad':float(td/af) if af else 0,
                                      'load':L,'objective':float(objective),'cost_exact':str(cost),
                                      'objective_exact':str(objective),'served':len(rows),'backlog_end':periods[-1]['backlog'],
                                      'recovery_schedule':rec,'recovery_count':count_rec,'t_rec':max(rec,default=0),'t_fc':T+max(rec,default=0)}}

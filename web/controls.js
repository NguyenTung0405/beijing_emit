// Input selection only. Scientific scheduling and metrics are never computed here.
export function flightBuckets(s){
  return Array.from({length:s.data_periods},(_,t)=>s.corridors.map(c=>({key:`${t}:${c.id}`,period:t,corridor:c.id,
    flights:s.flights.filter(f=>f.corridor===c.id && f.etot>=t*s.tau && f.etot<(t+1)*s.tau).sort((a,b)=>a.etot-b.etot||a.id.localeCompare(b.id,'en'))}))).flat();
}
export function balancedCounts(s,count){
  if(!Number.isInteger(count)||count<0||count>s.flights.length)throw new Error('Số chuyến ngoài phạm vi preset.');
  const buckets=flightBuckets(s),counts=Object.fromEntries(buckets.map(b=>[b.key,0]));
  for(let n=0;n<count;){for(const b of buckets){if(n>=count)break;if(counts[b.key]<b.flights.length){counts[b.key]++;n++;}}}
  return counts;
}
export function deriveScenario(base,counts,capacities){
  const buckets=flightBuckets(base),retained=[];
  for(const b of buckets){const n=counts[b.key];if(!Number.isInteger(n)||n<0||n>b.flights.length)throw new Error('Số chuyến từng nhóm không hợp lệ.');retained.push(...b.flights.slice(0,n).map(f=>f.id));}
  if(capacities.length!==base.capacities.length || !capacities.every(n=>Number.isInteger(n)&&n>=0))throw new Error('Năng lực cần là số nguyên không âm cho từng kỳ suy giảm.');
  const keep=new Set(retained),s=structuredClone(base);s.flights=s.flights.filter(f=>keep.has(f.id));s.capacities=[...capacities];
  if(retained.length===base.flights.length && capacities.every((x,i)=>x===base.capacities[i]))return s;
  s.name=base.name+' · đầu vào dẫn xuất';s.source='Tập con từ preset '+base.id+'; chọn ID và năng lực công khai, chưa phải dữ liệu tác giả.';
  s.note='Chọn luân phiên theo hành lang/kỳ; trong nhóm giữ ETOT sớm rồi mã chuyến. Có thể đổi số từng nhóm. Type/pax/ETOT của chuyến giữ nguyên. Tính lại tự động tại backend.';
  s.derivation={from_fixture:base.id,policy:'bucket-round-robin; within-bucket ETOT then id',retained_ids:retained,
    excluded_ids:base.flights.filter(f=>!keep.has(f.id)).map(f=>f.id),capacities_before:[...base.capacities],capacities_after:[...capacities]};
  return s;
}

// A preflight check for the supported API input domain, never a solver. Python
// validates again. Keeping malformed drafts local prevents requests while typing.
export function scenarioInputError(s){
  const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
  if(!s||typeof s!=='object'||Array.isArray(s))return 'Kịch bản phải là một JSON object.';
  if(s.profile!=='equations-v1')return 'Chỉ hỗ trợ hồ sơ đã chốt equations-v1.';
  if(![15,30,60].includes(s.tau))return 'τ phải bằng 15, 30 hoặc 60 phút.';
  if(!integer(s.start_hour,0,23))return 'Giờ bắt đầu: cần số nguyên từ 0 đến 23.';
  if(!Array.isArray(s.corridors)||s.corridors.length<1||s.corridors.length>6)return 'Cần 1–6 hành lang.';
  if(!Array.isArray(s.capacities)||s.capacities.length<1||s.capacities.length>6)return 'Cần 1–6 kỳ suy giảm.';
  const ids=new Set();
  for(const c of s.corridors){
    if(!c||typeof c.id!=='string'||!c.id||c.id.length>30)return 'Tên hành lang phải là chuỗi 1–30 ký tự.';
    if(ids.has(c.id))return 'Tên hành lang bị trùng.';ids.add(c.id);
    if(!integer(c.normal,1,100))return 'Năng lực hành lang: cần số nguyên từ 1 đến 100.';
    if(s.tau*60<c.normal*109)return 'τ/Kₙ nhỏ hơn 109 giây: ngoài miền RBS hỗ trợ.';
  }
  if(!integer(s.normal_capacity,1,600))return 'Cₙ: cần số nguyên từ 1 đến 600.';
  if(s.corridors.reduce((n,c)=>n+c.normal,0)!==s.normal_capacity)return 'Σ Kₙ phải bằng Cₙ trong miền phục hồi hỗ trợ.';
  if(!s.capacities.every(n=>integer(n,0,s.normal_capacity)))return 'Năng lực suy giảm cần là số nguyên từ 0 đến Cₙ.';
  if(s.capacities.some(n=>n>s.corridors.reduce((total,c)=>total+c.normal-1,0)))return 'C_w vượt Σ(Kₙ − 1), không thỏa bất đẳng thức nghiêm ngặt (7).';
  if(!integer(s.data_periods,s.capacities.length,48))return 'Số kỳ dữ liệu phải là số nguyên, đủ các kỳ suy giảm và không quá 48.';
  for(const key of ['alpha','beta'])if(typeof s[key]!=='number'||!Number.isFinite(s[key])||s[key]<0||s[key]>100000)return `${key} phải là số hữu hạn không âm, ≤ 100000.`;
  if(!Array.isArray(s.flights)||s.flights.length>1000)return 'Tối đa 1000 chuyến.';
  const flightIds=new Set();
  for(const f of s.flights){
    if(!f||typeof f.id!=='string'||!f.id||f.id.length>40||flightIds.has(f.id))return 'Mã chuyến phải khác nhau, 1–40 ký tự.';
    flightIds.add(f.id);
    if(!ids.has(f.corridor)||!['H','M','L'].includes(f.type))return 'Hành lang hoặc loại H/M/L không hợp lệ.';
    if(typeof f.etot!=='number'||!Number.isFinite(f.etot)||f.etot<0||f.etot>=s.tau*s.data_periods)return 'ETOT phải nằm trong các kỳ dữ liệu, tính bằng phút từ mốc bắt đầu.';
    if(!integer(f.ordinary,0,1000)||!integer(f.important,0,1000))return 'Số hành khách thường và quan trọng cần là số nguyên từ 0 đến 1000.';
  }
  return '';
}

// Serial transport: an aborted HTTP connection cannot stop the Python solver.
// Drain that request, discard its stale response, then run only the latest draft.
// This avoids concurrent work and 429 responses from the server's solver gate.
export function createRunCoordinator({execute,onStart=()=>{},onQueued=()=>{},onResult=()=>{},onError=()=>{},delay=550,setTimer=setTimeout,clearTimer=clearTimeout}){
  let revision=0,timer=null,pending=null,active=null;
  const cancelTimer=()=>{if(timer!==null){clearTimer(timer);timer=null;}};
  function invalidate(nextRevision){
    revision=nextRevision;cancelTimer();
    if(pending){pending.resolve({status:'stale'});pending=null;}
  }
  async function drain(){
    if(active||!pending?.ready)return;
    const job=pending;pending=null;active=job;
    try{
      if(job.revision!==revision){job.resolve({status:'stale'});return;}
      onStart(job.input,job.revision);
      const data=await execute(job.input,job.revision);
      if(job.revision!==revision){job.resolve({status:'stale'});return;}
      onResult(data,job.input,job.revision);job.resolve({status:'ok',data});
    }catch(error){
      if(job.revision===revision){onError(error,job.revision);job.resolve({status:'error',error});}
      else job.resolve({status:'stale'});
    }finally{active=null;void drain();}
  }
  function request(input,token,{immediate=false}={}){
    if(token!==revision)return Promise.resolve({status:'stale'});
    if(active?.revision===token)return active.promise;
    if(pending?.revision===token){
      const promise=pending.promise;
      if(immediate){cancelTimer();pending.ready=true;void drain();}
      return promise;
    }
    cancelTimer();if(pending)pending.resolve({status:'stale'});
    let resolve;const promise=new Promise(done=>{resolve=done;});
    pending={input:structuredClone(input),revision:token,ready:immediate,promise,resolve};
    onQueued(Boolean(active));
    if(immediate)void drain();
    else timer=setTimer(()=>{timer=null;if(pending?.revision===token){pending.ready=true;void drain();}},delay);
    return promise;
  }
  return {invalidate,request,get state(){return {revision,inFlight:Boolean(active),queued:Boolean(pending)};}};
}

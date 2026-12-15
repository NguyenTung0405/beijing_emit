import {radarMarkup,radarFrame,queueMarkup,demandMarkup,demandChartProjection,stateLabel,corridorColors} from '/simulation-view.js';
import {advanceMinutes,flightVisualState} from '/playback.js';
import {initAcademy,updateAcademy} from '/academy.js';
import {problemSnapshot} from '/problem.js';
import {createRunCoordinator,scenarioInputError} from '/controls.js';
import {initHuang} from '/huang.js';
import {initReplication} from '/replication.js';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt = (x, decimals=1) => Number(x).toLocaleString('vi-VN',{maximumFractionDigits:decimals});
const statusNames = {pass:'Đạt',fail:'Không đạt',unknown:'Chưa đủ chứng cứ'};
const badge = status => `<span class="badge ${status}">${statusNames[status] || esc(status)}</span>`;
let scenarios=[], paper=null, bundle=null, current=null, method='E-MIT', simTime=0, playing=false, lastFrame=null, generation=0, dirty=true, selectedFlight=null;
let problemKey='',periodOptionsKey='',chartPeriod=-1,controlBase=null,presentationMode='learn',selectionDraftInvalid=false;
let radarKey='',queueKey='',frameDetailsKey='',radarNodes=new Map(),radarCount=null,radarRing=null,countTimeLabel=null;
const chartSeries=new Set(['demand','scheduled','capacity','backlogIn','backlog']);
const colors=corridorColors;
const clock = minutes => {
  const total=Math.round((current?.start_hour ?? 20)*3600+minutes*60), h=Math.floor(total/3600), m=Math.floor(total%3600/60), s=total%60;
  return `${String(h%24).padStart(2,'0')}:${String(m).padStart(2,'0')}${s ? ':'+String(s).padStart(2,'0') : ''}${h>=24?' (+'+Math.floor(h/24)+' ngày)':''}`;
};
const activeResult = () => bundle?.results.find(r=>r.name===method && r.status==='ok');
const autoRun=createRunCoordinator({
  execute:async input=>{
    let response;try{response=await fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),cache:'no-store'});}catch{throw new Error('Không kết nối được Python local · mở lại server bằng MO_WEB.cmd rồi Tính lại.');}
    let data;try{data=await response.json();}catch{throw new Error('Backend trả về dữ liệu không đọc được. Hãy kiểm tra Python local rồi Tính lại.');}
    if(!response.ok)throw new Error(data.error||'Không tính được.');
    return data;
  },
  onQueued:waiting=>setRunStatus('queued',waiting?'Đầu vào mới đã nhận · chờ phép tính trước kết thúc…':'Đầu vào đã đổi · tự tính sau khi ngừng chỉnh…'),
  onStart:()=>{stop();$('run').disabled=true;$('run').textContent='Đang tính…';$('run').setAttribute('aria-busy','true');setRunStatus('running','Đang tính tại Python → quota → CTOT → kiểm chứng…');},
  onResult:acceptRun,
  onError:error=>{invalidate();renderInput();setRunStatus('error',error.message);$('empty').innerHTML='<h2>Chưa có kết quả hợp lệ</h2><p>'+esc(error.message)+'</p><p>Kiểm tra đầu vào rồi chọn Tính lại.</p>';},
});
function setRunStatus(state,message){
  $('run-status').className='status-line'+(['error','invalid','no-candidates'].includes(state)?' error':'');
  $('run-status').dataset.state=state;$('run-status').textContent=message;
}
function resetRunButton(){$('run').disabled=selectionDraftInvalid;$('run').textContent='Tính lại';$('run').setAttribute('aria-busy','false');}
// "Lượt tiếp" tạm dùng 60× để tới CTOT nhanh; tốc độ người dùng chọn được trả lại khi dừng.
let speedRestore=null;
function stop(){playing=false;lastFrame=null;$('play').textContent='▶ Phát';if(speedRestore!==null){$('speed').value=speedRestore;speedRestore=null;}}
function switchTab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.id===name));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));}
document.querySelectorAll('[data-tab]').forEach(x=>x.addEventListener('click',()=>switchTab(x.dataset.tab)));
function invalidate(){
  generation++;autoRun.invalidate(generation);dirty=true;stop();bundle=null;selectedFlight=null;simTime=0;chartPeriod=-1;radarKey='';queueKey='';frameDetailsKey='';$('computed').hidden=true;$('empty').hidden=false;
  resetRunButton();setRunStatus('edited','Đầu vào hiện tại chưa được tính. Kết quả cũ đã mất hiệu lực.');
  const provenance=document.getElementById('run-provenance');if(provenance)provenance.textContent='Chưa có hồ sơ cho đầu vào hiện tại.';
  $('empty').innerHTML='<h2>Đang chuẩn bị lịch điều tiết</h2><p>Đầu vào hợp lệ sẽ được tính tự động tại Python. Kết quả cũ đã mất hiệu lực.</p>';
  $('verification-content').className='empty';$('verification-content').innerHTML='<h2>Cần tính lại để kiểm chứng.</h2><p>Đầu vào đã thay đổi; kết quả trước không còn tương ứng.</p>';
  renderPaper();
}
function loadScenario(s){
  selectionDraftInvalid=false;controlBase=!scenarioInputError(s)?structuredClone(s):null;current=structuredClone(s);$('input-json').value=JSON.stringify(current,null,2);invalidate();renderInput();void requestCalculation(true);
}
function requestCalculation(immediate=false){
  if(selectionDraftInvalid){setRunStatus('invalid','Bộ chọn chưa hợp lệ · hoàn tất số chuyến / năng lực trước khi tính.');return Promise.resolve({status:'invalid'});}
  let input;
  try{input=JSON.parse($('input-json').value);}catch(error){setRunStatus('invalid','JSON chưa hợp lệ: '+error.message);$('empty').innerHTML='<h2>Chờ đầu vào hợp lệ</h2><p>Hoàn tất JSON để tự tính lại. Không dùng lịch hoặc số liệu cũ.</p>';return Promise.resolve({status:'invalid'});}
  const error=scenarioInputError(input);
  if(error){setRunStatus('invalid',error);$('empty').innerHTML='<h2>Chờ đầu vào hợp lệ</h2><p>'+esc(error)+'</p>';return Promise.resolve({status:'invalid'});}
  return autoRun.request(input,generation,{immediate});
}
function acceptRun(data){
  bundle=data;current=data.scenario;dirty=false;simTime=0;resetRunButton();
  const available=data.results.filter(r=>r.status==='ok');
  if(!available.some(r=>r.name===method))method=available.some(r=>r.name==='E-MIT')?'E-MIT':available[0]?.name;
  $('method').innerHTML=available.map(r=>`<option value="${esc(r.name)}">${esc(r.name)}${r.name==='Need-based'?'*':''}</option>`).join('');$('method').value=method||'';
  $('computed').hidden=!available.length;$('empty').hidden=Boolean(available.length);
  const emit=data.results.find(r=>r.name==='E-MIT'),report=data.verification.methods.find(r=>r.name==='E-MIT');
  if(emit?.status==='ok')setRunStatus(report?.status==='pass'?'verified':'error',report?.status==='pass'?'Đã kiểm chứng':'E-MIT đã tính · kiểm chứng: '+(statusNames[report?.status]||'Chưa đủ chứng cứ'));
  else setRunStatus(emit?.status==='resource_limit'?'error':'no-candidates',emit?.status==='resource_limit'?'Chạm giới hạn tìm kiếm':('Tập ứng viên E-MIT rỗng'+(available.length?' · xem '+method:'')));
  const provenance=document.getElementById('run-provenance');
  if(provenance)provenance.textContent=`SHA-256: ${data.run.input_sha256} · Python tính mới ${data.run.elapsed_seconds}s · ${new Date(data.run.computed_at_unix*1000).toLocaleString('vi-VN')} · mọi đồ thị, lịch và kiểm chứng dùng cùng hồ sơ này.${emit?.error?' · E-MIT: '+emit.error:''}`;
  if(!available.length)$('empty').innerHTML='<h2>Chưa có lịch từ các phương pháp</h2><p>'+esc(emit?.error||'Xem trace ở Học ba pha và Kiểm chứng.')+'</p><p>Không đồng nghĩa bài toán bất khả thi toàn cục.</p>';
  renderInput();renderResult();if(!available.length){renderComparison();renderOutcome();}renderVerification();renderPaper();
}
function renderInput(){
  updateAcademy();renderProblem();
  if(!problemSnapshot(current)){
    $('data-origin').textContent='';$('scenario-facts').textContent='Đầu vào chưa đủ để xem trước.';
    $('input-provenance').textContent='JSON chưa hợp lệ hoặc thiếu dữ liệu để trình bày. Kết quả cũ đã mất hiệu lực.';
    $('scenario-title').textContent='Cần kiểm tra đầu vào';$('input-summary').textContent='Hoàn tất đầu vào hợp lệ để tự tính và kiểm chứng.';
    $('scenario-source').textContent='';$('scenario-note').textContent='';return;
  }
  const original=scenarios.find(s=>s.id===current.id),fields=['tau','start_hour','normal_capacity','corridors','capacities','data_periods','alpha','beta','flights','profile'];
  const modified=original && fields.some(key=>JSON.stringify(current[key])!==JSON.stringify(original[key]));
  $('scenario-title').textContent=current.name || 'Kịch bản tự nhập';$('scenario-source').textContent=current.source || 'Dữ liệu người dùng nhập · cần khai báo nguồn';
  $('scenario-note').textContent=current.note || 'Phải khai báo giả định trước khi diễn giải kết quả.';
  $('data-origin').textContent=modified?'Đầu vào đã chỉnh':!original?'Dữ liệu người dùng':current.id==='huang'?'Tổng hợp theo Bảng 4 Huang':'Dữ liệu kiểm thử';
  $('data-origin').setAttribute('title',current.source||'Nguồn do người dùng khai báo');
  $('input-provenance').textContent=(modified?'DỮ LIỆU ĐÃ CHỈNH · cần cập nhật khai báo nguồn/giả định. ':'')+'Nguồn khai báo: '+(current.source || 'Người dùng nhập · cần khai báo nguồn')+' · '+(current.note || '');
  $('scenario-facts').innerHTML=`<div><strong>${current.flights.length}</strong><span>CHUYẾN</span></div><div><strong>${current.capacities.length}</strong><span>KỲ SUY GIẢM</span></div><div><strong>${esc(current.tau)}</strong><span>PHÚT / KỲ</span></div>`;
  $('input-summary').innerHTML=`<table><thead><tr><th>Hành lang</th><th>K_n (chuyến/kỳ)</th><th>Chuyến nhập</th></tr></thead><tbody>${(current.corridors||[]).map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.normal)}</td><td>${current.flights.filter(f=>f.corridor===c.id).length}</td></tr>`).join('')}</tbody></table><p class="caption">C_n = ${esc(current.normal_capacity)} chuyến/kỳ · α = ${esc(current.alpha)} · β = ${esc(current.beta)} · ${esc(current.data_periods)} kỳ dữ liệu.<br>Loại H/M/L: heavy/large/small. Khách thường: 50; khách quan trọng: 100 đơn vị/người/giờ.</p>`;
}
function renderProblem(){
  const r=activeResult(),v=problemSnapshot(current,simTime,r?.periods.length || 0);
  const key=`${generation}|${v?.period}|${dirty}|${method}|${bundle?.run.input_sha256}`;
  if(key===problemKey)return;problemKey=key;
  if(!v){
    for(const id of ['problem-normal','problem-demand','problem-capacity','problem-gap','problem-backlog'])$(id).textContent='—';
    $('problem-period').innerHTML='<option>Chờ đầu vào hợp lệ</option>';$('problem-period').disabled=true;
    $('problem-explanation').textContent='Sửa JSON để xem điều kiện trước điều tiết. Kết quả cũ không còn hiệu lực.';
    $('allocation-link').hidden=true;document.querySelectorAll('.problem-meter i').forEach(e=>e.style.width='0');
    $('gap-tile').className='problem-tile gap-tile';$('capacity-tile').className='problem-tile capacity-tile';return;
  }
  const optionKey=`${generation}|${v.horizon}`;
  if(periodOptionsKey!==optionKey){
    $('problem-period').innerHTML=Array.from({length:v.horizon},(_,t)=>`<option value="${t}">Kỳ ${t+1} · ${esc(clock(t*current.tau))}–${esc(clock((t+1)*current.tau))}</option>`).join('');periodOptionsKey=optionKey;
  }
  $('problem-period').disabled=false;$('problem-period').value=String(v.period);
  $('problem-normal').textContent=v.normal;$('problem-demand').textContent=v.demand;$('problem-capacity').textContent=v.capacity;
  $('problem-gap').textContent=v.gap>0?'+'+v.gap:'0';
  $('gap-tile').className='problem-tile gap-tile '+(v.gap>0?'gap-excess':'gap-clear');
  $('capacity-tile').className='problem-tile capacity-tile '+(v.reduced?'is-reduced':'is-normal');
  const widths=[v.normal,v.demand,v.capacity,Math.max(0,v.gap)];
  document.querySelectorAll('.problem-meter i').forEach((e,i)=>e.style.width=`${Math.min(100,widths[i]/v.scale*100)}%`);
  const p=r?.periods[v.period],prior=r?.periods[v.period-1]?.backlog || 0;
  const capacitySentence=v.capacity<v.normal?`Năng lực phân khu giảm từ ${v.normal} còn ${v.capacity} chuyến/kỳ`:`Năng lực phân khu là ${v.capacity} chuyến/kỳ`;
  $('problem-explanation').textContent=`${capacitySentence}, trong khi nhu cầu mới là ${v.demand} chuyến. `+
    (v.gap>0?`Cần phân bổ ${v.capacity} lượt năng lực giữa ${v.corridors.length} hành lang và điều tiết phần nhu cầu chưa được phục vụ.`:`Nhu cầu mới không vượt năng lực; lịch slot và tồn từ kỳ trước vẫn quyết định thời gian chờ.`)+
    (p?` Tồn đầu kỳ ${prior}, cuối kỳ ${p.backlog} chuyến theo ${method}.`:'');
  $('problem-backlog').textContent=p?String(p.backlog):'—';
  $('allocation-link').hidden=!p;
  if(p){
    const quota=p.quota;
    $('allocation-link').innerHTML=`<span>Cₜ <b>${v.capacity}</b></span><span aria-hidden="true">→</span><span>${esc(method)} · Σ quota <b>${quota}</b> ${quota===v.capacity?'= Cₜ':'≠ Cₜ'}</span><span aria-hidden="true">→</span><span>RBS / CTOT từng hành lang</span><span aria-hidden="true">→</span><span>αCost + βL · TD / chi phí toàn Fctl ở dưới</span>`;
  }
}
$('problem-period').addEventListener('change',()=>{
  if(!problemSnapshot(current))return;stop();simTime=Number($('problem-period').value)*current.tau;
  $('scrub').value=String(simTime);if(activeResult())renderFrame();else renderProblem();
});
$('scenario-select').addEventListener('change',()=>loadScenario(scenarios[Number($('scenario-select').value)]));
$('input-json').addEventListener('input',()=>{selectionDraftInvalid=false;invalidate();try{current=JSON.parse($('input-json').value);}catch{current=null;}renderInput();void requestCalculation();});
$('run').addEventListener('click',()=>{if(!dirty){invalidate();renderInput();}return requestCalculation(true);});
$('method').addEventListener('change',()=>{method=$('method').value;stop();simTime=Math.min(simTime,Math.max(0,(activeResult()?.periods.length || 1)*current.tau-0.1));renderResult();});
function renderResult(){
  const r=activeResult();if(!r)return;
  $('result-name').textContent=`Lịch ${r.name}${r.name==='Need-based'?'*':''}`;
  const m=r.metrics;
  $('metrics').innerHTML=[['Chi phí · Cost',fmt(m.cost,2),'ĐƠN VỊ CHI PHÍ'],['Tổng chậm · TD',fmt(m.td),'PHÚT'],['Chuyến chậm · AF',fmt(m.af,0),'CHUYẾN'],['Biến động · L',fmt(m.load,0),''],['Mục tiêu · J',fmt(m.objective,2),''],['Hồi phục',fmt(m.t_rec,0),'KỲ']].map(([label,value,unit])=>`<div class="metric"><span>${label}</span><strong>${value}</strong><span>${unit}</span></div>`).join('');
  $('scrub').max=String(r.periods.length*current.tau);$('scrub').value=String(simTime);
  renderFrame();renderDemandChart(r);renderComparison();renderFlights();renderOutcome();
  if(selectedFlight && r.flights.some(f=>f.id===selectedFlight))selectFlight(selectedFlight);
  else{$('flight-detail').textContent='';$('flight-detail').hidden=true;selectedFlight=null;}
}
function renderFrame(){
  const r=activeResult();if(!r)return;
  const tau=current.tau,t=Math.min(r.periods.length-1,Math.floor(simTime/tau)),p=r.periods[t];
  renderProblem();
  $('time-label').textContent=clock(simTime);$('period-label').textContent=`Kỳ ${t+1} · ${t<current.capacities.length?'Suy giảm':'Năng lực bình thường'}`;
  let completed=0,waiting=0;
  const corridorCounts=new Map(current.corridors.map(c=>[c.id,{served:0,queue:0}]));
  for(const f of r.flights){
    if(f.ctot<=simTime){completed++;if(f.period===t)corridorCounts.get(f.corridor).served++;}
    else if(f.etot<=simTime){waiting++;corridorCounts.get(f.corridor).queue++;}
  }
  const detailsKey=JSON.stringify([generation,method,t,completed,waiting,[...corridorCounts.values()]]);
  if(detailsKey!==frameDetailsKey){
  frameDetailsKey=detailsKey;
  $('allocation-method').textContent=`Phân bổ ${method}${method==='Need-based'?'*':''}`;
  $('allocation-total').textContent=`Σ quota = ${p.quota} = Cₜ · ${p.scheduled} lượt CTOT cả kỳ · ${p.backlog} tồn cuối kỳ`;
  $('current-counts').innerHTML=`<div><strong>${completed}</strong><span data-live-count-time>CTOT LŨY KẾ ĐẾN ${esc(clock(simTime))}</span></div><div><strong>${waiting}</strong><span>CHUYẾN ĐANG CHỜ SLOT</span></div>`;
  countTimeLabel=$('current-counts').querySelector('[data-live-count-time]');
  $('corridor-panels').innerHTML=p.corridors.map((c,i)=>{
    const {served,queue}=corridorCounts.get(c.id);
    return `<div class="corridor-panel"><div class="corridor-title"><b style="border-color:${colors[i]}">${esc(c.id)}</b><span>Kₙ <b>${current.corridors[i].normal}</b> · Dᵢ,ₜ <b>${c.demand}</b> mới</span></div><div class="corridor-data"><div><small>QUOTA</small><b>${c.quota}</b></div><div><small>CTOT CẢ KỲ</small>${c.scheduled}</div><div><small>TỒN CUỐI KỲ</small>${c.backlog}</div><div><small>MIT ≥</small>${c.mit==null?'Đóng':fmt(c.mit,2)+'′'}</div></div><p class="caption">Slot ${c.slot_span==null?'—':fmt(c.slot_span,2)+'′'} · CTOT đến lúc này ${served}/${c.quota} · đang chờ ${queue}</p></div>`;
  }).join('');
  const postponed=r.flights.filter(f=>f.etot>=t*tau && f.etot<(t+1)*tau && f.period>t);
  $('regulation-explanation').hidden=!postponed.length;
  $('regulation-explanation').textContent=postponed.length?'Sang kỳ sau: '+postponed.slice(0,8).map(f=>f.id).join(', ')+(postponed.length>8?'…':''):'';
  }
  if(countTimeLabel)countTimeLabel.textContent=`CTOT LŨY KẾ ĐẾN ${clock(simTime)}`;
  renderSector(r,p);updateAcademy();
  if(chartPeriod!==t){chartPeriod=t;renderDemandChart(r);}
  else updateChartClock(r);
}
function bindFlights(host){
  host.querySelectorAll('[data-flight]').forEach(g=>{g.addEventListener('click',()=>selectFlight(g.dataset.flight));g.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&g.tagName.toLowerCase()!=='button'){e.preventDefault();selectFlight(g.dataset.flight);}});});
}
function renderSector(r,p){
  const view=radarFrame(current,r,p,simTime,selectedFlight);
  const key=JSON.stringify([generation,method,p.period,selectedFlight,view.planes.map(f=>f.id)]);
  if(key!==radarKey){
    radarKey=key;$('sector').innerHTML=radarMarkup(current,r,p,simTime,selectedFlight,clock);bindFlights($('sector'));
    radarNodes=new Map([...$('sector').querySelectorAll('[data-radar-flight]')].map(node=>[node.dataset.radarFlight,{node,icon:node.querySelector('[data-plane-icon]'),halo:node.querySelector('.plane-halo'),label:node.querySelector('[data-radar-state-text]')}]));
    radarCount=$('sector').querySelector('[data-radar-count]');radarRing=$('sector').querySelector('[data-radar-ring]');
  }
  for(const pose of view.planes){
    const item=radarNodes.get(pose.id);if(!item)continue;
    const changed=item.node.dataset.state!==pose.state;
    item.node.setAttribute('transform',`translate(${pose.x},${pose.y})`);
    item.node.setAttribute('data-state',pose.state);item.node.setAttribute('data-progress',String(pose.progress));item.node.style.opacity=String(pose.opacity);
    if(item.icon){item.icon.setAttribute('transform',`rotate(${pose.angle})`);item.icon.setAttribute('fill',pose.color);}
    if(item.halo)item.halo.setAttribute('stroke',pose.selected?'#e8fcff':pose.color);
    if(changed){
      item.node.setAttribute('aria-label',`${pose.id}: ${stateLabel[pose.state]}, CTOT ${clock(pose.flight.ctot)}`);
      if(item.label)item.label.textContent=stateLabel[pose.state];
    }
  }
  if(radarCount)radarCount.textContent=String(view.completed);
  if(radarRing)radarRing.setAttribute('stroke-dasharray',`${view.circumference*Math.min(1,view.completed/Math.max(1,view.capacity))} ${view.circumference}`);
  const queueStates=r.flights.filter(f=>f.etot<(p.period+1)*current.tau&&f.ctot>=p.period*current.tau).map(f=>[f.id,flightVisualState(f,simTime).state]);
  const qk=JSON.stringify([generation,method,p.period,selectedFlight,queueStates]);
  if(qk!==queueKey){queueKey=qk;$('flight-queue-panel').innerHTML=queueMarkup(current,r,p,simTime,selectedFlight,clock);bindFlights($('flight-queue-panel'));}
}
function selectFlight(id){
  const f=activeResult()?.flights.find(f=>f.id===id);if(!f)return;
  selectedFlight=id;updateAcademy();
  renderFrame();renderDemandChart(activeResult());renderFlights();
  $('flight-detail').hidden=false;
  $('flight-detail').innerHTML=`<strong>${esc(f.id)} · ${esc(f.corridor)} · ${esc(f.type)} · ${esc(method)}${method==='Need-based'?'*':''}</strong><dl class="flight-facts"><div><dt>ETOT</dt><dd>${esc(clock(f.etot))}</dd></div><div><dt>CTOT</dt><dd>${esc(clock(f.ctot))}</dd></div><div><dt>Chậm</dt><dd>${fmt(f.delay,3)} phút</dd></div><div><dt>Cost</dt><dd>${fmt(f.cost,2)}</dd></div></dl><details><summary>Hành khách & slot</summary><p>${f.ordinary} khách thường · ${f.important} khách quan trọng<br>Slot ${f.slot_index+1}/${f.quota} · kỳ ${f.period+1}<br>CTOT chính xác ${esc(f.ctot_exact)} phút từ mốc.</p></details>`;
}
function renderFlights(){
  const r=activeResult();if(!r)return;const query=$('flight-search').value.toLowerCase();
  const rows=r.flights.filter(f=>`${f.id} ${f.corridor}`.toLowerCase().includes(query));
  $('flight-table').innerHTML=`<table><thead><tr><th>Chuyến</th><th>Hành lang / loại</th><th>ETOT</th><th>CTOT</th><th>Kỳ / slot</th><th>Delay (phút)</th><th>Chi phí</th><th>Hành khách thường / quan trọng</th></tr></thead><tbody>${rows.map(f=>`<tr class="select-row ${selectedFlight===f.id?'flight-selected':''}" data-flight="${esc(f.id)}" tabindex="0"><td><b>${esc(f.id)}</b></td><td>${esc(f.corridor)} / ${f.type}</td><td>${esc(clock(f.etot))}</td><td>${esc(clock(f.ctot))}</td><td>${f.period+1} / ${f.slot_index+1}</td><td>${fmt(f.delay,3)}</td><td>${fmt(f.cost,2)}</td><td>${f.ordinary} / ${f.important}</td></tr>`).join('')}</tbody></table><p class="caption">${rows.length}/${r.flights.length} chuyến</p>`;
  $('flight-table').querySelectorAll('[data-flight]').forEach(g=>{g.addEventListener('click',()=>selectFlight(g.dataset.flight));g.addEventListener('keydown',e=>{if(e.key==='Enter')selectFlight(g.dataset.flight);});});
}
$('flight-search').addEventListener('input',renderFlights);
$('play').addEventListener('click',()=>{if(!activeResult()||dirty)return;if(playing)stop();else{if(simTime>=Number($('scrub').max))simTime=0;playing=true;lastFrame=null;$('play').textContent='Ⅱ Tạm dừng';}});
$('next-slot').addEventListener('click',()=>{
  const r=activeResult();if(!r||dirty)return;
  const next=r.flights.filter(f=>f.ctot>simTime).sort((a,b)=>a.ctot-b.ctot||a.id.localeCompare(b.id))[0];
  if(!next){stop();return;}
  stop();simTime=Math.max(simTime,next.etot,next.ctot-6);$('scrub').value=String(simTime);speedRestore=$('speed').value;$('speed').value='60';
  selectFlight(next.id);playing=true;lastFrame=null;$('play').textContent='Ⅱ Tạm dừng';
});
$('reset').addEventListener('click',()=>{stop();simTime=0;$('scrub').value='0';renderFrame();});
$('scrub').addEventListener('input',()=>{stop();simTime=Number($('scrub').value);renderFrame();});
$('speed').addEventListener('change',()=>{speedRestore=null;});
function animate(stamp){
  if(playing && !dirty){if(lastFrame!==null){simTime=advanceMinutes(simTime,stamp-lastFrame,Number($('speed').value),Number($('scrub').max));$('scrub').value=String(simTime);renderFrame();}lastFrame=stamp;if(simTime>=Number($('scrub').max))stop();}
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
function renderDemandChart(r){
  $('demand-chart').innerHTML=demandMarkup(current,r,simTime,clock,{visibleSeries:[...chartSeries],selectedFlight});
  $('demand-chart').querySelectorAll('[data-chart-period]').forEach(b=>{const seek=()=>{stop();simTime=Number(b.dataset.chartPeriod)*current.tau;$('scrub').value=String(simTime);renderFrame();};b.addEventListener('click',seek);if(b.tagName.toLowerCase()!=='button')b.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();seek();}});});
  $('demand-chart').querySelectorAll('[data-chart-series]').forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.chartSeries;if(chartSeries.has(key))chartSeries.delete(key);else chartSeries.add(key);
    renderDemandChart(r);
  }));
}
function updateChartClock(r){
  const cursor=$('demand-chart').querySelector('[data-chart-clock]');
  if(cursor)cursor.setAttribute('transform',`translate(${demandChartProjection(current,r,simTime).clockX},0)`);
}
function renderComparison(){
  const rs=bundle.results.filter(r=>r.status==='ok');
  const fields=[['Cost','cost',2],['TD · phút','td',2],['AF · chuyến','af',0],['AD · phút','ad',2],['L · proxy','load',0],['αCost + βL','objective',2]];
  const higher=fields.filter(([,key])=>rs.find(r=>r.name==='E-MIT')?.metrics[key]>Math.min(...rs.map(r=>r.metrics[key]))).map(([label])=>label.split(' ·')[0]);
  $('comparison').innerHTML=`<div class="table-wrap"><table class="comparison-table"><thead><tr><th>Thấp hơn ↓</th>${rs.map(r=>`<th>${esc(r.name)}${r.name==='Need-based'?'*':''}</th>`).join('')}</tr></thead><tbody>${fields.map(([label,key,decimals])=>{const best=Math.min(...rs.map(r=>r.metrics[key]));return `<tr><td>${label}</td>${rs.map(r=>`<td class="${r.metrics[key]===best?'metric-best':r.name==='E-MIT'?'metric-higher':''}" title="${esc(r.metrics[key])}">${fmt(r.metrics[key],decimals)}</td>`).join('')}</tr>`;}).join('')}</tbody></table></div><p class="comparison-summary ${higher.length?'tradeoff':''}">${rs.some(r=>r.name==='E-MIT')?(higher.length?'E-MIT cao hơn mức thấp nhất ở: '+esc(higher.join(', '))+'.':rs.length>1 && fields.every(([,key])=>rs.every(r=>r.metrics[key]===rs[0].metrics[key]))?'Các phương pháp đồng hạng: bài kiểm chứng cơ bản, không chứng minh E-MIT vượt trội.':'E-MIT thấp nhất hoặc đồng hạng ở cả 6 chỉ tiêu. Không suy rộng sang dữ liệu khác.'):'E-MIT chưa có lịch để so sánh.'}</p><p class="caption"><span class="metric-best">Xanh: thấp nhất / đồng hạng</span> · <span class="metric-higher">Cam: E-MIT cao hơn</span>. Đánh dấu trước làm tròn; rê số để xem giá trị tính.</p><p class="comparison-note">* Need-based dùng C_w × tỷ lệ nhu cầu mới (quy ước bổ sung). Rate/Need cùng làm tròn bảo toàn tổng có chặn; xem trace ở Kiểm chứng.</p>`;
}
function renderOutcome(){
  const rs=bundle.results.filter(r=>r.status==='ok'),emit=rs.find(r=>r.name==='E-MIT'),rate=rs.find(r=>r.name==='Rate-based');
  const tied=rs.length===3 && ['cost','td','af','ad','load','objective'].every(k=>rs.every(r=>r.metrics[k]===rs[0].metrics[k]));
  let message,tradeoff=false;
  if(!emit){const raw=bundle.results.find(r=>r.name==='E-MIT');message=raw?.status==='infeasible_candidates'?'E-MIT: không có ứng viên.':raw?.status==='resource_limit'?'E-MIT: chưa hoàn tất tìm kiếm.':'E-MIT: chưa có lịch hợp lệ.';if(bundle.verification.global.best!=null)message+=' Quota toàn tập vẫn khả thi.';tradeoff=true;}
  else if(tied)message='Ba phương pháp đồng hạng.';
  else if(rate){
    const dc=emit.metrics.cost-rate.metrics.cost,dt=emit.metrics.td-rate.metrics.td,dj=emit.metrics.objective-rate.metrics.objective;
    const delta=(name,value,unit='')=>name+' '+(value<0?'↓ ':value>0?'↑ ':'= ')+fmt(Math.abs(value),2)+unit;
    message=dc===0&&dt===0&&dj>0?`${delta('J',dj)} so với Rate-based.`:`${delta('Cost',dc)} · ${delta('TD',dt,' phút')}${dj>0?' · '+delta('J',dj):''} so với Rate-based.`;
    tradeoff=dt>0||dj>0;
  }else message='Xem đối chứng để so sánh kết quả.';
  $('outcome-summary').className='outcome-summary'+(tradeoff?' tradeoff':'');
  $('outcome-summary').innerHTML=`<p>${esc(message)}</p>`;
}
function renderVerification(){
  const v=bundle.verification,trace=bundle.results[0].trace || [],g=v.global;
  let html=`<article class="card"><p class="eyebrow">BA CÂU HỎI TÁCH BIỆT</p><h2>Khả thi · Đúng phép tính · Đúng lựa chọn</h2><p>${esc(v.independence)}</p><p>${esc(v.numeric_policy)}</p><div class="trace-phases">${trace.map(p=>`<div class="trace-phase"><b>Pha ${p.phase}</b><strong>${p.phase===1?'DP':p.phase===2?'0–1':'s → t'}</strong><p>${esc(p.method)}</p><p>${p.phase===1?'A_w = '+p.allocations.join(' / ')+' · surrogate cost '+fmt(p.surrogate_cost):p.phase===2?p.corridors.map(c=>`${esc(c.corridor)}: ${c.feasible_candidates}/${c.raw_combinations}`).join('<br>'):esc(p.scope)}</p></div>`).join('')}</div></article>`;
  for(const report of v.methods){html+=`<article class="card"><div class="card-head"><h3>${esc(report.name)} · bộ kiểm chứng độc lập</h3>${badge(report.status)}</div><div class="check-list">${report.checks.map(c=>`<div class="check-row"><b>${esc(c.key)}</b>${badge(c.status)}<div><p>${esc(c.detail)}</p>${c.mismatches?.length?`<pre>${esc(JSON.stringify(c.mismatches,null,2))}</pre>`:''}</div></div>`).join('')}</div></article>`;}
  const gapText=g.gap==null?'Không có lịch trong tập ứng viên':g.gap!==0 && Math.abs(g.gap)<0.0001?g.gap.toExponential(6):fmt(g.gap,4);
  html+=`<article class="card"><div class="card-head"><h3>Oracle toàn bộ tập quota khả thi</h3>${g.status==='pass'?'<span class="badge pass">Đã liệt kê toàn tập</span>':badge(g.status)}</div><p class="note">${esc(g.detail)}</p>${g.best!=null?`<p>Objective min: <b>${fmt(g.best,4)}</b> · ${g.matrices} ma trận · Gap E-MIT: <b>${esc(gapText)}</b>${g.gap_exact!=null?' · chính xác '+esc(g.gap_exact):''}</p><pre>${esc(JSON.stringify(g.best_quotas))}</pre>`:''}<p class="caption">Nếu bằng optimum, kết luận chỉ có hiệu lực cho đầu vào này và miền quota nguyên với quy ước RBS đã chốt. Không suy rộng thành bảo đảm của phương pháp ba pha.</p></article>`;
  html+=`<article class="card"><h3>Truy vết có thể kiểm tra</h3>${trace.map(p=>`<details><summary>Pha ${p.phase} · đầu vào, trạng thái và kết quả</summary><pre>${esc(JSON.stringify(p,null,2))}</pre></details>`).join('')}<details><summary>Trace Rate/Need và công thức Need in trong paper</summary><pre>${esc(JSON.stringify(bundle.results.filter(r=>r.name!=='E-MIT').map(r=>({name:r.name,trace:r.trace})),null,2))}</pre></details><p class="caption">SHA-256 đầu vào: ${esc(bundle.run.input_sha256)} · thời gian tính ${bundle.run.elapsed_seconds}s.</p></article>`;
  $('verification-content').className='';$('verification-content').innerHTML=html;
  $('conventions').innerHTML=bundle.conventions.map((c,i)=>`<p><b>${i+1}.</b> ${esc(c)}</p>`).join('');
}
function renderPaper(){
  if(!paper)return;
  const result=bundle?.results[0],s=bundle?.scenario;
  const equivalent=s?.id==='huang' && s?.tau===60 && JSON.stringify(s?.capacities)===JSON.stringify(paper.capacity) && JSON.stringify(s?.corridors?.map(c=>c.normal))===JSON.stringify(paper.normal) && paper.demand.every((row,t)=>row.every((n,i)=>s.flights.filter(f=>f.corridor===s.corridors[i].id && f.etot>=t*60 && f.etot<(t+1)*60).length===n));
  const table=`<div class="table-wrap"><table><thead><tr><th>Chỉ tiêu</th><th>Rate</th><th>Need</th><th>Ba pha</th><th>ILP</th></tr></thead><tbody>${[['Cost','cost'],['AF','af'],['TD (phút)','td'],['AD (phút)','ad']].map(([label,key])=>`<tr><td>${label}</td>${['Rate-based','Need-based','E-MIT','ILP'].map(n=>`<td>${fmt(paper.table5[n][key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  let computed=dirty||!bundle?'<p>Chưa có kết quả cho đầu vào hiện tại.</p>':result?.status!=='ok'?`<p>${esc(result.error)}</p>`:`<div class="table-wrap"><table><thead><tr><th>Chỉ tiêu</th><th>Hiện tại</th><th>Paper ba pha</th><th>Sai khác</th></tr></thead><tbody>${[['Cost','cost'],['AF','af'],['TD (phút)','td'],['AD (phút)','ad']].map(([label,key])=>`<tr><td>${label}</td><td>${fmt(result.metrics[key])}</td><td>${fmt(paper.table5['E-MIT'][key])}</td><td>${fmt(result.metrics[key]-paper.table5['E-MIT'][key])}</td></tr>`).join('')}</tbody></table></div><p class="caption">Các sai khác chỉ mang tính mô tả; chưa phải sai số tái lập vì đầu vào cấp chuyến khác nhau.</p><pre>Quota hiện tại: ${esc(JSON.stringify(result.quotas))}\nQuota tác giả: ${esc(JSON.stringify(paper.table5['E-MIT'].quotas))}</pre>`;
  $('paper-content').innerHTML=`<div class="paper-columns"><div class="paper-column"><p class="eyebrow">PAPER HUANG CÔNG BỐ</p><h3>Bảng 4–5 · trang 10</h3><p>C_n = ${esc(paper.normal.reduce((a,b)=>a+b,0))} chuyến/giờ · K_n = ${esc(paper.normal.join(' / '))}<br>C_w = ${esc(paper.capacity.join(' / '))} · ${esc(paper.capacity.length)} kỳ suy giảm.</p>${table}<p class="caption">Bảng 5 không công bố L. ILP là kết quả tác giả; web chưa chạy Gurobi để tái lập ILP.</p></div><div class="paper-column"><p class="eyebrow">BỘ GIẢI TÍNH TỪ DỮ LIỆU HIỆN TẠI</p><h3>${esc(s?.name || 'Chờ tính')}</h3>${computed}</div></div><p class="note">${equivalent?'Đã khớp số đếm Bảng 4 và cấu trúc năng lực; flight-level vẫn là synthetic.':'Chưa có đầu vào đang chạy khớp toàn bộ số đếm Bảng 4 và năng lực 24/28.'} Không đủ dữ liệu để đánh giá mức tái lập chính xác Cost/AF/TD/AD của tác giả.</p><details open><summary>Số đếm Bảng 4 — đối chiếu nguồn đầu vào</summary><div class="table-wrap"><table><thead><tr><th>Kỳ</th><th>COR1</th><th>COR2</th><th>COR3</th><th>COR4</th><th>Tổng</th></tr></thead><tbody>${paper.demand.map((row,t)=>`<tr><td>${20+t>=24?String(20+t-24).padStart(2,'0'):20+t}:00</td>${row.map(x=>`<td>${x}</td>`).join('')}<td>${row.reduce((a,b)=>a+b)}</td></tr>`).join('')}</tbody></table></div></details><details open><summary>Các sai khác phương pháp đã ghi nhận</summary><p>(7) dùng bất đẳng thức nghiêm ngặt; Algorithm 1 lại dùng ≤, ILP Bảng 5 có quota 16 bằng K_n. Hồ sơ này chọn (7).</p><p>(12) cộng cả bước hồi phục; Bảng 7 ghi L=0 cho special case. Hồ sơ chọn quota hồi phục bằng K_n làm giá trị T+1; đây là diễn giải có căn cứ, không được tác giả định nghĩa tường minh trong (12). [8,8] → 16 có L=64 theo quy ước này.</p><p>Slot (8) là τ/K, khác MIT (5) là max(ceil(τ/(2K)), wake). Hình 4 làm tròn 60/8 thành 7; bản tính dùng 7,5 phút. Bảng có giá trị khác ceiling (ví dụ K=9 ghi 3 thay vì 4); hồ sơ này dùng ceiling đúng (5).</p><p>Need in ở §6.2 là tỷ lệ nhu cầu × K_n hành lang, thường không bảo toàn C_w. Đối chứng ở web dùng C_w × tỷ lệ nhu cầu, ghi nhãn bổ sung và trace giữ phép tính bản in.</p><p>Algorithm 2 có lỗi index[i] ở dòng 11/13 và điểm dừng vòng lặp. Bản code dùng bước 10→01 trong phần văn bản, tái tạo đúng sáu phương án Hình 6. Không mở rộng baffles để làm đẹp kết quả.</p><p>(4) có chỉ số tổng bên hồi phục không nhất quán. Dùng ngữ nghĩa §2.2 và Hình 1: cộng spare của các kỳ sau suy giảm cho đến khi đủ; kiểm tra riêng backlog thực tế từ slot.</p><p>Fctl là toàn bộ chuyến nhập; đuôi dữ liệu nhu cầu 0; α,β là tham số nghiên cứu công khai. Đây là quy ước đã được người dùng chấp thuận.</p></details>`;
}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('export').addEventListener('click',()=>{if(bundle&&!dirty)download(`emit-${current.id || 'custom'}-${bundle.run.input_sha256.slice(0,8)}.json`,{...bundle,presentation:{mode:presentationMode,method,simTime,selectedFlight,animation:'CTOT schematic; six-minute visual window, not sector-entry time'}});});
$('download-input').addEventListener('click',()=>{try{download(`input-${current.id || 'custom'}.json`,JSON.parse($('input-json').value));}catch(e){$('run-status').textContent=e.message;}});
$('import-input').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>1000000)throw new Error('Đầu vào tối đa 1 MB.');loadScenario(JSON.parse(await file.text()));$('scenario-select').selectedIndex=-1;switchTab('scenario');}catch(e){$('run-status').className='status-line error';$('run-status').textContent=e.message;}finally{event.target.value='';}});
initAcademy({
  getState:()=>({current,base:controlBase,bundle,result:activeResult(),dirty,method,simTime,selectedFlight}),clock,
  setMode:name=>{presentationMode=name;},
  setInput:input=>{selectionDraftInvalid=false;current=structuredClone(input);$('input-json').value=JSON.stringify(current,null,2);invalidate();renderInput();void requestCalculation();},
  invalidateDraft:()=>{selectionDraftInvalid=true;current=null;invalidate();renderInput();setRunStatus('invalid','Bộ chọn chưa hợp lệ · hoàn tất số chuyến / năng lực trước khi tính.');},
  resetPreset:()=>{const s=($('scenario-select').selectedIndex>=0?scenarios[Number($('scenario-select').value)]:null)||controlBase;if(s)loadScenario(s);},
  seek:time=>{const r=activeResult();if(!r)return;stop();simTime=Math.max(0,Math.min(time,r.periods.length*current.tau));$('scrub').value=String(simTime);renderFrame();},
});
try{
  const response=await fetch('/api/scenarios');if(!response.ok)throw new Error('Không tải được kịch bản.');const data=await response.json();scenarios=data.scenarios;paper=data.paper;
  $('scenario-select').innerHTML=scenarios.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('');$('scenario-select').disabled=false;$('run').disabled=false;$('scenario-select').value='1';loadScenario(scenarios[1]);
  $('conventions').innerHTML='<p>(7) nghiêm ngặt; (12) gồm hồi phục; Hình 6 giữ baffles phân biệt; Need có quy ước bảo toàn tổng. Toàn bộ Fctl nhập được cấp slot; đuôi nhu cầu 0. Hồ sơ chi tiết xuất sau khi tính.</p>';
}catch(e){$('run-status').className='status-line error';$('run-status').textContent=e instanceof TypeError?'Không tải được kịch bản · kiểm tra server Python (MO_WEB.cmd) rồi nạp lại trang.':e.message;}
function replayResearchBundle(data){
  selectionDraftInvalid=false;controlBase=structuredClone(data.scenario);current=structuredClone(data.scenario);
  $('input-json').value=JSON.stringify(current,null,2);
  $('scenario-select').querySelectorAll('[data-research-case]').forEach(option=>option.remove());
  const selectedCaseOption=new Option(current.name||'Ca Huang đã tính','research-case',true,true);
  selectedCaseOption.disabled=true;selectedCaseOption.dataset.researchCase='true';$('scenario-select').append(selectedCaseOption);
  invalidate();acceptRun(data);switchTab('simulation');
}
initHuang({onLoad:replayResearchBundle});
initReplication({getScenario:()=>current?structuredClone(current):null,onLoad:replayResearchBundle});

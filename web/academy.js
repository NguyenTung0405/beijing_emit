import {flightBuckets,balancedCounts,deriveScenario} from '/controls.js';
import {problemSnapshot} from '/problem.js';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=2)=>Number(x).toLocaleString('vi-VN',{maximumFractionDigits:d});
let api,mode='learn',formBase=null,bundleKey=undefined,selectionKey='',periodKey='',phase=1,probeSequence=0,manualSequence=0,manualResult=null;

export function initAcademy(bridge){
  api=bridge;
  for(const name of ['learn','research'])$('mode-'+name).addEventListener('click',()=>{
    mode=name;document.body.dataset.mode=name;
    api.setMode(name);
    for(const key of ['learn','research']){$('mode-'+key).classList.toggle('active',key===name);$('mode-'+key).setAttribute('aria-pressed',String(key===name));}
    updateAcademy();
  });
  $('flight-count').addEventListener('input',()=>{
    const s=api.getState();if(!s.base)return;const counts=balancedCounts(s.base,Number($('flight-count').value));
    document.querySelectorAll('[data-bucket]').forEach(e=>e.value=counts[e.dataset.bucket]);applySelection();
  });
  $('reset-preset').addEventListener('click',()=>{formBase=null;api.resetPreset();});
  $('jump').addEventListener('change',()=>{
    const s=api.getState(),r=s.result;if(!r)return;
    const target=$('jump').value;
    const t=target==='start'?0:target==='recovery'?s.current.capacities.length*s.current.tau:target==='selected'?r.flights.find(f=>f.id===s.selectedFlight)?.ctot:
      target==='max-backlog'?r.periods.reduce((best,p)=>p.backlog>best.backlog?p:best,r.periods[0]).period*s.current.tau:undefined;
    if(t!=null)api.seek(t);$('jump').value='';
  });
  document.querySelectorAll('[data-phase]').forEach(b=>b.addEventListener('click',()=>{phase=Number(b.dataset.phase);showPhase();}));
  $('compare-metric').addEventListener('change',renderComparisonVisual);
  $('manual-load').addEventListener('click',renderManualInputs);
  $('manual-run').addEventListener('click',evaluateManual);
  $('manual-export').addEventListener('click',()=>{
    if(!manualResult)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(manualResult,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='quota-thu-cong-'+manualResult.input_sha256.slice(0,8)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  fetch('/api/research-notes').then(r=>r.ok?r.json():Promise.reject(new Error('Không tải được ma trận nguồn.'))).then(data=>{
    $('research-notes').innerHTML=`<div class="table-wrap"><table><thead><tr><th>ID / nguồn</th><th>Paper và hiện thực</th><th>Rà soát / mức chắc chắn</th></tr></thead><tbody>${data.notes.map(n=>`<tr><td><b>${esc(n.id)}</b><br>${esc(n.classification)}</td><td>${esc(n.paper)}<hr>${esc(n.current)}</td><td>${esc(n.review)}<details><summary>Ảnh hưởng / đề nghị trong báo cáo</summary>${esc(n.impact)}<p>${esc(n.proposal)}</p></details></td></tr>`).join('')}</tbody></table></div>`;
  }).catch(e=>$('research-notes').textContent=e instanceof TypeError?'Không tải được ma trận nguồn · kiểm tra server Python (MO_WEB.cmd) rồi nạp lại trang.':e.message);
}

function applySelection(){
  const s=api.getState();if(!s.base)return;
  try{
    const counts=Object.fromEntries([...document.querySelectorAll('[data-bucket]')].map(e=>[e.dataset.bucket,(e.value.trim()===''?null:Number(e.value))]));
    const caps=[...document.querySelectorAll('[data-capacity]')].map(e=>e.value.trim()===''?null:Number(e.value));
    $('selection-error').textContent='';api.setInput(deriveScenario(s.base,counts,caps));
  }catch(e){$('selection-error').textContent=e.message;api.invalidateDraft();}
}

// These controls only edit the public scenario input. Quota, CTOT and metrics
// continue to come from the existing Python run coordinated by the bridge.
function mirrorCapacitySlider(input){
  const slider=document.querySelector(`[data-capacity-slider="${input.dataset.capacity}"]`);
  if(!slider)return;
  const text=input.value.trim(),value=text===''?null:Number(text);
  const valid=Number.isInteger(value)&&value>=Number(slider.getAttribute('min'))&&value<=Number(slider.getAttribute('max'));
  input.setAttribute('aria-invalid',String(!valid));
  if(valid){slider.value=String(value);slider.setAttribute('aria-valuetext',`${value} chuyến mỗi kỳ`);}
}

export function updateAcademy(){
  if(!api)return;const s=api.getState();
  $('flight-count').disabled=!s.base;
  const host=$('academy-preview');
  if($('study-controls').parentElement!==host)host.append($('study-controls'));
  $('study-controls').hidden=mode!=='learn';
  if(s.base && formBase!==s.base){
    formBase=s.base;selectionKey='';
    $('bucket-controls').innerHTML=flightBuckets(s.base).map(b=>`<label>K${b.period+1} · ${esc(b.corridor)} <input type="number" data-bucket="${esc(b.key)}" aria-label="Số chuyến kỳ ${b.period+1} ${esc(b.corridor)}" min="0" max="${b.flights.length}" value="${b.flights.length}"><span>/ ${b.flights.length}</span></label>`).join('');
    const maxCapacity=s.base.corridors.reduce((a,c)=>a+c.normal-1,0);
    $('capacity-controls').innerHTML=s.base.capacities.map((cap,i)=>`<div class="capacity-control"><label for="capacity-${i}">Năng lực K${i+1}</label><input type="range" id="capacity-slider-${i}" data-capacity-slider="${i}" aria-label="Năng lực kỳ ${i+1}, thanh trượt" aria-valuetext="${cap} chuyến mỗi kỳ" min="0" max="${maxCapacity}" step="1" value="${cap}"><input type="number" id="capacity-${i}" data-capacity="${i}" aria-label="Năng lực kỳ ${i+1}" min="0" max="${maxCapacity}" step="1" value="${cap}"></div>`).join('');
    document.querySelectorAll('[data-bucket]').forEach(e=>e.addEventListener('input',applySelection));
    document.querySelectorAll('[data-capacity]').forEach(e=>e.addEventListener('input',()=>{mirrorCapacitySlider(e);applySelection();}));
    document.querySelectorAll('[data-capacity-slider]').forEach(e=>e.addEventListener('input',()=>{
      const input=document.querySelector(`[data-capacity="${e.dataset.capacitySlider}"]`);
      input.value=e.value;mirrorCapacitySlider(input);applySelection();
    }));
    $('flight-count').max=String(s.base.flights.length);
  }
  if(problemSnapshot(s.current) && s.base){
    const ids=new Set(s.current.flights?.map(f=>f.id)||[]);
    $('flight-count').value=String(s.current.flights?.length||0);$('flight-count-label').textContent=`${s.current.flights?.length||0} / ${s.base.flights.length}`;
    const kept=s.base.flights.filter(f=>ids.has(f.id)).map(f=>f.id),removed=s.base.flights.filter(f=>!ids.has(f.id)).map(f=>f.id);
    const k=JSON.stringify([kept,removed,s.current.capacities]);
    if(k!==selectionKey){
      selectionKey=k;
      for(const b of flightBuckets(s.base)){const input=[...document.querySelectorAll('[data-bucket]')].find(e=>e.dataset.bucket===b.key);if(input)input.value=b.flights.filter(f=>ids.has(f.id)).length;}
      document.querySelectorAll('[data-capacity]').forEach((e,i)=>{e.value=s.current.capacities?.[i]??'';mirrorCapacitySlider(e);});
      $('selection-provenance').textContent=`Giữ (${kept.length}): ${kept.join(', ')||'không có'}. Loại (${removed.length}): ${removed.join(', ')||'không có'}. Nguồn preset ${s.base.id}; từng ETOT/type/pax giữ nguyên khi dùng bộ chọn. JSON tùy biến có thể chứa chuyến ngoài preset; bộ chọn luôn tạo lại từ preset nền.`;
    }
  }
  const key=s.bundle&&!s.dirty?s.bundle.run.input_sha256:null;
  if(s.bundle!==bundleKey){bundleKey=s.bundle;periodKey='';renderAlgorithm();renderComparisonVisual();renderManualInputs();}
  if(!key){
    periodKey='';
    probeSequence++;$('compare-visual').textContent='Cần tính lại đầu vào hiện tại.';$('load-post').textContent='';$('comparison').innerHTML='<p>Cần tính lại để so sánh; kết quả cũ đã mất hiệu lực.</p>';
    $('selected-timeline').textContent='';$('selected-label').textContent='Chưa có lịch CTOT';$('period-inspector').textContent='Cần tính lại để đọc sổ kỳ.';
    if(!problemSnapshot(s.current)){$('flight-count-label').textContent='Đầu vào chưa hợp lệ';$('selection-provenance').textContent='Đầu vào chưa hợp lệ; không trình bày danh sách cũ như đầu vào hiện tại.';}
    return;
  }
  const period=Math.min(s.result?.periods.length-1,Math.floor(s.simTime/s.current.tau));
  const pk=`${key}|${s.method}|${period}|${s.selectedFlight}`;
  if(pk!==periodKey){periodKey=pk;renderPeriodInspector();renderSelected();}
}

const phaseEquations={
  1:`<span>Dynamic Programming · (13) · phân bổ tổng tài nguyên</span><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><msubsup><mi>V</mi><mi>i</mi><mi>j</mi></msubsup><mo>=</mo><munder><mi>min</mi><mi>m</mi></munder><mo>{</mo><msubsup><mi>V</mi><mrow><mi>i</mi><mo>−</mo><mn>1</mn></mrow><mi>m</mi></msubsup><mo>+</mo><msubsup><mi>v</mi><mi>i</mi><mrow><mi>j</mi><mo>−</mo><mi>m</mi></mrow></msubsup><mo>}</mo></mrow></math><span>Miền m và bound lấy từ trace hiện hành; xem quy ước (7) nghiêm ngặt ở dưới.</span>`,
  2:`<span>Ràng buộc quota · (7) · áp dụng mỗi kỳ suy giảm</span><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><mn>0</mn><mo>≤</mo><msubsup><mi>K</mi><mi>w</mi><mrow><mi>i</mi><mo>,</mo><mi>j</mi></mrow></msubsup><mo>&lt;</mo><msubsup><mi>K</mi><mi>n</mi><mi>i</mi></msubsup><mo>,</mo><mspace width="1em"/><munder><mo>∑</mo><mi>i</mi></munder><msubsup><mi>K</mi><mi>w</mi><mrow><mi>i</mi><mo>,</mo><mi>j</mi></mrow></msubsup><mo>=</mo><msubsup><mi>C</mi><mi>w</mi><mi>j</mi></msubsup></mrow></math>`,
  3:`<span>Mục tiêu có trọng số · (6) · trùng trọng số (14) khi α = β = 1</span><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><mi>w</mi><mo>=</mo><mi>α</mi><mo>·</mo><mi>Cost</mi><mo>+</mo><mi>β</mi><mo>·</mo><mi>L</mi></mrow></math><span>J là tổng trọng số của các ứng viên được chọn; tối ưu trong tập sinh ra bởi pha 1 và 2.</span>`
};
function showPhase(){
  $('phase-formula').innerHTML=phaseEquations[phase];
  document.querySelectorAll('[data-phase]').forEach(b=>{b.classList.toggle('active',Number(b.dataset.phase)===phase);b.setAttribute('aria-pressed',String(Number(b.dataset.phase)===phase));});
  for(let i=1;i<=3;i++)$('phase'+i+'-content').hidden=i!==phase;
}

function renderAlgorithm(){
  const s=api.getState(),b=s.bundle;
  if(!b||s.dirty){$('algorithm-context').textContent='Đầu vào chưa tính hoặc đã thay đổi. Không dùng trace cũ.';for(let i=1;i<=3;i++)$('phase'+i+'-content').innerHTML='<p class="empty">Tính một kịch bản để học ba pha trên dữ liệu thật.</p>';return;}
  const e=b.results[0],p1=e.trace?.find(p=>p.phase===1),p2=e.trace?.find(p=>p.phase===2),p3=e.trace?.find(p=>p.phase===3);
  $('algorithm-context').textContent=`${s.current.name} · SHA ${b.run.input_sha256.slice(0,12)} · ${e.status==='ok'?'Có lịch ba pha':'Không có lịch E-MIT: '+e.error}`;
  if(p1){
    $('phase1-content').innerHTML=`<article class="card"><div class="card-head"><h3>1 · DP phân bổ tài nguyên cả khối</h3><span class="source-chip">§4.1 · (13) · Algorithm1</span></div><p>SC = ΣC_w = <b>${p1.SC}</b>; A_w = <b>${esc(p1.allocations.join(' / '))}</b>; surrogate = <b>${fmt(p1.surrogate_cost)}</b> (${esc(p1.surrogate_cost_exact)}).</p><p class="note">Slot pooled = Tτ/A. Surrogate chỉ xét Cost, chưa xét L và không phải Cost cuối. Bound hiện tại T(K_n−1) ưu tiên (7), khác bound T K_n in trong Algorithm1.</p><h4>Bấm một ô vᵢʲ để kiểm tra từng chuyến</h4><div class="table-wrap value-table"><table><thead><tr><th>Hành lang / j</th>${Array.from({length:Math.max(...p1.value_tables.map(x=>x.values.length))},(_,j)=>`<th>${j}</th>`).join('')}</tr></thead><tbody>${p1.value_tables.map((row,i)=>`<tr><th>${esc(row.corridor)}</th>${row.values.map((v,j)=>`<td><button class="value-cell ${p1.allocations[i]===j?'chosen':''}" data-v-corridor="${esc(row.corridor)}" data-resource="${j}" title="v(${j})=${v}">${fmt(v)}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div><div id="value-probe" aria-live="polite">Chọn ô v để xem lưới slot và chi phí pooled.</div><details><summary>Bảng V của DP và backtrack thật</summary><div class="table-wrap"><table><thead><tr><th>Prefix i / j</th>${Array.from({length:p1.SC+1},(_,j)=>`<th>${j}</th>`).join('')}</tr></thead><tbody>${p1.dp.map((row,i)=>`<tr><th>${i}</th>${Array.from({length:p1.SC+1},(_,j)=>`<td class="${p1.backtrack.some(x=>x.corridor===s.current.corridors[i-1]?.id&&x.j===j)?'chosen':''}">${row[j]==null?'∞':fmt(row[j])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p>${p1.backtrack.map(x=>`${esc(x.corridor)}: V(j=${x.j}) ← V(m=${x.m}) + v(${x.allocated})`).join(' → ')}</p></details></article>`;
    document.querySelectorAll('[data-v-corridor]').forEach(el=>el.addEventListener('click',()=>probeValue(el.dataset.vCorridor,Number(el.dataset.resource))));
  }else $('phase1-content').textContent=e.error||'Không có trace pha1.';
  $('phase2-content').innerHTML=`<article class="card"><div class="card-head"><h3>2 · Dời baffles 10 → 01</h3><span class="source-chip">§4.2 · Hình6</span></div><p class="note">Giữ tập baffles phân biệt như baseline. Với ≥3 kỳ, tập này không bao phủ mọi weak composition. Không mở miền để làm đẹp kết quả.</p>${b.teaching.baffles.map((c,i)=>`<section class="baffle-card"><h4>${esc(c.corridor)} · A_w=${c.A_w} · ${c.raw_combinations??'—'} tổ hợp trước lọc</h4><label>Bước <input type="range" data-baffle="${i}" aria-label="Bước baffles ${esc(c.corridor)}" min="0" max="${Math.max(0,c.steps.length-1)}" step="1" value="0"></label><div id="baffle-display-${i}"></div><details><summary>Ứng viên sau lọc: ${p2?.corridors[i]?.feasible_candidates??'—'}</summary>${candidateTable(p2?.corridors[i]?.candidates||[])}</details>${c.truncated?'<p>Chỉ hiển thị tối đa128 bước; không thay tập solver.</p>':''}</section>`).join('')}</article>`;
  b.teaching.baffles.forEach((c,i)=>{showBaffle(i,0);document.querySelector(`[data-baffle="${i}"]`).addEventListener('input',event=>showBaffle(i,Number(event.target.value)));});
  renderGraph(p2,p3,b);
  showPhase();
}

function candidateTable(nodes){return `<div class="table-wrap"><table><thead><tr><th>Index</th><th>Quota</th><th>Cost</th><th>L</th><th>αCost+βL</th></tr></thead><tbody>${nodes.map(n=>`<tr><td>${n.index}</td><td>${esc(n.quota.join(' / '))}</td><td title="${esc(n.cost_exact)}">${fmt(n.cost)}</td><td>${n.load}</td><td>${fmt(n.weight)}</td></tr>`).join('')}</tbody></table></div>`;}
function showBaffle(i,j){const c=api.getState().bundle?.teaching.baffles[i],v=c?.steps[j],el=$('baffle-display-'+i);if(!el)return;if(!v){el.textContent='Tập baffles rỗng; không sinh lịch thay thế.';return;}el.innerHTML=`<div class="bit-sequence">${v.bits.length?v.bits.map(bit=>`<span class="bit bit-${bit}">${bit}</span>`).join(''):'Một kỳ: dùng trực tiếp [A_w]'}</div><p>Bước ${j+1}/${c.steps.length}: quota <b>[${esc(v.quota.join(', '))}]</b> · <span class="${v.accepted?'metric-best':'metric-higher'}">${esc(v.reason)}</span></p>`;}

async function probeValue(corridor,resource){
  const s=api.getState(),original=s.bundle,serial=++probeSequence;$('value-probe').textContent='Đang tính lại pooled RBS tại backend…';
  try{
    const response=await fetch('/api/value-probe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario:s.current,input_sha256:original.run.input_sha256,corridor,resource})});
    const v=await response.json();if(!response.ok)throw new Error(v.error||'Không tính được ô v.');
    if(api.getState().bundle!==original||api.getState().dirty||serial!==probeSequence)return;
    $('value-probe').innerHTML=`<h4>${esc(v.corridor)} · v(${v.resource}) = ${fmt(v.cost)} · chính xác ${esc(v.cost_exact)}</h4><p class="caption">${esc(v.note)} Slot pooled ${esc(v.pooled_slot_exact??'không có slot trong suy giảm')} phút. ${esc(v.paper)} · SHA ${esc(v.input_sha256.slice(0,12))}</p><div class="table-wrap probe-table"><table><thead><tr><th>Chuyến</th><th>ETOT</th><th>CTOT pooled</th><th>Delay phút</th><th>Hệ số/giờ: tàu bay + thường + quan trọng</th><th>Cost = delay × hệ số /60</th></tr></thead><tbody>${v.flights.map(f=>`<tr><td>${esc(f.id)}</td><td>${api.clock(f.etot)}</td><td>${api.clock(f.ctot)}<small> ${esc(f.ctot_exact)}′</small></td><td>${fmt(f.delay,4)}</td><td>${f.aircraft_rate} + ${f.ordinary_rate} + ${f.important_rate} = ${f.unit_rate}</td><td title="${esc(f.cost_exact)}">${fmt(f.cost,4)}</td></tr>`).join('')}</tbody></table></div>`;
  }catch(e){if(api.getState().bundle===original&&serial===probeSequence)$('value-probe').textContent=e.message;}
}

export function phase3State(result,p3){
  if(p3?.chosen_path?.length)return {kind:'chosen',message:'',hasPath:true};
  if(result?.status==='resource_limit')return {kind:'unfinished',message:'Chưa hoàn tất tìm kiếm E-MIT do giới hạn tài nguyên. Chưa thể kết luận có hay không có đường khả thi.',hasPath:false};
  if(result?.status==='infeasible_candidates')return {kind:'infeasible',message:'Không có đường E-MIT trong tập ứng viên đã sinh; không đồng nghĩa toàn bài toán không có lịch khả thi.',hasPath:false};
  return {kind:'unknown',message:'Chưa có đường E-MIT được xác nhận cho đầu vào này.',hasPath:false};
}

function renderGraph(p2,p3,b,inspection=null){
  const el=$('phase3-content');
  const result=b.results.find(r=>r.name==='E-MIT'),state=phase3State(result,p3);
  if(!p2){el.textContent=result?.status==='resource_limit'?'Chưa hoàn tất sinh tập ứng viên. '+(result.error||''):'Chưa có ứng viên pha2.';return;}
  const chosen=p3?.chosen_path.map(x=>x.candidate_index)||[],selected=inspection?.indices||chosen,highlight=inspection&&!inspection.chosen?'#f4ba68':'#43d6bb',small=b.teaching.path_count<=512&&p2.corridors.every(c=>c.candidates.length<=12);
  const layers=p2.corridors.map((c,i)=>({id:c.corridor,nodes:small?c.candidates:(selected[i]!=null?[c.candidates[selected[i]]]:[])}));
  const width=1000,height=Math.max(280,70+Math.max(1,...layers.map(l=>l.nodes.length))*78),points=[];
  let svg=`<svg viewBox="0 0 ${width} ${height}" class="dag-svg" role="img" aria-label="${state.hasPath?'Đồ thị ứng viên từ backend; đường solver chọn màu xanh':'Đồ thị ứng viên; chưa có đường E-MIT được chọn'}">`;
  layers.forEach((l,i)=>{const x=100+(i+1)*800/(layers.length+1);points[i]=l.nodes.map((n,j)=>({x,y:60+j*(height-100)/Math.max(1,l.nodes.length-1),n}));});
  const start={x:40,y:height/2},end={x:960,y:height/2};
  const edge=(a,z,chosen)=>`<line x1="${a.x}" y1="${a.y}" x2="${z.x}" y2="${z.y}" stroke="${chosen?highlight:'#355064'}" stroke-width="${chosen?3:1}"/>`;
  if(points[0])for(const p of points[0])svg+=edge(start,p,p.n.index===selected[0]);
  for(let i=1;i<points.length;i++)for(const a of points[i-1])for(const z of points[i])svg+=edge(a,z,a.n.index===selected[i-1]&&z.n.index===selected[i]);
  if(points.length)for(const p of points.at(-1))svg+=edge(p,end,p.n.index===selected.at(-1));
  for(const [i,list] of points.entries())for(const p of list){svg+=`<g><rect x="${p.x-65}" y="${p.y-25}" width="130" height="51" rx="8" fill="#112e42" stroke="${p.n.index===selected[i]?highlight:'#507187'}"/><text x="${p.x}" y="${p.y-5}" text-anchor="middle">${esc(layers[i].id)} #${p.n.index} [${p.n.quota.join('/')}]</text><text x="${p.x}" y="${p.y+13}" text-anchor="middle">w=${fmt(p.n.weight)}</text><title>Cost ${p.n.cost}; L ${p.n.load}; quota ${p.n.quota.join('/')}</title></g>`;}
  svg+=`<text x="28" y="${start.y-12}">s</text><text x="964" y="${end.y-12}">t</text></svg>`;
  const graphNote=state.hasPath?b.teaching.graph_note:'Đồ thị dựa trên tập ứng viên từ backend; chưa có đường E-MIT được chọn.';
  const viewNote=small?'Hiển thị ứng viên nhỏ.':state.hasPath?'Quy mô lớn: chỉ vẽ đường đã chọn, không dựng DAG giả.':'Quy mô lớn: chưa có đường đã chọn để vẽ; xem tập ứng viên trong hồ sơ.';
  const caption=inspection?'Đang xem đường ['+inspection.indices.join(' → ')+']; '+(inspection.feasible?'thỏa năng lực':'không thỏa năng lực')+'; J='+fmt(inspection.objective)+'. Màu cam chỉ phương án đang xem, không đổi nghiệm solver.':state.hasPath?'Màu xanh: đường solver đã chọn. Bấm bảng đường để kiểm tra phương án khác.':'Chưa có đường E-MIT được chọn; không suy luận tính bất khả thi từ việc đồ thị chưa có đường.';
  el.innerHTML=`<article class="card"><div class="card-head"><h3>3 · Chọn đường thỏa năng lực từng kỳ</h3><span class="source-chip">§4.3 · Hình7 · (14)</span></div><p class="note">${esc(graphNote)} ${esc(viewNote)}</p>${state.hasPath?`<p>J = <b>${fmt(p3.objective)}</b> · visited ${p3.stats.visited} · capacity prunes ${p3.stats.capacity_prunes} · bound prunes ${p3.stats.bound_prunes}. ${esc(p3.scope)}</p>`:`<p class="error">${esc(state.message)}</p>`}${svg}<p class="caption">${esc(caption)}</p><h4>Kiểm tra tổng quota của từng đường (${b.teaching.path_count} tổ hợp)</h4>${b.teaching.paths.length?`<div class="table-wrap"><table><thead><tr><th>Chỉ số node</th><th>Σ quota từng kỳ</th><th>Ràng buộc</th><th>J</th><th>Solver chọn</th></tr></thead><tbody>${b.teaching.paths.map((p,pathIndex)=>`<tr class="${p.chosen?'chosen':''}"><td><button data-path-index="${pathIndex}" title="Xem đường ứng viên, không đổi solver">${p.indices.join(' → ')}</button></td><td>${p.quota_sums.join(' / ')}</td><td>${p.feasible?'= Cw':'≠ Cw; loại'}</td><td>${fmt(p.objective)}</td><td>${p.chosen?'Được chọn':'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p>Không liệt kê đường: tập rỗng hoặc vượt giới hạn hiển thị512; xem trace đầy đủ trong Kiểm chứng.</p>'}<p class="caption">Các nhánh nối biểu diễn lựa chọn ứng viên; tính khả thi được kiểm trên tổng quota cả đường. Không bảo đảm tối ưu toàn cục ngoài tập pha1/2.</p></article>`;
  el.querySelectorAll('[data-path-index]').forEach(button=>button.addEventListener('click',()=>renderGraph(p2,p3,b,b.teaching.paths[Number(button.dataset.pathIndex)])));
}

function renderComparisonVisual(){
  if(!api)return;const s=api.getState(),b=s.bundle;if(!b||s.dirty)return;
  const metric=$('compare-metric').value,rows=b.teaching.comparison[metric]||[],max=Math.max(1,...rows.map(r=>r.value));
  $('compare-visual').innerHTML=`<h3>${esc($('compare-metric').selectedOptions[0].textContent)} · số liệu backend</h3>${rows.map(r=>`<div class="metric-bar"><b>${esc(r.method)}${r.method==='Need-based'?'*':''}</b><div><i style="width:${Math.max(0,r.value/max*100)}%"></i></div><strong>${fmt(r.value)}</strong><span>Δ so Rate ${r.difference_from_rate==null?'—':fmt(r.difference_from_rate)} · ${r.percent_from_rate==null?'% không xác định (Rate=0)':fmt(r.percent_from_rate)+'%'}</span></div>`).join('')}<p class="caption">Tất cả phương pháp cùng đầu vào SHA ${esc(b.run.input_sha256.slice(0,12))}. Số chênh và tỷ lệ do backend trả về; không có tỷ lệ thắng cố định.</p>`;
  $('load-post').innerHTML=`<details><summary>Hậu kiểm L và hồi phục trên quota đã cố định</summary><p class="note">${esc(b.teaching.load_note)}</p><table><thead><tr><th>Phương pháp</th><th>L kể phục hồi</th><th>L chỉ suy giảm</th><th>Bước phục hồi</th><th>Trec số đếm / lịch từng hành lang</th></tr></thead><tbody>${b.teaching.load_post_evaluation.map(r=>`<tr><td>${esc(r.method)}</td><td>${r.with_recovery}</td><td>${r.imbalance_only}</td><td>${r.recovery_term}</td><td>${r.recovery_count.join('/')} · ${r.recovery_schedule.join('/')}</td></tr>`).join('')}</tbody></table><p>Oracle: ${esc(b.verification.global.detail)}${b.verification.global.best!=null?' J min '+fmt(b.verification.global.best)+' · gap E-MIT '+fmt(b.verification.global.gap):''}. Đây là oracle miền nhỏ của chương trình, không phải ILP Gurobi tác giả.</p></details>`;
}

function renderPeriodInspector(){
  const s=api.getState(),r=s.result;if(!r)return;
  const t=Math.min(r.periods.length-1,Math.floor(s.simTime/s.current.tau)),p=s.bundle.teaching.period_ledgers[s.method][t];
  $('period-inspector').innerHTML=`<b>K${t+1} · [${api.clock(t*s.current.tau)}, ${api.clock((t+1)*s.current.tau)})</b> · Cn ${s.current.normal_capacity} · Ct ${p.capacity} · mới ${p.demand} · tồn đầu ${p.backlog_in} · tổng cần xếp ${p.available_demand} · CTOT ${p.scheduled} · tồn cuối ${p.backlog}<br><span class="caption">Số liệu lấy sổ kỳ backend, không thay bằng min(nhu cầu+nợ,Ct). Quota: ${p.corridors.map(c=>esc(c.id)+'='+c.quota).join(' · ')}.</span>`;
}

function clearManual(message){
  manualSequence++;manualResult=null;$('manual-output').textContent='';$('manual-export').disabled=true;$('manual-status').textContent=message;
}
function renderManualInputs(){
  if(!api)return;const s=api.getState(),r=s.result;
  clearManual('Quota thủ công chưa được đánh giá trên đầu vào hiện tại.');
  $('manual-run').disabled=!r||s.dirty;$('manual-load').disabled=!r||s.dirty;
  if(!r||s.dirty){$('manual-inputs').textContent='Tính lại đầu vào trước khi thử quota.';return;}
  $('manual-inputs').innerHTML=`<div class="table-wrap"><table><thead><tr><th>Hành lang</th>${s.current.capacities.map((c,t)=>`<th>K${t+1} · Cw=${c}</th>`).join('')}</tr></thead><tbody>${s.current.corridors.map((c,i)=>`<tr><th>${esc(c.id)} · K_n=${c.normal}</th>${r.quotas[i].map((q,t)=>`<td><input type="number" data-manual-corridor="${i}" data-manual-period="${t}" aria-label="Quota thủ công ${esc(c.id)} kỳ ${t+1}" min="0" max="${c.normal-1}" value="${q}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  document.querySelectorAll('[data-manual-corridor]').forEach(e=>e.addEventListener('input',()=>{
    clearManual('Quota sandbox đã đổi: kết quả sandbox cũ mất hiệu lực. Bấm Đánh giá để tính lại. Kết quả E-MIT tham chiếu không bị đổi bởi quota thử.');
    $('manual-run').disabled=false;
  }));
}
async function evaluateManual(){
  const s=api.getState(),original=s.bundle;if(!original||s.dirty)return;
  clearManual('Đang đánh giá RBS và kiểm chứng quota thủ công…');
  const serial=manualSequence,quotas=s.current.corridors.map((c,i)=>s.current.capacities.map((_,t)=>{
    const input=[...document.querySelectorAll('[data-manual-corridor]')].find(e=>Number(e.dataset.manualCorridor)===i&&Number(e.dataset.manualPeriod)===t);
    return input?.value.trim()===''?null:Number(input?.value);
  }));
  $('manual-run').disabled=true;
  try{
    const response=await fetch('/api/evaluate-quota',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario:s.current,input_sha256:original.run.input_sha256,quotas})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||'Không đánh giá được quota.');
    if(api.getState().bundle!==original||api.getState().dirty||serial!==manualSequence)return;
    manualResult={...data,scenario:s.current,quotas,presentation:{mode,kind:'user_quota_evaluation'}};
    const r=data.result,m=r.metrics;
    $('manual-status').textContent=`${data.scope} Kiểm chứng: ${data.verification.status}. SHA đầu vào ${data.input_sha256.slice(0,12)}, quota ${data.quota_sha256.slice(0,12)}.`;
    $('manual-output').innerHTML=`<p>Cost <b>${fmt(m.cost)}</b> · TD ${fmt(m.td)} · AF ${m.af} · AD ${fmt(m.ad)} · L ${m.load} · J <b>${fmt(m.objective)}</b> · Trec ${m.t_rec}</p><details><summary>Lịch CTOT thủ công và kiểm chứng</summary><div class="table-wrap probe-table"><table><thead><tr><th>Chuyến</th><th>ETOT</th><th>CTOT</th><th>Delay</th><th>Cost</th></tr></thead><tbody>${r.flights.map(f=>`<tr><td>${esc(f.id)}</td><td>${api.clock(f.etot)}</td><td>${api.clock(f.ctot)}</td><td>${fmt(f.delay)}</td><td title="${esc(f.cost_exact)}">${fmt(f.cost)}</td></tr>`).join('')}</tbody></table></div><pre>${esc(JSON.stringify(data.verification,null,2))}</pre></details>`;
    $('manual-export').disabled=false;
  }catch(e){if(api.getState().bundle===original&&serial===manualSequence)$('manual-status').textContent=e.message;}
  finally{if(api.getState().bundle===original&&serial===manualSequence)$('manual-run').disabled=false;}
}

function renderSelected(){
  const s=api.getState(),f=s.result?.flights.find(f=>f.id===s.selectedFlight);
  $('selected-label').textContent=f?f.id+' · CTOT '+api.clock(f.ctot):'Chọn chuyến';
  if(!f){$('selected-timeline').innerHTML='';return;}
  const end=Math.max(f.ctot,f.etot,1),x=t=>25+t/end*430;
  $('selected-timeline').innerHTML=`<svg viewBox="0 0 480 90" class="rbs-timeline" role="img" aria-label="Timeline ETOT đến CTOT của ${esc(f.id)}"><line x1="25" y1="42" x2="455" y2="42" stroke="#405f71"/><line x1="${x(f.etot)}" y1="42" x2="${x(f.ctot)}" y2="42" stroke="#f4ba68" stroke-width="5"/><circle cx="${x(f.etot)}" cy="42" r="5" fill="#f4ba68"/><circle cx="${x(f.ctot)}" cy="42" r="6" fill="#43d6bb"/><text x="25" y="17">${esc(f.id)} · ETOT ${api.clock(f.etot)}</text><text x="455" y="75" text-anchor="end">CTOT ${api.clock(f.ctot)} · slot${f.slot_index+1}/K${f.period+1}</text></svg>`;
  document.querySelectorAll('[data-flight]').forEach(e=>e.classList.toggle('flight-selected',e.dataset.flight===f.id));
}

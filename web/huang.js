/* Huang experiment viewer. Every numerical point comes from a Python job. */
const METHODS=['E-MIT','Rate-based','Need-based'];
const COLORS={'E-MIT':'#49d6bb','Rate-based':'#65b7eb','Need-based':'#f4ba68'};
const METRICS={cost:['Chi phí chậm','đơn vị chi phí'],td:['Tổng chậm TD','phút'],af:['Chuyến chậm AF','chuyến'],ad:['Chậm trung bình AD','phút / chuyến chậm'],load:['Biến động quota L','proxy'],objective:['Mục tiêu J','αCost + βL']};
const SUITES={main:'Thí nghiệm chính',capacity:'Đổi năng lực · Hình 9',duration:'Đổi thời gian · Hình 10',all:'Toàn bộ thí nghiệm'};
const esc=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=(value,digits=2)=>Number(value).toLocaleString('vi-VN',{maximumFractionDigits:digits});
const label=name=>name==='Need-based'?'Need-based*':name;
const statusText=status=>({ok:'Có lịch',pass:'Đạt',fail:'Không đạt',unknown:'Chưa đủ chứng cứ',resource_limit:'Chạm giới hạn',infeasible_candidates:'Không có ứng viên',running:'Đang tính',queued:'Đang chờ',completed:'Hoàn tất',failed:'Chưa hoàn tất'}[status]||status||'Chưa có kết quả');
const number=value=>typeof value==='number'&&Number.isFinite(value);
const pointValue=(c,name,metric)=>{const m=c.methods?.find(m=>m.name===name);return m?.status==='ok'&&m.verification_status!=='fail'&&number(m.metrics?.[metric])?m.metrics[metric]:null;};
const methodStatus=m=>m?.verification_status==='fail'?'Không đạt kiểm chứng':statusText(m?.status);

export function huangChartProjection(cases,metric='cost'){
  const rows=[...cases].sort((a,b)=>Number(a.x)-Number(b.x)||String(a.id).localeCompare(String(b.id)));
  const values=rows.flatMap(c=>METHODS.map(name=>pointValue(c,name,metric))).filter(number);
  const low=values.length?Math.min(...values):0,high=values.length?Math.max(...values):1;
  const span=Math.max(high-low,Math.abs(high)*.05,1),min=Math.max(0,low-span*.15),max=high+span*.15;
  const left=92,right=950,top=34,bottom=276;
  const xs=rows.map((_,i)=>rows.length===1?(left+right)/2:left+i*(right-left)/(rows.length-1));
  const y=value=>bottom-(value-min)/(max-min)*(bottom-top);
  const series=METHODS.map(name=>({name,color:COLORS[name],points:rows.map((c,i)=>({id:c.id,x:xs[i],y:pointValue(c,name,metric)===null?null:y(pointValue(c,name,metric)),value:pointValue(c,name,metric)}))}));
  return {rows,series,min,max,left,right,top,bottom,ticks:Array.from({length:5},(_,i)=>({value:min+(max-min)*i/4,y:bottom-i*(bottom-top)/4}))};
}

function csvCell(value){const s=String(value??'');return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
export function huangCsv(cases){
  const headers=['suite','case_id','capacities','input_sha256','method','status','verification_status','cost','td','af','ad','load','objective','cost_exact','objective_exact','quotas','elapsed_seconds'];
  const rows=cases.flatMap(c=>(c.methods||[]).map(m=>[c.suite,c.id,JSON.stringify(c.capacities),c.input_sha256,m.name,m.status,m.verification_status,...['cost','td','af','ad','load','objective','cost_exact','objective_exact'].map(key=>m.metrics?.[key]??''),m.quotas?JSON.stringify(m.quotas):'',c.elapsed_seconds]));
  return '\uFEFF'+[headers,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n');
}

function download(filename,content,type='application/json'){
  const body=typeof content==='string'?content:JSON.stringify(content,null,2),url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function chartMarkup(cases,metric,selected,context={}){
  if(!cases.length)return '<div class="huang-chart-empty"><span>↗</span><p>Chạy thí nghiệm để xem đồ thị từ kết quả Python.</p></div>';
  const p=huangChartProjection(cases,metric),info=METRICS[metric],single=p.rows.length===1;
  const digit=metric==='af'||metric==='load'?0:2;
  let elements=p.ticks.map(t=>`<line x1="${p.left}" y1="${t.y}" x2="${p.right}" y2="${t.y}" stroke="#294350"/><text x="${p.left-15}" y="${t.y+4}" text-anchor="end" fill="#9eb6c5" font-size="12">${esc(fmt(t.value,digit))}</text>`).join('');
  if(single){
    const vals=p.series.map(s=>s.points[0].value).filter(number),max=Math.max(1,...vals)*1.13,base=p.bottom;
    elements=Array.from({length:5},(_,i)=>{const yy=p.bottom-i*(p.bottom-p.top)/4;return `<line x1="${p.left}" y1="${yy}" x2="${p.right}" y2="${yy}" stroke="#294350"/><text x="${p.left-15}" y="${yy+4}" text-anchor="end" fill="#9eb6c5" font-size="12">${esc(fmt(max*i/4,digit))}</text>`;}).join('');
    elements+=p.series.map((s,i)=>{const v=s.points[0].value,x=220+i*260;if(v===null)return `<text x="${x}" y="${base-15}" text-anchor="middle" fill="#f4ba68" font-size="12">${esc(methodStatus(p.rows[0].methods?.find(m=>m.name===s.name)))}</text><text x="${x}" y="${base+28}" text-anchor="middle" fill="#a9c0cd" font-size="13">${label(s.name)}</text>`;const h=v/max*(base-p.top);return `<rect x="${x-62}" y="${base-h}" width="124" height="${h}" rx="4" fill="${s.color}" fill-opacity=".78"/><text x="${x}" y="${base-h-9}" text-anchor="middle" fill="${s.color}" font-size="14">${esc(fmt(v,digit))}</text><text x="${x}" y="${base+28}" text-anchor="middle" fill="#c8dbe4" font-size="13">${label(s.name)}</text>`;}).join('');
  }else{
    elements+=p.rows.map((c,i)=>`<g role="button" tabindex="0" data-huang-point="${esc(c.id)}" aria-label="Xem ${esc(c.label)}"><rect x="${p.series[0].points[i].x-20}" y="${p.top}" width="40" height="${p.bottom-p.top}" fill="${selected===c.id?'#49d6bb':'#ffffff'}" fill-opacity="${selected===c.id?'.07':'0'}"/><text x="${p.series[0].points[i].x}" y="${p.bottom+28}" text-anchor="middle" fill="${selected===c.id?'#a7f5df':'#a9c0cd'}" font-size="13">${esc(c.x)}</text></g>`).join('');
    elements+=p.series.map(s=>{let segments=[],path=[];for(const point of s.points){if(point.y===null){if(path.length)segments.push(path);path=[];}else path.push(point);}if(path.length)segments.push(path);return segments.map(segment=>`<path d="${segment.map((point,i)=>(i?'L':'M')+point.x+','+point.y).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.5"/>`).join('')+s.points.filter(point=>point.y!==null).map(point=>`<g role="button" tabindex="0" data-huang-point="${esc(point.id)}" aria-label="${esc(label(s.name))}, ${esc(point.id)}, ${esc(info[0])}: ${esc(fmt(point.value,4))}"><circle cx="${point.x}" cy="${point.y}" r="${point.id===selected?7:5}" fill="${s.color}" stroke="#102430" stroke-width="2"/><circle cx="${point.x}" cy="${point.y}" r="14" fill="transparent"/><title>${esc(label(s.name))}: ${esc(fmt(point.value,6))}</title></g>`).join('');}).join('');
  }
  // Title derives from the case data and catalog; no hardcoded run numbers.
  const caps=p.rows[0].capacities||[];
  const title=p.rows[0].suite==='duration'?(caps.length?`Số kỳ suy giảm · mỗi kỳ ${caps[0]} chuyến`:'Số kỳ suy giảm')
    :p.rows[0].suite==='capacity'?(caps.length?`Năng lực kỳ 2 · kỳ 1 giữ ${caps[0]} chuyến`:'Năng lực kỳ 2')
    :(context.flightCount?`Cùng ${context.flightCount} chuyến${caps.length?' · năng lực '+caps.join(' / '):''}`:caps.length?`Năng lực ${caps.join(' / ')}`:'Thí nghiệm chính');
  return `<div class="huang-legend">${METHODS.map(name=>`<span><i style="background:${COLORS[name]}"></i>${label(name)}</span>`).join('')}<small>${esc(info[1])}</small></div><div class="huang-chart-scroll"><svg class="huang-chart" viewBox="0 0 1000 344" role="img" aria-label="${esc(info[0])} theo ${esc(title)}"><title>${esc(info[0])} · chỉ gồm kết quả tính được</title>${elements}<text x="520" y="337" text-anchor="middle" fill="#9eb6c5" font-size="12">${esc(title)}</text></svg></div><p class="huang-chart-caption">${single?'Cột dùng gốc 0.':'Trục tung tự co giãn · bấm điểm để xem ca.'} Điểm thiếu là phương pháp chưa có kết quả; đường không nối qua điểm thiếu.</p>`;
}

export function initHuang({onLoad}){
  const root=document.getElementById('huang-study');if(!root)return;
  root.innerHTML=`<div class="huang-heading"><div><p class="eyebrow">S06 · BỘ THÍ NGHIỆM HUANG</p><h2>Từ cấu hình gốc đến kết quả có thể kiểm tra</h2></div><span class="huang-source">Cấp chuyến: tổng hợp</span></div><p class="huang-lead" id="huang-lead">Chuyến tổng hợp theo Bảng 4 · chạy độc lập với đầu vào đang chỉnh.</p><div class="huang-toolbar"><label for="huang-suite">Thí nghiệm<select id="huang-suite">${Object.entries(SUITES).map(([key,value])=>`<option value="${key}">${value}</option>`).join('')}</select></label><button id="huang-run" class="huang-primary">Chạy thí nghiệm ↗</button><button id="huang-benchmark">Kiểm tra optimum S06</button></div><div class="huang-progress-row"><progress id="huang-progress" max="1" value="0" aria-label="Tiến độ thí nghiệm"></progress><span id="huang-progress-text" role="status" aria-live="polite">Sẵn sàng · lõi E-MIT giữ nguyên.</span></div><p id="huang-error" class="error" role="alert" hidden></p><div class="huang-results-head"><div class="huang-view"><label for="huang-chart-suite">Nhóm kết quả<select id="huang-chart-suite" disabled><option value="main">Thí nghiệm chính</option></select></label></div><label for="huang-metric">Chỉ tiêu<select id="huang-metric">${Object.entries(METRICS).map(([key,value])=>`<option value="${key}">${value[0]}</option>`).join('')}</select></label><div class="button-row"><button id="huang-export-svg" disabled>↓ SVG</button><button id="huang-export-json" disabled>↓ JSON</button><button id="huang-export-csv" disabled>↓ CSV</button></div></div><div id="huang-chart"></div><div id="huang-case-table" class="table-wrap"></div><div id="huang-case-detail"></div><div id="huang-benchmark-result" hidden></div><details class="huang-method-details"><summary>Nguồn dữ liệu & phạm vi kiểm chứng</summary><p id="huang-catalog-note">Số đếm theo Huang; ETOT, loại tàu bay và hành khách được tạo tổng hợp. Chưa tái lập định lượng Bảng 5.</p><p>Need-based* dùng quy ước bảo toàn tổng năng lực đã chốt. Chứng nhận ba pha chỉ có hiệu lực trong tập ứng viên của phương pháp. Oracle toàn tập dùng cùng mô hình đã chốt; không phải cột ILP của tác giả.</p><p>DP cho trường hợp quota hằng ở §5/§6.5 là thí nghiệm riêng, chưa nằm trong bộ chạy này.</p></details>`;
  const $=id=>document.getElementById(id);
  let study=null,benchmark=null,active=null,token=0,selected=null,group='main',loadingCase=false,catalog=null;
  const storageKey='emit-huang-study-v1';
  function remember(){try{localStorage.setItem(storageKey,JSON.stringify({studyId:study?.id,benchmarkId:benchmark?.id,selected,group,metric:$('huang-metric').value}));}catch{/* Storage is optional; results remain on this page. */}}
  const groups=()=>[...new Set((study?.cases||[]).map(c=>c.suite))];
  const selectedCase=()=>study?.cases?.find(c=>c.id===selected);
  const busy=()=>Boolean(active)||loadingCase;
  function controls(){
    $('huang-run').disabled=busy();$('huang-benchmark').disabled=busy();$('huang-suite').disabled=busy();
    $('huang-export-json').disabled=!(study?.cases?.length||benchmark);$('huang-export-csv').disabled=!study?.cases?.length;
    $('huang-export-svg').disabled=!(study?.cases||[]).some(c=>c.suite===group);
    const c=selectedCase();if($('huang-load-case'))$('huang-load-case').disabled=loadingCase||!c?.methods?.some(m=>m.status==='ok');
    if($('huang-export-case'))$('huang-export-case').disabled=loadingCase||!c;
  }
  function message(error){$('huang-error').hidden=!error;$('huang-error').textContent=error||'';}
  function select(id){selected=id;const c=selectedCase();if(c)group=c.suite;render();}
  function render(){
    const available=groups();
    if(!available.includes(group))group=available[0]||'main';
    const current=selectedCase();if(!current||current.suite!==group)selected=study?.cases?.find(c=>c.suite===group)?.id||null;
    $('huang-chart-suite').innerHTML=(available.length?available:['main']).map(s=>`<option value="${s}" ${s===group?'selected':''}>${esc(SUITES[s]||s)}</option>`).join('');
    $('huang-chart-suite').disabled=available.length<2;
    const cases=(study?.cases||[]).filter(c=>c.suite===group),metric=$('huang-metric').value;
    $('huang-chart').innerHTML=chartMarkup(cases,metric,selected,{flightCount:catalog?.fixture?.flight_count});
    $('huang-case-table').innerHTML=cases.length?`<table class="huang-case-table"><thead><tr><th>Ca · năng lực</th>${METHODS.map(name=>`<th>${esc(label(name))}<small>${esc(METRICS[metric][0])}</small></th>`).join('')}<th>Kiểm chứng ba pha</th></tr></thead><tbody>${cases.map(c=>`<tr class="${selected===c.id?'huang-selected':''}"><th><button data-huang-case="${esc(c.id)}" aria-pressed="${selected===c.id}">${esc(c.label||c.id)}<small>${esc(c.capacities?.join(' / '))} chuyến / kỳ</small></button></th>${METHODS.map(name=>{const m=c.methods?.find(m=>m.name===name),v=pointValue(c,name,metric);return `<td ${v===null?'class="huang-limited"':''} title="${esc(v===null?m?.error||methodStatus(m):v)}">${v===null?esc(methodStatus(m)):esc(fmt(v,metric==='af'||metric==='load'?0:2))}</td>`;}).join('')}<td>${verification(c)}</td></tr>`).join('')}</tbody></table>`:'';
    root.querySelectorAll('[data-huang-case]').forEach(button=>button.addEventListener('click',()=>select(button.dataset.huangCase)));
    root.querySelectorAll('[data-huang-point]').forEach(point=>{const callback=()=>select(point.dataset.huangPoint);point.addEventListener('click',callback);point.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();callback();}});});
    renderDetail();renderBenchmark();controls();if(study||benchmark)remember();
  }
  function verification(c){
    const m=c.methods?.find(m=>m.name==='E-MIT'),status=m?.verification_status||c.verification_status||'unknown';
    return `<span class="huang-verification ${esc(status)}" title="${esc(m?.error||'Tính nhất quán và lựa chọn trong tập ứng viên; xem hồ sơ chi tiết.')}">${esc(statusText(status))}</span>`;
  }
  function renderDetail(){
    const c=selectedCase();if(!c){$('huang-case-detail').innerHTML='';return;}
    const emit=c.methods?.find(m=>m.name==='E-MIT'),oracle=emit?.candidate_oracle||c.candidate_oracle;
    $('huang-case-detail').innerHTML=`<div class="huang-detail-head"><div><p class="eyebrow">CA ĐANG CHỌN</p><h3>${esc(c.label||c.id)}</h3></div><div class="button-row"><button id="huang-load-case" class="huang-primary">Mở mô phỏng ca này ↗</button><button id="huang-export-case">↓ Hồ sơ ca</button></div></div><div class="huang-detail-metrics">${['cost','td','af','ad','load','objective'].map(key=>`<div><span>${esc(METRICS[key][0])}</span><strong>${number(emit?.metrics?.[key])?esc(fmt(emit.metrics[key],key==='af'||key==='load'?0:2)):'—'}</strong></div>`).join('')}</div>${emit?.status!=='ok'?`<p class="huang-limited">E-MIT: ${esc(statusText(emit?.status))}. ${esc(emit?.error||'')}</p>`:''}<details><summary>Quota, đối chứng & hồ sơ kiểm chứng</summary><div class="table-wrap"><table><thead><tr><th>Phương pháp</th><th>Quota theo hành lang × kỳ</th><th>Kiểm chứng</th></tr></thead><tbody>${(c.methods||[]).map(m=>`<tr><td>${esc(label(m.name))}</td><td>${m.quotas?esc(m.quotas.map(q=>'['+q.join(', ')+']').join(' · ')):esc(statusText(m.status))}</td><td>${esc(statusText(m.verification_status))}</td></tr>`).join('')}</tbody></table></div>${oracle?`<p>${esc(oracle.paths??'—')} đường ứng viên · ${esc(oracle.feasible_paths??'—')} đường khả thi.</p>`:''}<p>Oracle toàn tập: ${esc(statusText(c.global?.status))}${c.global?.matrices!=null?' · '+esc(fmt(c.global.matrices,0))+' ma trận':''}. ${esc(c.global?.detail||'')}</p><p class="huang-fingerprint">SHA-256 đầu vào: ${esc(c.input_sha256)}<br>Python: ${esc(c.elapsed_seconds??'—')} giây · dữ liệu cấp chuyến tổng hợp.</p></details>`;
    $('huang-load-case').addEventListener('click',()=>loadCase(false));$('huang-export-case').addEventListener('click',()=>loadCase(true));
  }
  function renderBenchmark(){
    const box=$('huang-benchmark-result');box.hidden=!benchmark;if(!benchmark)return;
    const b=benchmark.benchmark||benchmark.result||benchmark;
    box.innerHTML=`<div class="huang-detail-head"><h3>Oracle toàn tập · S06 gốc</h3><span class="huang-verification ${esc(b.status)}">${esc(b.status==='pass'?'Đã xét toàn tập':statusText(b.status))}</span></div><p>${esc(b.detail||benchmark.error||'Đang chuẩn bị kiểm tra độc lập.')}</p>${number(b.best)?`<div class="huang-oracle-numbers"><span>J nhỏ nhất <strong>${esc(fmt(b.best,4))}</strong></span><span>Gap E-MIT <strong>${number(b.gap)?esc(fmt(b.gap,4)):'—'}</strong></span><span>Ma trận <strong>${esc(fmt(b.matrices||0,0))}</strong></span></div><p>${b.emit_globally_optimal===true?'E-MIT đạt optimum trên đầu vào này.':b.emit_globally_optimal===false?'E-MIT chưa đạt optimum toàn tập trên đầu vào này.':'Chưa có kết luận về optimum của E-MIT.'}</p><details><summary>Quota optimum & giá trị chính xác</summary><pre>${esc(JSON.stringify({best_quotas:b.best_quotas,gap_exact:b.gap_exact,best_exact:b.best_exact},null,2))}</pre></details>`:''}`;
  }
  async function request(url,options){
    let response;try{response=await fetch(url,{cache:'no-store',...options});}catch{throw new Error('Không kết nối được server · mở lại bằng MO_WEB.cmd rồi thử lại.');}
    let data;
    try{data=await response.json();}catch{throw new Error('Không đọc được phản hồi Python. Hãy mở lại bằng MO_WEB.cmd.');}
    if(!response.ok)throw new Error(data.error||'Không thực hiện được yêu cầu.');return data;
  }
  async function start(type){
    if(busy())return;
    const revision=++token;message(null);active={id:null,type};controls();
    $('huang-progress').value=0;$('huang-progress').max=1;$('huang-progress-text').textContent='Đang khởi tạo thí nghiệm tại Python…';
    try{
      const data=await request(type==='benchmark'?'/api/huang/benchmark':'/api/huang/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(type==='benchmark'?{}:{suite:$('huang-suite').value})});
      if(revision!==token)return;active={id:data.id,type};
      if(type==='study'){study=data;selected=null;group=data.suite==='all'?'main':data.suite||$('huang-suite').value;render();}
      else {benchmark=data;renderBenchmark();}
      await poll(data,revision,type);
    }catch(error){if(revision!==token)return;active=null;message(error.message);$('huang-progress-text').textContent='Chưa hoàn tất · có thể chạy lại.';controls();}
  }
  async function poll(initial,revision,type){
    let data=initial;
    while(revision===token){
      const total=Math.max(1,data.total||1),done=data.completed||0;
      $('huang-progress').max=total;$('huang-progress').value=done;
      $('huang-progress-text').textContent=type==='benchmark'?((data.status==='completed'?'Đã kiểm tra':'Đang kiểm tra')+' optimum S06 · tách khỏi kết quả ba pha.'):`${statusText(data.status)} · ${done}/${data.total||0} ca${data.current_case?' · '+(data.current_case.label||data.current_case.id||data.current_case):''}`;
      if(type==='study'){study=data;render();}else{benchmark=data;renderBenchmark();remember();}
      if(data.status==='completed'||data.status==='failed'){
        if(type==='study'&&data.status==='completed'){
          const schedules=data.cases.filter(c=>c.methods?.find(m=>m.name==='E-MIT')?.status==='ok').length;
          const limits=data.cases.filter(c=>c.methods?.find(m=>m.name==='E-MIT')?.status==='resource_limit').length;
          $('huang-progress-text').textContent=`Đã xử lý ${done}/${data.total} ca · ${schedules} có lịch E-MIT${limits?' · '+limits+' chạm giới hạn':''}.`;
        }
        active=null;if(data.status==='failed')message(data.error||'Thí nghiệm dừng trước khi hoàn tất. Các ca đã tính vẫn được giữ.');controls();return;
      }
      await new Promise(resolve=>setTimeout(resolve,750));
      if(revision!==token)return;
      data=await request('/api/huang/jobs/'+encodeURIComponent(data.id));
    }
  }
  async function loadCase(exportOnly){
    const c=selectedCase();if(!c||!study?.id||loadingCase)return;
    loadingCase=true;message(null);controls();const id=c.id,jobId=study.id;
    try{
      const data=await request('/api/huang/jobs/'+encodeURIComponent(jobId)+'/cases/'+encodeURIComponent(id));
      if(exportOnly)download('huang-'+id+'-'+c.input_sha256?.slice(0,8)+'.json',data);
      else if(data.scenario&&data.results&&data.verification&&data.run)onLoad(data);
      else throw new Error('Hồ sơ ca chưa đủ đầu vào, kết quả và kiểm chứng để mở mô phỏng.');
    }catch(error){message(error.message);}finally{loadingCase=false;controls();}
  }
  $('huang-run').addEventListener('click',()=>start('study'));
  $('huang-benchmark').addEventListener('click',()=>start('benchmark'));
  $('huang-metric').addEventListener('change',render);
  $('huang-chart-suite').addEventListener('change',()=>{group=$('huang-chart-suite').value;selected=study?.cases?.find(c=>c.suite===group)?.id;render();});
  $('huang-export-json').addEventListener('click',()=>download('huang-thi-nghiem.json',{catalog,study,benchmark,exported_at:new Date().toISOString(),note:'Kết quả tính từ dữ liệu cấp chuyến tổng hợp; chưa tái lập định lượng Bảng 5.'}));
  $('huang-export-csv').addEventListener('click',()=>download('huang-thi-nghiem.csv',huangCsv(study?.cases||[]),'text/csv;charset=utf-8'));
  $('huang-export-svg').addEventListener('click',()=>{
    const svg=$('huang-chart').querySelector('svg');if(!svg)return;
    const copy=svg.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width','1600');copy.setAttribute('height','688');copy.setAttribute('viewBox','0 -60 1000 430');copy.setAttribute('font-family','Segoe UI, Arial, sans-serif');
    const bg=document.createElementNS('http://www.w3.org/2000/svg','rect');bg.setAttribute('y','-60');bg.setAttribute('width','1000');bg.setAttribute('height','430');bg.setAttribute('fill','#102430');copy.insertBefore(bg,copy.firstChild);
    const text=(x,y,value,size=12,color='#c3dbe6')=>{const t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x',x);t.setAttribute('y',y);t.setAttribute('font-size',size);t.setAttribute('fill',color);t.textContent=value;copy.appendChild(t);};
    text(92,-34,'S06 Huang · '+METRICS[$('huang-metric').value][0],19,'#e4f4f1');
    text(92,-12,'Dữ liệu cấp chuyến tổng hợp · '+METRICS[$('huang-metric').value][1],11);
    METHODS.forEach((name,i)=>text(575+i*120,8,'● '+label(name),12,COLORS[name]));
    text(92,362,'Điểm thiếu: phương pháp chưa có kết quả hợp lệ. Không phải tái lập định lượng số công bố.',10,'#9eb8c8');
    const desc=document.createElementNS('http://www.w3.org/2000/svg','desc');desc.textContent=JSON.stringify({suite:group,metric:$('huang-metric').value,source_kind:'synthetic_table4',job_id:study.id,inputs:study.cases.filter(c=>c.suite===group).map(c=>({id:c.id,input_sha256:c.input_sha256}))});copy.appendChild(desc);
    download('huang-'+group+'-'+$('huang-metric').value+'.svg',new XMLSerializer().serializeToString(copy),'image/svg+xml;charset=utf-8');
  });
  render();
  request('/api/huang/catalog').then(data=>{catalog=data;if(data.note)$('huang-catalog-note').textContent=data.note;if(Number.isFinite(data.fixture?.flight_count))$('huang-lead').textContent=`${data.fixture.flight_count} chuyến theo Bảng 4 · chạy độc lập với đầu vào đang chỉnh.`;}).catch(error=>message(error.message));
  async function restore(){
    let saved;try{saved=JSON.parse(localStorage.getItem(storageKey));}catch{return;}
    if(!saved?.studyId&&!saved?.benchmarkId)return;
    active={id:null,type:'restore'};controls();
    const [s,b]=await Promise.allSettled([saved.studyId?request('/api/huang/jobs/'+encodeURIComponent(saved.studyId)):null,saved.benchmarkId?request('/api/huang/jobs/'+encodeURIComponent(saved.benchmarkId)):null]);
    study=s.status==='fulfilled'?s.value:null;benchmark=b.status==='fulfilled'?b.value:null;
    selected=saved.selected;group=saved.group||'main';if(METRICS[saved.metric])$('huang-metric').value=saved.metric;
    const running=[study,benchmark].find(j=>j&&['queued','running'].includes(j.status));
    active=null;render();
    if(running){const type=running===study?'study':'benchmark';active={id:running.id,type};controls();try{await poll(running,++token,type);}catch(error){active=null;message(error.message);controls();}}
    else if(study){$('huang-progress').max=Math.max(1,study.total||1);$('huang-progress').value=study.completed||0;$('huang-progress-text').textContent=`Đã khôi phục · ${study.completed||0}/${study.total||0} ca.`;}
    else if(!benchmark){try{localStorage.removeItem(storageKey);}catch{/* Optional storage. */}}
  }
  void restore();
}

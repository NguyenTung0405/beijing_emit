/* A Table5 comparison is an observation, never proof of source authenticity. */
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('vi-VN',{maximumFractionDigits:6}):'—';
const GATES=[['input','Đầu vào'],['table4','Cấu hình Bảng 4'],['internal','Kiểm chứng nội bộ'],['source','Nguồn tác giả'],['conventions','Quy ước tác giả']];
const gateNames={pass:'Đạt',fail:'Không đạt',unknown:'Chưa xác minh',blocked:'Còn thiếu'};
const readyNames={blocked_missing_original_data:'Chưa xác nhận tái lập kết quả Huang',blocked_configuration:'Đầu vào chưa khớp thí nghiệm Bảng 5',blocked_internal:'Chưa đủ kiểm chứng để đối chiếu'};

export function inspectReplicationText(text){
  const parsed=JSON.parse(String(text).replace(/^\uFEFF/,''));
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Cần một JSON object chứa kịch bản hoặc hồ sơ đầu vào.');
  const scenario=parsed.scenario&&typeof parsed.scenario==='object'?parsed.scenario:parsed;
  return {parsed,scenario,kind:parsed.provenance?.kind||'unknown',flights:Array.isArray(scenario.flights)?scenario.flights.length:null};
}

export function replicationProjection(report){
  const numeric=report?.numeric||{};
  return {
    status:report?.status||'blocked_missing_original_data',
    verdict:readyNames[report?.status]||'Chưa đủ căn cứ xác nhận tái lập Huang',
    gates:GATES.map(([key,label])=>({key,label,status:report?.gates?.[key]?.status||'unknown',detail:report?.gates?.[key]?.detail||'Chưa có chứng cứ.'})),
    rows:(numeric.rows||[]).map(row=>({...row,computed:row.computed??null,replay:row.replay??null})),
    // Numeric agreement is deliberately not promoted to author replication.
    observation:numeric.status||'not_computed',
  };
}

export function replicationResultMarkup(report){
  const p=replicationProjection(report),numeric=report.numeric||{};
  const gates=p.gates.map(g=>{const status=Object.hasOwn(gateNames,g.status)?g.status:'unknown';return `<div class="replication-gate ${status}"><span>${esc(g.label)}</span><strong>${gateNames[status]}</strong></div>`;}).join('');
  const table=p.rows.length?`<div class="table-wrap"><table class="replication-numbers"><thead><tr><th>Chỉ tiêu</th><th>Huang công bố</th><th>E-MIT tính mới</th><th>Chạy quota công bố<small>Hậu kiểm riêng</small></th><th>So số hiển thị E-MIT</th></tr></thead><tbody>${p.rows.map(row=>`<tr><th>${esc(row.label||row.key)}</th><td>${fmt(row.published)}</td><td title="${esc(row.computed_exact||'')}">${fmt(row.computed)}</td><td title="${esc(row.replay_exact||'')}">${fmt(row.replay)}</td><td class="replication-observation">${row.match_at_reported_precision===true?'Khớp mức hiển thị':row.match_at_reported_precision===false?'Khác mức hiển thị':'Chưa so sánh'}</td></tr>`).join('')}</tbody></table></div><p class="replication-caption">Khớp số hiển thị chưa xác minh nguồn dữ liệu hoặc sự tương đương với chương trình tác giả.</p>`:'';
  const details={input_sha256:report.input_sha256,dataset_sha256:report.dataset_sha256,dataset_hash_note:report.dataset_hash_note,submitted_document:report.submitted_document,numeric,comparisons:report.comparisons,source_hashes:report.source_hashes};
  return `<div class="replication-verdict" role="status"><strong>${esc(p.verdict)}</strong><p>${esc(report.summary||'Các điều kiện nguồn và quy ước phải được xác nhận riêng với kết quả số.')}</p></div><div class="replication-gates">${gates}</div>${table}<div class="replication-result-actions"><button id="replication-replay" ${report.bundle?'':'disabled'}>Mở lịch đã tính ↗</button><button id="replication-export">↓ Hồ sơ đối chiếu</button></div><details class="replication-details"><summary>Điều kiện, quota và giá trị chính xác</summary>${p.gates.map(g=>`<p><b>${esc(g.label)}:</b> ${esc(g.detail)}</p>`).join('')}<p>${esc(numeric.rule_note||'Không dùng ngưỡng phần trăm tùy ý để công nhận tái lập.')}</p><p>${esc(report.paper_quota_replay?.label||'Quota công bố được hậu kiểm riêng; không thay nghiệm E-MIT do bộ giải chọn.')}</p><pre>${esc(JSON.stringify(details,null,2))}</pre></details>`;
}

function download(name,data){
  const url=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function initReplication({getScenario,onLoad}){
  const root=document.getElementById('huang-replication');if(!root)return;
  root.innerHTML=`<div class="replication-heading"><div><p class="eyebrow">MỐC TIN CẬY · BẢNG 5</p><h2>Đối chiếu kết quả E-MIT của Huang</h2></div><span class="replication-origin" id="replication-origin">Chưa có dữ liệu</span></div><p class="replication-lead" id="replication-source-note">Nhập dữ liệu, tính bằng lõi hiện tại và tách rõ kết quả số với bằng chứng nguồn.</p><div class="replication-toolbar"><button id="replication-run" class="huang-primary" disabled>Đối chiếu Bảng 5 ↗</button><label class="file-button">↑ Nhập JSON<input id="replication-file" type="file" accept=".json,application/json"></label><button id="replication-template" disabled>↓ Mẫu JSON</button></div><p id="replication-status" class="replication-status" role="status" aria-live="polite">Đang tải cấu hình đối chiếu…</p><p id="replication-error" class="error" role="alert" hidden></p><div id="replication-result"></div><details class="replication-editor-details"><summary>Đầu vào và nguồn khai báo</summary><div class="button-row"><button id="replication-use-current">Dùng đầu vào đang xem</button><button id="replication-use-template" disabled>Nạp mẫu tổng hợp S06</button><button id="replication-blank" disabled>↓ Mẫu nhận dữ liệu tác giả</button></div><p class="replication-caption">Sửa JSON làm mất hiệu lực hồ sơ cũ. Khai báo “dữ liệu tác giả” chưa phải xác nhận độc lập.</p><label for="replication-json">Hồ sơ đầu vào JSON</label><textarea id="replication-json" spellcheck="false" aria-label="Hồ sơ đầu vào đối chiếu Huang"></textarea></details>`;
  const $=id=>document.getElementById(id);
  let template=null,rawDocument='',generation=0,busy=false,report=null,valid=false,loadingFile=0;
  function message(error){$('replication-error').hidden=!error;$('replication-error').textContent=error||'';}
  function controls(){
    $('replication-run').disabled=busy||!valid;$('replication-template').disabled=!template;
    $('replication-use-template').disabled=!template;$('replication-blank').disabled=!template;
    root.setAttribute('aria-busy',String(busy));
  }
  function inspect(){
    try{
      const input=inspectReplicationText(rawDocument);valid=true;
      const declared=input.kind==='synthetic'?'Tổng hợp · không phải dữ liệu tác giả':['author_provided','published_dataset'].includes(input.kind)?'Khai báo nguồn tác giả · chưa xác minh':'Nguồn chưa xác minh';
      $('replication-origin').textContent=declared;
      $('replication-status').textContent=`${input.flights==null?'Chưa xác định số chuyến':input.flights+' chuyến'} · chưa có đối chiếu cho đầu vào này.`;
    }catch(error){valid=false;$('replication-origin').textContent='JSON chưa hợp lệ';$('replication-status').textContent='Hoàn tất JSON trước khi đối chiếu.';}
    controls();
  }
  function invalidate(){
    generation++;report=null;$('replication-result').replaceChildren();message(null);
  }
  function setRaw(text,label){
    invalidate();rawDocument=text;$('replication-json').value=text;inspect();
    if(label)$('replication-status').textContent=label+' · '+$('replication-status').textContent;
  }
  async function request(url,options){
    let response;try{response=await fetch(url,{cache:'no-store',...options});}catch{throw new Error('Không kết nối được server · mở lại bằng MO_WEB.cmd rồi thử lại.');}
    let value;
    try{value=await response.json();}catch{throw new Error('Không đọc được API đối chiếu. Mở lại server bằng MO_WEB.cmd.');}
    if(!response.ok)throw new Error(value.error||'Không thể đối chiếu đầu vào.');return value;
  }
  async function run(){
    if(busy||!valid)return;
    const revision=generation,submitted=rawDocument;busy=true;report=null;$('replication-result').replaceChildren();message(null);controls();
    $('replication-status').textContent='Đang đối chiếu đầu vào → E-MIT → hậu kiểm quota công bố…';
    try{
      const body=JSON.stringify({raw_json:submitted});
      if(new TextEncoder().encode(body).byteLength>1000000)throw new Error('Hồ sơ sau đóng gói vượt giới hạn API 1 MB.');
      const value=await request('/api/huang/replication',{method:'POST',headers:{'Content-Type':'application/json'},body});
      if(revision!==generation)return;
      report=value;$('replication-result').innerHTML=replicationResultMarkup(value);
      const count=inspectReplicationText(submitted).flights;
      $('replication-status').textContent=`Đã đối chiếu ${count??'—'} chuyến · đầu vào riêng với kịch bản mô phỏng đang xem.`;
      $('replication-export').addEventListener('click',()=>{if(report)download('huang-doi-chieu-bang5-'+(report.input_sha256||'report').slice(0,8)+'.json',report);});
      $('replication-replay').addEventListener('click',()=>{if(report?.bundle)onLoad(report.bundle);});
    }catch(error){if(revision===generation){message(error.message);$('replication-status').textContent='Chưa có hồ sơ hợp lệ cho đầu vào này.';}}
    finally{busy=false;controls();}
  }
  $('replication-run').addEventListener('click',run);
  $('replication-json').addEventListener('input',()=>{loadingFile++;invalidate();rawDocument=$('replication-json').value;inspect();});
  $('replication-template').addEventListener('click',()=>{if(template)download('huang-mau-doi-chieu-tong-hop.json',template);});
  $('replication-use-template').addEventListener('click',()=>{if(template){loadingFile++;setRaw(JSON.stringify(template,null,2),'Mẫu tổng hợp S06');}});
  $('replication-use-current').addEventListener('click',()=>{
    const scenario=getScenario();if(!scenario){message('Đầu vào mô phỏng hiện tại chưa hợp lệ.');return;}
    loadingFile++;setRaw(JSON.stringify({schema_version:'huang-replication-v1',scenario,provenance:{kind:'unknown',source_reference:scenario.source||'Đầu vào đang xem; nguồn chưa được xác minh độc lập.'}},null,2),'Đầu vào đang xem');
  });
  $('replication-blank').addEventListener('click',async()=>{
    try{download('huang-mau-nhan-du-lieu-tac-gia.json',await request('/api/huang/replication/template?kind=blank'));}catch(error){message(error.message);}
  });
  $('replication-file').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    const revision=++loadingFile;invalidate();rawDocument='';$('replication-json').value='';valid=false;controls();$('replication-origin').textContent='Đang nhập dữ liệu';$('replication-status').textContent='Đang đọc tệp JSON…';
    try{
      if(file.size>1000000)throw new Error('Tệp JSON tối đa 1 MB.');
      // Keep original UTF8 text (BOM and CRLF included). textarea.value may
      // normalize line endings, so only a user input event replaces this text.
      const bytes=await file.arrayBuffer();const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
      if(revision!==loadingFile)return;
      setRaw(text,file.name);inspectReplicationText(text);
    }catch(error){if(revision===loadingFile){message(error.message);$('replication-status').textContent='Tệp chưa hợp lệ; không dùng lại kết quả trước.';}}
    finally{if(revision===loadingFile)controls();event.target.value='';}
  });
  const initialGeneration=generation;
  request('/api/huang/replication/template').then(value=>{
    template=value;controls();if(generation===initialGeneration&&!rawDocument)setRaw(JSON.stringify(value,null,2),'Mẫu tổng hợp S06');
  }).catch(error=>message(error.message));
  request('/api/huang/replication/status').then(value=>{if(value.note)$('replication-source-note').textContent=value.note;}).catch(error=>message(error.message));
}

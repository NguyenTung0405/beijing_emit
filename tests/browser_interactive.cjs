/* Real Edge acceptance checks. Uses live production API responses, never fixture
 * playback. Route interception only blocks external URLs and delays one genuine
 * request to exercise revision safety. No production source is changed. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base=process.env.EMIT_TEST_BASE||'http://127.0.0.1:8879';
const output=path.resolve(__dirname,'../evidence/interactive-2026-10-19/browser');
fs.mkdirSync(output,{recursive:true});
const appRoot=path.resolve(__dirname,'..');
const sourceFiles=[...fs.readdirSync(path.join(appRoot,'web')).filter(name=>/\.(html|css|js)$/.test(name)).map(name=>'web/'+name),
  'server.py','solver.py','model.py','verifier.py','scenarios.py','teaching.py','tests/browser_interactive.cjs'];
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const sourceHashes=()=>Object.fromEntries(sourceFiles.map(file=>[file,digest(path.join(appRoot,file))]));
const report={started_at:new Date().toISOString(),base,browser:'Microsoft Edge (headless)',checks:[],runs:[],manual:[],network:[],external_blocked:[],console_errors:[],page_errors:[],screenshots:[],viewports:[],max_run_requests_in_flight:0,max_open_http_transports:0,limitations:[
  'Headless Microsoft Edge uses the installed rendering engine; no visible desktop window or human visual approval is implied.',
  'Page resource requests are restricted to the loopback server. This verifies operation without external web assets; it does not disable or audit operating-system or browser background network traffic.',
  'The deliberate race delays delivery of one real request. The backend response and all displayed schedules are computed by the production Python API.',
]};
report.source_sha256=sourceHashes();
let browser,context,page,inFlight=0,openTransports=0;
const wait=ms=>new Promise(done=>setTimeout(done,ms));
async function until(predicate,message,timeout=45000){const end=Date.now()+timeout;while(Date.now()<end){const result=predicate();if(result)return result;await wait(25);}throw new Error('Timed out: '+message);}
const emit=data=>data.results.find(r=>r.name==='E-MIT');
const result=(data,name)=>data.results.find(r=>r.name===name);
function check(name,evidence={}){report.checks.push({name,passed:true,measured_at:new Date().toISOString(),...evidence});process.stdout.write(name+'\n');}
async function text(selector){return page.locator(selector).textContent();}
async function published(start,predicate=()=>true,state){
  const run=await until(()=>report.runs.slice(start).find(r=>r.data&&predicate(r.data,r.input)),'production API response');
  await page.waitForFunction(({sha,state})=>{
    const status=document.getElementById('run-status');
    return document.getElementById('run-provenance').textContent.includes(sha)&&
      (state?status.dataset.state===state:['verified','no-candidates'].includes(status.dataset.state));
  },{sha:run.data.run.input_sha256,state},{timeout:45000});
  return run.data;
}
async function scenario(index){const start=report.runs.length;await page.locator('#scenario-select').selectOption(String(index));return published(start,(_,s)=>s.id===['balanced','hand','recovery','zero','baffle-empty','huang'][index]);}
async function tab(name){await page.locator(`nav [data-tab="${name}"]`).click();}
async function inputValue(){return JSON.parse(await page.locator('#input-json').inputValue());}
async function editJson(input,spacing=2){
  const raw=JSON.stringify(input,null,spacing)+'\n',start=report.runs.length;
  await page.locator('#input-json').fill(raw);
  assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true,'Input edits immediately hide previous schedule');
  const data=await published(start,(_,s)=>JSON.stringify(s)===JSON.stringify(input));
  assert.equal(await page.locator('#input-json').inputValue(),raw,'API completion preserves the exact editable JSON text');
  return data;
}
async function screen(name,{fullPage=false}={}){const filename=name+'.png';await page.screenshot({path:path.join(output,filename),fullPage,animations:'disabled'});report.screenshots.push(filename);}
async function overflow(label){
  const sizes=await page.evaluate(()=>({width:innerWidth,height:innerHeight,document:document.documentElement.scrollWidth,body:document.body.scrollWidth,active:document.querySelector('.tab.active')?.id}));
  report.viewports.push({label,...sizes});assert(sizes.document<=sizes.width+1,`Document overflows at ${label}: ${JSON.stringify(sizes)}`);
}

(async()=>{
  try{
    browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-component-update','--no-first-run']});
    report.browser_version=browser.version();
    context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',deviceScaleFactor:1});
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(['127.0.0.1','localhost','[::1]'].includes(url.hostname))return route.continue();
      report.external_blocked.push(url.href);await route.abort('internetdisconnected');
    });
    page=await context.newPage();
    report.user_agent=await page.evaluate(()=>navigator.userAgent);
    page.on('console',message=>{if(message.type()==='error')report.console_errors.push(message.text());});
    page.on('pageerror',error=>report.page_errors.push(error.message));
    const tracked=new Map();
    page.on('request',request=>{
      report.network.push({url:request.url(),method:request.method()});
      if(request.url()===base+'/api/run'){
        const run={started_at:new Date().toISOString(),input:request.postDataJSON()};report.runs.push(run);tracked.set(request,run);
        inFlight++;report.max_run_requests_in_flight=Math.max(report.max_run_requests_in_flight,inFlight);
        openTransports++;report.max_open_http_transports=Math.max(report.max_open_http_transports,openTransports);
      }
    });
    page.on('requestfinished',request=>{const run=tracked.get(request);if(run&&!run.transport_finished_at){run.transport_finished_at=new Date().toISOString();openTransports--;}});
    page.on('requestfailed',request=>{const run=tracked.get(request);if(run){if(!run.transport_finished_at){run.transport_finished_at=new Date().toISOString();openTransports--;}if(!run.finished){run.finished=true;run.failed=request.failure();inFlight--;}}});
    page.on('response',async response=>{
      const run=tracked.get(response.request());
      // Headers are emitted only after the synchronous Python solve. Decrement
      // before Node's asynchronous body read, which can trail the page's own
      // body read and otherwise miscount a correctly serialized next request.
      if(run){run.status=response.status();run.finished=true;run.finished_at=new Date().toISOString();inFlight--;try{run.data=await response.json();}catch(error){run.error=error.message;}}
      if(response.url()===base+'/api/evaluate-quota')try{report.manual.push({status:response.status(),data:await response.json()});}catch{}
    });
    await page.goto(base,{waitUntil:'networkidle'});
    const initial=await published(0,(_,s)=>s.id==='hand');
    const original=structuredClone(initial.scenario),m=emit(initial).metrics;
    assert.deepEqual([await text('#problem-normal'),await text('#problem-demand'),await text('#problem-capacity'),await text('#problem-backlog')],['7','5','3','2']);
    assert.deepEqual(emit(initial).quotas,[[2],[1]]);assert.equal(m.td,146);assert(Math.abs(m.cost-506.133333333)<1e-8);assert.equal(m.load,8);
    assert.match(await text('#outcome-summary'),/đồng hạng/);
    assert.deepEqual((await page.locator('#sector [data-flight]').evaluateAll(els=>els.map(el=>el.dataset.flight))).sort(),['A01','A02','A03','B01','B02']);
    const planeLabels=await page.locator('#sector .plane-id').evaluateAll(els=>els.map(el=>({id:el.textContent,fill:getComputedStyle(el).fill,box:el.getBoundingClientRect().toJSON()})));
    assert(planeLabels.every(label=>!['rgb(0, 0, 0)','black','none'].includes(label.fill)),'Plane IDs must have an explicit readable text fill');
    assert.match(await text('#sector'),/Slot 30′/);assert.match(await text('#sector'),/MIT ≥ 15′/);
    assert.equal(report.runs.length,1,'Initial scenario must compute once without any run-button click');
    check('S02 initial automatic live solve, quotas, exact metrics and all five labeled flights',{sha:initial.run.input_sha256,metrics:m,plane_labels:planeLabels});
    await overflow('1920x1080 S02 simulation');await page.evaluate(()=>scrollTo(0,0));
    await screen('edge-1920x1080-s02-top');await screen('edge-1920x1080-s02-full',{fullPage:true});
    const retryStart=report.runs.length;await page.locator('#run').click();
    const recomputed=await published(retryStart,(_,s)=>s.id==='hand');
    assert.equal(recomputed.run.input_sha256,initial.run.input_sha256);
    assert(recomputed.run.computed_at_unix>initial.run.computed_at_unix,'Tính lại must produce a newly computed timestamp');
    assert.deepEqual(recomputed.results,initial.results);
    check('Explicit Tính lại performs a fresh POST and computation for unchanged input with the same SHA and unchanged scientific result',{sha:recomputed.run.input_sha256,first_computed_at:initial.run.computed_at_unix,recomputed_at:recomputed.run.computed_at_unix});

    await page.locator('.input-drawer > summary').click();
    let start=report.runs.length;await page.locator('#flight-count').focus();await page.locator('#flight-count').press('ArrowLeft');
    assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);
    assert.equal((await inputValue()).flights.length,4);
    const subset=await published(start,(_,s)=>s.flights.length===4);
    assert.equal(await page.locator('#flight-queue-panel [data-flight]').count(),4);assert.equal(await page.locator('#sector [data-flight]').count(),4);
    assert.equal(await page.locator('#flight-table tbody tr').count(),4);
    assert.notEqual(subset.run.input_sha256,initial.run.input_sha256);
    check('Slider 5→4 immediately invalidates and automatically posts the actual subset',{sha:subset.run.input_sha256,retained:subset.scenario.flights.map(f=>f.id),metrics:emit(subset).metrics});
    start=report.runs.length;await page.locator('[data-capacity="0"]').fill('2');
    assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);
    const capacity=await published(start,(_,s)=>s.flights.length===4&&s.capacities[0]===2);
    assert.equal(await text('#problem-capacity'),'2');assert.equal(emit(capacity).periods[0].quota,2);
    assert.match(await text('#allocation-total'),/quota = 2/);
    check('Capacity 3→2 automatically recomputes quota, CTOT, cost and backlog',{sha:capacity.run.input_sha256,quotas:emit(capacity).quotas,metrics:emit(capacity).metrics,period:emit(capacity).periods[0]});
    await screen('edge-s02-subset4-capacity2',{fullPage:true});

    await scenario(1);await tab('scenario');
    let input=structuredClone(original),previous=initial;
    for(const [field,value] of [['type','H'],['ordinary',9],['important',2],['etot',5]]){
      input=structuredClone(input);input.flights.find(f=>f.id==='A02')[field]=value;
      const changed=await editJson(input,4);
      assert.notEqual(changed.run.input_sha256,previous.run.input_sha256);assert.notEqual(emit(changed).metrics.cost,emit(previous).metrics.cost);
      const f=emit(changed).flights.find(f=>f.id==='A02');assert.equal(f[field],value);
      assert.equal(await page.locator('#scenario').evaluate(el=>el.classList.contains('active')),true,'Auto result must keep the JSON editor open');
      check('JSON '+field+' edit posts current data and preserves editable text',{sha:changed.run.input_sha256,flight:f,cost:emit(changed).metrics.cost});previous=changed;
    }
    start=report.runs.length;await page.locator('#input-json').fill('{');
    assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);assert.equal(await text('#problem-normal'),'—');
    await page.waitForTimeout(700);assert.equal(report.runs.length,start);assert.equal(await page.locator('#run-status').getAttribute('data-state'),'invalid');
    assert.match(await text('#verification-content'),/không còn tương ứng/);await screen('edge-invalid-json');
    check('Invalid JSON removes results and sends no solver request');

    let release,delayed=false;const hold=new Promise(done=>{release=done;});
    await page.route('**/api/run',async route=>{if(!delayed){delayed=true;await hold;}await route.continue();});
    await page.evaluate(()=>{window.__publications=[];new MutationObserver(()=>window.__publications.push(document.getElementById('run-provenance').textContent)).observe(document.getElementById('run-provenance'),{childList:true,subtree:true,characterData:true});});
    const old=structuredClone(original);old.name='Race request A · obsolete';start=report.runs.length;await page.locator('#input-json').fill(JSON.stringify(old,null,2));
    await until(()=>delayed,'first request held before production backend');assert.equal(await page.locator('#run-status').getAttribute('data-state'),'running');
    const latest=structuredClone(original);latest.name='Race request B · latest';latest.flights.find(f=>f.id==='A02').important=7;
    await page.locator('#input-json').fill(JSON.stringify(latest,null,2));assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);
    await page.waitForTimeout(650);assert.equal(report.runs.length,start+1,'The edited input queues behind the active transport');
    release();const final=await published(start,(_,s)=>s.name===latest.name);
    const obsolete=report.runs.slice(start).find(r=>r.input.name===old.name);await until(()=>obsolete?.data,'obsolete real response');
    const publication=await page.evaluate(()=>window.__publications);
    assert(!publication.some(t=>t.includes(obsolete.data.run.input_sha256)),'Old request response must never publish');
    assert.match(await text('#run-provenance'),new RegExp(final.run.input_sha256));
    check('A delayed genuine request cannot publish after an input revision; only latest queued data runs',{obsolete_sha:obsolete.data.run.input_sha256,published_sha:final.run.input_sha256,publication_history:[...new Set(publication)]});
    await page.unroute('**/api/run');

    await scenario(1);await tab('simulation');if(!await page.locator('.input-drawer').evaluate(el=>el.open))await page.locator('.input-drawer > summary').click();
    start=report.runs.length;
    for(const count of [4,3,2,4]){await page.locator('#flight-count').evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));},count);await page.waitForTimeout(80);}
    await published(start,(_,s)=>s.flights.length===4);await page.waitForTimeout(650);
    assert.equal(report.runs.length,start+1);assert.equal(report.max_run_requests_in_flight,1);assert.equal(report.max_open_http_transports,1);
    check('Rapid slider edits debounce into one real latest-input request with at most one run transport');
    start=report.runs.length;await page.locator('[data-capacity="0"]').fill('');await page.waitForTimeout(650);
    assert.equal(report.runs.length,start);assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);assert.equal(await page.locator('#run').isDisabled(),true);
    check('Blank numeric draft stays invalid and is not coerced to zero or posted');

    const s03=await scenario(2),e3=emit(s03),rate3=result(s03,'Rate-based');
    assert(e3.metrics.cost<rate3.metrics.cost);assert(e3.metrics.td>rate3.metrics.td);assert.match(await text('#outcome-summary'),/đánh đổi|Cost|TD/);
    await tab('algorithm');const probe=page.locator('[data-v-corridor="COR1"][data-resource="6"]');await probe.click();
    await page.waitForFunction(()=>document.getElementById('value-probe').textContent.includes('73223/15'));
    assert.equal(await page.locator('#phase-formula math').count()>0,true);
    check('S03 keeps real pooled phase-one cost and exposes Cost/TD tradeoff',{emit:e3.metrics,rate:rate3.metrics,quotas:e3.quotas,pooled_exact:'73223/15'});
    await tab('simulation');await page.locator('.input-drawer').evaluate(el=>el.open=false);await screen('edge-s03-tradeoff-full',{fullPage:true});
    const s01=await scenario(0),e1=emit(s01);assert(e1.metrics.objective>Math.min(...s01.results.filter(r=>r.status==='ok').map(r=>r.metrics.objective)));
    assert.match(await text('#outcome-summary'),/J|mục tiêu|đối chứng/);check('S01 preserves E-MIT objective worse than a baseline',{results:s01.results.map(r=>({method:r.name,status:r.status,objective:r.metrics?.objective}))});
    const s05=await scenario(4);assert.notEqual(emit(s05).status,'ok');assert.notEqual(s05.verification.global.best,null);
    assert.equal(await page.locator('#run-status').getAttribute('data-state'),'no-candidates');assert(!await page.locator('#method option[value="E-MIT"]').count());
    assert.match(await text('#outcome-summary'),/không được kết luận bài toán bất khả thi toàn cục/);await screen('edge-s05-no-candidates-full',{fullPage:true});
    check('S05 reports empty E-MIT candidate set while oracle and baseline prove global feasibility',{error:emit(s05).error,global:s05.verification.global,method:await page.locator('#method').inputValue()});
    const s06=await scenario(5);assert.equal(await page.locator('#sector .lane-name').count(),4);assert.match(await text('#input-provenance'),/tổng hợp|synthetic/i);
    await page.locator('.period-buttons [data-chart-period="2"]').click();
    assert.equal(await page.locator('#problem-period').inputValue(),'2');assert.equal(await text('#time-label'),'22:00');assert.equal(await text('#problem-capacity'),'48');assert.equal(await text('#problem-demand'),'24');
    assert.match(await text('#period-inspector'),/tồn đầu 56/);assert.match(await text('#period-inspector'),/tồn cuối 32/);assert.match(await text('#sector svg'),/lượt năng lực/);
    await page.evaluate(()=>scrollTo(0,0));await screen('edge-s06-recovery-full',{fullPage:true});
    check('S06 four corridors and recovery period synchronise radar, cards, chart and backend ledger',{sha:s06.run.input_sha256,period:emit(s06).periods[2]});

    await scenario(1);await page.locator('#sector [data-flight="A02"]').click();
    assert.match(await text('#flight-detail'),/A02/);assert.match(await text('#selected-timeline'),/A02/);
    await page.locator('#scrub').evaluate(el=>{el.value='18';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await page.locator('#method').selectOption('Rate-based');assert.equal(await text('#time-label'),'20:18');assert.match(await text('#flight-detail'),/A02.*Rate-based/);
    await page.locator('#problem-period').selectOption('1');assert.equal(await text('#time-label'),'21:00');assert.match(await text('#period-label'),/Kỳ 2/);
    await page.locator('#reset').click();await page.locator('#speed').selectOption('1');await page.locator('#play').click();await page.waitForTimeout(1150);await page.locator('#play').click();
    assert.match(await text('#time-label'),/^20:00:0[12]$/);
    check('Flight selection, method switch, period selection, scrub and real-time playback stay linked');
    const beforeSandbox={sha:await text('#run-provenance'),metrics:await text('#metrics'),allocation:await text('#allocation-total')};
    await tab('comparison-view');await page.locator('#manual-sandbox > summary').click();
    await page.locator('[data-manual-corridor="0"]').fill('3');await page.locator('[data-manual-corridor="1"]').fill('0');await page.locator('#manual-run').click();
    await page.waitForFunction(()=>document.getElementById('manual-export').disabled===false);
    assert.match(await text('#manual-output'),/679,47/);assert.equal(await text('#run-provenance'),beforeSandbox.sha);assert.equal(await text('#metrics'),beforeSandbox.metrics);assert.equal(await text('#allocation-total'),beforeSandbox.allocation);
    check('Manual sandbox calls Python independently and preserves the accepted solver bundle',{manual_status:report.manual.at(-1)?.status,manual_metrics:report.manual.at(-1)?.data.result.metrics});

    await scenario(1);await tab('simulation');await page.locator('#method').selectOption('E-MIT');await page.locator('.input-drawer').evaluate(el=>el.open=false);
    for(const viewport of [{width:1920,height:1080},{width:1366,height:768}]){
      await page.setViewportSize(viewport);await page.evaluate(()=>scrollTo(0,0));await overflow(`${viewport.width}x${viewport.height} final S02`);
      await screen(`edge-${viewport.width}x${viewport.height}-final-top`);await screen(`edge-${viewport.width}x${viewport.height}-final-full`,{fullPage:true});
      for(const name of ['scenario','comparison-view','verification','paper']){await tab(name);await overflow(`${viewport.width}x${viewport.height} ${name}`);}await tab('simulation');
    }
    assert.equal(report.page_errors.length,0,'No uncaught page JavaScript errors');assert.equal(report.console_errors.length,0,'No browser console errors');
    assert.equal(report.external_blocked.length,0,'All app assets and API calls are local; no external requests were even attempted');
    assert(report.network.every(r=>new URL(r.url).hostname==='127.0.0.1'));
    check('Installed Edge renders both required viewports without horizontal document overflow, script errors or external page network dependencies',{browser_version:report.browser_version,requests:report.network.length});
    assert.deepEqual(sourceHashes(),report.source_sha256,'Production source changed while browser acceptance was running');
    report.source_unchanged_during_test=true;report.passed=true;
  }catch(error){
    report.passed=false;report.failure={message:error.message,stack:error.stack};
    if(page)try{await screen('failure-current',{fullPage:true});report.failure.status=await text('#run-status');}catch{}
    process.stderr.write(error.stack+'\n');process.exitCode=1;
  }finally{
    report.finished_at=new Date().toISOString();
    report.runs=report.runs.map((run,i)=>{
      const prefix=`api-${String(i+1).padStart(2,'0')}-${run.input.id}`,inputFile=prefix+'-input.json',responseFile=prefix+'-response.json';
      fs.writeFileSync(path.join(output,inputFile),JSON.stringify(run.input,null,2));
      if(run.data)fs.writeFileSync(path.join(output,responseFile),JSON.stringify(run.data,null,2));
      const {input,data,...metadata}=run;
      return {...metadata,scenario:input.id,flights:input.flights.length,capacities:input.capacities,input_file:inputFile,response_file:data?responseFile:null,input_sha256:data?.run?.input_sha256};
    });
    report.manual=report.manual.map((record,i)=>{const file=`manual-${i+1}-response.json`;fs.writeFileSync(path.join(output,file),JSON.stringify(record.data,null,2));return {status:record.status,response_file:file};});
    report.screenshot_sha256=Object.fromEntries(report.screenshots.map(file=>[file,digest(path.join(output,file))]));
    fs.writeFileSync(path.join(output,'browser-report.json'),JSON.stringify(report,null,2));
    fs.writeFileSync(path.join(output,'browser-checks.log'),[
      `Microsoft Edge ${report.browser_version} (headless)`,
      `Started: ${report.started_at}; finished: ${report.finished_at}`,
      ...report.checks.map(c=>`${c.measured_at} PASS ${c.name}`),
      `Result: ${report.passed?'PASS':'FAIL'}; checks=${report.checks.length}; real API runs=${report.runs.length}; max HTTP transports=${report.max_open_http_transports}`,
      ...(report.failure?[report.failure.stack]:[]),...report.limitations.map(s=>'LIMITATION: '+s),
    ].join('\n')+'\n');
    if(report.passed&&fs.existsSync(path.join(output,'failure-current.png')))fs.unlinkSync(path.join(output,'failure-current.png'));
    if(browser)await browser.close();
    process.stdout.write(JSON.stringify({passed:report.passed,checks:report.checks.length,runs:report.runs.length,report:path.join(output,'browser-report.json')})+'\n');
  }
})();

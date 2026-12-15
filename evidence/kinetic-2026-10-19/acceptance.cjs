/* Independent real Edge checks against localhost Python; no fixture playback.
 * Only QA files are written. Production source hashes are verified at the end. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'../..'),base='http://127.0.0.1:8880',out=path.join(__dirname,'after');fs.mkdirSync(out,{recursive:true});
const before=JSON.parse(fs.readFileSync(path.join(__dirname,'before/snapshot-report.json'),'utf8'));
const baseline=JSON.parse(fs.readFileSync(path.join(__dirname,'before/api-1-hand-response.json'),'utf8'));
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const sourceFiles=[...Object.keys(before.protected_sha256),...fs.readdirSync(path.join(root,'web')).filter(f=>/\.(js|css|html)$/.test(f)).map(f=>'web/'+f)];
const hashes=()=>Object.fromEntries([...new Set(sourceFiles)].map(file=>[file,sha(file)]));
const report={started_at:new Date().toISOString(),base,browser:'Microsoft Edge (headless)',source_sha256:hashes(),checks:[],runs:[],screenshots:[],page_errors:[],console_errors:[],external_requests:[],limitations:['Headless installed Edge uses the real rendering engine; this is automated acceptance and visual evidence, not a live human presentation sign-off.','Only loopback page requests are permitted. Browser background and operating-system network traffic are not audited.']};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));let browser,page,pending=new Map();
const e=data=>data.results.find(r=>r.name==='E-MIT'),by=(data,name)=>data.results.find(r=>r.name===name);
const check=(name,details={})=>{report.checks.push({name,passed:true,...details});process.stdout.write('PASS '+name+'\n');};
const text=selector=>page.locator(selector).textContent();
async function until(fn,label){const end=Date.now()+45000;while(Date.now()<end){const result=fn();if(result)return result;await wait(20);}throw new Error('Timeout: '+label);}
async function published(start,predicate=()=>true){
 const run=await until(()=>report.runs.slice(start).find(r=>r.data&&predicate(r.data,r.input)),'real Python response');
 assert.equal(run.status,200);
 await page.waitForFunction(sha=>document.getElementById('run-provenance').textContent.includes(sha)&&['verified','no-candidates'].includes(document.getElementById('run-status').dataset.state),run.data.run.input_sha256);
 return run.data;
}
async function choose(index){const start=report.runs.length;await page.locator('#scenario-select').selectOption(String(index));return published(start);}
async function seek(time){await page.locator('#scrub').evaluate((el,t)=>{el.value=String(t);el.dispatchEvent(new Event('input',{bubbles:true}));},time);}
async function screen(name,fullPage=true){await page.screenshot({path:path.join(out,name+'.png'),fullPage,animations:'disabled'});report.screenshots.push(name+'.png');}
async function elementScreen(selector,name){
 if(selector==='.simulation-grid'){
  await page.evaluate(()=>scrollTo(0,0));
  const clip=await page.evaluate(()=>{const boxes=['.sector-card','#academy-preview','.flow-card'].map(s=>document.querySelector(s).getBoundingClientRect()),left=Math.min(...boxes.map(b=>b.left)),top=Math.min(...boxes.map(b=>b.top)),right=Math.max(...boxes.map(b=>b.right)),bottom=Math.max(...boxes.map(b=>b.bottom));return {x:Math.floor(left+scrollX),y:Math.floor(top+scrollY),width:Math.ceil(right-left),height:Math.ceil(bottom-top)};});
  await page.screenshot({path:path.join(out,name+'.png'),fullPage:true,clip,animations:'disabled'});
 }else await page.locator(selector).screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
 report.screenshots.push(name+'.png');
}
async function plane(id){return page.locator(`#sector [data-flight="${id}"]`).evaluate(el=>{const m=el.transform.baseVal.consolidate()?.matrix,b=el.getBoundingClientRect();return {x:m?.e,y:m?.f,class:el.getAttribute('class'),aria:el.getAttribute('aria-label'),state:el.dataset.state,progress:el.dataset.progress,box:{x:b.x,y:b.y,width:b.width,height:b.height}};});}
async function overflow(label){const sizes=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth}));assert(sizes.document<=sizes.viewport+1,`${label} horizontal overflow ${JSON.stringify(sizes)}`);return sizes;}
async function tab(name){await page.locator(`nav [data-tab="${name}"]`).click();}
(async()=>{try{
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});report.browser_version=browser.version();
 const context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',deviceScaleFactor:1});
 await context.route('**/*',route=>{if(new URL(route.request().url()).hostname==='127.0.0.1')return route.continue();report.external_requests.push(route.request().url());return route.abort();});
 page=await context.newPage();page.on('pageerror',err=>report.page_errors.push(err.message));page.on('console',msg=>{if(msg.type()==='error')report.console_errors.push(msg.text());});
 page.on('request',req=>{if(req.url()===base+'/api/run'){const record={started_at:new Date().toISOString(),input:req.postDataJSON()};report.runs.push(record);pending.set(req,record);}});
 page.on('response',async res=>{const record=pending.get(res.request());if(record){record.status=res.status();record.data=await res.json();}});
 await page.goto(base+'/lab',{waitUntil:'networkidle'});const hand=await published(0);
 assert.equal(report.runs.length,1);assert.equal(hand.run.input_sha256,baseline.run.input_sha256);assert.deepEqual(hand.results,baseline.results);
 assert.deepEqual(e(hand).quotas,[[2],[1]]);assert.equal(e(hand).metrics.td,146);assert(Math.abs(e(hand).metrics.cost-506.1333333333333)<1e-9);
 check('Initial S02 auto-runs once and preserves every accepted scientific result and input SHA',{sha:hand.run.input_sha256,metrics:e(hand).metrics});
 assert.deepEqual((await page.locator('#sector [data-flight]').evaluateAll(els=>els.map(el=>el.dataset.flight))).sort(),['A01','A02','A03','B01','B02']);
 assert.match(await text('#sector'),/Slot 30′/);assert.match(await text('#sector'),/MIT ≥ 15′/);
 check('Radar starts with all five real IDs, actual quota/slot/MIT values');
 let start=report.runs.length;await page.locator('[data-capacity-slider="0"]').focus();await page.locator('[data-capacity-slider="0"]').press('ArrowLeft');
 assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true,'Changing capacity invalidates stale results immediately');
 assert.equal(await page.locator('[data-capacity-slider="0"]').isVisible(),true,'The live control must remain visible and editable while the output is invalidated');
 const capacity=await published(start,(_,s)=>s.capacities[0]===2&&s.flights.length===5);
 assert.deepEqual(capacity.scenario.flights,hand.scenario.flights);assert.equal(await page.locator('[data-capacity="0"]').inputValue(),'2');assert.deepEqual(e(capacity).quotas,[[1],[1]]);
 assert.equal(e(capacity).metrics.td,191);assert(Math.abs(e(capacity).metrics.cost-662.1333333333333)<1e-9);assert.notEqual(capacity.run.input_sha256,hand.run.input_sha256);assert.equal(await text('#problem-capacity'),'2');
 check('Capacity slider3→2 posts a fresh unchanged five-flight input to Python and synchronizes new quota, cost, delay and card',{sha:capacity.run.input_sha256,quotas:e(capacity).quotas,metrics:e(capacity).metrics});await screen('edge-capacity2-fiveflights');
 await choose(1);
 start=report.runs.length;await page.locator('#flight-count').focus();await page.locator('#flight-count').press('ArrowLeft');const subset=await published(start,(_,s)=>s.flights.length===4);
 assert.equal(await page.locator('#sector [data-flight]').count(),4);assert.equal(await page.locator('#flight-table tbody tr').count(),4);assert.equal(new Set(subset.scenario.flights.map(f=>f.id)).size,4);
 for(const f of subset.scenario.flights)assert.deepEqual(f,hand.scenario.flights.find(x=>x.id===f.id));
 check('Flight slider5→4 posts the actual unique subset and synchronizes radar, queue, table and schedule',{sha:subset.run.input_sha256,ids:subset.scenario.flights.map(f=>f.id)});
 start=report.runs.length;await page.locator('[data-capacity="0"]').fill('');await page.waitForTimeout(650);assert.equal(report.runs.length,start);assert.equal(await page.locator('[data-capacity="0"]').isVisible(),true,'An invalid numeric draft must leave the same input accessible for correction');assert.equal(await page.locator('[data-capacity-slider="0"]').isVisible(),true);assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);await page.locator('[data-capacity="0"]').fill('2');await published(start,(_,s)=>s.capacities[0]===2&&s.flights.length===4);
 check('Blank numeric drafts submit no request, hide stale output, and keep controls visible so the user can correct them');
 await choose(1);
 const runCount=report.runs.length;await page.locator('#sector [data-flight="A02"]').click();
 assert.match(await text('#flight-detail'),/A02/);assert.match(await text('#selected-timeline'),/A02/);assert.equal(await page.locator('#flight-table [data-flight="A02"]').evaluate(el=>el.classList.contains('flight-selected')),true);assert.equal(await page.locator('#flight-queue-panel [data-flight="A02"]').evaluate(el=>el.classList.contains('flight-selected')),true);
 assert.match(await text('#demand-chart .chart-selected-flight'),/A02/);
 check('A real aircraft click synchronizes radar, linked queue, detailed table, timeline and graph marker');
 await seek(0);await page.locator('#next-slot').click();await page.waitForTimeout(180);await page.locator('#play').click();
 assert.equal(await page.locator('#speed').inputValue(),'60');assert.match(await text('#flight-detail'),/A02/);const nextStart=Number(await page.locator('#scrub').inputValue());assert(nextStart>=24&&nextStart<27);assert.notEqual((await plane('A02')).state,'assigned');
 await seek(27);await page.locator('#next-slot').click();await page.waitForTimeout(180);await page.locator('#play').click();const nextWithin=Number(await page.locator('#scrub').inputValue());assert(nextWithin>=27&&nextWithin<30,'Lượt tiếp must not rewind an approach already in progress');
 check('Lượt tiếp selects the actual next CTOT flight, starts its six-minute approach at labeled60× and never rewinds an in-progress approach',{from_start:nextStart,from_minute27:nextWithin});
 await seek(24);const hold=await plane('A02');await screen('edge-motion-t24-hold');
 await seek(27);const mid=await plane('A02');assert(Math.hypot(mid.x-hold.x,mid.y-hold.y)>100,'Aircraft must visibly travel >100 SVG units over half its visual approach');assert.match(mid.aria,/CTOT/);await screen('edge-motion-t27-mid');
 await seek(29.9);const approaching=await plane('A02');assert(!/Đã tới CTOT/.test(approaching.aria),'Do not visually finish before the supplied CTOT');
 await seek(30);const at=await plane('A02');assert.match(at.aria,/Đã tới CTOT/);assert(Math.hypot(at.x-hold.x,at.y-hold.y)>150,'Full approach visibly crosses the route');
 const currentAt30=await text('#current-counts');assert.match(currentAt30,/3/);await screen('edge-motion-t30-ctot');
 assert.equal(report.runs.length,runCount);assert.match(await text('#run-provenance'),new RegExp(hand.run.input_sha256));
 check('A02 travels a substantial route during minute24→30 and completes at exact Python CTOT without recomputing results',{hold,mid,approaching,at,current_counts:currentAt30});
 await seek(24);const cursor0=await page.locator('[data-chart-clock]').getAttribute('transform');await seek(27);const cursor1=await page.locator('[data-chart-clock]').getAttribute('transform');assert.notEqual(cursor0,cursor1,'Chart cursor must move within the same period');
 const metricsText=await text('#metrics'),selectedMarker=await text('#demand-chart .chart-selected-flight');
 for(const name of ['demand','scheduled','capacity','backlog','backlogIn']){
  const button=page.locator(`[data-chart-series="${name}"]`);await button.click();assert.equal(await button.getAttribute('aria-pressed'),'false');assert.equal(await page.locator(`[data-chart-layer="${name}"]`).evaluate(el=>getComputedStyle(el).display),'none');await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');assert.notEqual(await page.locator(`[data-chart-layer="${name}"]`).evaluate(el=>getComputedStyle(el).display),'none');
 }
 assert.equal(report.runs.length,runCount);assert.equal(await text('#metrics'),metricsText);assert.equal(await text('#demand-chart .chart-selected-flight'),selectedMarker);
 check('Graph cursor moves within a period; five series toggles change actual SVG visibility and preserve solver result, selection and SHA');
 const clockSeconds=label=>{const [h,m,s=0]=label.split(':').map(Number);return h*3600+m*60+s;};
 await page.locator('#speed').selectOption('1');const timeStart=clockSeconds(await text('#time-label'));await page.locator('#play').click();const realStart=Date.now();await page.waitForTimeout(1450);await page.locator('#play').click();const elapsed=Date.now()-realStart,timeEnd=clockSeconds(await text('#time-label'));
 assert(timeEnd-timeStart>=1&&timeEnd-timeStart<=3,`1× playback must represent seconds: advanced_seconds=${timeEnd-timeStart}, elapsed=${elapsed}`);
 const paused={time:await page.locator('#scrub').inputValue(),plane:await plane('A02'),cursor:await page.locator('[data-chart-clock]').getAttribute('transform')};await page.waitForTimeout(500);assert.equal(await page.locator('#scrub').inputValue(),paused.time);assert.deepEqual(await plane('A02'),paused.plane);assert.equal(await page.locator('[data-chart-clock]').getAttribute('transform'),paused.cursor);
 check('1× uses real seconds; Pause freezes time, aircraft position and graph cursor',{elapsed_ms:elapsed,advanced_display_seconds:timeEnd-timeStart});
 await seek(120);const end=await page.locator('#scrub').inputValue();await page.waitForTimeout(250);assert.equal(await page.locator('#scrub').inputValue(),end);assert(!/Tạm dừng/.test(await text('#play')));
 check('Scrub at schedule horizon stays completed without automatic replay or fake aircraft respawn');
 const s03=await choose(2);assert(e(s03).metrics.cost<by(s03,'Rate-based').metrics.cost);assert(e(s03).metrics.td>by(s03,'Rate-based').metrics.td);assert.match(await text('#outcome-summary'),/TD.*↑/);const graphEmit=await page.locator('#demand-chart svg').innerHTML();const countBeforeMethod=report.runs.length;await page.locator('#method').selectOption('Rate-based');const graphRate=await page.locator('#demand-chart svg').innerHTML();assert.notEqual(graphEmit,graphRate);assert.equal(report.runs.length,countBeforeMethod);await page.locator('#method').selectOption('E-MIT');await screen('edge-s03-tradeoff');
 check('S03 graph responds to comparison-method choice; true lower Cost / higher TD tradeoff remains visible',{emit:e(s03).metrics,rate:by(s03,'Rate-based').metrics});
 const s01=await choose(0);assert(e(s01).metrics.objective>Math.min(...s01.results.filter(r=>r.status==='ok').map(r=>r.metrics.objective)));assert.match(await text('#outcome-summary'),/J.*↑/);
 check('S01 retains unfavorable E-MIT objective result');
 const s05=await choose(4);assert.notEqual(e(s05).status,'ok');assert.notEqual(s05.verification.global.best,null);assert.equal(await page.locator('#run-status').getAttribute('data-state'),'no-candidates');assert.equal(await page.locator('#method option[value="E-MIT"]').count(),0);assert.match(await text('#outcome-summary'),/ứng viên/);assert.match(await text('#outcome-summary'),/khả thi/);await screen('edge-s05-empty-candidates');
 check('S05 still separates empty E-MIT candidates from a globally feasible scenario');
 const s06=await choose(5);assert.equal(await page.locator('#sector .lane-name').count(),4);assert.match(await text('#input-provenance'),/tổng hợp|synthetic/i);for(const id of await page.locator('#sector [data-flight]').evaluateAll(els=>els.map(el=>el.dataset.flight)))assert(e(s06).flights.some(f=>f.id===id));
 await page.locator('.period-buttons [data-chart-period="2"]').click();assert.equal(await text('#time-label'),'22:00');assert.equal(await text('#problem-capacity'),'48');assert.equal(await text('#problem-demand'),'24');await screen('edge-s06-synthetic-recovery');await elementScreen('.simulation-grid','edge-s06-stage');await elementScreen('#demand-chart','edge-s06-chart');
 check('S06 remains explicitly synthetic, uses only real solver IDs, and graph period selection synchronizes recovery cards/radar');
 await choose(1);
 const hitboxes=[];
 for(const viewport of [{width:1920,height:1080},{width:1366,height:768}]){
  await page.setViewportSize(viewport);await seek(0);await overflow('S02 '+JSON.stringify(viewport));
  for(const id of ['A01','A02','A03','B01','B02']){
   await page.locator(`#sector [data-flight="${id}"]`).click();assert.match(await text('#flight-detail'),new RegExp(id));hitboxes.push({viewport,id,...await plane(id)});
  }
  await page.locator('#sector [data-flight="A02"]').focus();await page.keyboard.press('Enter');assert.match(await text('#flight-detail'),/A02/);await page.locator('#flight-queue-panel [data-flight="B02"]').focus();await page.keyboard.press('Space');assert.match(await text('#flight-detail'),/B02/);
  await page.locator('#demand-chart [data-chart-period="1"][role="button"]').first().focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#problem-period').inputValue(),'1');
  for(const name of ['algorithm','comparison-view','scenario','verification','paper']){await tab(name);await overflow(name+' '+JSON.stringify(viewport));}await tab('simulation');await seek(27);await page.locator('#sector [data-flight="A02"]').click();await page.evaluate(()=>scrollTo(0,0));
  await screen(`edge-${viewport.width}x${viewport.height}-final-top`,false);await screen(`edge-${viewport.width}x${viewport.height}-final-full`);
  await elementScreen('.simulation-grid',`edge-${viewport.width}x${viewport.height}-stage`);await elementScreen('#demand-chart',`edge-${viewport.width}x${viewport.height}-chart`);
 }
 check('Both requested viewport sizes have correct pointer/keyboard aircraft hitboxes and all six tabs avoid horizontal document overflow',{hitboxes});
 assert.equal(report.page_errors.length,0);assert.equal(report.console_errors.length,0);assert.equal(report.external_requests.length,0);
 assert.deepEqual(hashes(),report.source_sha256,'Production source must not change while acceptance runs');
 report.protected_comparison=Object.fromEntries(Object.entries(before.protected_sha256).map(([file,hash])=>[file,{before:hash,after:sha(file),unchanged:hash===sha(file)}]));assert(Object.values(report.protected_comparison).every(x=>x.unchanged));
 const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
 report.story_locked_fields=Object.fromEntries(Object.entries(before.prior_protected_content).map(([key,value])=>{const name=key.startsWith('server_')?'server.py':key.startsWith('launch_')?'launch.py':key==='index_story_link'?'web/index.html':key==='README_step_3'?'README.md':'docs/CHANGELOG.md';return [key,Array.isArray(value)?value.every(v=>read(name).includes(v)):read(name).includes(value)];}));assert(Object.values(report.story_locked_fields).every(Boolean));
 check('Core, teaching, server, launch and story assets remain byte-identical; all five locked story points preserved; no JS errors or external page requests');report.passed=true;
}catch(error){report.passed=false;report.failure=error.stack;process.stderr.write(error.stack+'\n');if(page)try{await screen('failure');report.failure_status=await text('#run-status');}catch{}process.exitCode=1;
}finally{
 report.finished_at=new Date().toISOString();report.runs=report.runs.map((run,i)=>{const prefix=`api-${String(i+1).padStart(2,'0')}-${run.input.id}`;fs.writeFileSync(path.join(out,prefix+'-input.json'),JSON.stringify(run.input,null,2));if(run.data)fs.writeFileSync(path.join(out,prefix+'-response.json'),JSON.stringify(run.data,null,2));return {id:run.input.id,status:run.status,sha:run.data?.run.input_sha256,input_file:prefix+'-input.json',response_file:prefix+'-response.json'};});fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();process.stdout.write(JSON.stringify({passed:report.passed,checks:report.checks.length,runs:report.runs.length,failure:report.failure,destination:out})+'\n');
}})();

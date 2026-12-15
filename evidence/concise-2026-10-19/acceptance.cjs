/* Semantic acceptance for the concise lab. Real installed Edge + live Python.
 * Text assertions concern meaning and numbers, rather than previous prose. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const phase=process.argv[2]||'after',out=path.join(__dirname,phase);fs.mkdirSync(out,{recursive:true});
const root=path.resolve(__dirname,'../..'),base='http://127.0.0.1:8880';
const before=JSON.parse(fs.readFileSync(path.join(__dirname,'before/snapshot-report.json'),'utf8'));
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const sources=['web/index.html','web/styles.css','web/app.js','web/academy.js','web/controls.js','web/simulation-view.js','web/playback.js','web/problem.js',...Object.keys(before.protected_sha256)];
const hashes=()=>Object.fromEntries(sources.map(file=>[file,sha(file)]));
const report={started_at:new Date().toISOString(),url:base+'/lab',checks:[],runs:[],page_errors:[],console_errors:[],external_requests:[],screenshots:[],source_sha256:hashes(),limitations:[
 'Actual installed Edge renderer in headless mode; screenshots support a separate human visual review.',
 'Only loopback page requests are permitted. Browser background or operating-system network traffic is not audited.',
 'Text reduction uses simulation.innerText with hidden tabs and closed details excluded. Browser select innerText can include option labels; the same method is applied before and after.',
]};
let browser,page;const pending=new Map();
const wait=ms=>new Promise(done=>setTimeout(done,ms));
async function until(test,label){const end=Date.now()+45000;while(Date.now()<end){const value=test();if(value)return value;await wait(20);}throw new Error('Timeout: '+label);}
const e=data=>data.results.find(r=>r.name==='E-MIT');
const by=(data,name)=>data.results.find(r=>r.name===name);
const check=(name,detail={})=>{report.checks.push({name,passed:true,...detail});process.stdout.write(name+'\n');};
const text=selector=>page.locator(selector).textContent();
async function finish(start,predicate=()=>true){
 const item=await until(()=>report.runs.slice(start).find(run=>run.data&&predicate(run.data,run.input)),'live API result');
 assert.equal(item.status,200);
 await page.waitForFunction(sha=>document.getElementById('run-provenance').textContent.includes(sha)&&['verified','no-candidates'].includes(document.getElementById('run-status').dataset.state),item.data.run.input_sha256);
 return item.data;
}
async function choose(index){const start=report.runs.length;await page.locator('#scenario-select').selectOption(String(index));return finish(start);}
async function screen(name){await page.screenshot({path:path.join(out,name),fullPage:true,animations:'disabled'});report.screenshots.push(name);}
async function showTab(name){await page.locator(`nav [data-tab="${name}"]`).click();}
(async()=>{try{
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});report.browser_version=browser.version();
 const context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();report.external_requests.push(url.href);return route.abort();});
 page=await context.newPage();page.on('pageerror',error=>report.page_errors.push(error.message));page.on('console',m=>{if(m.type()==='error')report.console_errors.push(m.text());});
 page.on('request',req=>{if(req.url()===base+'/api/run'){const record={input:req.postDataJSON(),started_at:new Date().toISOString()};pending.set(req,record);report.runs.push(record);}});
 page.on('response',async res=>{const record=pending.get(res.request());if(record){record.status=res.status();record.data=await res.json();}});
 await page.goto(base+'/lab',{waitUntil:'networkidle'});const hand=await finish(0);
 assert.equal(report.runs.length,1);assert.deepEqual(e(hand).quotas,[[2],[1]]);assert.equal(e(hand).metrics.td,146);assert.equal(e(hand).metrics.load,8);assert(Math.abs(e(hand).metrics.cost-506.1333333333)<1e-8);
 assert.deepEqual([await text('#problem-normal'),await text('#problem-demand'),await text('#problem-capacity')],['7','5','3']);
 assert.deepEqual((await page.locator('#sector [data-flight]').evaluateAll(els=>els.map(el=>el.dataset.flight))).sort(),['A01','A02','A03','B01','B02']);
 assert.match(await text('#outcome-summary'),/đồng hạng|cùng/i);
 check('Concise /lab initial S02 auto-runs once with unchanged scientific values and all five flights',{sha:hand.run.input_sha256,metrics:e(hand).metrics});
 let start=report.runs.length;await page.locator('.input-drawer > summary').click();
 await page.locator('#flight-count').focus();await page.locator('#flight-count').press('ArrowLeft');
 assert.equal(await page.locator('#computed').evaluate(el=>el.hidden),true);
 const subset=await finish(start,(_,input)=>input.flights.length===4);assert.equal(await page.locator('#sector [data-flight]').count(),4);assert.equal(await page.locator('#flight-table tbody tr').count(),4);
 check('Subset 5→4 automatically recomputes the current input and linked radar/table',{sha:subset.run.input_sha256,ids:subset.scenario.flights.map(f=>f.id)});
 await choose(1);await page.locator('.input-drawer').evaluate(el=>el.open=false);
 await page.locator('#sector [data-flight="A02"]').click();assert.match(await text('#flight-detail'),/A02/);
 assert.match(await text('#flight-detail'),/20:01/);assert.match(await text('#flight-detail'),/20:30/);
 await page.locator('#method').selectOption('Rate-based');assert.match(await text('#flight-detail'),/Rate-based/);
 await page.locator('#flight-table').evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
 assert.equal(await page.locator('#flight-table tbody tr').count(),5);
 const row=page.locator('#flight-table [data-flight="A03"]');await row.click();assert.match(await text('#flight-detail'),/A03/);
 await page.locator('#scrub').evaluate(el=>{el.value='60';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await page.locator('#problem-period').inputValue(),'1');assert.equal(await text('#time-label'),'21:00');
 check('Flight selection, comparison method, detailed table and period scrub still synchronize');
 const recovery=await choose(2),er=e(recovery),rr=by(recovery,'Rate-based');
 assert(er.metrics.cost<rr.metrics.cost);assert(er.metrics.td>rr.metrics.td);
 let verdict=await text('#outcome-summary');assert.match(verdict,/Cost|chi phí/i);assert.match(verdict,/TD|chậm/i);assert.match(verdict,/↑|tăng|cao hơn|\+/i);
 check('S03 concise verdict retains lower Cost and unfavorable higher TD',{verdict,emit:er.metrics,rate:rr.metrics});await screen('edge-s03-concise-full.png');
 const balanced=await choose(0),eb=e(balanced);assert(eb.metrics.objective>Math.min(...balanced.results.filter(r=>r.status==='ok').map(r=>r.metrics.objective)));
 verdict=await text('#outcome-summary');assert.match(verdict,/J|mục tiêu/i);assert.match(verdict,/↑|tăng|cao hơn|kém|\+/i);
 check('S01 concise verdict retains the unfavorable J result',{verdict,results:balanced.results.map(r=>({name:r.name,J:r.metrics?.objective}))});
 const empty=await choose(4);assert.notEqual(e(empty).status,'ok');assert.notEqual(empty.verification.global.best,null);assert.equal(await page.locator('#run-status').getAttribute('data-state'),'no-candidates');
 assert.equal(await page.locator('#method option[value="E-MIT"]').count(),0);
 verdict=await text('#outcome-summary');assert.match(verdict,/ứng viên|không có lịch/i);assert.match(verdict,/khả thi|toàn cục|oracle/i);
 check('S05 empty E-MIT candidates remain distinct from globally infeasible input',{verdict,oracle_best:empty.verification.global.best});await screen('edge-s05-concise-full.png');
 const huang=await choose(5);assert.equal(await page.locator('#sector .lane-name').count(),4);
 const visible=await page.locator('body').innerText();assert.match(visible,/tổng hợp|synthetic/i);
 await page.locator('.period-buttons [data-chart-period="2"]').click();assert.equal(await page.locator('#problem-period').inputValue(),'2');assert.equal(await text('#time-label'),'22:00');assert.equal(await text('#problem-demand'),'24');assert.equal(await text('#problem-capacity'),'48');
 check('S06 keeps the synthetic data chip and multi-corridor recovery synchronization',{sha:huang.run.input_sha256,period:e(huang).periods[2]});await screen('edge-s06-concise-full.png');
 await choose(1);await page.locator('.input-drawer').evaluate(el=>el.open=false);
 for(const size of [{width:1920,height:1080},{width:1366,height:768}]){
   await page.setViewportSize(size);for(const tab of ['simulation','scenario','algorithm','comparison-view','verification','paper']){
     await showTab(tab);const dimensions=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));assert(dimensions.document<=dimensions.viewport+1,`${tab} document overflow ${JSON.stringify(size)}`);
   }await showTab('simulation');
 }
 check('Both requested Edge viewports keep all six tabs free of document horizontal overflow');
 const protectedComparison=Object.fromEntries(Object.entries(before.protected_sha256).map(([file,value])=>[file,{before:value,after:sha(file),unchanged:value===sha(file)}]));
 assert(Object.values(protectedComparison).every(c=>c.unchanged));report.protected_comparison=protectedComparison;
 check('Five protected story files and four scientific core files remain byte-for-byte unchanged');
 assert.equal(report.page_errors.length,0);assert.equal(report.console_errors.length,0);assert.equal(report.external_requests.length,0);assert.deepEqual(hashes(),report.source_sha256);
 check('No page errors, console errors, external page dependencies or source changes during acceptance');
 const after=JSON.parse(fs.readFileSync(path.join(out,'snapshot-report.json'),'utf8'));
 report.text_reduction=after.snapshots.map((s,i)=>({viewport:s.viewport,before_simulation_words:before.snapshots[i].simulation_visible_words,after_simulation_words:s.simulation_visible_words,
   reduction_percent:100*(1-s.simulation_visible_words/before.snapshots[i].simulation_visible_words),before_body_words:before.snapshots[i].body_visible_words,after_body_words:s.body_visible_words}));
 assert(report.text_reduction.every(r=>r.after_simulation_words<r.before_simulation_words));
 check('Default visible simulation text is reduced at both viewports',{measurements:report.text_reduction});report.passed=true;
}catch(error){report.passed=false;report.failure=error.stack;if(page)try{await screen('failure.png');report.failure_status=await text('#run-status');}catch{}process.stderr.write(error.stack+'\n');process.exitCode=1;
}finally{
 report.finished_at=new Date().toISOString();
 report.runs=report.runs.map((run,i)=>{const prefix=`api-${String(i+1).padStart(2,'0')}-${run.input.id}`;fs.writeFileSync(path.join(out,prefix+'-input.json'),JSON.stringify(run.input,null,2));if(run.data)fs.writeFileSync(path.join(out,prefix+'-response.json'),JSON.stringify(run.data,null,2));return {status:run.status,id:run.input.id,sha:run.data?.run?.input_sha256,input_file:prefix+'-input.json',response_file:prefix+'-response.json'};});
 fs.writeFileSync(path.join(out,'acceptance-report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();
 process.stdout.write(JSON.stringify({passed:report.passed,checks:report.checks.length,runs:report.runs.length,text_reduction:report.text_reduction,destination:out})+'\n');
}})();

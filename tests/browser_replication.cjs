/* Faithfulness integration: real Python computations; no substituted results. */
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base=process.env.EMIT_TEST_BASE||'http://127.0.0.1:8893';
const app=path.resolve(__dirname,'..'),out=path.join(app,'evidence/huang-replication-2026-10-21/browser');
fs.mkdirSync(out,{recursive:true});
const result={base,started_at:new Date().toISOString(),checks:[],requests:[],page_errors:[],console_errors:[],external:[],screenshots:[],limitations:['Installed Edge headless; no human presentation acceptance is implied.','Source authenticity is not established by filenames, metadata, hashes or matching output numbers.']};
let browser,page;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=(name,info={})=>{result.checks.push({name,passed:true,...info});process.stdout.write(name+'\n');};
async function until(fn,label,timeout=60000){const end=Date.now()+timeout;while(Date.now()<end){const value=fn();if(value)return value;await delay(50);}throw new Error('Timeout: '+label);}
async function tab(name){await page.locator('nav [data-tab="'+name+'"]').click();}
async function screen(name){await page.screenshot({path:path.join(out,name),fullPage:true,animations:'disabled'});result.screenshots.push(name);}
async function computed(start){const req=await until(()=>result.requests.slice(start).find(r=>r.data),'replication response');await page.waitForFunction(()=>document.getElementById('replication-result').textContent.length>0);return req;}
async function run(){const n=result.requests.length;await page.locator('#replication-run').click();return computed(n);}
async function download(id){const event=page.waitForEvent('download');await page.locator('#'+id).click();const file=await event;await file.saveAs(path.join(out,file.suggestedFilename()));return fs.readFileSync(path.join(out,file.suggestedFilename()),'utf8');}
async function overflow(label){const values=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth}));assert(values.document<=values.width+1,label+JSON.stringify(values));}

(async()=>{
 try{
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
  result.browser_version=browser.version();
  const context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
  await context.route('**/*',route=>{if(new URL(route.request().url()).origin===base)return route.continue();result.external.push(route.request().url());return route.abort('internetdisconnected');});
  page=await context.newPage();page.on('pageerror',error=>result.page_errors.push(error.message));page.on('console',m=>{if(m.type()==='error')result.console_errors.push(m.text());});
  page.on('response',async response=>{if(response.url()===base+'/api/huang/replication'&&response.request().method()==='POST'){const record={status:response.status(),body:response.request().postDataJSON()};result.requests.push(record);try{record.data=await response.json();}catch{}}});
  await page.goto(base+'/lab',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.getElementById('run-status').dataset.state==='verified');
  assert.equal(JSON.parse(await page.locator('#input-json').inputValue()).id,'hand');
  await tab('paper');await page.waitForFunction(()=>!document.getElementById('replication-run').disabled);
  assert((await page.locator('#replication-origin').textContent()).includes('Tổng hợp'));
  check('S02 unchanged and default comparison explicitly uses synthetic S06');
  const first=await run();const report=first.data;
  assert.equal(first.status,200);assert.equal(report.status,'blocked_missing_original_data');
  assert((await page.locator('#replication-status').textContent()).includes('184 chuyến'));
  assert.equal(report.gates.input.status,'pass');assert.equal(report.gates.table4.status,'pass');assert.equal(report.gates.internal.status,'pass');
  assert.equal(report.gates.source.detected_synthetic,true);assert.equal(report.author_replication_established,false);
  assert.equal(report.numeric.rows.find(r=>r.key==='af').computed,164);assert.equal(report.numeric.rows.find(r=>r.key==='af').replay,162);
  assert.equal(report.numeric.rows.find(r=>r.key==='af').published,118);assert.notDeepEqual(report.numeric.quotas_computed,report.numeric.quotas_published);
  assert.equal(report.paper_quota_replay.status,'ok');assert.equal(report.numeric.all_metrics_match_at_reported_precision,false);
  check('Real solver and fixed published-quota evaluation remain separate; original-source gate stays blocked',{gates:report.gates,numeric:report.numeric});
  const exported=JSON.parse(await download('replication-export'));
  assert.equal(exported.input_sha256,report.input_sha256);assert.equal(exported.submitted_document.sha256,report.submitted_document.sha256);
  const template=JSON.parse(await download('replication-template'));assert.equal(template.provenance.kind,'synthetic');
  await page.locator('.replication-editor-details>summary').click();
  const blank=JSON.parse(await download('replication-blank'));assert.deepEqual(blank.scenario.flights,[]);assert.equal(blank.scenario.alpha,null);
  check('Report and both templates export exact data; author intake invents no flights or weights');
  await page.locator('.replication-editor-details>summary').click();await screen('table5-current-comparison.png');
  await page.locator('#replication-replay').click();await page.waitForFunction(sha=>document.getElementById('run-provenance').textContent.includes(sha),report.input_sha256);
  assert.equal(await page.locator('.tab.active').getAttribute('id'),'simulation');
  assert.equal(await page.locator('#method').inputValue(),'E-MIT');
  check('Replay opens actual solver bundle rather than replacing it with paper quotas');

  await tab('paper');await page.locator('.replication-editor-details>summary').click();
  const forged=structuredClone(template);forged.provenance={kind:'author_provided',original:true,verified:true,source_reference:'Unverified user claim'};
  forged.results=[{name:'E-MIT',metrics:{cost:1069118,td:4852,af:118,ad:41.1}}];
  const raw='\ufeff'+JSON.stringify(forged,null,2).replace(/\n/g,'\r\n');
  await page.locator('#replication-file').setInputFiles({name:'claimed-original.json',mimeType:'application/json',buffer:Buffer.from(raw,'utf8')});
  await page.waitForFunction(()=>!document.getElementById('replication-run').disabled);
  assert.equal(await page.locator('#replication-result').textContent(),'');
  const claimed=(await run()).data;
  assert.equal(claimed.submitted_document.sha256,crypto.createHash('sha256').update(Buffer.from(raw,'utf8')).digest('hex'));
  assert.equal(claimed.gates.source.detected_synthetic,true);assert.equal(claimed.status,'blocked_missing_original_data');
  assert.equal(claimed.bundle.results[0].metrics.af,164);
  check('BOM CRLF file SHA preserved; forged author flags and uploaded metrics cannot confer reproduction');

  const wrong=structuredClone(template);wrong.scenario.flights[0].etot=61;
  await page.locator('#replication-json').fill(JSON.stringify(wrong));assert.equal(await page.locator('#replication-result').textContent(),'');
  const mismatch=(await run()).data;assert.equal(mismatch.gates.table4.status,'fail');assert.equal(mismatch.bundle,null);
  assert(await page.locator('#replication-replay').isDisabled());
  check('Table4 cell mismatch is reported without silently repairing or solving altered data');
  const missing=structuredClone(template);delete missing.scenario.flights[0].ordinary;
  await page.locator('#replication-json').fill(JSON.stringify(missing));const refused=(await run()).data;
  assert.equal(refused.gates.input.status,'fail');assert.equal(refused.bundle,null);
  check('Missing passenger input is rejected; no default values are invented');

  let release,held=false;const hold=new Promise(resolve=>{release=resolve;});
  await page.route('**/api/huang/replication',async route=>{const response=await route.fetch();held=true;await hold;await route.fulfill({response});});
  await page.locator('#replication-json').fill(JSON.stringify(template));await page.locator('#replication-run').click();await until(()=>held,'real held response');
  await page.locator('#replication-json').fill('{');release();await page.waitForFunction(()=>document.querySelector('#huang-replication').getAttribute('aria-busy')==='false');
  assert.equal(await page.locator('#replication-result').textContent(),'');assert(await page.locator('#replication-run').isDisabled());
  await page.unroute('**/api/huang/replication');
  check('Changing input while real request is in flight prevents obsolete result publication');
  await page.locator('#replication-use-template').click();await run();
  await page.locator('.replication-editor-details>summary').click();
  for(const width of [1920,1366,800]){await page.setViewportSize({width,height:900});await overflow('replication'+width);if(width===1366)await screen('replication-1366.png');}
  check('Comparison layout fits1920 1366 and800px');

  await page.setViewportSize({width:1920,height:1080});
  const limited=JSON.parse(fs.readFileSync(path.join(app,'evidence/huang-2026-10-20/engine-suite/cases/duration-4.json'),'utf8'));
  await tab('scenario');await page.locator('#input-json').fill(JSON.stringify(limited.scenario));
  await page.waitForFunction(()=>document.getElementById('run-status').dataset.state==='error'&&document.getElementById('run-status').textContent.includes('Chạm giới hạn'),{},{timeout:90000});
  await tab('algorithm');await page.locator('[data-phase="3"]').click();
  const text=await page.locator('#phase3-content').textContent();
  assert(text.includes('Chưa hoàn tất'));assert(!text.includes('Không có đường E-MIT'));assert(!text.includes('Màu xanh: đường solver đã chọn'));
  await screen('phase3-resource-limit-corrected.png');
  check('Real resource-limited phase3 is described as unfinished rather than infeasible');
  assert.equal(result.page_errors.length,0);assert.equal(result.console_errors.length,0);assert.equal(result.external.length,0);
  check('No JavaScript console or external page network errors');
  result.passed=true;
 }catch(error){result.passed=false;result.failure=error.stack;process.stderr.write(error.stack+'\n');process.exitCode=1;if(page)try{await screen('failure.png');}catch{}}
 finally{
  result.finished_at=new Date().toISOString();
  for(let i=0;i<result.requests.length;i++){const record=result.requests[i],prefix='comparison-'+String(i+1).padStart(2,'0');fs.writeFileSync(path.join(out,prefix+'-request.json'),JSON.stringify(record.body,null,2));if(record.data)fs.writeFileSync(path.join(out,prefix+'-report.json'),JSON.stringify(record.data,null,2));record.request_file=prefix+'-request.json';record.report_file=record.data?prefix+'-report.json':null;delete record.body;delete record.data;}
  fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(result,null,2));if(browser)await browser.close();
 }
})();

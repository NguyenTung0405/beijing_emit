/* Real installed Edge, live Python jobs, no numerical fixture interception. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base=process.env.EMIT_TEST_BASE||'http://127.0.0.1:8891';
const out=path.resolve(__dirname,'../evidence/huang-2026-10-20/browser');
fs.mkdirSync(out,{recursive:true});
const report={base,started_at:new Date().toISOString(),checks:[],jobs:[],runs:[],errors:[],console_errors:[],external:[],screenshots:[],downloads:[],viewports:[],limitations:['Installed Microsoft Edge headless; does not imply human approval of presentation experience.','Page network restricted to loopback; operating-system traffic is outside this test.']};
let browser,context,page;
const check=(name,extra={})=>{report.checks.push({name,passed:true,...extra});process.stdout.write(name+'\n');};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,message,timeout=70000){const end=Date.now()+timeout;while(Date.now()<end){const value=await fn();if(value)return value;await wait(100);}throw new Error('Timed out: '+message);}
async function finished(){await page.waitForFunction(()=>!document.getElementById('huang-run').disabled,{},{timeout:120000});}
async function tab(name){await page.locator('nav [data-tab="'+name+'"]').click();}
async function screen(name){await page.screenshot({path:path.join(out,name),fullPage:true,animations:'disabled'});report.screenshots.push(name);}
async function overflow(label){const v=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth,active:document.querySelector('.tab.active')?.id}));report.viewports.push({label,...v});assert(v.document<=v.width+1,JSON.stringify(v));}
async function download(id){const event=page.waitForEvent('download');await page.locator('#'+id).click();const file=await event;const name=file.suggestedFilename();await file.saveAs(path.join(out,name));report.downloads.push(name);return fs.readFileSync(path.join(out,name),'utf8');}

(async()=>{
  try{
    browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
    report.browser_version=browser.version();
    context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
    await context.route('**/*',route=>{const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();report.external.push(url.href);return route.abort('internetdisconnected');});
    page=await context.newPage();
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')report.console_errors.push(m.text());});
    page.on('response',async response=>{
      if(response.request().method()!=='POST')return;
      if(response.url()===base+'/api/run')try{report.runs.push({status:response.status(),data:await response.json()});}catch{}
      if(['/api/huang/jobs','/api/huang/benchmark'].some(s=>response.url()===base+s))try{report.jobs.push({status:response.status(),initial:await response.json()});}catch{}
    });
    await page.goto(base+'/lab',{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.getElementById('run-status').dataset.state==='verified');
    assert.equal(JSON.parse(await page.locator('#input-json').inputValue()).id,'hand');
    check('S02 remains the initial hand-check fixture');
    await tab('paper');await page.locator('#huang-run').waitFor();
    assert.equal(await page.locator('.huang-reference').getAttribute('open'),null);
    await overflow('Huang initial1920');
    check('Research controls visible with source details collapsed');

    await page.locator('#huang-run').click();await finished();
    assert.equal(await page.locator('#huang-error').isVisible(),false);
    const mainJob=report.jobs.at(-1).initial;
    const main=await (await page.request.get(base+'/api/huang/jobs/'+mainJob.id)).json();
    assert.equal(main.status,'completed');assert.equal(main.cases.length,1);
    assert.equal(main.cases[0].methods[0].metrics.af,164);
    assert.equal(main.cases[0].methods[0].verification_status,'pass');
    check('Main Huang job uses genuine solver and verifier',{case:main.cases[0]});
    const mainBars=await page.locator('#huang-chart svg').innerHTML();
    await page.locator('#huang-metric').selectOption('load');
    assert.notEqual(await page.locator('#huang-chart svg').innerHTML(),mainBars);
    assert((await page.locator('#huang-case-table').textContent()).includes('282'));
    check('Metric selection changes computed chart and table');
    const exported=JSON.parse(await download('huang-export-json'));
    assert.equal(exported.study.cases[0].input_sha256,main.cases[0].input_sha256);
    const csv=await download('huang-export-csv');assert(csv.includes('objective_exact'));assert(csv.includes('E-MIT'));
    const raw=JSON.parse(await download('huang-export-case'));assert.equal(raw.scenario.flights.length,184);assert(raw.results[0].trace.length===3);
    if(await page.locator('#huang-export-svg').count()){const svg=await download('huang-export-svg');assert(svg.includes('<svg'));assert(svg.includes('tổng hợp'));}
    check('JSON CSV full-case and SVG exports contain actual provenance and exact metrics');
    await screen('main-huang-1920.png');

    await page.locator('#huang-suite').selectOption('all');await page.locator('#huang-run').click();
    await page.waitForFunction(()=>document.getElementById('huang-run').disabled);
    await tab('simulation');
    await page.locator('#scenario-select').selectOption('2');
    await until(()=>report.runs.find(r=>r.data.scenario.id==='recovery'),'S03 interactive solve');
    await page.waitForFunction(()=>document.getElementById('run-status').dataset.state==='verified');
    assert.equal(JSON.parse(await page.locator('#input-json').inputValue()).id,'recovery');
    check('S03 remains interactive while research sweep runs in background');
    await tab('paper');await finished();
    assert.equal(await page.locator('#huang-error').isVisible(),false);
    const allJob=report.jobs.at(-1).initial;
    const all=await (await page.request.get(base+'/api/huang/jobs/'+allJob.id)).json();
    assert.equal(all.status,'completed');assert.equal(all.cases.length,16);
    assert.equal(all.cases.filter(c=>c.methods[0].status==='ok').length,14);
    assert.equal(all.cases.filter(c=>c.methods[0].status==='resource_limit').length,2);
    fs.writeFileSync(path.join(out,'job-all.json'),JSON.stringify(all,null,2));
    check('All16 actual cases finish with14 E-MIT schedules and2 explicit resource limits');
    await page.locator('#huang-chart-suite').selectOption('capacity');
    assert.equal(await page.locator('#huang-case-table tbody tr').count(),11);
    await page.locator('#huang-metric').selectOption('cost');
    await page.locator('[data-huang-case="capacity-25"]').click();
    assert((await page.locator('#huang-case-detail').textContent()).includes('25'));
    await screen('capacity-cost-1920.png');
    check('Capacity sweep has11 selectable cases with actual chart');

    const selected=all.cases.find(c=>c.id==='capacity-25'),count=report.runs.length;
    await page.locator('#huang-load-case').click();
    await page.waitForFunction(sha=>document.getElementById('run-provenance').textContent.includes(sha),selected.input_sha256);
    assert.equal(await page.locator('.tab.active').getAttribute('id'),'simulation');
    assert.deepEqual(JSON.parse(await page.locator('#input-json').inputValue()).capacities,[30,25]);
    await wait(700);assert.equal(report.runs.length,count,'Replay must use the saved bundle rather than launch another solve');
    await page.locator('#reset-preset').click();
    await until(()=>report.runs.slice(count).find(r=>r.data.scenario.id==='huang-capacity-25'),'reset research case');
    assert.deepEqual(JSON.parse(await page.locator('#input-json').inputValue()).capacities,[30,25]);
    check('Selected case replays exact SHA without recalculation and resets to same case');

    await tab('paper');await page.locator('#huang-chart-suite').selectOption('duration');
    assert.equal(await page.locator('#huang-case-table tbody tr').count(),4);
    assert((await page.locator('#huang-case-table').textContent()).includes('Chạm giới hạn'));
    assert((await page.locator('#huang-case-table').textContent()).includes('Chưa đủ chứng cứ'));
    await page.locator('[data-huang-case="duration-4"]').click();
    assert((await page.locator('#huang-case-detail').textContent()).includes('250000'));
    await screen('duration-limits-1920.png');
    check('Duration plot retains verifierunknown and resource-limit gaps');

    await page.locator('#huang-benchmark').click();await finished();
    const oracle=report.jobs.at(-1).initial;
    const cert=await (await page.request.get(base+'/api/huang/jobs/'+oracle.id)).json();
    assert.equal(cert.benchmark.status,'pass');assert.equal(cert.benchmark.matrices,406800);
    assert.equal(cert.benchmark.emit_globally_optimal,false);assert.equal(cert.benchmark.gap_exact,'262481/1040');
    assert((await page.locator('#huang-benchmark-result').textContent()).includes('252,3856'));
    assert.equal(await page.locator('#huang-case-table tbody tr').count(),4,'benchmark preserves existing study');
    check('Full-domain certificate is separate and shows nonzero E-MIT gap',{benchmark:cert.benchmark});
    await screen('oracle-1920.png');
    await page.setViewportSize({width:1366,height:768});await overflow('Huang1366');await screen('huang-1366.png');
    await page.setViewportSize({width:800,height:900});await overflow('Huang800');
    await page.setViewportSize({width:1920,height:1080});
    check('Research layout fits1920 1366 and800px');
    const jobCount=report.jobs.length;
    await page.reload({waitUntil:'networkidle'});await tab('paper');
    await page.waitForFunction(()=>document.getElementById('huang-case-table').querySelectorAll('tbody tr').length===4&&document.getElementById('huang-benchmark-result').textContent.includes('252,3856'));
    assert.equal(report.jobs.length,jobCount,'Restoring a job must not start a new research run');
    check('Reload restores selected research group and benchmark without recomputation');
    await tab('simulation');await page.locator('#scenario-select').selectOption('1');
    await page.waitForFunction(()=>JSON.parse(document.getElementById('input-json').value).id==='hand'&&document.getElementById('run-status').dataset.state==='verified');
    assert.equal(await page.locator('#problem-demand').textContent(),'5');
    check('S02 still returns to five-flight hand-check after experiments');
    assert.equal(report.errors.length,0);assert.equal(report.console_errors.length,0);assert.equal(report.external.length,0);
    check('No page errors console errors or external page requests');
    report.passed=true;
  }catch(error){report.passed=false;report.failure=error.stack;process.stderr.write(error.stack+'\n');if(page)try{await screen('failure.png');}catch{}process.exitCode=1;}
  finally{report.finished_at=new Date().toISOString();fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();}
})();

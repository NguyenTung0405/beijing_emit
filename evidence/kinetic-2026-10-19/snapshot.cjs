// QA only: baseline hashes, real localhost API payloads and Edge screenshots.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const phase=process.argv[2]||'before',root=path.resolve(__dirname,'../..'),out=path.join(__dirname,phase),base='http://127.0.0.1:8880';
fs.mkdirSync(out,{recursive:true});
const protectedFiles=['model.py','solver.py','verifier.py','scenarios.py','teaching.py','server.py','launch.py','web/story.html','web/story/main.js','web/story/copy.js','web/story/charts.js','web/story/story.css'];
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const previousLocks=JSON.parse(fs.readFileSync(path.join(root,'evidence/concise-2026-10-19/before/story-locks.json'),'utf8')).protected_content;
const lockedPointChecks=Object.fromEntries(Object.entries(previousLocks).map(([key,value])=>{
 const name=key.startsWith('server_')?'server.py':key.startsWith('launch_')?'launch.py':key==='index_story_link'?'web/index.html':key==='README_step_3'?'README.md':'docs/CHANGELOG.md';
 return [key,Array.isArray(value)?value.every(item=>read(name).includes(item)):read(name).includes(value)];
}));
const report={phase,started_at:new Date().toISOString(),url:base+'/lab',protected_sha256:Object.fromEntries(protectedFiles.map(file=>[file,digest(file)])),lockedPointChecks,prior_protected_content:previousLocks,screenshots:[],runs:[],page_errors:[],external_requests:[],notes:['Real installed Edge headless, localhost only.','API results originate from the unchanged Python server.']};
let browser;
(async()=>{try{
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});report.browser_version=browser.version();
 const context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();report.external_requests.push(url.href);return route.abort();});
 const page=await context.newPage();page.on('pageerror',e=>report.page_errors.push(e.message));
 const pending=new Map();page.on('request',request=>{if(request.url()===base+'/api/run'){const record={input:request.postDataJSON()};report.runs.push(record);pending.set(request,record);}});
 page.on('response',async response=>{const record=pending.get(response.request());if(record){record.status=response.status();record.data=await response.json();}});
 await page.goto(report.url,{waitUntil:'networkidle'});await page.waitForFunction(()=>['verified','no-candidates'].includes(document.getElementById('run-status')?.dataset.state));
 for(const viewport of [{width:1920,height:1080},{width:1366,height:768}]){
  await page.setViewportSize(viewport);await page.evaluate(()=>scrollTo(0,0));const prefix=`edge-${viewport.width}x${viewport.height}-s02`;
  await page.screenshot({path:path.join(out,prefix+'-top.png')});await page.screenshot({path:path.join(out,prefix+'-full.png'),fullPage:true});
  report.screenshots.push({viewport,top:prefix+'-top.png',full:prefix+'-full.png',dimensions:await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}))});
 }
 report.passed=!report.page_errors.length&&Object.values(lockedPointChecks).every(Boolean);
}catch(error){report.passed=false;report.failure=error.stack;process.exitCode=1;}finally{
 report.finished_at=new Date().toISOString();report.runs=report.runs.map((r,i)=>{const prefix=`api-${i+1}-${r.input.id}`;fs.writeFileSync(path.join(out,prefix+'-input.json'),JSON.stringify(r.input,null,2));if(r.data)fs.writeFileSync(path.join(out,prefix+'-response.json'),JSON.stringify(r.data,null,2));return {id:r.input.id,sha:r.data?.run.input_sha256,input_file:prefix+'-input.json',response_file:prefix+'-response.json',status:r.status};});
 fs.writeFileSync(path.join(out,'snapshot-report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();process.stdout.write(JSON.stringify({phase,passed:report.passed,lockedPointChecks,runs:report.runs,failure:report.failure})+'\n');
}})();

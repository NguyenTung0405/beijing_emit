const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {chromium}=require('C:/Users/Tung Nguyen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const phase=process.argv[2]||'before';
const destination=path.join(__dirname,phase);fs.mkdirSync(destination,{recursive:true});
const appRoot=path.resolve(__dirname,'../..');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(appRoot,file))).digest('hex');
const protectedFiles=['web/story.html','web/story/main.js','web/story/copy.js','web/story/charts.js','web/story/story.css','model.py','solver.py','verifier.py','scenarios.py'];
const report={phase,started_at:new Date().toISOString(),url:'http://127.0.0.1:8880/lab',protected_sha256:Object.fromEntries(protectedFiles.map(file=>[file,hash(file)])),snapshots:[],errors:[],external:[]};
(async()=>{let browser;try{
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});report.browser_version=browser.version();
 const context=await browser.newContext({viewport:{width:1920,height:1080},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();report.external.push(url.href);return route.abort();});
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(report.url,{waitUntil:'networkidle'});
 await page.waitForFunction(()=>['verified','no-candidates'].includes(document.getElementById('run-status')?.dataset.state));
 const count=()=>page.evaluate(()=>{
   const body=document.body.innerText,simulation=document.getElementById('simulation').innerText;
   const words=text=>text.split(/\s+/u).filter(Boolean).length;
   return {body_visible_words:words(body),simulation_visible_words:words(simulation),body_characters:body.length,simulation_characters:simulation.length,
     body_text:body,simulation_text:simulation,viewport:{width:innerWidth,height:innerHeight},document_width:document.documentElement.scrollWidth,
     collapsed_details:[...document.querySelectorAll('details')].filter(el=>!el.open).length};
 });
 for(const size of [{width:1920,height:1080},{width:1366,height:768}]){
   await page.setViewportSize(size);await page.evaluate(()=>scrollTo(0,0));const measurement=await count();
   const prefix=`edge-${size.width}x${size.height}-s02`;await page.screenshot({path:path.join(destination,prefix+'-top.png')});await page.screenshot({path:path.join(destination,prefix+'-full.png'),fullPage:true});
   report.snapshots.push({...measurement,top:prefix+'-top.png',full:prefix+'-full.png'});
 }
 report.passed=report.errors.length===0;
}catch(error){report.passed=false;report.error=error.stack;process.exitCode=1;}finally{report.finished_at=new Date().toISOString();fs.writeFileSync(path.join(destination,'snapshot-report.json'),JSON.stringify(report,null,2));if(browser)await browser.close();process.stdout.write(JSON.stringify({phase,passed:report.passed,browser:report.browser_version,words:report.snapshots.map(s=>({viewport:s.viewport,body:s.body_visible_words,simulation:s.simulation_visible_words})),destination})+'\n');}})();

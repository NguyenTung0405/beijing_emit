// Source-level DOM shim, NOT a browser or visual acceptance test.
// Only DOM operations used by this app are modeled. No CSS/layout/accessibility engine.
import assert from 'node:assert/strict';
let chunks=[];for await(const c of process.stdin)chunks.push(c);
const config=JSON.parse(Buffer.concat(chunks));
const decode=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
class Element{
  constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.children=[];this.listeners={};this.parentElement=null;this.style={};this._text='';this._html='';this._value=null;this.hidden='hidden'in attrs;this.disabled='disabled'in attrs;}
  get id(){return this.attrs.id||'';} set id(v){this.attrs.id=v;}
  get dataset(){const key=k=>'data-'+String(k).replace(/[A-Z]/g,c=>'-'+c.toLowerCase());return new Proxy({}, {get:(_,k)=>this.attrs[key(k)],set:(_,k,v)=>{this.attrs[key(k)]=String(v);return true;}});}
  get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
  get classList(){return {toggle:(name,on)=>{let s=new Set(this.className.split(/\s+/).filter(Boolean));if(on??!s.has(name))s.add(name);else s.delete(name);this.className=[...s].join(' ');},add:name=>this.classList.toggle(name,true),remove:name=>this.classList.toggle(name,false),contains:name=>this.className.split(/\s+/).includes(name)};}
  setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
  get value(){if(this._value!==null)return this._value;if(this.tagName==='SELECT'){let o=this.querySelectorAll('option');return (o.find(x=>'selected'in x.attrs)||o[0])?.value||'';}return this.attrs.value??(this.tagName==='OPTION'?this.textContent:'');}
  set value(v){this._value=String(v);}
  get selectedOptions(){return this.querySelectorAll('option').filter(o=>o.value===this.value);}
  get selectedIndex(){return this.querySelectorAll('option').findIndex(o=>o.value===this.value);}set selectedIndex(i){this.value=this.querySelectorAll('option')[i]?.value??'';}
  get max(){return this.attrs.max;}set max(v){this.attrs.max=String(v);}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}set textContent(v){this._text=String(v);this.children=[];this._html='';}
  get innerHTML(){return this._html;}set innerHTML(v){this._html=String(v);this._text='';this.children=[];if(this.tagName==='SELECT')this._value=null;parse(String(v),this);}
  append(node){if(node.parentElement)node.parentElement.children=node.parentElement.children.filter(x=>x!==node);this.children.push(node);node.parentElement=this;}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  async fire(type,extra={}){const e={type,target:this,key:'',preventDefault(){},...extra};for(const fn of this.listeners[type]||[])await fn.call(this,e);}
  click(){return this.fire('click');}
  querySelectorAll(selector){return query(this,selector);}querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
}
function descendants(root){return root.children.flatMap(c=>[c,...descendants(c)]);}
function matches(e,selector){
  if(selector.startsWith('.'))return e.classList.contains(selector.slice(1));
  if(selector.startsWith('#'))return e.id===selector.slice(1);
  const attr=selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
  if(attr)return attr[1]in e.attrs&&(attr[2]===undefined||e.attrs[attr[1]]===attr[2]);
  if(/^[\w-]+$/.test(selector))return e.tagName.toLowerCase()===selector.toLowerCase();
  throw Error('Unsupported DOM-shim selector: '+selector);
}
function query(root,selector){const selectors=selector.split(',').map(s=>s.trim().split(/\s+/));return descendants(root).filter(e=>selectors.some(parts=>{if(!matches(e,parts.at(-1)))return false;let p=e.parentElement;for(let i=parts.length-2;i>=0;i--){while(p&&!matches(p,parts[i]))p=p.parentElement;if(!p)return false;p=p.parentElement;}return true;}));}
function parse(html,parent){
  const stack=[parent],voids=new Set(['meta','link','input','br','hr','img']);
  for(const token of html.match(/<!--[\s\S]*?-->|<![^>]*>|<[^>]+>|[^<]+/g)||[]){
    if(token.startsWith('<!'))continue;
    if(token.startsWith('</')){const tag=token.slice(2,-1).trim().toUpperCase();for(let i=stack.length-1;i>0;i--)if(stack[i].tagName===tag){stack.length=i;break;}continue;}
    if(token.startsWith('<')){const m=token.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/);if(!m)continue;const attrs={};for(const a of m[2].matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))attrs[a[1]]=decode(a[2]??a[3]??a[4]??'');const el=new Element(m[1],attrs);stack.at(-1).append(el);if(!voids.has(m[1].toLowerCase())&&!token.endsWith('/>'))stack.push(el);
    }else{const node=new Element('#text');node._text=decode(token);stack.at(-1).append(node);}
  }
}
const root=new Element('root');parse(config.html,root);
globalThis.document={body:query(root,'body')[0],getElementById:id=>descendants(root).find(e=>e.id===id)??null,querySelectorAll:s=>query(root,s),querySelector:s=>query(root,s)[0]??null,createElement:t=>new Element(t)};
globalThis.requestAnimationFrame=callback=>{globalThis.nextFrame=callback;return 1;};
const nativeFetch=globalThis.fetch,requests=[];
globalThis.fetch=async(path,options)=>{assert(String(path).startsWith('/'));const response=await nativeFetch(config.base+path,options);requests.push({path,status:response.status});return response;};
const modules={};
function moduleUrl(name){if(modules[name])return modules[name];let source=config.modules[name];assert(source,name);source=source.replace(/from '\/([^']+)'/g,(_,n)=>`from '${moduleUrl(n)}'`);return modules[name]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');}
await import(moduleUrl('app.js'));
const $=id=>{const el=document.getElementById(id);assert(el,'Missing element '+id);return el;};
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));await settle();
const selectScenario=async index=>{$('scenario-select').value=String(index);await $('scenario-select').fire('change');};
const calculate=async()=>{await $('run').fire('click');assert.equal($('computed').hidden,false,$('run-status').textContent);};
const checks=[];
assert.equal($('problem-normal').textContent,'7');assert.equal($('problem-demand').textContent,'5');assert.equal($('problem-capacity').textContent,'3');checks.push('S02 preview 7/5/3/+2');
await calculate();assert.match($('comparison').textContent,/đồng hạng/);assert.equal($('problem-gap').textContent,'+2');
const firstRun=$('run-status').textContent;
$('flight-count').value='4';await $('flight-count').fire('input');assert.equal($('computed').hidden,true);assert.match($('comparison').textContent,/tính lại/);assert.match($('phase1-content').textContent,/Tính một/);assert.equal(JSON.parse($('input-json').value).flights.length,4);checks.push('subset edit invalidates result/comparison/trace');
await calculate();assert.match($('period-inspector').textContent,/CTOT/);
await $('reset-preset').fire('click');await calculate();assert.match($('period-inspector').textContent,/CTOT/);checks.push('same-input recompute repopulates cleared inspector');
$('speed').value='1';await $('play').fire('click');nextFrame(0);nextFrame(1000);assert.equal($('time-label').textContent,'20:00:01');await $('play').fire('click');checks.push('playback one real second at 1x = one simulated second');
let q=document.querySelectorAll('[data-manual-corridor]');q[0].value='3';await q[0].fire('input');q[1].value='0';await q[1].fire('input');assert.equal($('manual-export').disabled,true);await $('manual-run').fire('click');assert.match($('manual-output').textContent,/679,47/);assert.equal($('manual-export').disabled,false);q[1].value='1';await q[1].fire('input');assert.equal($('manual-output').textContent,'');await $('manual-run').fire('click');assert.match($('manual-status').textContent,/Tổng quota/);checks.push('manual quota computed by API; edit clears output; invalid sum rejected');
await selectScenario(2);await calculate();
let cell=document.querySelectorAll('[data-v-corridor]').find(e=>e.dataset.vCorridor==='COR1'&&e.dataset.resource==='6');assert(cell);await cell.fire('click');assert.match($('value-probe').textContent,/73223\/15/);checks.push('S03 DP cell uses real pooled API exact cost');
assert.match($('comparison').textContent,/TD, AD/);assert.match($('load-post').textContent,/669,33/);
await document.querySelectorAll('[data-phase]').find(e=>e.dataset.phase==='2').fire('click');
let baffle=document.querySelectorAll('[data-baffle]')[0];baffle.value='1';await baffle.fire('input');assert.match($('baffle-display-0').textContent,/Bước 2/);
await document.querySelectorAll('[data-phase]').find(e=>e.dataset.phase==='3').fire('click');
await document.querySelectorAll('[data-path-index]')[0].fire('click');assert.match($('phase3-content').textContent,/Đang xem đường/);checks.push('baffle stepping and path inspection use backend trace');
let a=document.querySelectorAll('[data-flight]').find(e=>e.tagName==='TR'&&e.dataset.flight==='A02');await a.fire('click');assert.match($('selected-timeline').textContent,/A02/);$('scrub').value='18';await $('scrub').fire('input');$('method').value='Rate-based';await $('method').fire('change');assert.equal($('time-label').textContent,'20:18');assert.match($('flight-detail').textContent,/20:30/);checks.push('S03 losing metrics/oracle; selection and method switch preserve clock');
await selectScenario(4);await calculate();assert.match($('run-status').textContent,/rỗng/);assert(!document.querySelectorAll('option').filter(e=>e.parentElement?.id==='method').some(e=>e.value==='E-MIT'));checks.push('S05 empty E-MIT still exposes valid baselines and explanatory trace');
await selectScenario(5);await calculate();$('scrub').value='120';await $('scrub').fire('input');assert.equal($('problem-normal').textContent,'48');assert.equal($('problem-demand').textContent,'24');assert.equal($('problem-capacity').textContent,'48');assert.match($('period-inspector').textContent,/tồn đầu 56/);assert.match($('period-inspector').textContent,/tồn cuối 32/);checks.push('S06 recovery ledger matches backend');
await $('mode-research').fire('click');assert.equal(document.body.dataset.mode,'research');assert.equal($('study-controls').hidden,true);await $('mode-learn').fire('click');assert.equal($('study-controls').hidden,false);
const cap=document.querySelectorAll('[data-capacity]')[0];cap.value='23';await cap.fire('input');assert.equal($('computed').hidden,true);assert.equal(JSON.parse($('input-json').value).capacities[0],23);checks.push('capacity edit invalidates results; learn/research mode switches');
$('input-json').value='{';await $('input-json').fire('input');assert.equal($('problem-normal').textContent,'—');assert.equal($('computed').hidden,true);checks.push('invalid JSON clears preview and results');
await selectScenario(1);const pending=$('run').fire('click');$('input-json').value=JSON.stringify({...JSON.parse($('input-json').value),name:'changed while request pending'});await $('input-json').fire('input');await pending;assert.equal($('computed').hidden,true);checks.push('in-flight result discarded after input revision');
process.stdout.write(JSON.stringify({kind:'source-level DOM shim + live HTTP; no browser/layout engine',checks,requests,visual_acceptance:false}));

// Chạy story/main.js với DOM shim tối thiểu và HTTP thật của server cục bộ.
// Đây KHÔNG phải kiểm tra giao diện thị giác: không có CSS, layout hay a11y engine.
// Mục đích: bắt lỗi tham chiếu phần tử, trạng thái rỗng và câu chữ lệch hồ sơ.
import assert from 'node:assert/strict';

// Lỗi trong module data:URL in ra cả chuỗi base64; in riêng thông điệp cho dễ đọc.
const fail = err => {
  console.error('CLEAN_ERROR:', err?.message || err);
  console.error(String(err?.stack || '').split('\n').slice(0, 6).join('\n'));
  process.exit(1);
};
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

let chunks = [];
for await (const c of process.stdin) chunks.push(c);
const config = JSON.parse(Buffer.concat(chunks));

const decode = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

class Element {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.children = []; this.listeners = {};
    this.parentElement = null; this.style = {}; this._text = ''; this._html = ''; this._value = null;
    this.hidden = 'hidden' in attrs; this.disabled = 'disabled' in attrs;
  }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get dataset() {
    const key = k => 'data-' + String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
    return new Proxy({}, { get: (_, k) => this.attrs[key(k)], set: (_, k, v) => { this.attrs[key(k)] = String(v); return true; } });
  }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get classList() {
    return {
      toggle: (name, on) => { const s = new Set(this.className.split(/\s+/).filter(Boolean)); if (on ?? !s.has(name)) s.add(name); else s.delete(name); this.className = [...s].join(' '); },
      add: name => this.classList.toggle(name, true), remove: name => this.classList.toggle(name, false),
      contains: name => this.className.split(/\s+/).includes(name),
    };
  }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  get value() {
    if (this._value !== null) return this._value;
    if (this.tagName === 'SELECT') { const o = this.querySelectorAll('option'); return (o.find(x => 'selected' in x.attrs) || o[0])?.value || ''; }
    return this.attrs.value ?? (this.tagName === 'OPTION' ? this.textContent : '');
  }
  set value(v) { this._value = String(v); }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this._text = String(v); this.children = []; this._html = ''; }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this._text = ''; this.children = []; if (this.tagName === 'SELECT') this._value = null; parse(String(v), this); }
  append(node) { if (node.parentElement) node.parentElement.children = node.parentElement.children.filter(x => x !== node); this.children.push(node); node.parentElement = this; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  async fire(type, extra = {}) { const e = { type, target: this, key: '', preventDefault() {}, ...extra }; for (const fn of this.listeners[type] || []) await fn.call(this, e); }
  click() { return this.fire('click'); }
  scrollIntoView() {}
  getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  querySelectorAll(selector) { return query(this, selector); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

function descendants(root) { return root.children.flatMap(c => [c, ...descendants(c)]); }
function matches(e, selector) {
  if (selector.startsWith('.')) return e.classList.contains(selector.slice(1));
  if (selector.startsWith('#')) return e.id === selector.slice(1);
  const attr = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
  if (attr) return attr[1] in e.attrs && (attr[2] === undefined || e.attrs[attr[1]] === attr[2]);
  if (/^[\w-]+$/.test(selector)) return e.tagName.toLowerCase() === selector.toLowerCase();
  throw Error('Unsupported DOM-shim selector: ' + selector);
}
function query(root, selector) {
  const selectors = selector.split(',').map(s => s.trim().split(/\s+/));
  return descendants(root).filter(e => selectors.some(parts => {
    if (!matches(e, parts.at(-1))) return false;
    let p = e.parentElement;
    for (let i = parts.length - 2; i >= 0; i--) { while (p && !matches(p, parts[i])) p = p.parentElement; if (!p) return false; p = p.parentElement; }
    return true;
  }));
}
function parse(html, parent) {
  const stack = [parent], voids = new Set(['meta', 'link', 'input', 'br', 'hr', 'img']);
  for (const token of html.match(/<!--[\s\S]*?-->|<![^>]*>|<[^>]+>|[^<]+/g) || []) {
    if (token.startsWith('<!')) continue;
    if (token.startsWith('</')) { const tag = token.slice(2, -1).trim().toUpperCase(); for (let i = stack.length - 1; i > 0; i--) if (stack[i].tagName === tag) { stack.length = i; break; } continue; }
    if (token.startsWith('<')) {
      const m = token.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/); if (!m) continue;
      const attrs = {};
      for (const a of m[2].matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1]] = decode(a[2] ?? a[3] ?? a[4] ?? '');
      const el = new Element(m[1], attrs); stack.at(-1).append(el);
      if (!voids.has(m[1].toLowerCase()) && !token.endsWith('/>')) stack.push(el);
    } else {
      const node = new Element('#text'); node._text = decode(token); stack.at(-1).append(node);
    }
  }
}

const root = new Element('root');
parse(config.html, root);
globalThis.document = {
  body: query(root, 'body')[0],
  getElementById: id => descendants(root).find(e => e.id === id) ?? null,
  querySelectorAll: s => query(root, s),
  querySelector: s => query(root, s)[0] ?? null,
  createElement: t => new Element(t),
  addEventListener: () => {},
};
globalThis.location = { search: config.search || '', hash: '' };
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.innerHeight = 1080;
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.requestAnimationFrame = cb => { globalThis.nextFrame = cb; return 1; };

const nativeFetch = globalThis.fetch, requests = [];
globalThis.fetch = async (path, options) => {
  assert(String(path).startsWith('/'), 'story chỉ gọi API tương đối: ' + path);
  const response = await nativeFetch(config.base + path, options);
  requests.push({ path, status: response.status });
  return response;
};

const modules = {};
function moduleUrl(name) {
  if (modules[name]) return modules[name];
  let source = config.modules[name];
  assert(source, 'Thiếu module ' + name);
  source = source.replace(/from '\.\/([^']+)'/g, (_, n) => `from '/story/${n}'`);
  source = source.replace(/from '\/([^']+)'/g, (_, n) => `from '${moduleUrl(n)}'`);
  return modules[name] = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
}

await import(moduleUrl('story/main.js'));

const $ = id => { const el = document.getElementById(id); assert(el, 'Thiếu phần tử ' + id); return el; };
const settle = ms => new Promise(r => setTimeout(r, ms));
const waitIdle = async label => {
  for (let i = 0; i < 250; i++) {
    const state = $('run-status').dataset.state;
    if (state === 'ok') return;
    if (state === 'error') throw new Error(label + ' · ' + $('run-status').textContent);
    await settle(40);
  }
  throw new Error('Hết thời gian chờ: ' + label + ' · ' + $('run-status').textContent);
};

const checks = [];

// S02 là kịch bản mặc định
await waitIdle('tải S02');
assert.match($('ch1-headline').textContent, /5 chuyến cần đi, 3 slot còn lại/);
assert.match($('ch1-headline').textContent, /thiếu 2/);
assert.equal([...$('ch1-stats').querySelectorAll('.stat')].length, 3);
assert.match($('ch1-stats').textContent, /\+2/);
checks.push('chương 1 đọc đúng 5/3/+2 từ problemSnapshot');

assert.equal([...$('ch2-steps').querySelectorAll('.step')].length, 3);
assert.match($('ch2-verify').textContent, /Kiểm chứng độc lập: đạt/);
checks.push('chương 2 dựng đủ ba pha và dải kiểm chứng');

// Chuyển sang S03 để kiểm tra đánh đổi
$('scenario-select').value = '2';
await $('scenario-select').fire('change');
await waitIdle('chạy S03');
assert.match($('ch3-headline').textContent, /Chi phí giảm/);
assert.match($('ch3-headline').textContent, /tổng phút chậm tăng/);
const deltaRows = [...$('ch3-table').querySelectorAll('.dt-row')];
assert.equal(deltaRows.length, 6, 'một dòng tiêu đề + năm chỉ số');
assert.match($('ch3-scatter').innerHTML, /<svg/);
assert.match($('ch3-mech').textContent, /E-MIT rút/);
assert.match($('ch3-caveat').textContent, /Giới hạn phương pháp/);
checks.push('chương 3 nêu đúng đánh đổi S03 và khoảng cách oracle');

// Bảng chứng
assert.match($('ch4-table').textContent, /A01/);
assert.match($('ch4-table').textContent, /CTOT/);
assert.match($('ch4-chart').innerHTML, /<svg/);
assert.match($('provenance').textContent, /SHA/);
checks.push('chương 4 có bảng chuyến, biểu đồ kỳ và dấu SHA');

// S05: không có nghiệm thì không được báo thành công
$('scenario-select').value = '4';
await $('scenario-select').fire('change');
await waitIdle('chạy S05');
assert.match($('ch3-headline').textContent, /không có lịch/);
assert.match($('ch2-verify').textContent, /kiểm chứng/i);
checks.push('S05 hiển thị trạng thái không có nghiệm, không tô hồng');

// S06: quy mô lớn vẫn dựng được
$('scenario-select').value = '5';
await $('scenario-select').fire('change');
await waitIdle('chạy S06');
assert.match($('ch1-headline').textContent, /48|56/);
assert.equal([...$('ch4-table').querySelectorAll('tr')].length, 185, '184 chuyến + dòng tiêu đề');
checks.push('S06 184 chuyến dựng đủ bảng');

const failures = requests.filter(r => r.status >= 400);
assert.deepEqual(failures, [], 'Không được có request lỗi');

process.stdout.write(JSON.stringify({
  kind: 'source-level DOM shim + live HTTP; no browser/layout engine',
  checks, requests: requests.length, visual_acceptance: false,
}));

// Execute the page module with synthetic, in-memory NIfTI files and a stub DOM/worker.
// This checks application behavior, not GPU performance or browser accessibility.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { MODELS } from '../../viewer/public/vendor/brainchop-1.1.7/index.js';

const read = name => readFileSync(new URL('../../viewer/public/' + name, import.meta.url), 'utf8');
const html = read('open-scan.html'), source = read('open-scan.js');
const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), m => m[1]));
function setup(ways = {'mindmap-fast':['webgpu','webgl2'], mindsnap:['webgpu','webgl2']}) {
  const workers = [], store = new Map(), timers = new Map();
  class Stub {
    children = []; dataset = {}; listeners = {}; attrs = {}; textContent = '';
    style = { setProperty() {}, removeProperty() {} };
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'data-label') this.dataset.label = v; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(k, fn) { this.listeners[k] = fn; }
    append(x) { this.children.push(x); }
    replaceChildren(...c) { this.children = c; }
    querySelectorAll() { return this.children.flatMap(c => [c, ...c.querySelectorAll()]).filter(c => c.className === 'pick'); }
    get innerText() { return this.textContent + this.children.map(c => c.innerText).join(' '); }
    getContext() { return { createImageData: (x,y) => ({ data:new Uint8ClampedArray(4*x*y) }), putImageData() {} }; }
    focus() { this.focused = true; }
    scrollIntoView() {}
  }
  class Worker {
    constructor() { workers.push(this); }
    postMessage(m) { this.msg = m; }
    terminate() { this.stopped = true; }
    send(data) { this.onmessage({data}); }
  }
  const elements = Object.fromEntries([...ids].map(id => [id,new Stub()]));
  const get = id => { assert.ok(elements[id], 'Missing #' + id); return elements[id]; };
  get('blocked').hidden = get('s-look').hidden = true;
  const window = Object.assign(new Stub(), { Worker, DecompressionStream, isSecureContext:true });
  const env = {
    window, navigator:{userAgent:'Test'}, location:{protocol:'https:'}, Worker, Node:Stub,
    AbortController, DecompressionStream, setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); }, requestAnimationFrame(fn) { fn(); }, cancelAnimationFrame() {},
    sessionStorage: { setItem:(k,v)=>store.set(k,v), getItem:k=>store.get(k), removeItem:k=>store.delete(k) },
    document:{ getElementById:get, querySelector:()=>new Stub(), createElement:()=>new Stub(),
      createTextNode:t=>Object.assign(new Stub(),{textContent:t}) }
  };
  const api = runInNewContext(source + '\n({passesQuality,describeLabels, state:()=>({scan,results,job,lab})})',env);
  workers[0].send({type:'checked',ways});
  async function open(hole) {
    get('file').files = [new File([gzipSync(fixture(null,false,hole))], 'PRIVATE_NAME.nii.gz')];
    await get('file').listeners.change();
    assert.equal(get('s-ready').hidden,false,get('choose-msg').textContent);
    assert.doesNotMatch(get('ready-file').textContent,/PRIVATE_NAME/);
    get('is-t1').listeners.change({target:{checked:true}});
    get('start').listeners.click();
  }
  return { api, get, workers, store, window, timers, open };
}
function fixture(model, bad = false, hole = false) {
  const k=96, b=new ArrayBuffer(352+k**3), v=new DataView(b), a=new Uint8Array(b,352);
  v.setInt32(0,348,true); v.setInt16(40,3,true);
  for (const o of [42,44,46]) v.setInt16(o,k,true);
  for (const o of [76,80,84,88,280,300,320]) v.setFloat32(o,1,true);
  v.setFloat32(108,352,true); v.setUint8(123,2);
  for (const o of [252,254]) v.setInt16(o,1,true);
  v.setInt16(70,2,true); v.setInt16(72,8,true); new Uint8Array(b,344,4).set([110,43,49,0]);
  for (let z=3;z<93;z++) for(let y=3;y<93;y++) for(let x=3;x<93;x++) {
    const bright = x<48;
    a[x+k*(y+k*z)] = !model ? (bright?200:100) : model==='mindsnap' ? (bright!==bad?85:2) : (bright!==bad?1:2);
    if (hole === 'thin' || hole === 'both') { if (z%6<2 && (x>=60 && x<80 || hole === 'both' && x>=16 && x<36)) a[x+k*(y+k*z)] = 20; }
    else if (hole && Math.max(Math.abs(x-70),Math.abs(y-48),Math.abs(z-48))<8) a[x+k*(y+k*z)] = 20;
  }
  return b;
}
const done = (model,bad) => ({type:'done',image:fixture(model,bad),colormap:MODELS[model].colormap});
test('page and cache use the local module, links and IDs exist, no inline scripts or feedback', () => {
  assert.match(html,/script-src 'self';/); assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<script(?![^>]*src=)|data-feedback|feedback\.js/);
  for (const [,file] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) assert.ok(read(file).length);
  for (const [,id] of source.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.has(id),id);
  assert.match(read('sw.js'),/"\.\/open-scan\.js"/);
});
test('both colormaps preserve sides and review tags', () => {
  const {api} = setup();
  for (const [model,labels,weak,unchecked] of [['mindmap-fast',17,2,1],['mindsnap',103,25,13]]) {
    const rows = api.describeLabels(MODELS[model].colormap,model).filter(Boolean);
    assert.equal(rows.length,labels);
    assert.equal(rows.filter(r=>r.trust==='lower overlap').length,weak);
    assert.equal(rows.filter(r=>r.trust==='not checked').length,unchecked);
    if (model==='mindsnap') {
      assert.equal(rows[0].side,'Left'); assert.equal(rows[34].side,'Right');
      assert.equal(rows.filter(r=>r.trust==='borderline').length,6);
    }
  }
});
test('open gzip, run both models, display labels only, then remove state on navigation',async () => {
  const {open,get,workers,store,window,api,timers} = setup();
  await open();
  const w = workers.at(-1);
  assert.equal(new DataView(w.msg.scan).getInt16(252,true),0);
  assert.equal(new DataView(api.state().scan.raw).getInt16(252,true),1);
  assert.deepEqual([...store.values()],['mindmap-fast']);
  w.send(done('mindmap-fast'));
  assert.equal(get('s-look').hidden,false);
  assert.equal(get('tbl-body').children.length,17);
  get('run-snap').listeners.click();
  workers.at(-1).send(done('mindsnap'));
  assert.equal(get('tbl-body').children.length,56);
  assert.doesNotMatch(get('tbl-body').innerText,/\bmL\b|Not found/);
  assert.equal(store.size,0);
  window.listeners.pagehide(); window.listeners.pageshow({persisted:true});
  assert.equal(api.state().scan,null); assert.equal(api.state().lab,null);
  assert.equal(get('scan').width,16); assert.equal(get('tbl-body').children.length,0);
  assert.equal(get('s-choose').hidden,false); assert.equal(timers.size,0);
});
test('failed checks withhold a result and leave a usable first model after the second fails',async()=>{
  const {open,get,workers,api} = setup(); await open();
  workers.at(-1).send(done('mindmap-fast',true));
  assert.equal(get('s-failed').hidden,false); assert.equal(get('retry').hidden,true);
  assert.equal(api.state().lab,null); assert.equal(get('tbl-body').children.length,0);
  get('other-2').listeners.click(); await open();
  workers.at(-1).send(done('mindmap-fast'));
  get('run-snap').listeners.click(); workers.at(-1).send(done('mindsnap',true));
  assert.equal(get('back-result').hidden,false);
  get('back-result').listeners.click(); assert.equal(get('tbl-body').children.length,17);
  for (const [cut,total] of [[true,1000],[false,599],[false,2201],[false,NaN]])
    assert.equal(api.passesQuality({likeT1:true,cut,total}),false);
});
test('a large fluid-dark area labeled as brain is shown with a warning, and the warning leaves with the scan',async()=>{
  const {open,get,workers} = setup(); await open();
  workers.at(-1).send(done('mindmap-fast')); assert.equal(get('fluid').hidden,true);
  get('other-3').listeners.click(); await open(true);
  workers.at(-1).send(done('mindmap-fast'));
  assert.equal(get('s-look').hidden,false); assert.equal(get('fluid').hidden,false);
  get('other-3').listeners.click(); assert.equal(get('fluid').hidden,true);
});
test('thin dark damage on one side also brings the warning, the same on both sides does not',async()=>{
  for (const [hole,warned] of [['thin',true],['both',false]]) {
    const {open,get,workers} = setup(); await open(hole);
    workers.at(-1).send(done('mindmap-fast'));
    assert.equal(get('s-look').hidden,false); assert.equal(get('fluid').hidden,!warned);
  }
});
test('cancel and pagehide ignore late results and clear timers and session markers',async()=>{
  const {open,get,workers,api,timers,store,window} = setup(); await open();
  const w=workers.at(-1); assert.deepEqual([...timers.values()].sort((a,b)=>a-b),[60000,300000]);
  w.send({type:'progress',stage:'inference',progress:.5}); assert.ok([...timers.values()].includes(90000));
  get('cancel').listeners.click(); assert.ok(w.stopped);
  w.send(done('mindmap-fast')); assert.equal(api.state().lab,null);
  get('start').listeners.click(); window.listeners.pagehide(); assert.ok(workers.at(-1).stopped);
  assert.equal(api.state().scan,null); assert.equal(timers.size,0); assert.equal(store.size,0);
});
// [code, message, is WebGL2 offered, is Try again offered]
const FAILURES = [
  ['no-webgpu','',true,true], ['no-adapter','requestAdapter returned null',true,true], ['no-f16','',true,true],
  ['initialization-failed','requestDevice failed',true,true], ['device-too-small','maxStorageBufferBindingSize',true,true],
  ['device-lost','GPU device was lost',true,true], ['inference-failed','shader error',true,true], ['memory','out of memory',true,true],
  ['inference-failed','timed out after 300000 ms',true,true], ['bad-input','no foreground',true,false],
  ['load','failed to fetch',false,true], ['inference-failed','HTTP 404',false,true]
];
test('after each WebGPU failure WebGL2 is a choice, and nothing switches by itself',async()=>{
  for (const [code,message,offer,retry] of FAILURES) {
    const {open,get,workers}=setup(); await open();
    assert.equal(workers.at(-1).msg.backend,'webgpu');
    const before=workers.length;
    workers.at(-1).send({type:'failed',code,message});
    assert.equal(get('s-failed').hidden,false,code); assert.equal(workers.length,before,'no run starts by itself: '+code);
    assert.equal(get('retry-old').hidden,!offer,code+' '+message); assert.equal(get('retry').hidden,!retry,code);
    assert.equal(/WebGL2/.test(get('failed-msg').textContent),offer,code);
    get('retry').listeners.click(); assert.equal(workers.at(-1).msg.backend,'webgpu','Try again keeps the path: '+code);
    if (!offer) continue;
    workers.at(-1).send({type:'failed',code,message});
    get('retry-old').listeners.click(); assert.equal(workers.at(-1).msg.backend,'webgl2',code);
    workers.at(-1).send({type:'failed',code,message}); assert.equal(get('retry-old').hidden,true,'no second offer: '+code);
    get('retry').listeners.click(); workers.at(-1).send(done('mindmap-fast')); assert.equal(get('s-look').hidden,false,code);
  }
});
test('no WebGL2 offer when the labels fail the image check or the computer has no WebGL2',async()=>{
  const a=setup(); await a.open(); a.workers.at(-1).send(done('mindmap-fast',true));
  assert.equal(a.get('retry-old').hidden,true); assert.equal(a.get('retry').hidden,true);
  const b=setup({'mindmap-fast':['webgpu'],mindsnap:['webgpu']}); await b.open();
  b.workers.at(-1).send({type:'failed',code:'device-lost',message:'lost'}); assert.equal(b.get('retry-old').hidden,true);
});

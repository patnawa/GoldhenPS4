// Exercise only the real HTML launcher. Appended console scripts are recorded,
// never evaluated. These tests cannot reproduce a PS4 kernel panic.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../dist/g2all/index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function run({firmware = '9.00', status = 1, appCache = true, ready = false,
              dirtySession = null, loadedSession = null} = {}) {
  const listeners = {};
  const cacheListeners = {};
  const scripts = [];
  const redirects = [];
  const message = {innerHTML: 'Loading GoldHEN', textContent: '', style: {}};
  const document = {
    readyState: ready ? 'complete' : 'loading',
    getElementById: () => ready ? message : null,
    addEventListener: (name, callback) => { (listeners[name] ||= []).push(callback); },
    createElement: () => ({}),
    head: {appendChild: script => scripts.push(script)},
  };
  const historyUrls = [];
  const reloads = [];
  const location = {replace: url => redirects.push(url), reload: () => reloads.push(true),
    search: '', hash: '', pathname: '/g2all/index.html'};
  const context = {document, navigator: {userAgent: firmware ? `Mozilla/5.0 (PlayStation 4 ${firmware})` : 'Chrome'},
    location, history: {replaceState: (state, title, url) => historyUrls.push(url)},
    URLSearchParams, setTimeout: fn => fn()};
  context.window = context;
  if (appCache) context.applicationCache = {status, addEventListener(name, callback) {
    (cacheListeners[name] ||= []).push(callback);
  }};
  if (ready) context.msgs = message;
  if (dirtySession !== null || loadedSession !== null) {
    context.sessionStorage = {getItem: name => (name === 'goldhen-console-dirty'
      ? (dirtySession ? '1700000000000' : null)
      : name === 'goldhen-loaded' ? (loadedSession ? '1700000000000' : null)
      : null)};
  }
  vm.createContext(context);
  vm.runInContext(source, context, {timeout: 1000});
  return {scripts, redirects, message, context, location, historyUrls, reloads,
    cacheEvent(name, status) { context.applicationCache.status = status;
      for (const callback of cacheListeners[name] || []) callback(); },
    ready() { ready = true; context.msgs = message; document.readyState = 'complete';
      for (const callback of listeners.DOMContentLoaded || []) callback(); }};
}

const tests = [
  ['Missing AppCache stops with a visible explanation', () => {
    const host = run({appCache: false}); host.ready();
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.innerHTML + host.message.textContent, /cache|browser/i);
  }],
  ['Unsupported cached firmware cannot remain at Loading', () => {
    const host = run({firmware: '6.72'}); host.ready();
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.innerHTML + host.message.textContent, /unsupported/i);
  }],
  ...[2, 3, 4, 5].map(status => [`Cache state ${status} cannot launch a console script`, () => {
    const host = run({status}); host.ready();
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.innerHTML + host.message.textContent, /cache|reopen|re-open|updat/i);
  }]),
  ['Launcher waits for its status element before loading console code', () => {
    const host = run(); assert.equal(host.scripts.length, 0);
    host.ready(); assert.equal(host.scripts.length, 1);
  }],
  ['Script load error is visible and does not retry', () => {
    const host = run(); host.ready(); host.scripts[0].onerror();
    assert.equal(host.scripts.length, 1);
    assert.match(host.message.innerHTML + host.message.textContent, /not found|failed|missing/i);
  }],
  ['Desktop never loads console code', () => {
    const host = run({firmware: null, appCache: false}); host.ready();
    assert.equal(host.scripts.length, 0); assert.match(host.message.innerHTML, /PS4/);
  }],
  ['A session flagged dirty by a committed Lapse run cannot relaunch the chain', () => {
    const host = run({firmware: '11.50', dirtySession: true}); host.ready();
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.innerHTML, /power the ps4 off/i);
  }],
  ['A clean session storage still launches the Lapse chain', () => {
    const host = run({firmware: '11.50', dirtySession: false}); host.ready();
    assert.equal(host.scripts.length, 1);
    assert.equal(host.scripts[0].src, 'slopkit/chain_lapse.js');
  }],
  ['A session marked loaded does not rerun the chain', () => {
    const host = run({firmware: '11.50', loadedSession: true}); host.ready();
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.innerHTML, /already loaded/i);
  }],
  ['No loaded marker still launches the Lapse chain', () => {
    const host = run({firmware: '11.50', dirtySession: false, loadedSession: false}); host.ready();
    assert.equal(host.scripts.length, 1);
  }],
  ['Uncached supported console opens the cache installer', () => {
    const host = run({status: 0}); host.ready();
    assert.deepEqual(host.redirects, ['cache900.html']); assert.equal(host.scripts.length, 0);
  }],
  ['Completed unchanged cache launches once despite duplicate events', () => {
    const host = run({status: 2}); host.ready();
    host.cacheEvent('noupdate', 1); host.cacheEvent('noupdate', 1); host.ready();
    assert.equal(host.scripts.length, 1);
  }],
  ['Offline update failure can use an existing complete idle cache', () => {
    const host = run({status: 2}); host.ready(); host.cacheEvent('error', 1);
    assert.equal(host.scripts.length, 1);
  }],
  ['Failed incomplete cache never launches', () => {
    const host = run({status: 3}); host.ready(); host.cacheEvent('error', 0);
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.textContent, /failed/i);
  }],
  ...['cached', 'updateready'].map(event => [event + ' reloads automatically into the new cache', () => {
    const host = run({status: 3}); host.ready(); host.cacheEvent(event, event === 'cached' ? 1 : 4);
    assert.equal(host.scripts.length, 0);
    assert.equal(host.reloads.length, 1);
    assert.match(host.message.textContent, /Loading New Version/i);
  }]),
  ['An idle cache that reports updateready reloads automatically', () => {
    const host = run({status: 1}); host.ready();
    host.cacheEvent('updateready', 4);
    assert.equal(host.reloads.length, 1);
    assert.match(host.message.textContent, /Cache Updated/i);
  }],
  ['Launcher baked manifest revisions match every cache manifest', () => {
    const revs = {};
    for (const m of ['505', '700', '900', 'css', 'slopkit']) {
      const text = fs.readFileSync(path.join(__dirname, '../dist/g2all/' + m + '.manifest'), 'utf8');
      revs[m] = parseInt(/revision (\d+)/.exec(text)[1], 10);
    }
    const inner = /var MANIFEST_REV = \{([^}]*)\}/.exec(source)[1];
    assert.deepEqual(JSON.parse('{' + inner + '}'), revs);
  }],
  ['Cache installer pages auto-open index.html once cached or updated', () => {
    for (const page of ['cache505.html', 'cache700.html', 'cache900.html', 'cachecss.html', 'cacheslopkit.html']) {
      const text = fs.readFileSync(path.join(__dirname, '../dist/g2all/' + page), 'utf8');
      assert.ok(text.includes('addEventListener("cached"'), page + ' cached listener');
      assert.ok(text.includes('addEventListener("updateready"'), page + ' updateready listener');
      assert.ok(text.includes('location.replace("index.html")'), page + ' returns to index.html');
    }
  }],
  ...[['5.05','505/exploit.js'],['5.07','505/exploit.js'],['7.00','700/alert.js'],
    ['8.52','700/alert.js'],['9.00','900/alert.js'],['9.60','900/alert.js'],
    ['10.00','css/main.js'],['11.02','css/main.js'],['11.50','slopkit/chain_lapse.js'],
    ['12.02','slopkit/chain_lapse.js'],['12.50','slopkit/chain_poops.js'],
    ['13.00','slopkit/chain_poops.js'],['13.02','slopkit/jb.js?v=22'],
    ['13.52','slopkit/jb.js?v=22'],['14.00','slopkit/jb.js?v=22'],
    ['14.01','slopkit/jb.js?v=22'],['14.02','slopkit/jb.js?v=22'],['14.04','slopkit/jb.js?v=22']].map(([firmware, src]) => [firmware + ' preserves its entry script', () => {
      const host = run({firmware}); host.ready();
      assert.equal(host.scripts.length, 1); assert.equal(host.scripts[0].src, src);
    }]),
  ['Front page lists the supported firmware, including 14.04', () => {
    assert.match(html, /class="fw">Supported firmware:[^<]*14\.00, 14\.02, 14\.04/);
    assert.match(html, /Supported firmware:[^<"]*14\.04/);
  }],
  ['14.04 injects the afunix chain query defaults before the module loads', () => {
    const host = run({firmware: '14.04'}); host.ready();
    assert.equal(host.scripts.length, 1); assert.equal(host.scripts[0].src, 'slopkit/jb.js?v=22');
    assert.ok(host.historyUrls.length >= 1, 'replaceState called');
    const q = new URLSearchParams(host.historyUrls[0].split('#')[1] || host.historyUrls[0].split('?')[1]);
    assert.equal(q.get('h1'), '1'); assert.equal(q.get('repl'), '1');
    assert.equal(q.get('verbose'), '1'); assert.equal(q.get('slots'), '5000000');
    assert.equal(q.get('primattempts'), '3');
  }],
  ['14.04 refuses to relaunch when the last attempt left the kernel patched', () => {
    const host = run({firmware: '14.04', dirtySession: true}); host.ready();
    assert.equal(host.scripts.length, 0);
    assert.match(host.message.innerHTML, /power the ps4 off/i);
  }],
  ['14.04 clean session (no dirty marker) still launches jb.js?v=22', () => {
    const host = run({firmware: '14.04', dirtySession: false, loadedSession: false}); host.ready();
    assert.equal(host.scripts.length, 1);
    assert.equal(host.scripts[0].src, 'slopkit/jb.js?v=22');
  }],
  ['14.01 and 14.02 do not get the 14.04 query injection', () => {
    for (const firmware of ['14.01', '14.02']) {
      const host = run({firmware}); host.ready();
      assert.equal(host.historyUrls.length, 0, firmware + ' should not rewrite its query');
      assert.equal(host.scripts[0].src, 'slopkit/jb.js?v=22');
    }
  }],
  ['SlopKit manifest caches the afterglow kernel stage, the 14.04 afunix chain and every FW 14 patch blob', () => {
    const m = fs.readFileSync(path.join(__dirname, '../dist/g2all/slopkit.manifest'), 'utf8');
    for (const need of ['slopkit\\afterglow.js', 'slopkit\\patches\\1400.bin',
      'slopkit\\patches\\1402.bin', 'slopkit\\ps4_offsets.js?v=5', 'slopkit\\jb.js?v=22',
      'slopkit\\chain_afunix.js?v=1', 'slopkit\\stages\\01_fire_bh.js',
      'slopkit\\stages\\02_hen_def.js', 'goldhen_2.4b19.bin']) {
      assert.ok(m.includes(need), need + ' missing from slopkit.manifest');
    }
  }],
  ...['6.72','8.60','9.99','11.03','12.10','13.01','14.03','99.00'].map(firmware => [firmware + ' stops before code loads', () => {
    const host = run({firmware}); host.ready(); assert.equal(host.scripts.length, 0);
    assert.match(host.message.textContent, /unsupported/i);
  }]),
];
let failures = 0;
for (const [name, check] of tests) {
  try { check(); console.log('PASS ' + name); }
  catch (error) { failures++; console.log('FAIL ' + name + ': ' + error.message); }
}
console.log(`${tests.length - failures}/${tests.length} passed; console scripts were not executed.`);
process.exitCode = failures ? 1 : 0;

// A browser without a window for the smoke simulation: it opens one page that has only our script in it, and gives that page a way to send numbers back.
// film/lib/browser.js does nearly the same, but it keeps its folders in build/film and starts without WebGPU. This one leaves build/ alone.
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), { spawn } = require('node:child_process');
const EXES = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];

// scripts: files the page loads, in this order. onData(name, Buffer): called for each post('name', bytes) of the page.
async function open(scripts, onData) {
  const exe = EXES.find(f => fs.existsSync(f)); if (!exe) throw new Error('no Edge or Chrome found');
  const page = `<!doctype html><meta charset="utf-8"><title>smoke</title><script>const post=(name,body)=>fetch('/out?name='+encodeURIComponent(name),{method:'POST',body});</script>${scripts.map((_, i) => `<script src="/${i}.js"></script>`).join('')}`;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/out') { const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => { onData(url.searchParams.get('name'), Buffer.concat(parts)); res.end(); }); return; }
    const m = /^\/(\d+)\.js$/.exec(url.pathname); if (m && scripts[m[1]]) { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(fs.readFileSync(scripts[m[1]])); }
    if (url.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page); }
    res.writeHead(404); res.end();
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-browser-'));
  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-webgpu', 'about:blank'], { stdio: 'ignore', windowsHide: true });
  const stop = () => { try { child.kill(); } catch {} }, gone = new Promise(r => child.once('exit', r)); process.on('exit', stop);
  let port; for (let i = 0; i < 300 && !port; i++) { await new Promise(r => setTimeout(r, 50)); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} } if (!port) throw new Error('the browser did not start');
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(), ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0, loaded; const wait = new Map(), load = new Promise(r => loaded = r);
  ws.onclose = () => { for (const p of wait.values()) p.no(new Error('the browser is gone')); wait.clear(); };
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } else if (m.method === 'Page.loadEventFired') loaded(); else if (m.method === 'Runtime.consoleAPICalled') console.log('  page:', ...m.params.args.map(a => a.value ?? a.description)); };
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` }); await load;
  return {
    run: async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    close: async () => { try { await Promise.race([send('Browser.close'), new Promise(r => setTimeout(r, 2000))]); } catch {} await Promise.race([gone, new Promise(r => setTimeout(r, 4000))]); stop(); server.closeAllConnections(); server.close();
      // The browser's helpers hold their files a moment longer than the browser itself, so its own new folder may need several tries.
      for (let i = 0; i < 20 && fs.existsSync(dir); i++) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { await new Promise(r => setTimeout(r, 250)); } } },
  };
}
module.exports = { open };

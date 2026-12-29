// A browser without a window, steered through the DevTools protocol, and a small file server for its pages.
// The server gives out this repository only, only to this PC (127.0.0.1), and only for as long as the script runs.
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), { spawn } = require('node:child_process');
const MOD = path.join(__dirname, '..', '..'), TMP = path.join(MOD, 'build', 'film', 'tmp');
const EXES = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

function serve(extra) { // extra(req, res, url) may answer first and then returns true
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x'); if (extra && extra(req, res, url)) return;
    const file = path.normalize(path.join(MOD, decodeURIComponent(url.pathname))), rel = path.relative(MOD, file);
    if (rel.startsWith('..') || path.isAbsolute(rel)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (e, s) => { if (e || !s.isFile()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-store' }); fs.createReadStream(file).pipe(res); });
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } })));
}

async function browser({ width = 1920, height = 1080, flags = [] } = {}) {
  const exe = EXES.find(f => fs.existsSync(f)); if (!exe) throw new Error('no Edge or Chrome found');
  fs.mkdirSync(TMP, { recursive: true }); const dir = fs.mkdtempSync(path.join(TMP, 'browser-'));
  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, `--window-size=${width},${height}`, '--force-device-scale-factor=1', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb', ...flags, 'about:blank'], { stdio: 'ignore', windowsHide: true });
  const stop = () => { try { child.kill(); } catch {} }; process.on('exit', stop);
  const portFile = path.join(dir, 'DevToolsActivePort'); let port; for (let i = 0; i < 200 && !port; i++) { await new Promise(r => setTimeout(r, 50)); try { port = fs.readFileSync(portFile, 'utf8').split('\n')[0]; } catch {} } if (!port) throw new Error('the browser did not start');
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(), ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const open = new Map(), on = {}; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = open.get(m.id); open.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } else (on[m.method] || []).forEach(f => f(m.params)); };
  const send = (method, params = {}) => new Promise((ok, no) => { open.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  (on['Runtime.exceptionThrown'] = []).push(p => console.error('page:', p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  (on['Runtime.consoleAPICalled'] = []).push(p => console.log('page:', ...p.args.map(a => a.value ?? a.description)));
  return {
    send, on: (m, f) => (on[m] ??= []).push(f),
    go: async url => { const done = new Promise(r => (on['Page.loadEventFired'] ??= []).push(r)); await send('Page.navigate', { url }); await done; },
    run: async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    shot: async (file, clip) => { const r = await send('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    close: async () => { try { await send('Browser.close'); } catch {} stop(); await new Promise(r => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} },
  };
}
module.exports = { serve, browser, MOD, TMP };

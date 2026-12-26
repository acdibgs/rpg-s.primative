// Screenshots of the site's real pages for the videos (used by video/gm/capture.js and video/players/capture.js).
// session(opts, fn): starts headless Edge or Chrome (and, with opts.serve, a small web server for that folder),
// then calls fn({ ev, open, shoot, viewport, url, manifest }). Each shot is saved as <out>/<name>.png at
// opts.scale device pixels per CSS pixel, and session() writes <out>/shots.json: for each shot its size in
// CSS pixels and the boxes of the controls a video highlights ({ key: [x, y, w, h] } inside the shot).
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };

/** A static file server for dir on a free local port: { url, close }. */
function serve(dir) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = path.normalize(path.join(dir, decodeURIComponent(req.url.split("?")[0])));
      if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
      fs.createReadStream(p).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() }));
  });
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map();
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { ok, fail } = pending.get(m.id); pending.delete(m.id); m.error ? fail(new Error(m.error.message)) : ok(m.result); } };
    ws.onerror = () => reject(new Error("cannot connect to the browser"));
    ws.onopen = () => resolve({ send: (method, params = {}) => new Promise((ok, fail) => { pending.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); }), close: () => ws.close() });
  });
}

/** The latest src/tools/gmv*.html. */
function latestGmTool(root) {
  const dir = path.join(root, "src", "tools");
  const v = f => f.match(/^gmv(\d+)\.(\d+)\.html$/);
  const files = fs.readdirSync(dir).filter(v).sort((a, b) => { const x = v(a), y = v(b); return x[1] - y[1] || x[2] - y[2]; });
  if (!files.length) throw new Error("no GM tool in src/tools");
  return path.join(dir, files[files.length - 1]);
}

async function session(opts, fn) {
  const { out, width = 1280, height = 900, scale = 1.5 } = opts;
  const browser = [process.env.UI_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(Boolean).find(p => fs.existsSync(p));
  if (!browser) throw new Error("No Edge or Chrome found (set UI_BROWSER)");
  fs.mkdirSync(out, { recursive: true });
  const server = opts.serve ? await serve(path.resolve(opts.serve)) : null;
  const profile = path.join(path.dirname(out), `profile-${process.pid}`);
  const proc = spawn(browser, ["--headless", "--no-first-run", "--no-default-browser-check", "--disable-sync", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  const manifest = {};
  try {
    const pf = path.join(profile, "DevToolsActivePort");
    for (let i = 0; i < 150 && !fs.existsSync(pf); i++) await sleep(100);
    await sleep(500);
    const port = fs.readFileSync(pf, "utf8").split("\n")[0].trim();
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === "page");
    const cdp = await connect(page.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    const viewport = (w, h) => cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await viewport(width, height);
    const ev = async expr => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      return r.result.value;
    };
    /** Opens url (pre: a script run before the page's own), and waits until the ready expression is true. */
    const open = async (url, ready, pre) => {
      let id;
      if (pre) id = (await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: pre })).identifier;
      await cdp.send("Page.navigate", { url });
      for (let i = 0; i < 100; i++) { if (await ev(ready).catch(() => false)) break; await sleep(100); }
      if (id) await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: id });
    };
    /** step: { name, setup (JS run in the page first; may await), clip: selectors (their union) or [x, y, w, h], pad, maxH, hl: { key: selector } }. */
    const shoot = async step => {
      if (step.setup) await ev(`(async () => { ${step.setup}\n return true; })()`);
      await sleep(step.wait || 150);
      const box = await ev(`(() => {
        const r = el => { const b = el.getBoundingClientRect(); return [b.left + scrollX, b.top + scrollY, b.width, b.height]; };
        const clip = ${JSON.stringify(step.clip)}, pad = ${step.pad || 0};
        let c;
        if (typeof clip[0] === "number") c = clip;
        else {
          const rs = clip.map(s => { const el = document.querySelector(s); if (!el) throw new Error("no " + s); return r(el); }).filter(a => a[2] && a[3]);
          const x0 = Math.min(...rs.map(a => a[0])), y0 = Math.min(...rs.map(a => a[1])), x1 = Math.max(...rs.map(a => a[0] + a[2])), y1 = Math.max(...rs.map(a => a[1] + a[3]));
          c = [Math.max(0, x0 - pad), Math.max(0, y0 - pad), x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
        }
        if (${step.maxH || 0}) c[3] = Math.min(c[3], ${step.maxH || 0});
        const hl = {};
        for (const [k, s] of Object.entries(${JSON.stringify(step.hl || {})})) { const el = document.querySelector(s); if (el && el.getBoundingClientRect().width) { const b = r(el); hl[k] = [b[0] - c[0], b[1] - c[1], b[2], b[3]]; } }
        return { clip: c, hl };
      })()`);
      const [x, y, w, h] = box.clip.map(Math.round);
      const shot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x, y, width: w, height: h, scale: 1 } });
      fs.writeFileSync(path.join(out, step.name + ".png"), Buffer.from(shot.data, "base64"));
      manifest[step.name] = { w, h, hl: Object.fromEntries(Object.entries(box.hl).map(([k, v]) => [k, v.map(Math.round)])) };
      console.log(`  ${step.name}: ${w} x ${h}, highlights ${Object.keys(box.hl).join(", ") || "none"}`);
    };
    await fn({ ev, open, shoot, viewport, url: server && server.url, manifest, cdp });
    cdp.close();
  } finally {
    proc.kill();
    if (server) server.close();
    await sleep(500);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* still locked */ }
  }
  fs.writeFileSync(path.join(out, "shots.json"), JSON.stringify(manifest, null, 1) + "\n");
  console.log(`${Object.keys(manifest).length} shots in ${out}`);
}

module.exports = { session, serve, latestGmTool, sleep };

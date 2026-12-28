// Browser tests for the GM tool: npm run test:ui
// Builds the GM tool into a temporary folder, opens it in headless Edge (or
// Chrome) and runs each scenario in tests/ui/gm-scenarios.js inside the page
// through the DevTools protocol. Needs Edge or Chrome on this machine, so it
// is separate from npm test. Set UI_BROWSER to a browser path to choose one.
// A scenario with page: "players" runs in the players' map page (src/players.html)
// instead, opened with ?room=<scenario.room> (and &me=<scenario.me>, a player's own link), without its automatic start.
// A scenario with page: "create" runs in the character page (CR-032), with empty storage.
// A scenario with page: "sim" runs in the combat simulator (CR-033).
// It takes a while: run it in parts at the same time, e.g. npm run test:ui -- --part 1/3 (and 2/3, 3/3).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { pathToFileURL } = require("url");
const { build, buildPlayers } = require("./build-gm");
const every = require("../tests/ui/gm-scenarios");
const partArg = process.argv[process.argv.indexOf("--part") + 1];
const part = process.argv.includes("--part") ? /^(\d+)\/(\d+)$/.exec(partArg || "") : [null, 1, 1];
if (!part || +part[1] < 1 || +part[1] > +part[2]) { console.error("--part takes N/M, e.g. 1/3"); process.exit(1); }
const scenarios = every.filter((sc, i) => i % part[2] === part[1] - 1);

const CANDIDATES = [
  process.env.UI_BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/microsoft-edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].filter(Boolean);

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** A minimal DevTools protocol client over one WebSocket. */
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { ok, fail } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
      }
    };
    ws.onerror = () => reject(new Error("cannot connect to the browser"));
    ws.onopen = () => resolve({
      send: (method, params = {}) => new Promise((ok, fail) => { pending.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); }),
      close: () => ws.close()
    });
  });
}

async function main() {
  const browser = CANDIDATES.find(p => fs.existsSync(p));
  if (!browser) { console.log("No Edge or Chrome found: UI tests skipped (set UI_BROWSER to a browser path)."); return 0; }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-ui-"));
  const profile = path.join(dir, "profile");
  const { out } = build("0.00", dir);
  const url = pathToFileURL(out).href;
  const playersUrl = pathToFileURL(buildPlayers(path.join(dir, "players.html")).out).href;
  const createUrl = pathToFileURL(require("./build-create").build(path.join(dir, "create.html")).out).href;
  const simFile = path.join(dir, "sim.html");
  fs.writeFileSync(simFile, require("./build-sim").render("0.00"));
  const simUrl = pathToFileURL(simFile).href;
  const proc = spawn(browser, ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  let failed = 0;
  try {
    // The browser writes its port to DevToolsActivePort in the profile.
    const portFile = path.join(profile, "DevToolsActivePort");
    for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
    if (!fs.existsSync(portFile)) throw new Error("the browser did not start remote debugging");
    await sleep(100);
    const port = fs.readFileSync(portFile, "utf8").split("\n")[0].trim();
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = targets.find(t => t.type === "page");
    const cdp = await connect(page.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    const evaluate = async expr => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      return r.result.value;
    };

    for (const sc of scenarios) {
      if (sc.page === "players") {
        // The players' page: stop it starting on its own, so the scenario can stub the network first.
        const { identifier } = await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: "window.PLAYERS_NO_START = true;" });
        await cdp.send("Page.enable");
        await cdp.send("Page.navigate", { url: playersUrl + "?room=" + (sc.room || "") + (sc.me ? "&me=" + sc.me : "") });
        for (let i = 0; i < 100; i++) { if (await evaluate("typeof PlayersPage !== 'undefined' && document.readyState === 'complete'").catch(() => false)) break; await sleep(100); }
        await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
        let checks;
        try {
          checks = await evaluate(`(async () => { const checks = []; const ok = (name, pass) => checks.push([name, !!pass]); ${sc.code}\n return checks; })()`);
        } catch (e) { checks = [["runs without error: " + e.message.split("\n")[0], false]]; }
        for (const [name, pass] of checks) { if (!pass) failed++; console.log(`${pass ? "  ok  " : "  FAIL"} ${sc.name}: ${name}`); }
        if (!checks.length) { failed++; console.log(`  FAIL ${sc.name}: no checks ran`); }
        continue;
      }
      // A fresh tool for each scenario: empty storage, then load the page.
      const isCreate = sc.page === "create", isSim = sc.page === "sim", ready = isSim ? "typeof teamBattle === 'function'" : isCreate ? "typeof ch !== 'undefined' && !!ch" : "typeof S !== 'undefined' && typeof renderAll === 'function'";
      await cdp.send("Page.navigate", { url: isSim ? simUrl : isCreate ? createUrl : url });
      for (let i = 0; i < 100; i++) { if (await evaluate(ready + " && document.readyState === 'complete'").catch(() => false)) break; await sleep(100); }
      // Only the default setting (it comes first), whatever else is in settings/; a scenario adds a second one itself.
      await evaluate("SETTINGS.length = 1; true");
      await evaluate(isSim ? "true" : isCreate ? "localStorage.clear(); window.confirm = () => true; start(blank()); true" : "localStorage.clear(); S = freshState(); window.confirm = () => true; window.alert = m => { throw new Error('alert: ' + m); }; window.realOpen = window.realOpen || window.open; window.open = () => null; commit(); true");
      let checks;
      try {
        checks = await evaluate(`(async () => { const checks = []; const ok = (name, pass) => checks.push([name, !!pass]); ${sc.code}\n return checks; })()`);
      } catch (e) { checks = [["runs without error: " + e.message.split("\n")[0], false]]; }
      for (const [name, pass] of checks) {
        if (!pass) failed++;
        console.log(`${pass ? "  ok  " : "  FAIL"} ${sc.name}: ${name}`);
      }
      if (!checks.length) { failed++; console.log(`  FAIL ${sc.name}: no checks ran`); }
    }
    cdp.close();
  } finally {
    proc.kill();
    await sleep(500);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* the browser may still hold the profile */ }
  }
  console.log(failed ? `\n${failed} UI check(s) failed` : `\nAll UI checks passed (${scenarios.length} scenarios${partArg && part[0] ? `, part ${part[0]} of ${every.length}` : ""})`);
  return failed ? 1 : 0;
}

main().then(code => { process.exitCode = code; }, e => { console.error(e.message); process.exitCode = 1; });

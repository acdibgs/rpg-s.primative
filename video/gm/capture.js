// Screenshots of the real GM tool for the GM video (video/gm/scenes.js).
//   node video/gm/capture.js
// Opens the latest src/tools/gmv*.html (and src/index.html, src/players.html) in headless Edge or Chrome,
// plays through a Lost Hunter session step by step, and captures each panel. Writes build/shots/<name>.png
// and build/shots/shots.json: for each shot its size in CSS pixels and the boxes of the controls the video
// highlights ({ key: [x, y, w, h] } inside the shot). Rerun it after a GM tool change, then rebuild the video.
"use strict";
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..", ".."), OUT = path.join(__dirname, "build", "shots");
const SCALE = 1.5;   // device pixels per CSS pixel, so text stays sharp in the video
const sleep = ms => new Promise(r => setTimeout(r, ms));

function latestGmTool() {
  const dir = path.join(ROOT, "src", "tools");
  const v = f => f.match(/^gmv(\d+)\.(\d+)\.html$/);
  const files = fs.readdirSync(dir).filter(v).sort((a, b) => { const x = v(a), y = v(b); return x[1] - y[1] || x[2] - y[2]; });
  if (!files.length) throw new Error("no GM tool in src/tools");
  return path.join(dir, files[files.length - 1]);
}

// A stand-in for the site's services, so "Share online" and From GM can be shown without a server.
const FAKE_NET = `
  window.WebSocket = class { constructor() { this.readyState = 0; this.sent = []; window.__ws = this; } send(t) { this.sent.push(t); } close() { this.readyState = 3; }
    open() { this.readyState = 1; this.onopen && this.onopen(); } recv(m) { this.onmessage && this.onmessage({ data: JSON.stringify(m) }); } };
  const items = [{ id: "fg0000000001", title: "Tarr's mother", text: "Tarr went hunting near the river yesterday and never came home. Bring him back before dark.", art: "", to: "party", at: Date.now() - 600000, sharedBy: "" }];
  window.fetch = async (u, o) => {
    const b = JSON.parse(o.body), room = "m3eb1bd439947eb76";
    if (String(u).includes("from-gm")) {
      if (b.op === "send") { const it = { id: "fg" + Date.now(), ...b.item, at: Date.now(), sharedBy: "" }; items.unshift(it); return { ok: true, status: 200, json: async () => ({ item: it }) }; }
      return { ok: true, status: 200, json: async () => ({ items, name: "Nara" }) };
    }
    const players = b.gm ? Object.fromEntries((b.players || []).map(k => [k, "p" + k])) : undefined;
    return { ok: true, status: 200, json: async () => ({ url: "wss://x/client/hubs/map?access_token=t", room, role: b.gm ? "gm" : "player", listen: b.gm ? room + "-hello" : room, send: b.gm ? room : room + "-hello", players, me: b.me }) };
  };`;

// Each step: run setup in the page, then capture. clip: CSS selectors (their union) or [x, y, w, h]; pad in CSS px.
// hl: { key: selector } boxes for the video to highlight.
const GM_STEPS = [
  { name: "tool", setup: `
      renderAll(); $("cpPick").value = "lost_hunter"; startCampaign(); addPregens(); commit(); switchTab("party");`,
    clip: [0, 0, 1280, 470], hl: { nav: "nav", save: "button[onclick='exportState()']", day: "#dayNo", scene: "#sceneName" } },
  { name: "party", setup: `switchTab("party");`, clip: ["#partyList"], pad: 8,
    hl: { list: "#partyList" } },
  { name: "builder", setup: `$("pcName").value = "Ash"; $("affPhysical").value = "10"; $("affMental").value = "5"; $("affSocial").value = "0";`,
    clip: [".panel:has(#pcName)", ".panel:has(#npcTemplate)"], pad: 8,
    hl: { aff: "#affPhysical", points: "#pcPoints", pkg: "#pcPackage", template: "#npcTemplate", comp: "#npcComp" } },
  { name: "check", setup: `
      switchTab("checks"); const karr = S.party.find(c => c.name.startsWith("Karr"));
      $("ckWho").value = karr.id; $("ckWho").dispatchEvent(new Event("change")); $("ckSkill").value = "track"; $("ckSkill").dispatchEvent(new Event("change"));
      $("ckDiff").value = "difficult"; $("ckRoll").value = "4"; doCheck();`,
    clip: [".panel:has(#ckWho)"], pad: 8, hl: { who: "#ckWho", skill: "#ckSkill", diff: "#ckDiff", tier: "#ckTier", roll: "#ckRoll", result: "#ckResult" } },
  { name: "hazard", setup: `
      const h = RULES.hazards.hazards.find(x => /river/i.test(x.id + x.name)) || RULES.hazards.hazards[0];
      $("hzHazard").value = h.id; hazardChanged(); const dren = S.party.find(c => c.name.startsWith("Dren"));
      $("hzWho").value = dren.id; $("hzWho").dispatchEvent(new Event("change")); $("hzRoll").value = "61"; doHazard();`,
    clip: [".panel:has(#hzHazard)"], pad: 8, hl: { hazard: "#hzHazard", info: "#hzInfo", aid: "#hzAid", result: "#hzResult" } },
  { name: "encounter", setup: `
      switchTab("combat"); $("cbName").value = "The wolf"; $("cbCreature").value = "wolf"; $("cbCount").value = "1"; addEnemy(); commit();`,
    clip: ["#cbSetup"], pad: 8, hl: { creature: "#cbCreature", enemies: "#cbEnemies", threat: "#cbSummary" } },
  { name: "fight", setup: `
      startCombat(); const c = S.combat;
      const dren = Object.keys(c.units).find(id => c.units[id].ref && charById(c.units[id].ref).name.startsWith("Dren"));
      const wolf = Object.keys(c.units).find(id => c.units[id].side === "enemy");
      c.turn = c.order.indexOf(dren); selectTurnDefaults(); commit();
      $("atTarget").value = wolf; $("atTarget").dispatchEvent(new Event("change")); $("atRoll").value = "4"; doAttack();`,
    clip: ["#cbRun"], pad: 8, hl: { order: "#cbOrder", weapon: "#atWeapon", roll: "#atRoll", result: "#atResult" } },
  { name: "map", setup: `
      const c = S.combat, key = u => (u.ref ? "c:" + u.ref : "u:" + u.id);
      const units = Object.values(c.units), spots = [[2, 4], [2, 5], [3, 6], [1, 6]];
      units.filter(u => u.side === "party").forEach((u, i) => { mapSelect(key(u)); mapClick(spots[i][0], spots[i][1]); });
      const w = units.find(u => u.side === "enemy"); mapSelect(key(w)); mapClick(7, 4);
      mapUi.tool = "difficult"; [[4, 3], [4, 4], [5, 4], [5, 5]].forEach(([a, b]) => mapClick(a, b));
      mapUi.tool = "deep"; [[9, 0], [9, 1], [8, 2], [9, 3], [8, 4], [9, 5], [8, 6], [9, 7]].forEach(([a, b]) => mapClick(a, b));
      mapUi.tool = "hide"; [[10, 0], [11, 0], [10, 1], [11, 1], [10, 2], [11, 2]].forEach(([a, b]) => mapClick(a, b));
      mapUi.tool = "move"; const now = c.order[c.turn]; mapUi.sel = key(c.units[now]); renderMap();`,
    clip: ["#mapTool", ".mapwrap"], pad: 10, hl: { tool: "#mapTool", map: "#mapSvg", side: "#mapSide", share: "#shareBtn" } },
  { name: "online", setup: FAKE_NET + `
      shareOnline = () => true; shareLink = room => "https://rpgprimitive.rolldamage.com/players.html?room=" + room;
      S.share = { secret: "0123456789abcdef0123456789abcdef" }; await shareStart(); await new Promise(r => setTimeout(r, 50));
      window.__ws.open(); window.__ws.recv({ type: "ack", ackId: 1, success: true }); await new Promise(r => setTimeout(r, 100));
      $("fgTo").value = "party"; $("fgTitle").value = "The ford"; $("fgText").value = "Waist deep in summer. Swollen after rain."; renderFromGm();`,
    clip: ["#shareBtn", "#mapShare", "#fromGmBox"], pad: 8, hl: { links: "#sharePlayers", fromgm: "#fromGmBox", send: "#fromGmBox button" } },
  { name: "healing", setup: `
      shareStop(); const c = S.combat, wolf = Object.values(c.units).find(u => u.side === "enemy");
      setHealth(wolf, { health: 0, dead: true }); const dren = S.party.find(x => x.name.startsWith("Dren")); dren.health = 11;
      endCombat(); finishCombat(); commit(); switchTab("healing");
      const sela = S.party.find(x => x.name.startsWith("Sela"));
      $("faHealer").value = sela.id; $("faPatient").value = dren.id; $("faKit").checked = true; $("faRoll").value = "12"; doFirstAid();`,
    clip: ["#tab-healing"], pad: 4, hl: { list: "#hlList", healer: "#faHealer", kit: "#faKit", result: "#faResult" } },
  { name: "harvest", setup: `
      switchTab("craft"); renderCraft(); const karr = S.party.find(x => x.name.startsWith("Karr"));
      $("hvWho").value = karr.id; $("hvWho").dispatchEvent(new Event("change")); $("hvRoll").value = "9"; doHarvest();
      const w = [...$("hvSource").options].find(o => /^Wolf/.test(o.textContent)); if (w) $("hvSource").value = w.value;`,
    clip: [".panel:has(#hvSource)", ".panel:has(#stores)"], pad: 8, hl: { source: "#hvSource", result: "#hvResult", stores: "#stores" } },
  { name: "campaign", setup: `switchTab("campaign"); renderAll();`,
    clip: ["#tab-campaign"], pad: 4, maxH: 900, hl: { today: "#cpTodayTitle" } },
  { name: "session", setup: `switchTab("session"); renderAll();`,
    clip: ["#tab-session"], pad: 4, maxH: 760, hl: { practice: "#ssTable", end: "button[onclick='endSession()']" } }
];

const PLAYERS_STEP = { name: "players", setup: FAKE_NET + `
    await PlayersPage.start(); await new Promise(r => setTimeout(r, 100));
    PlayersPage.renderMe({ v: 1, id: "p2", name: "Nara the Scout", health: 20, maxHealth: 20, state: "healthy", movement: 3, oneActionOrMovement: false, armor: 1, slots: 7, capacity: 10,
      load: "loaded", loadEffect: "None", loads: [{ id: "unburdened", min: 0, max: 5 }, { id: "loaded", min: 6, max: 10 }, { id: "encumbered", min: 11, max: 15 }, { id: "overloaded", min: 16, max: null }],
      items: [{ id: "bow", name: "Bow", qty: 1, slots: 2, what: "Damage 5, range 10, Throw" }, { id: "tracking_kit", name: "Tracking Kit", qty: 1, slots: 1, what: "Ignore one bad condition on Track" }, { id: "hide_armor", name: "Hide Armor", qty: 1, slots: 2, what: "Armor 1" }],
      skills: [["move", "Move", "physical", 25], ["climb", "Climb", "physical", 25], ["throw", "Throw", "physical", 25], ["track", "Track", "mental", 15]].map(([id, name, group, value]) => ({ id, name, group, value, practice: 3, next: value + 1 })),
      notes: "", party: [{ id: "p1", name: "Karr the Hunter" }], pick: [], undo: "", flash: null, turn: null, targets: [] });
    PlayersPage.tab("fromgm");`,
  clip: ["#who", "#tabs", "#tabFromGm"], pad: 10, hl: { tabs: "#tabs", item: "#fgList .fg" } };

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map();
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { ok, fail } = pending.get(m.id); pending.delete(m.id); m.error ? fail(new Error(m.error.message)) : ok(m.result); } };
    ws.onerror = () => reject(new Error("cannot connect to the browser"));
    ws.onopen = () => resolve({ send: (method, params = {}) => new Promise((ok, fail) => { pending.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); }), close: () => ws.close() });
  });
}

async function main() {
  const browser = [process.env.UI_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(Boolean).find(p => fs.existsSync(p));
  if (!browser) throw new Error("No Edge or Chrome found (set UI_BROWSER)");
  fs.mkdirSync(OUT, { recursive: true });
  const profile = path.join(__dirname, "build", `profile-${process.pid}`);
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
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: SCALE, mobile: false });
    const ev = async expr => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      return r.result.value;
    };
    const open = async (file, ready, pre) => {
      let id;
      if (pre) id = (await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: pre })).identifier;
      await cdp.send("Page.navigate", { url: file });
      for (let i = 0; i < 100; i++) { if (await ev(ready).catch(() => false)) break; await sleep(100); }
      if (id) await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: id });
    };
    const shoot = async step => {
      if (step.setup) await ev(`(async () => { ${step.setup}\n return true; })()`);
      await sleep(150);
      const box = await ev(`(() => {
        const r = el => { const b = el.getBoundingClientRect(); return [b.left + scrollX, b.top + scrollY, b.width, b.height]; };
        const clip = ${JSON.stringify(step.clip)}, pad = ${step.pad || 0};
        let c;
        if (typeof clip[0] === "number") c = clip;
        else {
          const rs = clip.map(s => { const el = document.querySelector(s); if (!el) throw new Error("no " + s); return r(el); });
          const x0 = Math.min(...rs.map(a => a[0])), y0 = Math.min(...rs.map(a => a[1])), x1 = Math.max(...rs.map(a => a[0] + a[2])), y1 = Math.max(...rs.map(a => a[1] + a[3]));
          c = [Math.max(0, x0 - pad), Math.max(0, y0 - pad), x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
        }
        if (${step.maxH || 0}) c[3] = Math.min(c[3], ${step.maxH || 0});
        const hl = {};
        for (const [k, s] of Object.entries(${JSON.stringify(step.hl || {})})) { const el = document.querySelector(s); if (el) { const b = r(el); hl[k] = [b[0] - c[0], b[1] - c[1], b[2], b[3]]; } }
        return { clip: c, hl };
      })()`);
      const [x, y, w, h] = box.clip.map(Math.round);
      const shot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x, y, width: w, height: h, scale: 1 } });
      fs.writeFileSync(path.join(OUT, step.name + ".png"), Buffer.from(shot.data, "base64"));
      manifest[step.name] = { w, h, hl: Object.fromEntries(Object.entries(box.hl).map(([k, v]) => [k, v.map(Math.round)])) };
      console.log(`  ${step.name}: ${w} x ${h}, highlights ${Object.keys(box.hl).join(", ") || "none"}`);
    };

    await open(pathToFileURL(path.join(ROOT, "src", "index.html")).href, "document.readyState === 'complete'");
    await shoot({ name: "home", clip: ["h1", ".card:last-of-type"], pad: 16, hl: { video: ".card", gm: "a[href^='tools/gmv']", rules: "a[href='rules.html']" } });

    const gm = latestGmTool();
    console.log("GM tool: " + path.relative(ROOT, gm));
    await open(pathToFileURL(gm).href, "typeof S !== 'undefined' && typeof renderAll === 'function' && document.readyState === 'complete'");
    await ev("localStorage.clear(); S = freshState(); window.confirm = () => true; window.alert = () => {}; window.open = () => null; commit(); true");
    for (const step of GM_STEPS) await shoot(step);

    await open(pathToFileURL(path.join(ROOT, "src", "players.html")).href + "?room=m3eb1bd439947eb76&me=p00112233aabbccdd",
      "typeof PlayersPage !== 'undefined' && document.readyState === 'complete'", "window.PLAYERS_NO_START = true;");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 720, height: 900, deviceScaleFactor: SCALE, mobile: false });
    await shoot(PLAYERS_STEP);
    cdp.close();
  } finally {
    proc.kill();
    await sleep(500);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* still locked */ }
  }
  fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify(manifest, null, 1) + "\n");
  console.log(`${Object.keys(manifest).length} shots in ${OUT}`);
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });

// Builds the "How to Play" tutorial video.
//   node video/tutorial/build.js            narration + assets + MP4 (video/tutorial/build/rpg-simple-how-to-play.mp4)
//   node video/tutorial/build.js --stills   narration + assets + one PNG per scene (build/stills/) to check the pictures; --part 3 for one part
//   node video/tutorial/build.js --parts    the short videos instead (PARTS in scenes.js): build/parts/*.mp4 and .vtt; --parts 3,7 for some only
//   node video/tutorial/build.js --vtt      narration + assets + subtitles only (build/rpg-simple-how-to-play.vtt and .txt)
//   node video/tutorial/build.js --toonbee  one PNG per narration line plus its script (build/toonbee/), to voice and assemble in another editor (add --subtitles to keep the captions)
//   node video/tutorial/build.js --assets   narration + assets only (then open player.html to watch it in a browser)
//   --video gm                               any of the above for another video: video/gm/scenes.js, output in video/gm/build/
//                                            (open player.html?v=gm to watch it). A scenes.js may export NAME (file name),
//                                            TITLE (transcript title) and assets(dir) (more images and data for the page;
//                                            default: the screenshots in build/shots from the video's capture.js).
// Narration uses Windows speech (tts.ps1); recording uses headless Edge or Chrome (MediaRecorder).
// Options: --voice "Microsoft Zira Desktop"  --rate 0  --bitrate 2500000
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn, execFileSync } = require("child_process");
const { pathToFileURL } = require("url");

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const VIDEO = opt("--video", "tutorial");
if (!/^[a-z]+$/.test(VIDEO)) throw new Error("--video: a folder name under video/, like gm");
const DIR = __dirname, VDIR = path.join(DIR, "..", VIDEO), OUT = path.join(VDIR, "build"), WAV = path.join(OUT, "wav");
const SC = require(path.join(VDIR, "scenes.js")), { SCENES, PARTS, partCard } = SC;
const NAME = SC.NAME || "rpg-simple-how-to-play", TITLE = SC.TITLE || "RPG-Simple - How to Play", PART_PREFIX = SC.PART_PREFIX || "rpg-simple";
const PLAYER = pathToFileURL(path.join(DIR, "player.html")).href + (VIDEO === "tutorial" ? "" : `?v=${VIDEO}`);
const VOICE = opt("--voice", "Microsoft David Desktop"), RATE = Number(opt("--rate", 0)), BITRATE = Number(opt("--bitrate", 2500000));
const sleep = ms => new Promise(r => setTimeout(r, ms));

function wavSeconds(buf) {
  // Walk the RIFF chunks for "fmt " (byte rate) and "data" (length).
  let off = 12, byteRate = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4), size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") byteRate = buf.readUInt32LE(off + 16);
    if (id === "data") return size / byteRate;
    off += 8 + size + (size % 2);
  }
  throw new Error("bad WAV file");
}

/** Screenshots made by a video's capture.js (build/shots): images "shot:<name>", and their sizes and boxes as ASSETS.shots. */
function shotAssets() {
  const sdir = path.join(OUT, "shots"), mf = path.join(sdir, "shots.json");
  if (!fs.existsSync(mf)) {
    if (fs.existsSync(path.join(VDIR, "capture.js"))) throw new Error(`No screenshots: run node video/${VIDEO}/capture.js first`);
    return {};
  }
  const shots = JSON.parse(fs.readFileSync(mf, "utf8")), images = {};
  for (const k of Object.keys(shots)) images["shot:" + k] = "data:image/png;base64," + fs.readFileSync(path.join(sdir, k + ".png")).toString("base64");
  return { images, shots };
}

function narrate() {
  fs.mkdirSync(WAV, { recursive: true });
  const jobs = [], clips = [];
  const all = SCENES.map((sc, si) => [String(si), sc]).concat(PARTS.map((p, n) => [`part${n + 1}`, partCard(n + 1)]));
  all.forEach(([si, sc]) => sc.lines.forEach((ln, li) => {
    const say = Array.isArray(ln) ? ln[1] : ln;
    const id = crypto.createHash("sha1").update(`${VOICE}|${RATE}|${say}`).digest("hex").slice(0, 12);
    const out = path.join(WAV, `${id}.wav`);
    clips.push({ key: `${si}_${li}`, out });
    if (!fs.existsSync(out)) jobs.push({ text: say, out });
  }));
  if (jobs.length) {
    console.log(`Narrating ${jobs.length} line(s) with ${VOICE}...`);
    const jobFile = path.join(OUT, "tts-jobs.json");
    fs.writeFileSync(jobFile, JSON.stringify(jobs));
    execFileSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(DIR, "tts.ps1"), "-Jobs", jobFile, "-Voice", VOICE, "-Rate", String(RATE)], { stdio: "inherit" });
  }
  const audio = {}; let total = 0;
  for (const c of clips) { const buf = fs.readFileSync(c.out); const dur = wavSeconds(buf); total += dur; audio[c.key] = { dur, b64: buf.toString("base64") }; }
  const wolf = fs.readFileSync(path.join(DIR, "..", "..", "settings", "primitive", "art", "creatures", "wolf.svg"));
  const images = { wolf: "data:image/svg+xml;base64," + wolf.toString("base64") };
  const more = SC.assets ? SC.assets(VDIR) : shotAssets();
  Object.assign(images, more.images || {});
  fs.writeFileSync(path.join(OUT, "assets.js"), "window.ASSETS = " + JSON.stringify({ ...more, audio, images }) + ";\n");
  console.log(`Narration: ${clips.length} lines, ${Math.round(total)} s of speech.`);
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map();
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { ok, fail } = pending.get(m.id); pending.delete(m.id); m.error ? fail(new Error(m.error.message)) : ok(m.result); } };
    ws.onerror = () => reject(new Error("cannot connect to the browser"));
    ws.onopen = () => resolve({ send: (method, params = {}) => new Promise((ok, fail) => { pending.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); }), close: () => ws.close() });
  });
}

async function withPage(fn) {
  const browser = [process.env.UI_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(Boolean).find(p => fs.existsSync(p));
  if (!browser) throw new Error("No Edge or Chrome found (set UI_BROWSER)");
  const profile = path.join(OUT, `profile-${process.pid}`);
  const proc = spawn(browser, ["--headless", "--no-first-run", "--no-default-browser-check", "--disable-sync", "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=1300,800", PLAYER], { stdio: "ignore" });
  try {
    const pf = path.join(profile, "DevToolsActivePort");
    for (let i = 0; i < 150 && !fs.existsSync(pf); i++) await sleep(100);
    await sleep(800);
    const port = fs.readFileSync(pf, "utf8").split("\n")[0].trim();
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === "page" && t.url.startsWith("file:"));
    const cdp = await connect(page.webSocketDebuggerUrl);
    const ev = async expr => { const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value; };
    for (let i = 0; i < 50 && !(await ev("typeof window.imagesReady === 'function' && window.imagesReady()")); i++) await sleep(100);
    await fn(ev); cdp.close();
  } finally { proc.kill(); await sleep(500); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* still locked */ } }
}

async function stills() {
  const dir = path.join(OUT, "stills"); fs.mkdirSync(dir, { recursive: true });
  await withPage(async ev => {
    const part = Number(opt("--part", 0));
    if (part) { await ev(`setPart(${part})`); console.log(`Part ${part}: ${Math.round(await ev("total()"))} s`); }
    const scenes = await ev("sceneTimes()");
    for (const s of scenes) {
      const url = await ev(`still(${s.end - 0.6})`);
      const f = path.join(dir, `${part ? `part${part}-` : ""}${String(s.i).padStart(2, "0")}-${s.title.replace(/[^A-Za-z]+/g, "-").toLowerCase()}.png`);
      fs.writeFileSync(f, Buffer.from(url.split(",")[1], "base64"));
    }
    console.log(`Stills in ${dir}`);
  });
}

/** One picture per narration line (the frame as that line ends) and the words to speak over it. */
async function toonbee() {
  const dir = path.join(OUT, "toonbee"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await withPage(async ev => {
    for (let i = 0; i < 100 && !(await ev("typeof TL !== \"undefined\"")); i++) await sleep(100);
    await ev(`window.NO_SUBTITLES = ${!args.includes("--subtitles")}`);
    const lines = await ev(`TL.flatMap((S, si) => S.lines.map((L, li) => ({ si, li, at: (S.lines[li + 1] ? S.lines[li + 1].start - 0.15 : S.end - 0.6), cap: L.cap, scene: SCENES[si].title })))`);
    const csv = ["file,scene,narration"], md = [`# ${TITLE}: pictures and narration`, "", "One picture per narration line. Voice the words, then show the picture for as long as they take.", ""];
    let scene = "";
    for (const L of lines) {
      const ln = SCENES[L.si].lines[L.li], say = (Array.isArray(ln) ? ln[0] : ln).replace(/\bd100\b/g, "D one hundred");
      const name = `${String(L.si).padStart(2, "0")}-${String(L.li + 1).padStart(2, "0")}`;
      fs.writeFileSync(path.join(dir, name + ".png"), Buffer.from((await ev(`still(${L.at})`)).split(",")[1], "base64"));
      fs.writeFileSync(path.join(dir, name + ".txt"), say + "\n");
      csv.push([name + ".png", L.scene, say].map(v => `"${v.replace(/"/g, '""')}"`).join(","));
      if (L.scene !== scene) { md.push(`## ${L.si}. ${L.scene}`, ""); scene = L.scene; }
      md.push(`- **${name}.png**: ${say}`);
      if (L.li === SCENES[L.si].lines.length - 1) md.push("");
    }
    fs.writeFileSync(path.join(dir, "script.csv"), csv.join("\n") + "\n");
    fs.writeFileSync(path.join(dir, "script.md"), md.join("\n"));
    console.log(`${lines.length} pictures and narration lines in ${dir}`);
  });
}

const stamp = t => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`; };

/** Writes the WebVTT subtitles and a plain transcript (one paragraph per scene). */
async function subtitles(ev, base = path.join(OUT, NAME)) {
  const cues = await ev("cues()");
  const vtt = ["WEBVTT", ""]; cues.forEach((c, n) => vtt.push(String(n + 1), `${stamp(c.start)} --> ${stamp(c.end)}`, c.text, ""));
  fs.writeFileSync(base + ".vtt", vtt.join("\n"));
  const scenes = []; cues.forEach(c => { if (!scenes.length || scenes[scenes.length - 1].title !== c.scene) scenes.push({ title: c.scene, lines: [] }); scenes[scenes.length - 1].lines.push(c.text); });
  fs.writeFileSync(base + ".txt", `${TITLE} (transcript)\n\n` + scenes.map(s => `${s.title}\n${s.lines.join(" ")}\n`).join("\n"));
  console.log(`Subtitles: ${cues.length} cues in ${base}.vtt`);
}

/** Records what the page is set to play into base.mp4 (or .webm), with base.vtt and base.txt. */
async function recordTo(ev, base) {
  const total = await ev("total()");
  await subtitles(ev, base);
  console.log(`Recording ${Math.round(total)} s in real time...`);
  const info = await ev(`record(${BITRATE})`);
  const parts = [];
  for (let i = 0; i * 4 * 1024 * 1024 < info.size; i++) parts.push(Buffer.from(await ev(`recChunk(${i})`), "base64"));
  const f = `${base}.${info.mimeType.startsWith("video/mp4") ? "mp4" : "webm"}`;
  fs.writeFileSync(f, Buffer.concat(parts));
  console.log(`Saved ${f} (${(info.size / 1048576).toFixed(1)} MB)`);
}

async function record() {
  await withPage(ev => recordTo(ev, path.join(OUT, NAME)));
}

async function recordParts(which) {
  const dir = path.join(OUT, "parts"); fs.mkdirSync(dir, { recursive: true });
  await withPage(async ev => {
    for (const n of which) {
      const slug = PARTS[n - 1].title.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
      await ev(`setPart(${n})`);
      console.log(`Part ${n}: ${PARTS[n - 1].title}`);
      await recordTo(ev, path.join(dir, `${PART_PREFIX}-${String(n).padStart(2, "0")}-${slug}`));
    }
  });
}

(async () => {
  narrate();
  if (args.includes("--assets")) return;
  if (args.includes("--stills")) return stills();
  if (args.includes("--toonbee")) return toonbee();
  if (args.includes("--vtt")) return withPage(ev => subtitles(ev));
  if (args.includes("--parts")) {
    const list = opt("--parts", ""); const which = list && !list.startsWith("--") ? list.split(",").map(Number) : PARTS.map((p, i) => i + 1);
    return recordParts(which);
  }
  await record();
})().catch(e => { console.error(e); process.exit(1); });

// GM tool build tests (engine/gm.template.html, scripts/build-gm.js). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { loadGameData, build } = require("../scripts/build-gm");

test("game data for the GM tool loads: creatures, NPC templates, catalog, packages, skills", () => {
  const d = loadGameData();
  assert.ok(d.creatures.length >= 20);
  for (const c of d.creatures) assert.ok(Number.isInteger(c.tl) && c.skills, c.id);
  assert.ok(d.npcTemplates.length >= 5);
  assert.ok(!d.npcTemplates.some(t => t.id === "competence" || t.competence), "competence.yaml is not an NPC template");
  assert.equal(d.skills.length, 14);
  assert.ok(d.worlds.some(w => w.id === "alpine"), "the alpine world is inlined");
  assert.equal(d.competence.length, 5);
  assert.equal(d.generators.motivation.results.length, 10);
  for (const c of d.campaigns) assert.ok(d.worlds.some(w => w.id === c.world), `${c.id}: world ${c.world}`);
  for (const p of d.packages) for (const id of p.items) assert.ok(d.catalog[id], `${p.id}: ${id}`);
  for (const t of d.npcTemplates) {
    // Health is optional (Specialist uses the core default); skills or a skill structure are not.
    assert.ok(t.health === undefined || Number.isInteger(t.health), t.id);
    assert.ok(t.skills || t.skillStructure, t.id);
  }
});

test("the GM tool builds into one HTML file whose scripts parse", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-"));
  try {
    const { out } = build("0.00", dir);
    const html = fs.readFileSync(out, "utf8");
    assert.ok(!html.includes("{{"), "every template marker is filled");
    assert.match(html, /<title>Primitive RPG GM Tool v0\.00<\/title>/);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    assert.equal(scripts.length, 2);
    for (const s of scripts) new vm.Script(s);   // throws on a syntax error
    assert.match(scripts[0], /js-yaml \d+\.\d+\.\d+, MIT License/, "js-yaml is inlined for campaign files");
    assert.throws(() => build("0.00", dir), /already exists/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the players' view never reads GM-only fields (CR-007)", () => {
  const src = fs.readFileSync(path.join(__dirname, "../engine/gm.template.html"), "utf8");
  const start = src.indexOf("function playersViewHtml()");
  const fn = src.slice(start, src.indexOf("\nfunction ", start + 1));
  assert.ok(start > 0 && fn.length > 500, "playersViewHtml is in the template");
  for (const gmOnly of [".secret", ".notes", ".clock", ".steps", ".competence", ".relationships", "plannedDays", ".days"]) {
    assert.ok(!fn.includes(gmOnly), `the players' view must not use ${gmOnly}`);
  }
  // A sign's real cause only when someone in the party found it.
  assert.match(fn, /found \? `[^`]*sg\.realCause/);
});

test("the players' map is built from revealed hexes only and carries no stats (v0.17)", () => {
  const src = fs.readFileSync(path.join(__dirname, "../engine/gm.template.html"), "utf8");
  const start = src.indexOf("function playersMapState()");
  const fn = src.slice(start, src.indexOf("\nfunction ", start + 1));
  assert.ok(start > 0 && fn.length > 300, "playersMapState is in the template");
  // Tokens on hidden hexes are left out, hidden hexes become fog.
  assert.match(fn, /!m\.hidden\[hexKey\(p\.c, p\.r\)\]/);
  assert.match(fn, /m\.hidden\[k\] \? "fog"/);
  // Each token passes only position, label, name, side and down/dead.
  const pick = fn.match(/\.map\(t => \(\{([^}]*)\}\)\)/);
  assert.ok(pick, "tokens are mapped field by field");
  assert.deepEqual(pick[1].split(",").map(x => x.trim().split(":")[0]).sort(), ["c", "dead", "down", "label", "name", "r", "side"]);
  // The players' window draws only from that state.
  const upd = src.slice(src.indexOf("function updatePlayersMap()"), src.indexOf("\nfunction ", src.indexOf("function updatePlayersMap()") + 1));
  assert.match(upd, /playersMapHtml\(playersMapState\(\)\)/);
});

// Save files (CR-021, v0.34): the pure functions between the SAVEFILE markers in the template.
function saveFileFns() {
  const src = fs.readFileSync(path.join(__dirname, "../engine/gm.template.html"), "utf8");
  const a = src.indexOf("SAVEFILE START"), b = src.indexOf("// SAVEFILE END");
  assert.ok(a > 0 && b > a, "the SAVEFILE block is in the template");
  const ctx = {};
  vm.runInNewContext(src.slice(src.indexOf("\n", a), b) + "\nthis.f = { SAVE_FORMAT, saveMeta, saveFileName, saveText, readSave, saveSummary, gameInProgress };", ctx);
  return ctx.f;
}

test("save files: the _save block, the file name, and a copy without online links (CR-021 parts 4 and 5)", () => {
  const f = saveFileFns();
  const game = { day: 4, party: [{ name: "Karr" }], log: [], camp: { campaignId: "the_crossing" }, share: { secret: "a".repeat(32), players: { p1: "b".repeat(16) } } };
  const meta = f.saveMeta(game, "0.34", "The Crossing", Date.UTC(2026, 11, 26, 12));
  assert.deepEqual(JSON.parse(JSON.stringify(meta)), { format: 1, tool: "0.34", saved: "2026-12-26T12:00:00.000Z", campaign: { id: "the_crossing", title: "The Crossing" } });
  assert.equal(f.saveMeta({ day: 1, camp: {} }, "0.34", "", 0).campaign, null);
  assert.equal(f.saveFileName(game), "the_crossing-day4.json");
  assert.equal(f.saveFileName({ day: 2, camp: { campaignId: null } }), "primitive-rpg-day2.json");
  assert.equal(f.saveFileName({ day: 2, camp: { campaignId: "a b/../c" } }), "a-b-c-day2.json");
  const whole = JSON.parse(f.saveText(game, meta, true)), copy = JSON.parse(f.saveText(game, meta, false));
  assert.equal(Object.keys(whole)[0], "_save", "the _save block comes first");
  assert.equal(whole.share.secret, "a".repeat(32));
  assert.equal(copy.share, undefined, "the copy leaves out the online links");
  assert.equal(game.share.secret, "a".repeat(32), "the game itself keeps them");
  assert.equal(copy.party[0].name, "Karr");
});

test("save files: reading a file, old files, bad files, and the load summary (CR-021 parts 2 and 4)", () => {
  const f = saveFileFns();
  const meta = { format: 1, tool: "0.34", saved: "2026-12-26T12:00:00.000Z", campaign: { id: "x", title: "Old Title" } };
  const r = f.readSave(JSON.stringify({ _save: meta, day: 3, party: [{ name: "Nara" }, { name: "Dren" }], camp: { campaignId: "x" } }));
  assert.ok(r.ok);
  assert.equal(r.data._save, undefined, "the _save block is not part of the game");
  assert.equal(r.meta.tool, "0.34");
  const old = f.readSave(JSON.stringify({ day: 2, party: [] }));
  assert.ok(old.ok && old.meta === null, "files from before v0.34 load");
  for (const [text, why] of [["{not json", /not JSON/], ["[1,2]", /no party/], ["null", /no party/], [JSON.stringify({ day: 1 }), /no party/]]) {
    const bad = f.readSave(text);
    assert.equal(bad.ok, false, text);
    assert.match(bad.why, why, text);
  }
  const titleOf = id => (id === "x" ? "Known Title" : "");
  const s = f.saveSummary(r.data, r.meta, titleOf);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), { campaign: "Known Title", day: 3, party: ["Nara", "Dren"], saved: meta.saved, tool: "0.34", newer: false });
  assert.equal(f.saveSummary(r.data, r.meta, () => "").campaign, "Old Title", "a campaign the tool does not know: the title in the file");
  assert.equal(f.saveSummary({ party: [], camp: { active: false } }, null, titleOf).campaign, "No campaign");
  assert.equal(f.saveSummary({ party: [] }, { format: 2 }, titleOf).newer, true);
  assert.equal(f.gameInProgress({ party: [], log: [] }), false);
  assert.equal(f.gameInProgress({ party: [{}], log: [] }), true);
  assert.equal(f.gameInProgress({ party: [], log: [{ text: "x" }] }), true);
});

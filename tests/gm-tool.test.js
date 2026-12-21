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

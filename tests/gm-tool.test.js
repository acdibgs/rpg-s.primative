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

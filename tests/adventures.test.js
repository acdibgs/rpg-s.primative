// Adventures as folders and endings that change threads (CR-020): scripts/adventures.js, the adventure
// schema's effects, and the campaign check of the threads they name.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const yaml = require("js-yaml");
const Ajv2020 = require("ajv/dist/2020");
const { loadAdventures } = require("../scripts/adventures");
const { checkCampaign } = require("../scripts/world-check");

const root = path.join(__dirname, "..");
const dataDir = path.join(root, "app/data");

/** A data folder in a temp dir: { "rel/path": text }. */
function tempData(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "adv-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

test("the real data: The Lost Hunter is a folder with its own wolf fight", () => {
  const d = loadAdventures(dataDir);
  assert.deepEqual(d.problems, []);
  assert.ok(d.adventures.some(a => a.id === "lost_hunter"));
  const own = d.encounterFiles.find(f => f.rel === "adventures/lost_hunter/encounters.yaml");
  assert.ok(own && own.encounters.some(e => e.id === "lost_hunter_wolf"), "the wolf fight is in the adventure's folder");
  assert.ok(!d.encounterFiles[0].encounters.some(e => e.id === "lost_hunter_wolf"), "and no longer in the shared file");
  assert.equal(d.encounterFiles[0].rel, "encounters/sample_encounters.yaml");
  assert.ok(d.encounters.some(e => e.id === "wolf_pack") && d.encounters.some(e => e.id === "lost_hunter_wolf"));
});

test("folder rules: a file at the top, a folder without adventure.yaml, a wrong id, an unknown file, an encounter id twice", () => {
  const adv = id => `id: ${id}\ntitle: T\ntype: mixed\nscenes: [{ id: s, name: S }]\n`;
  const dir = tempData({
    "encounters/sample_encounters.yaml": "encounters:\n- { id: shared_fight }\n",
    "adventures/old.yaml": adv("old"),
    "adventures/empty/handout.md": "x",
    "adventures/ford/adventure.yaml": adv("other"),
    "adventures/ford/encounter.yaml": "typo",
    "adventures/ford/encounters.yaml": "encounters:\n- { id: shared_fight }\n- { id: own_fight }\n",
    "adventures/ford/maps/ford.yaml": "id: ford\n"
  });
  try {
    const d = loadAdventures(dir);
    const has = s => d.problems.some(p => p.includes(s));
    assert.ok(has("adventures/old.yaml: an adventure is a folder"), d.problems.join("\n"));
    assert.ok(has("adventures/empty: no adventure.yaml"));
    assert.ok(has('adventures/ford/adventure.yaml: id "other" is not the folder name "ford"'));
    assert.ok(has("adventures/ford/encounter.yaml: not an adventure file"));
    assert.ok(has('adventures/ford/encounters.yaml: encounter id "shared_fight" is also in encounters/sample_encounters.yaml'));
    assert.equal(d.problems.length, 5, "maps/ and handout.md are allowed");
    assert.deepEqual(d.encounters.map(e => e.id), ["shared_fight", "shared_fight", "own_fight"]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("effects schema: status and/or clock per thread, a known status, a clock of at least 1", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const schemaDir = path.join(root, "app/schemas");
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".json") ? [path.join(d, e.name)] : []);
  for (const f of walk(schemaDir)) ajv.addSchema(JSON.parse(fs.readFileSync(f, "utf8")));
  const v = ajv.getSchema("adventures/adventure.schema.json");
  const base = yaml.load(fs.readFileSync(path.join(dataDir, "adventures/lost_hunter/adventure.yaml"), "utf8"));
  const ok = effects => v({ ...base, effects });
  assert.ok(ok({ success: [{ thread: "t", status: "resolved" }], failure: [{ thread: "t", status: "engaged", clock: 1 }, { thread: "u", clock: 2 }] }));
  assert.ok(!ok({ failure: [{ thread: "t" }] }), "an effect needs a status or a clock");
  assert.ok(!ok({ failure: [{ thread: "t", status: "won" }] }), "status is one of the thread statuses");
  assert.ok(!ok({ failure: [{ thread: "t", clock: 0 }] }), "clock adds at least 1");
  assert.ok(!ok({ failure: [] }), "an ending lists at least one effect");
  assert.ok(v(base), "The Lost Hunter has no effects and stays valid");
});

test("campaign check: every thread an ending changes must be in a campaign that runs the adventure", () => {
  const camp = yaml.load(fs.readFileSync(path.join(dataDir, "campaigns/lost_hunter.yaml"), "utf8"));
  const world = yaml.load(fs.readFileSync(path.join(dataDir, "world/alpine.yaml"), "utf8"));
  const skills = yaml.load(fs.readFileSync(path.join(dataDir, "skills/skills.yaml"), "utf8")).skills;
  const hazards = yaml.load(fs.readFileSync(path.join(dataDir, "hazards/hazards.yaml"), "utf8")).hazards;
  const roles = fs.readdirSync(path.join(dataDir, "npc_templates")).filter(f => f.endsWith(".yaml") && f !== "competence.yaml").map(f => yaml.load(fs.readFileSync(path.join(dataDir, "npc_templates", f), "utf8")));
  const lh = loadAdventures(dataDir).adventures.find(a => a.id === "lost_hunter");
  const ctx = effects => ({
    worlds: new Map([[world.id, world]]), skillIds: new Set(skills.map(s => s.id)), hazardById: new Set(hazards.map(h => h.id)),
    npcRoles: new Map(roles.map(r => [r.id, r])), adventureIds: new Set(["lost_hunter"]),
    adventureById: new Map([["lost_hunter", { ...lh, effects }]])
  });
  assert.deepEqual(checkCampaign(camp, ctx(undefined)), []);
  assert.deepEqual(checkCampaign(camp, ctx({ failure: [{ thread: "find_tarr", clock: 1 }] })), []);
  const out = checkCampaign(camp, ctx({ failure: [{ thread: "penance", clock: 1 }] }));
  assert.equal(out.length, 1);
  assert.match(out[0], /adventure lost_hunter effects failure: unknown thread "penance"/);
});

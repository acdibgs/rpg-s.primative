// People in an encounter file (CR-030): the schema, their sheet and their TL. Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const Ajv2020 = require("ajv/dist/2020");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");
const L = require("../engine/layout");

const engine = RpgSimpleEngine.create(loadRules()), catalog = loadRules.loadCatalog();
const role = id => L.readYaml(`npc_templates/${id}.yaml`);

test("schema: an entry is a creature or a person, never both or neither", () => {
  const all = JSON.parse(fs.readFileSync(path.join(L.schemaDir, "encounters/encounter.schema.json"), "utf8"));
  const ok = new Ajv2020({ strict: false }).compile(all.properties.opposition.items);
  assert.ok(ok({ creature: "wolf", count: 1 }));
  assert.ok(ok({ npc: "warrior", name: "Raider", count: 2, competence: "veteran", skills: { strike: 35 }, equipment: ["club"] }));
  for (const bad of [{ count: 1 }, { creature: "wolf", npc: "warrior", name: "X", count: 1 }, { npc: "warrior", count: 1 }, { npc: "warrior", name: "X" },
    { creature: "wolf", count: 1, skills: { strike: 35 } }, { npc: "warrior", name: "X", count: 1, skills: { strike: 101 } }]) assert.ok(!ok(bad), JSON.stringify(bad));
});

test("a person's sheet: role, then tier, then own skills; own equipment replaces the role's", () => {
  const w = role("warrior"), ids = ["strike", "dodge", "move", "intimidate", "track"];
  assert.deepEqual(engine.npcSheet(w, { skillIds: ids }), { skills: { strike: 45, dodge: 40, move: 35, intimidate: 30, track: 20 }, items: ["club", "spear", "thick_hide_armor"] });
  assert.deepEqual(engine.npcSheet(w, { skillIds: ids, primary: 55, skills: { dodge: 25 }, equipment: ["club"] }),
    { skills: { strike: 55, dodge: 25, move: 45, intimidate: 40, track: 20 }, items: ["club"] });
  assert.deepEqual(engine.npcSheet(w, { equipment: [] }).items, []);
  const s = role("specialist"), prof = Object.keys(s.equipmentByProfession)[0];
  assert.deepEqual(engine.npcSheet(s, { profession: prof }).items, s.equipmentByProfession[prof]);
});

test("a person's TL is the formula with the best weapon and armor", () => {
  const w = engine.npcSheet(role("warrior"), {});
  assert.equal(engine.personTL(w, catalog), engine.threatLevel({ strike: 45, dodge: 40, damage: 6, armor: 2, health: 20 }));
  assert.equal(engine.personTL(w, catalog), 24);   // two Raiders are 48 (docs/tools.md)
  assert.equal(engine.personTL({ skills: { strike: 20, dodge: 20 }, items: [] }, catalog), engine.threatLevel({ strike: 20, dodge: 20, damage: 1, armor: 0, health: 20 }));
});

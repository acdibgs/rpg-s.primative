// NPC competence tiers on role templates (rules/rpg v0.4 npcs.md, Competence
// Tiers): the listed skills shift together so the best equals the tier.
// Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const PrimitiveEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = PrimitiveEngine.create(loadRules());
const data = f => yaml.load(fs.readFileSync(path.join(__dirname, "../app/data/npc_templates", f), "utf8"));
const tier = id => data("competence.yaml").competence.find(c => c.id === id).primarySkill;

test("an Expert Warrior shifts the Warrior's skills by +25 (the npcs.md example)", () => {
  assert.deepEqual(engine.competenceSkills(data("warrior.yaml").skills, tier("expert")),
    { strike: 70, dodge: 65, move: 60, intimidate: 55 });
});

test("a tier below the template lowers it; the gaps stay", () => {
  assert.deepEqual(engine.competenceSkills(data("merchant.yaml").skills, tier("trained")),
    { persuade: 40, deceive: 25, craft: 20, survival: 15 });
});

test("a template already at its tier is unchanged, and skills never go below 0", () => {
  const commoner = data("commoner.yaml").skills;
  assert.deepEqual(engine.competenceSkills(commoner, tier("novice")), commoner);
  assert.deepEqual(engine.competenceSkills({ strike: 30, sneak: 5 }, 10), { strike: 10, sneak: 0 });
});

// Crafting and harvesting tests (modules/crafting/rules/rpg v0.4 crafting.md; rpg v0.4
// wilderness.md: Harvesting). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const rules = loadRules();
const engine = RpgSimpleEngine.create(rules);
const recipe = name => rules.crafting.recipes.find(r => r.name === name);
const at = roll => () => (roll - 1) / 100;
const spear = recipe("Spear");          // 1 Wood, 1 Stone, 1 Plant Fiber; Normal
const hideArmor = recipe("Hide Armor"); // 3 Prepared Hides, 1 Plant Fiber; Difficult

// --------------------------------------------------------------- crafting

test("can craft only with the materials and tools", () => {
  const full = { inventory: { wood: 1, stone_materials: 1, plant_fiber: 2 }, tools: ["crafting_kit"] };
  assert.equal(engine.canCraft(spear, full).ok, true);
  const short = engine.canCraft(hideArmor, { inventory: { prepared_hide: 2 }, tools: [] });
  assert.deepEqual(short.missingMaterials, { prepared_hide: 1, plant_fiber: 1 });
  assert.deepEqual(short.missingTools, ["crafting_kit"]);
  assert.equal(engine.canCraft(recipe("Club"), {}).ok, false);          // needs wood, no tools
  assert.equal(engine.canCraft(recipe("Club"), { inventory: { wood: 1 } }).ok, true);
});

test("craft uses the recipe's difficulty (Hide Armor is Difficult)", () => {
  // Craft 40 at Difficult = 20: roll 20 succeeds, 21 fails
  assert.equal(engine.resolveCraft(hideArmor, { skill: 40, roll: 20 }).completed, true);
  assert.equal(engine.resolveCraft(hideArmor, { skill: 40, roll: 21 }).completed, false);
});

test("Basic Success: completed, all materials used", () => {
  const r = engine.resolveCraft(spear, { skill: 40, roll: 35 });
  assert.equal(r.result.tier, "basicSuccess");
  assert.deepEqual(r.consumed, { wood: 1, stone_materials: 1, plant_fiber: 1 });
  assert.equal(r.timeFactor, 1);
});

test("Good Success: half the time", () => {
  const r = engine.resolveCraft(spear, { skill: 40, roll: 25 });
  assert.equal(r.result.tier, "goodSuccess");
  assert.equal(r.timeFactor, 0.5);
});

test("Great Success: one material unit recovered (crafter's choice)", () => {
  const r = engine.resolveCraft(hideArmor, { skill: 70, roll: 10, recover: "prepared_hide" });   // 50 - 10 = 40: Great
  assert.equal(r.result.tier, "greatSuccess");
  assert.deepEqual(r.recovered, { prepared_hide: 1 });
  assert.deepEqual(r.consumed, { prepared_hide: 2, plant_fiber: 1 });
});

test("Exceptional Success: recovered unit and an extra Craft practice point", () => {
  const r = engine.resolveCraft(spear, { skill: 90, roll: 30 });
  assert.equal(r.result.tier, "exceptionalSuccess");
  assert.equal(r.extraPractice, 1);
  assert.equal(Object.values(r.recovered).reduce((a, b) => a + b), 1);
});

test("Minor Failure and Failure: no progress, nothing lost", () => {
  for (const roll of [45, 60]) {
    const r = engine.resolveCraft(spear, { skill: 40, roll });
    assert.equal(r.completed, false);
    assert.deepEqual(r.lost, {});
  }
});

test("Major Failure: half of all units, round down, at least 1", () => {
  const count = r => Object.values(r.lost).reduce((a, b) => a + b, 0);
  const major = (rec, skill) => engine.resolveCraft(rec, { skill, roll: skill + 35 + (rec.difficulty === "difficult" ? -20 : 0) });
  const s = major(spear, 40);
  assert.equal(s.result.tier, "majorFailure");
  assert.equal(count(s), 1);                                   // 3 units -> 1
  assert.equal(count(major(hideArmor, 40)), 2);                // 4 units -> 2
  assert.equal(count(major(recipe("Rope"), 40)), 1);           // 1 unit -> at least 1
});

test("Major Failure: the crafter chooses what is lost", () => {
  const r = engine.resolveCraft(hideArmor, { skill: 40, roll: 55, lossOrder: ["plant_fiber"] });   // 20 -> margin 35
  assert.deepEqual(r.lost, { plant_fiber: 1, prepared_hide: 1 });
});

test("Critical Failure: all materials lost", () => {
  const r = engine.resolveCraft(hideArmor, { skill: 40, roll: 80 });
  assert.equal(r.result.tier, "criticalFailure");
  assert.deepEqual(r.lost, { prepared_hide: 3, plant_fiber: 1 });
});

test("Prepare Hide turns 1 raw Hide into 1 Prepared Hide", () => {
  const p = recipe("Prepare Hide");
  assert.equal(p.itemId, "prepared_hide");
  assert.deepEqual(engine.resolveCraft(p, { skill: 40, roll: 35 }).consumed, { hide: 1 });
});

test("repair needs half of each kind, rounded up", () => {
  assert.deepEqual(engine.repairNeeds(hideArmor, "major"),
    { difficulty: "difficult", materials: [{ resource: "prepared_hide", quantity: 2 }, { resource: "plant_fiber", quantity: 1 }] });
  assert.deepEqual(engine.repairNeeds(hideArmor, "minor"), { difficulty: "easy", materials: [] });
  assert.throws(() => engine.repairNeeds(hideArmor, "total"));
});

// ------------------------------------------------------------- harvesting

const wolf = yaml.load(fs.readFileSync(path.join(__dirname, "../settings/primitive/data/creatures/wolf.yaml"), "utf8")).harvest;

test("harvest: any failure recovers nothing; Basic gives the normal yield", () => {
  assert.deepEqual(engine.resolveHarvest(wolf, { skill: 30, roll: 31 }).yield, {});
  assert.deepEqual(engine.resolveHarvest(wolf, { skill: 30, roll: 25 }).yield, { meat: 1, hide: 1, bones: 1 });
});

test("harvest: Good +1 to one resource, Great to two, Exceptional to three", () => {
  const extra = roll => {
    const r = engine.resolveHarvest(wolf, { skill: 60, roll });
    return Object.values(r.yield).reduce((a, b) => a + b, 0) - 3;
  };
  assert.deepEqual([55, 45, 25, 10].map(extra), [0, 1, 2, 3]);
});

test("harvest: the harvester chooses which resources increase", () => {
  const r = engine.resolveHarvest(wolf, { skill: 60, roll: 45, bonusOrder: ["hide"] });
  assert.deepEqual(r.yield, { meat: 1, hide: 2, bones: 1 });
  assert.deepEqual(r.bonus, ["hide"]);
});

test("harvest: never more than one extra per resource (Exceptional on 2 resources)", () => {
  const r = engine.resolveHarvest({ meat: 2, hide: 1 }, { skill: 90, roll: 10 });
  assert.deepEqual(r.yield, { meat: 3, hide: 2 });
});

test("Hunting Kit: +1 Tier on a successful harvest only", () => {
  assert.deepEqual(engine.resolveHarvest(wolf, { skill: 30, roll: 25, huntingKit: true }).bonus.length, 1);
  assert.deepEqual(engine.resolveHarvest(wolf, { skill: 30, roll: 31, huntingKit: true }).yield, {});
});

test("raw Hide harvested on day 1 is spoiled on day 4", () => {
  const hide = loadRules.loadCatalog().hide.spoilsAfterDays;
  assert.equal(hide, 3);
  const spoiled = today => engine.isSpoiled({ harvestDay: 1, today, spoilsAfterDays: hide });
  assert.deepEqual([1, 2, 3, 4, 5].map(spoiled), [false, false, false, true, true]);
  assert.equal(engine.isSpoiled({ harvestDay: 1, today: 30 }), false);     // no spoilage set
});

test("Great and Exceptional Success also take half the time", () => {
  assert.equal(engine.resolveCraft(spear, { skill: 70, roll: 25 }).timeFactor, 0.5);   // Great
  assert.equal(engine.resolveCraft(spear, { skill: 90, roll: 30 }).timeFactor, 0.5);   // Exceptional
});

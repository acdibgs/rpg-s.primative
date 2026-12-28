// Hazard tests (modules/wilderness/rules/rpg v0.4 wilderness.md: Environmental Hazards, Aids,
// Resolving Hazards). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = RpgSimpleEngine.create(loadRules());

test("severities: Minor Difficult, Major Extreme -1 Tier, Severe Extreme -2 Tiers", () => {
  assert.deepEqual(engine.hazardDifficulty("mud"), { difficulty: "difficult", tierModifier: 0 });
  assert.deepEqual(engine.hazardDifficulty("cliff"), { difficulty: "extreme", tierModifier: -1 });
  assert.deepEqual(engine.hazardDifficulty("avalanche"), { difficulty: "extreme", tierModifier: -2 });
});

test("an aid lowers the difficulty one step; the tier penalty stays", () => {
  assert.deepEqual(engine.hazardDifficulty("calm_river_crossing", { aid: true }), { difficulty: "normal", tierModifier: 0 });
  assert.deepEqual(engine.hazardDifficulty("swollen_river_crossing", { aid: true }), { difficulty: "difficult", tierModifier: -1 });
  assert.deepEqual(engine.hazardDifficulty("chasm", { aid: true }), { difficulty: "difficult", tierModifier: -1 });
});

test("settled severities: chasm Major, storm tracking Minor, smoke Difficult", () => {
  assert.equal(engine.hazard("chasm").severity, "major");
  assert.equal(engine.hazard("storm_tracking").severity, "minor");
  assert.equal(engine.hazardDifficulty("smoke").difficulty, "difficult");
});

test("Move 40 crossing a calm river: roll 20 succeeds, 21 fails; with a log 40 succeeds", () => {
  assert.equal(engine.resolveHazard("calm_river_crossing", { skill: 40, roll: 20 }).result.success, true);
  assert.equal(engine.resolveHazard("calm_river_crossing", { skill: 40, roll: 21 }).result.success, false);
  assert.equal(engine.resolveHazard("calm_river_crossing", { skill: 40, roll: 40, aid: true }).result.success, true);
});

test("swollen river: a Basic Success is pushed to failure by -1 Tier", () => {
  const r = engine.resolveHazard("swollen_river_crossing", { skill: 60, roll: 15 });   // 20 - 15 = 5: Basic
  assert.equal(r.result.success, false);
  assert.equal(r.result.pushedDown, true);
  const g = engine.resolveHazard("swollen_river_crossing", { skill: 60, roll: 5 });     // 15: Good -> Basic
  assert.equal(g.result.tier, "basicSuccess");
});

test("other tier modifiers add to the hazard's penalty", () => {
  const r = engine.resolveHazard("cliff", { skill: 70, roll: 5, tierModifier: 1 });     // 30 - 5 = 25: Good, -1 +1
  assert.equal(r.tierModifier, 0);
  assert.equal(r.result.tier, "goodSuccess");
});

test("a failed roll keeps its failure tier", () => {
  const r = engine.resolveHazard("avalanche", { skill: 50, roll: 60 });                 // 10 - 60: margin 50
  assert.equal(r.result.tier, engine.resolve({ skill: 50, roll: 60, difficulty: "extreme" }).tier);
});

test("hazardCheck rolls; unknown hazards throw", () => {
  const r = engine.hazardCheck("mud", { skill: 50 }, RpgSimpleEngine.seededRng(1));
  assert.ok(r.result.roll >= 1 && r.result.roll <= 100);
  assert.throws(() => engine.hazard("quicksand"));
});

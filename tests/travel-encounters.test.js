// Travel difficulty and encounter tables (CR-005 part 2), with the alpine
// world data (settings/primitive/rules/rpg v0.4 alpine world.md: Travel, Cold, Encounters).
// Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = RpgSimpleEngine.create(loadRules());
const world = yaml.load(fs.readFileSync(path.join(__dirname, "../settings/primitive/data/world/alpine.yaml"), "utf8"));
const travel = (band, season, o) => engine.travelDifficulty(world, band, season, o);

test("travel difficulty comes from the band x season table", () => {
  assert.equal(travel("valley", "summer").difficulty, "easy");
  assert.equal(travel("slope", "spring").difficulty, "difficult");
  assert.equal(travel("pasture", "winter").difficulty, "extreme");
  assert.equal(travel("ice", "winter").closed, "passes closed");
  assert.equal(travel("ice", "summer").closed, null);
});

test("a harsh condition is one step harder, at most Extreme", () => {
  assert.equal(travel("valley", "summer", { harsh: true }).difficulty, "normal");
  assert.equal(travel("rock", "autumn", { harsh: true }).difficulty, "extreme");
  assert.equal(travel("rock", "winter", { harsh: true }).difficulty, "extreme");
});

test("cold and travel do not add up: the harder counts", () => {
  const easyCold = travel("valley", "summer", { cold: "cold" });
  assert.equal(easyCold.difficulty, "difficult");
  assert.equal(easyCold.cold, "difficult");
  assert.equal(travel("rock", "spring", { cold: "cold" }).difficulty, "difficult");   // Difficult + cold stays Difficult
  assert.equal(travel("valley", "winter", { cold: "storm" }).difficulty, "extreme");
  assert.equal(travel("valley", "summer", { harsh: true, cold: "cold" }).difficulty, "difficult");
});

test("encounter rolls read the band's table and the season's column", () => {
  const e = engine.encounterFor(world, "slope", "spring", 80);
  assert.equal(e.table.id, "slope");
  assert.deepEqual([e.from, e.to], [76, 85]);
  assert.deepEqual(e.result.creatures, [{ id: "wolf", count: 2 }]);
  assert.deepEqual(engine.encounterFor(world, "slope", "winter", 80).result.creatures, [{ id: "wolf", count: 3 }]);
  // Rock and Ice share a table.
  assert.equal(engine.encounterFor(world, "ice", "summer", 1).table.id, engine.encounterFor(world, "rock", "summer", 1).table.id);
  assert.equal(engine.encounterFor(world, "valley", "spring", 100).result.npcs[0].role, "warrior");
});

test("every roll 1-100 gives a result for every band and season", () => {
  for (const b of world.bands) for (const s of world.seasons) for (let r = 1; r <= 100; r++) {
    const e = engine.encounterFor(world, b.id, s.id, r);
    assert.ok(e.result.text, `${b.id} ${s.id} ${r}`);
  }
});

test("no encounter, hazards, flood days and checks are told apart", () => {
  assert.equal(engine.isEncounter(engine.encounterFor(world, "valley", "summer", 1).result), false);
  assert.equal(engine.encounterFor(world, "pasture", "winter", 80).result.hazard, "avalanche");
  assert.equal(engine.encounterFor(world, "valley", "spring", 85).result.crossing, "swollen_river_crossing");
  assert.deepEqual(engine.encounterFor(world, "valley", "winter", 85).result.check, { skill: "survival", difficulty: "extreme" });
  assert.ok(engine.isEncounter(engine.encounterFor(world, "valley", "spring", 85).result));
  assert.throws(() => engine.encounterFor(world, "valley", "summer", 101), /not on the Valley table/);
});

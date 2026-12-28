// Encumbrance tests (core/rules/rpg v0.4 core.md: Encumbrance; rpg v0.4
// equipment.md: How Many Slots). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = RpgSimpleEngine.create(loadRules());
const catalog = loadRules.loadCatalog();

test("every item in the catalog has a slot count", () => {
  for (const [id, item] of Object.entries(catalog)) assert.ok(Number.isInteger(item.slots), id);
});

test("slots carried: items, worn armor and quantities add up", () => {
  assert.equal(engine.slotsCarried(["spear", "hunting_kit", "survival_kit", "hide_armor"], catalog), 8);
  assert.equal(engine.slotsCarried([{ id: "prepared_hide", quantity: 3 }, "plant_fiber"], catalog), 4);
  assert.equal(engine.slotsCarried(["unarmed", "improvised_weapon"], catalog), 0);
  assert.equal(engine.slotsCarried([{ id: "hide", quantity: 5 }], catalog), 10);           // a mammoth's raw hides
});

test("unknown items are an error, not 0 slots", () => {
  assert.throws(() => engine.slotsCarried(["no_such_item"], catalog), /Unknown item/);
});

test("load states: 0-5 Unburdened, 6-10 Loaded, 11-15 Encumbered, 16+ Overloaded", () => {
  assert.deepEqual([0, 5, 6, 10, 11, 15, 16, 40].map(s => engine.loadState(s).state),
    ["unburdened", "unburdened", "loaded", "loaded", "encumbered", "encumbered", "overloaded", "overloaded"]);
  assert.equal(engine.loadState(12).movementModifier, -1);
  assert.equal(engine.loadState(16).oneActionOrMovement, true);
});

test("movement: base 3, Encumbered -1", () => {
  assert.equal(engine.movementFor({ slots: 8 }).movement, 3);
  assert.equal(engine.movementFor({ slots: 11 }).movement, 2);
});

test("health and load penalties add up (Wounded + Encumbered = -2)", () => {
  const m = engine.movementFor({ health: 8, slots: 12 });
  assert.equal(m.movement, 1);
  assert.equal(m.healthState, "wounded");
  assert.equal(m.loadState, "encumbered");
});

test("movement never drops below 0", () => {
  assert.equal(engine.movementFor({ base: 1, health: 8, slots: 12 }).movement, 0);
});

test("Critical or Overloaded: one action or one movement; Incapacitated cannot act", () => {
  assert.equal(engine.movementFor({ health: 3 }).oneActionOrMovement, true);
  assert.equal(engine.movementFor({ slots: 16 }).oneActionOrMovement, true);
  const down = engine.movementFor({ health: 0 });
  assert.equal(down.cannotAct, true);
  assert.equal(down.movement, 0);
});

test("creature movement uses its own base", () => {
  assert.equal(engine.movementFor({ base: 4, health: 18 }).movement, 4);
});

test("terrain movement follows the core rules table (Other Movement)", () => {
  // The table in core/rules/rpg v0.4 core.md is the source: read it and compare every row.
  const md = fs.readFileSync(path.join(__dirname, "../core/rules/rpg v0.4 core.md"), "utf8").replace(/\r\n/g, "\n");
  const part = md.slice(md.indexOf("### Other Movement"), md.indexOf("# Encumbrance"));
  const rows = [...part.matchAll(/^\| (\d+) \| (\d+) \| (\d+) \| (\d+) \|$/gm)].map(m => m.slice(1).map(Number));
  assert.equal(rows.length, 8, "eight rows, Movement 1 to 8");
  for (const [m, normal, difficult, extreme] of rows) {
    assert.deepEqual([engine.terrainMovement(m, "normal"), engine.terrainMovement(m, "difficult"), engine.terrainMovement(m, "extreme")],
                     [normal, difficult, extreme], `Movement ${m}`);
  }
  assert.equal(engine.terrainMovement(0, "difficult"), 0, "Movement 0 does not move");
  assert.equal(engine.terrainMovement(9, "extreme"), 3);
  assert.throws(() => engine.terrainMovement(3, "swamp"));
});

test("water counts as the ground in the core rules (Terrain > Water)", () => {
  const md = fs.readFileSync(path.join(__dirname, "../core/rules/rpg v0.4 core.md"), "utf8").replace(/\r\n/g, "\n");
  const part = md.slice(md.indexOf("### Water"), md.indexOf("# Encumbrance"));
  for (const water of ["shallow", "deep"]) {
    const row = part.match(new RegExp(`^\\| ${water[0].toUpperCase() + water.slice(1)} \\| (\\w+) ground[^|]*\\| (\\w+) ground \\|$`, "m"));
    assert.ok(row, `the ${water} row is in the table`);
    assert.equal(engine.waterGround(water, false), row[1].toLowerCase(), `${water} water for walkers`);
    assert.equal(engine.waterGround(water, true), row[2].toLowerCase(), `${water} water for Aquatic creatures`);
  }
  assert.throws(() => engine.waterGround("swamp"));
  assert.throws(() => engine.waterGround("aquatic"));
  const hazards = require("js-yaml").load(fs.readFileSync(path.join(__dirname, "../modules/wilderness/data/hazards/hazards.yaml"), "utf8"));
  const combat = require("js-yaml").load(fs.readFileSync(path.join(__dirname, "../core/data/rules/combat.yaml"), "utf8"));
  const ids = hazards.hazards.map(h => h.id);
  for (const id of combat.movement.deepWaterHazards) assert.ok(ids.includes(id), `deep water hazard ${id} exists`);
});

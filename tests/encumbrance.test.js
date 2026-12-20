// Encumbrance tests (rules/rpg v0.4 core.md: Encumbrance; rules/rpg v0.4
// equipment.md: How Many Slots). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const PrimitiveEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = PrimitiveEngine.create(loadRules());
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

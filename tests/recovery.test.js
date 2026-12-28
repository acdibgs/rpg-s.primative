// Recovery tests (core/rules/rpg v0.4 core.md: Health and Recovery, Recovery,
// Incapacitation and Death). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = RpgSimpleEngine.create(loadRules());
const at = roll => () => (roll - 1) / 100;   // rng that makes d100 return roll

test("health effects: Wounded -1 Movement, Critical one action or movement, 0 cannot act", () => {
  assert.deepEqual(engine.healthEffects(20), { state: "healthy", movementModifier: 0, oneActionOrMovement: false, cannotAct: false });
  assert.equal(engine.healthEffects(13).movementModifier, 0);
  assert.equal(engine.healthEffects(8).movementModifier, -1);
  assert.equal(engine.healthEffects(3).oneActionOrMovement, true);
  assert.equal(engine.healthEffects(0).cannotAct, true);
});

test("damage stops at 0; any further damage kills", () => {
  let r = engine.applyDamage({ health: 4 }, 6);
  assert.deepEqual(r, { patient: { health: 0 }, died: false });
  r = engine.applyDamage(r.patient, 0);                 // armor soaked it all
  assert.equal(r.died, false);
  r = engine.applyDamage(r.patient, 1);
  assert.equal(r.died, true);
  assert.equal(r.patient.dead, true);
});

test("damage does not change the patient passed in", () => {
  const p = { health: 10 };
  engine.applyDamage(p, 5);
  assert.equal(p.health, 10);
});

test("natural recovery: +5 after a full rest, capped at max", () => {
  assert.equal(engine.naturalRecovery({ health: 8 }).patient.health, 13);
  assert.equal(engine.naturalRecovery({ health: 18 }).healed, 2);
  assert.equal(engine.naturalRecovery({ health: 30, maxHealth: 40 }).patient.health, 35);
});

test("natural recovery cannot restore an Incapacitated or dead patient", () => {
  assert.equal(engine.naturalRecovery({ health: 0 }).reason, "incapacitated");
  assert.equal(engine.naturalRecovery({ health: 0 }).healed, 0);
  assert.equal(engine.naturalRecovery({ health: 0, dead: true }).reason, "dead");
});

test("first aid heals +1/+2/+3/+4 by tier", () => {
  // First Aid 60 at Normal: roll 55 Basic, 45 Good, 25 Great, 10 Exceptional
  const heal = roll => engine.firstAid({ health: 5 }, { skill: 60 }, at(roll)).healed;
  assert.deepEqual([55, 45, 25, 10, 61].map(heal), [1, 2, 3, 4, 0]);
});

test("first aid works on an Incapacitated patient, and natural recovery after it", () => {
  let r = engine.firstAid({ health: 0 }, { skill: 30 }, at(30));
  assert.equal(r.patient.health, 1);
  assert.equal(engine.naturalRecovery(r.patient).patient.health, 6);   // they stack
});

test("first aid once per day per patient", () => {
  const first = engine.firstAid({ health: 5 }, { skill: 50, day: 3 }, at(40));
  assert.equal(first.patient.firstAidDay, 3);
  const again = engine.firstAid(first.patient, { skill: 90, day: 3 }, at(1));
  assert.equal(again.reason, "alreadyToday");
  assert.equal(again.healed, 0);
  assert.ok(engine.firstAid(first.patient, { skill: 50, day: 4 }, at(40)).healed > 0);
});

test("a failed first aid still uses the day", () => {
  const failed = engine.firstAid({ health: 5 }, { skill: 30, day: 1 }, at(90));
  assert.equal(failed.healed, 0);
  assert.equal(engine.firstAid(failed.patient, { skill: 30, day: 1 }, at(1)).reason, "alreadyToday");
});

test("Medical Kit: +1 tier on a successful first aid only", () => {
  const kit = roll => engine.firstAid({ health: 5 }, { skill: 60, tierModifier: 1 }, at(roll)).healed;
  assert.equal(kit(55), 2);        // Basic -> Good
  assert.equal(kit(10), 4);        // Exceptional stays Exceptional
  assert.equal(kit(61), 0);        // a failure stays a failure
});

test("first aid difficulty defaults to Normal and can be set", () => {
  assert.equal(engine.firstAid({ health: 5 }, { skill: 30 }, at(25)).result.success, true);
  assert.equal(engine.firstAid({ health: 5 }, { skill: 30, difficulty: "difficult" }, at(25)).result.success, false);
});

test("first aid caps at max health and does nothing for the dead", () => {
  assert.equal(engine.firstAid({ health: 19 }, { skill: 90 }, at(1)).patient.health, 20);
  assert.equal(engine.firstAid({ health: 0, dead: true }, { skill: 90 }, at(1)).reason, "dead");
});

// Trait and behavior tests (settings/primitive/rules/rpg v0.4 beastiary.md: Creature Traits,
// Behavior Templates). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = RpgSimpleEngine.create(loadRules());
const creature = id => yaml.load(fs.readFileSync(path.join(__dirname, "../settings/primitive/data/creatures", id + ".yaml"), "utf8"));
const at = roll => () => (roll - 1) / 100;
const person = { strike: 20, dodge: 20, damage: 6, armor: 1, health: 20 };

// ---------------------------------------------------------------- traits

test("Ambusher: +1 Tier only when attacking before being detected", () => {
  const snake = creature("snake");
  assert.equal(engine.attackTraitModifiers(snake, person).tierModifier, 0);
  const m = engine.attackTraitModifiers(snake, person, { attackerFlags: { attacksBeforeDetected: true } });
  assert.equal(m.tierModifier, 1);
  assert.deepEqual(m.traits, ["ambusher"]);
});

test("Ambusher and Charger add up (+2 Tiers)", () => {
  const both = { traits: ["ambusher", "charger"] };
  const flags = { attacksBeforeDetected: true, movedAtLeast2HexesBeforeAttack: true };
  assert.equal(engine.attackTraitModifiers(both, person, { attackerFlags: flags }).tierModifier, 2);
});

test("Fearsome: -1 Tier on the opponent's attack when first engaged", () => {
  const fearsome = { traits: ["fearsome"] };
  const m = engine.attackTraitModifiers(person, fearsome, { defenderFlags: { firstEngagedInCombat: true } });
  assert.equal(m.tierModifier, -1);
  assert.equal(engine.attackTraitModifiers(person, fearsome).tierModifier, 0);
});

test("Pack Hunter: +1 Resistance while adjacent to another Pack Hunter", () => {
  const wolf = creature("wolf");
  const flags = { defenderFlags: { adjacentToAnotherPackHunter: true } };
  assert.equal(engine.attackTraitModifiers(person, wolf, flags).resistanceModifier, 1);
  assert.equal(engine.attackTraitModifiers(person, wolf).resistanceModifier, 0);
  // Strike 40 vs wolf (Dodge 40 -> Resistance 1): roll 25 = Good -> Basic hit; +1 -> miss
  const hunter = { ...person, strike: 40 };
  const flat = { ...wolf, dodge: wolf.skills.dodge, armor: 0 };
  assert.equal(engine.attack(hunter, flat, at(25)).hit, true);
  assert.equal(engine.attack(hunter, flat, at(25), { resistanceModifier: 1 }).hit, false);
});

test("Herd Animal: +1 Resistance against Intimidation only", () => {
  const herd = { traits: ["herdAnimal"] };
  const flags = { within3HexesOfTwoOtherHerdAnimals: true };
  assert.equal(engine.traitResistance(herd, "intimidate", flags), 1);
  assert.equal(engine.traitResistance(herd, "intimidate"), 0);
  assert.equal(engine.attackTraitModifiers(person, herd, { defenderFlags: flags }).resistanceModifier, 0);
});

test("Camouflaged: detecting the creature is Difficult", () => {
  assert.equal(engine.detectionDifficulty({ traits: ["camouflaged"] }), "difficult");
  assert.equal(engine.detectionDifficulty(creature("wolf")), "normal");
});

test("stat traits are never applied again", () => {
  const bear = creature("bear");                                       // Tough, Powerful...
  const m = engine.attackTraitModifiers(bear, bear, {
    attackerFlags: { attacksBeforeDetected: true }, defenderFlags: { adjacentToAnotherPackHunter: true } });
  assert.deepEqual([m.tierModifier, m.resistanceModifier], [0, 0]);
  assert.deepEqual(engine.activeTraits(bear, {}).filter(t => t.kind === "stat"), []);
});

test("Venom: a success negates it; failure tiers lose 1 / 2 / 4 Health", () => {
  const v = { health: 20 };
  assert.equal(engine.resolveVenom(v, { skill: 40, roll: 40 }).healthLost, 0);
  assert.deepEqual([45, 60, 80].map(roll => engine.resolveVenom(v, { skill: 40, roll }).healthLost), [1, 2, 4]);
});

test("Venom Critical Failure: lose 4, or Incapacitated if already Critical", () => {
  const r = engine.resolveVenom({ health: 12 }, { skill: 20, roll: 75 });
  assert.equal(r.result.tier, "criticalFailure");
  assert.deepEqual([r.patient.health, r.incapacitated], [8, false]);
  const c = engine.resolveVenom({ health: 5 }, { skill: 20, roll: 75 });
  assert.deepEqual([c.patient.health, c.incapacitated, !!c.patient.dead], [0, true, false]);
  // Major Failure at 3 Health: down to 0, Incapacitated, not dead
  const m = engine.resolveVenom({ health: 3 }, { skill: 20, roll: 55 });
  assert.deepEqual([m.patient.health, m.incapacitated, m.healthLost], [0, true, 3]);
});

test("Venom: an Incapacitated victim does not roll, the venom kills", () => {
  const r = engine.resolveVenom({ health: 0, maxHealth: 20 }, { skill: 90, roll: 1 });
  assert.equal(r.result, null);
  assert.deepEqual([r.patient.dead, r.died, r.patient.health], [true, true, 0]);
  let rolled = false;
  const k = engine.venomCheck({ health: 0 }, { skill: 90 }, () => { rolled = true; return 0; });
  assert.equal(rolled, false);
  assert.equal(k.died, true);
  assert.equal(engine.venomKills({ health: 0, dead: true }), false);   // already dead
  assert.equal(engine.venomKills({ health: 1 }), false);
});

// -------------------------------------------------------------- behavior

const enemies = [
  { id: "a", health: 20, distance: 1, tl: 10 },
  { id: "b", health: 8, distance: 3, tl: 12 },                          // Wounded
  { id: "c", health: 20, distance: 5, tl: 20, isolated: true },
  { id: "d", health: 0, distance: 1, tl: 10 }                           // down
];

test("Predator: isolated, then wounded, then closest", () => {
  const pred = { behavior: { type: "predator" } };
  assert.equal(engine.chooseTarget(pred, enemies).id, "c");
  assert.equal(engine.chooseTarget(pred, enemies.filter(e => e.id !== "c")).id, "b");
  assert.equal(engine.chooseTarget(pred, [enemies[0], { id: "e", health: 20, distance: 2 }]).id, "a");
});

test("Apex Predator: largest threat (TL), then closest", () => {
  assert.equal(engine.chooseTarget({ behavior: { type: "apexPredator" } }, enemies).id, "c");
  const bear = { ...person, strike: 60 };                             // TL computed when not given
  assert.equal(engine.chooseTarget({ behavior: { type: "apexPredator" } }, [person, bear]), bear);
});

test("Scavenger: only wounded, incapacitated or isolated prey", () => {
  const scav = { behavior: { type: "scavenger" } };
  assert.equal(engine.chooseTarget(scav, [enemies[0]]), null);
  assert.equal(engine.chooseTarget(scav, [enemies[0], enemies[3]]).id, "d");
});

test("Pack Hunter: keeps the pack's target while it stands", () => {
  const wolf = creature("wolf");
  assert.equal(engine.chooseTarget(wolf, enemies, { packTarget: "c" }).id, "c");
  assert.equal(engine.chooseTarget(wolf, enemies, { packTarget: "d" }).id, "a");   // down: closest
});

test("wounded uses scaled Health States (Bear 50 at 25 is Wounded)", () => {
  const pred = { behavior: { type: "predator" } };
  const big = [{ id: "x", health: 30, maxHealth: 50, distance: 1 }, { id: "y", health: 25, maxHealth: 50, distance: 2 }];
  assert.equal(engine.chooseTarget(pred, big).id, "y");
});

test("Predator retreats at Critical; Apex only alone and Critical", () => {
  const pred = { behavior: { type: "predator" }, health: 2, maxHealth: 8 };
  assert.deepEqual(engine.shouldRetreat(pred), { retreat: true, reasons: ["critical"] });
  const apex = { behavior: { type: "apexPredator" }, health: 5, maxHealth: 50 };
  const ally = { health: 30 };
  assert.equal(engine.shouldRetreat(apex, { group: [apex, ally] }).retreat, false);
  assert.equal(engine.shouldRetreat(apex, { group: [apex, { health: 0 }] }).retreat, true);
});

test("Pack Hunter retreats when over half the pack is incapacitated", () => {
  const w = [1, 2, 3, 4].map(() => ({ behavior: { type: "packHunter" }, health: 18, maxHealth: 18 }));
  w[0].health = 0; w[1].health = 0;
  assert.equal(engine.shouldRetreat(w[2], { group: w }).retreat, false);            // 2 of 4: not over half
  w[3].health = 0;
  assert.equal(engine.shouldRetreat(w[2], { group: w }).retreat, true);
});

test("Herd Animal flees: leader dies, half injured, or fire", () => {
  const h = () => ({ behavior: { type: "herdAnimal" }, health: 20 });
  const herd = [h(), h(), h(), h()];
  assert.equal(engine.shouldRetreat(herd[0], { group: herd }).retreat, false);
  assert.deepEqual(engine.shouldRetreat(herd[0], { group: herd, firePresent: true }).reasons, ["firePresent"]);
  herd[1].health = 19; herd[2].health = 15;
  assert.deepEqual(engine.shouldRetreat(herd[0], { group: herd }).reasons, ["halfGroupInjured"]);
  const led = [{ ...h(), leader: true, health: 0 }, h(), h(), h()];
  assert.deepEqual(engine.shouldRetreat(led[1], { group: led }).reasons, ["leaderDies"]);
});

test("Protector never retreats while what it protects is threatened", () => {
  const p = { behavior: { type: "protector" }, health: 1 };
  assert.equal(engine.shouldRetreat(p, { protectedThreatened: true }).retreat, false);
});

test("every creature's behavior and traits are known to the engine", () => {
  for (const f of fs.readdirSync(path.join(__dirname, "../settings/primitive/data/creatures"))) {
    const c = creature(f.replace(".yaml", ""));
    assert.ok(engine.behavior(c));
    (c.traits || []).forEach(t => assert.ok(engine.traitDef(t)));
  }
});

// Engine tests. Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const root = path.join(__dirname, "..");
const engine = RpgSimpleEngine.create(loadRules());
const person = { health: 20, strike: 20, dodge: 20, damage: 6, armor: 1 };
const creature = id => {
  const c = yaml.load(fs.readFileSync(path.join(root, "settings/primitive/data/creatures", id + ".yaml"), "utf8"));
  return { name: c.name, tl: c.tl, health: c.health, damage: c.damage, armor: c.armor, ...c.skills };
};

// ------------------------------------------------------------ resolution

test("success tiers by margin (0-9, 10-29, 30-49, 50+)", () => {
  const tier = (skill, roll) => engine.resolve({ skill, roll }).tier;
  assert.equal(tier(50, 50), "basicSuccess");      // margin 0
  assert.equal(tier(50, 41), "basicSuccess");      // margin 9
  assert.equal(tier(50, 40), "goodSuccess");       // margin 10
  assert.equal(tier(50, 21), "goodSuccess");       // margin 29
  assert.equal(tier(50, 20), "greatSuccess");      // margin 30
  assert.equal(tier(60, 11), "greatSuccess");      // margin 49
  assert.equal(tier(60, 10), "exceptionalSuccess"); // margin 50
});

test("failure tiers by margin", () => {
  const tier = (skill, roll) => engine.resolve({ skill, roll }).tier;
  assert.equal(tier(50, 51), "minorFailure");
  assert.equal(tier(50, 59), "minorFailure");
  assert.equal(tier(50, 60), "failure");
  assert.equal(tier(50, 80), "majorFailure");
  assert.equal(tier(40, 90), "criticalFailure");
});

test("difficulty modifies the skill before rolling", () => {
  assert.equal(engine.resolve({ skill: 25, roll: 5, difficulty: "difficult" }).success, true);   // 5 <= 5
  assert.equal(engine.resolve({ skill: 25, roll: 6, difficulty: "difficult" }).success, false);
  assert.equal(engine.resolve({ skill: 25, roll: 45, difficulty: "easy" }).success, true);
  assert.equal(engine.resolve({ skill: 50, roll: 11, difficulty: "extreme" }).success, false);  // 50-40 = 10
  assert.throws(() => engine.resolve({ skill: 50, roll: 1, difficulty: "hard" }));
});

test("tier modifiers move successes, capped at +-2, never above Exceptional", () => {
  assert.equal(engine.resolve({ skill: 50, roll: 50, tierModifier: 1 }).tier, "goodSuccess");
  assert.equal(engine.resolve({ skill: 50, roll: 50, tierModifier: 5 }).tier, "greatSuccess");   // capped at +2
  assert.equal(engine.resolve({ skill: 90, roll: 1, tierModifier: 2 }).tier, "exceptionalSuccess");
  const down = engine.resolve({ skill: 50, roll: 50, tierModifier: -1 });
  assert.equal(down.success, false);
  assert.equal(down.pushedDown, true);
});

test("tier modifiers do not change a failed roll", () => {
  assert.equal(engine.resolve({ skill: 50, roll: 70, tierModifier: 2 }).tier, "failure");
});

test("resistance bands (0-24, 25-49, 50-74, 75+)", () => {
  assert.deepEqual([0, 24, 25, 49, 50, 74, 75, 100].map(engine.resistance), [0, 0, 1, 1, 2, 2, 3, 3]);
});

test("resistance lowers the success tier (Great vs Resistance 1 = Good)", () => {
  assert.equal(engine.resolve({ skill: 50, roll: 20, resistance: 1 }).tier, "goodSuccess");
  assert.equal(engine.resolve({ skill: 50, roll: 45, resistance: 1 }).success, false);
});

test("d100 gives 1..100 and a seeded rng repeats", () => {
  const a = RpgSimpleEngine.seededRng(42), b = RpgSimpleEngine.seededRng(42);
  const rolls = Array.from({ length: 1000 }, () => engine.d100(a));
  assert.deepEqual(rolls, Array.from({ length: 1000 }, () => engine.d100(b)));
  assert.equal(Math.min(...rolls), 1);
  assert.equal(Math.max(...rolls), 100);
});

// ----------------------------------------------------------------- combat

// The attack from simulator v0.56, copied from the HTML, as the reference.
function v056Functions() {
  const html = fs.readFileSync(path.join(root, "src/tools/archive/sim4v0.56.html"), "utf8");
  const grab = name => html.match(new RegExp("function " + name + "\\([\\s\\S]*?\\n}"))[0];
  return new Function("rollFn",
    "const d100 = rollFn;\n" + grab("resistanceTier") + "\n" + grab("successTier") + "\n" +
    grab("attack") + "\n" + grab("expectedDamage") + "\n" + grab("threatOf") +
    "\nreturn { attack, expectedDamage, threatOf };");
}

test("attack matches simulator v0.56 for every roll and stat combination", () => {
  let roll;
  const old = v056Functions()(() => roll);
  const fixed = () => (roll - 1) / 100;          // engine.d100 turns this back into roll
  let cases = 0;
  for (const strike of [0, 5, 10, 11, 20, 25, 30, 31, 45, 50, 51, 55, 60, 75, 90, 100])
    for (const dodge of [0, 20, 25, 40, 50, 60, 75, 90])
      for (const damage of [1, 3, 5, 6, 8, 12])
        for (const armor of [0, 1, 2, 3, 5])
          for (roll = 1; roll <= 100; roll++) {
            const a = { strike, damage }, d = { dodge, armor };
            assert.equal(engine.attack(a, d, fixed).damage, old.attack(a, d),
              `strike ${strike} dodge ${dodge} damage ${damage} armor ${armor} roll ${roll}`);
            cases++;
          }
  assert.ok(cases > 300000);
});

test("expectedDamage and TL match simulator v0.56", () => {
  const old = v056Functions()(() => 1);
  for (const strike of [0, 10, 20, 35, 55, 80])
    for (const dodge of [0, 30, 55, 80])
      for (const damage of [2, 5, 9])
        for (const armor of [0, 2])
          for (const health of [8, 20, 60]) {
            const u = { strike, dodge, damage, armor, health };
            assert.equal(engine.expectedDamage(u, u), old.expectedDamage(u, u));
            assert.equal(engine.threatLevel(u), old.threatOf(u));
          }
});

test("damage = weapon + tier bonus - armor, minimum 0", () => {
  // Strike 90 vs Dodge 0: roll 40 is margin 50, Exceptional (+3)
  const at = roll => engine.attack({ strike: 90, damage: 5 }, { dodge: 0, armor: 2 }, () => (roll - 1) / 100);
  assert.equal(at(40).damage, 5 + 3 - 2);
  assert.equal(at(90).damage, 5 + 0 - 2);
  assert.equal(at(91).damage, 0);
  assert.equal(engine.attack({ strike: 90, damage: 1 }, { dodge: 0, armor: 5 }, () => 0.5).damage, 0);
});

test("baseline people cannot hurt Snake, Wild Cat, Cave Lion, Saber-Toothed Cat or Dire Wolf Alpha", () => {
  for (const id of ["snake", "wild_cat", "cave_lion", "saber_toothed_cat", "dire_wolf_alpha"])
    assert.equal(engine.canHurt(person, creature(id)), false, id);
  for (const id of ["wolf", "bear", "boar", "mammoth"])
    assert.equal(engine.canHurt(person, creature(id)), true, id);
});

test("health states (16-20 Healthy ... 0 Incapacitated)", () => {
  assert.deepEqual([20, 16, 15, 11, 10, 6, 5, 1, 0, -3].map(h => engine.healthState(h)),
    ["healthy", "healthy", "hurt", "hurt", "wounded", "wounded", "critical", "critical", "incapacitated", "incapacitated"]);
});

test("health states scale to max Health (Health x 20 / max, rounded up)", () => {
  // 50-Health Bear: 38 -> 15.2 -> 16 Healthy; 37 -> 15 Hurt; 13 -> 6 Wounded; 12 -> 5 Critical
  assert.deepEqual([50, 38, 37, 13, 12, 1, 0].map(h => engine.healthState(h, 50)),
    ["healthy", "healthy", "hurt", "wounded", "critical", "critical", "incapacitated"]);
  assert.equal(engine.healthState(4, 8), "wounded");                  // Snake: 4 x 20 / 8 = 10
  assert.equal(engine.movementFor({ health: 12, maxHealth: 50 }).healthState, "critical");
});

// --------------------------------------------------------------------- TL

test("TL: baseline person 10, Bear 36, Hunter 11", () => {
  assert.equal(engine.threatLevel(person), 10);
  assert.equal(engine.threatLevel(engine.baseline), engine.baseline.tl);
  assert.equal(engine.threatLevel({ health: 35, strike: 55, dodge: 20, damage: 8, armor: 2 }), 36);
  assert.equal(engine.threatLevel({ health: 20, strike: 25, dodge: 15, damage: 5, armor: 1 }), 11);
  assert.equal(engine.sideThreatLevel([person, person, person, person]), 40);
});

test("TL formula gives the bestiary TL for the original 18 creatures", () => {
  const ids = ["snake", "wolf", "komodo_dragon", "moa", "boar", "alligator", "bear", "wild_cat", "giant_hyena",
    "cave_bear", "terror_bird", "cave_lion", "giant_crocodile", "terror_moa", "mammoth", "dire_wolf_alpha",
    "saber_toothed_cat", "short_faced_bear"];
  for (const id of ids) {
    const c = creature(id);
    assert.equal(engine.threatLevel(c), c.tl, c.name);
  }
});

test("difficulty bands and guide win chance", () => {
  const d = r => engine.difficulty(r).id;
  assert.deepEqual([0.5, 0.75, 0.8, 0.9, 1.0, 1.1, 1.3, 1.5, 1.51, 3].map(d),
    ["easy", "easy", "easyToFair", "easyToFair", "fair", "fair", "dangerous", "dangerous", "deadly", "deadly"]);
  assert.equal(engine.guideWinChance(1.0), 46);
  assert.equal(engine.guideWinChance(0.1), 99);
  assert.equal(engine.guideWinChance(5), 0);
});

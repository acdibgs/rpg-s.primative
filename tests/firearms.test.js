// The firearms module (CR-026): modules/firearms. Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const Ajv2020 = require("ajv/dist/2020");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");
const L = require("../engine/layout");

const withGuns = L.layout(null, undefined, ["firearms"]);
const engine = RpgSimpleEngine.create(loadRules(withGuns)), core = RpgSimpleEngine.create(loadRules(L.layout(null)));
const revolver = { tags: ["repeating"] }, derringer = { tags: ["singleShot"] }, matchlock = { tags: ["singleShot", "slow"] };

test("Shoot is a physical skill only with the module", () => {
  const skills = l => l.readYaml("skills/skills.yaml").skills;
  assert.deepEqual(skills(withGuns).filter(s => !skills(L).some(x => x.id === s.id)), [{ id: "shoot", name: "Shoot", category: "physical" }]);
  assert.ok(!L.setting.modules.includes("firearms"), "Primitive has no guns");
  assert.equal(loadRules().firearms, undefined);
  assert.deepEqual(core.attackSkills, { melee: "strike", ranged: "throw" });
  assert.equal(engine.attackSkill({ strike: 10, throw: 20, shoot: 30 }, "firearm"), 30);
  assert.deepEqual(["strike", "throw", "shoot"].map(engine.attackMode), ["melee", "ranged", "firearm"]);
});

test("a repeating gun is empty after a failed roll with a margin of 50 or more", () => {
  const empties = (o, gun = revolver) => engine.emptiesGun(gun, engine.resolve(o));
  assert.equal(empties({ skill: 30, roll: 79 }), false);
  assert.equal(empties({ skill: 30, roll: 80 }), true);
  assert.equal(empties({ skill: 60, roll: 100 }), false);
  assert.equal(empties({ skill: 60, roll: 91, difficulty: "difficult" }), true);   // the margin is from 40
  // A success pushed down to a miss, even with a margin of 50, does not empty it.
  const pushed = engine.resolve({ skill: 90, roll: 1, tierModifier: -2, resistance: 3 });
  assert.ok(pushed.pushedDown && pushed.margin >= 50);
  assert.equal(engine.emptiesGun(revolver, pushed), false);
  // attack() gives enough to tell, too.
  const shot = roll => engine.attack({ shoot: 30, damage: 10 }, { dodge: 0, armor: 0 }, () => (roll - 1) / 100, { mode: "firearm" });
  assert.equal(engine.emptiesGun(revolver, shot(80)), true);
  assert.equal(engine.emptiesGun(revolver, shot(10)), false);
});

test("a single-shot gun is empty after every shot; a slow one takes the whole turn; other weapons never", () => {
  for (const roll of [1, 30, 31, 100]) {
    assert.equal(engine.emptiesGun(derringer, engine.resolve({ skill: 30, roll })), true);
    assert.equal(engine.emptiesGun({ id: "bow" }, engine.resolve({ skill: 30, roll })), false);
  }
  assert.deepEqual([revolver, derringer, matchlock].map(engine.slowReload), [false, false, true]);
});

test("TL uses Shoot; a single-shot gun halves Offense", () => {
  const unit = { health: 20, dodge: 20, armor: 1, damage: 6 };
  assert.equal(engine.threatLevel({ ...unit, shoot: 20 }), 10);
  assert.equal(engine.threatLevel({ ...unit, shoot: 45, damage: 10, tags: ["repeating"] }), engine.threatLevel({ ...unit, strike: 45, damage: 10 }));
  assert.equal(engine.threatLevel({ ...unit, shoot: 30, damage: 10, tags: ["singleShot"] }), engine.threatLevel({ ...unit, strike: 20, damage: 10 }));
});

test("the module's rules text and data agree", () => {
  const md = fs.readFileSync(withGuns.rulesFile("rpg v0.4 firearms.md"), "utf8"), F = loadRules(withGuns).firearms;
  assert.ok(md.includes(`| ${F.tags.repeating.name} | After a failed roll with a margin of ${F.tags.repeating.emptyOnFailureMargin} or more | An Action |`));
  assert.ok(md.includes(`| ${F.tags.singleShot.name} | After every shot | An Action |`));
  assert.ok(md.includes("halve Offense") && F.tags.singleShot.offenseDivisor === 2);
  assert.ok(md.includes("takes a full-round action to reload") && F.tags.slow.fullRoundReload);
});

test("schema: a gun needs a range and one of the two tags; only guns have tags", () => {
  const check = new Ajv2020({ strict: false }).compile(JSON.parse(fs.readFileSync(path.join(L.schemaDir, "equipment/weapon.schema.json"), "utf8")));
  const gun = { id: "g", name: "G", damage: 10, range: 8, actions: ["shoot"], tags: ["repeating"] };
  const ok = x => check({ ...gun, ...x });
  assert.ok(ok({}) && ok({ tags: ["singleShot", "slow"] }) && ok({ actions: ["shoot", "strike"], reach: 1 }));
  assert.ok(!ok({ tags: undefined }) && !ok({ tags: ["slow"] }) && !ok({ tags: ["repeating", "singleShot"] }) && !ok({ range: undefined }));
  assert.ok(!ok({ actions: ["throw"] }) && check({ id: "b", name: "B", damage: 5, range: 10, actions: ["throw"] }));
});

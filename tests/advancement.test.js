// Advancement tests (core/rules/rpg v0.4 core.md: Skill Advancement). Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const engine = RpgSimpleEngine.create(loadRules());

test("practice required = next skill level (10->11 needs 11, 24->25 needs 25, 75->76 needs 76)", () => {
  assert.deepEqual([10, 24, 75].map(engine.practiceRequired), [11, 25, 76]);
});

test("1 practice per meaningful use, at most 1 per skill per encounter", () => {
  let c = { skills: { track: 30, survival: 25 } };
  let r = engine.awardPractice(c, "track", { encounter: "wolf" });
  assert.equal(r.awarded, 1);
  r = engine.awardPractice(r.character, "track", { encounter: "wolf" });
  assert.equal(r.reason, "alreadyThisEncounter");
  r = engine.awardPractice(r.character, "survival", { encounter: "wolf" });   // other skill: fine
  r = engine.awardPractice(r.character, "track", { encounter: "river" });     // next encounter: fine
  assert.deepEqual(r.character.practice, { track: 2, survival: 1 });
});

test("an extra point can ignore the limit (Exceptional crafting success)", () => {
  let r = engine.awardPractice({ skills: { craft: 30 } }, "craft", { encounter: "s1" });
  r = engine.awardPractice(r.character, "craft", { encounter: "s1", ignoreLimit: true });
  assert.equal(r.character.practice.craft, 2);
});

test("awarding practice does not change the character passed in", () => {
  const c = { skills: { track: 30 }, practice: { track: 4 } };
  engine.awardPractice(c, "track");
  assert.equal(c.practice.track, 4);
});

test("raise spends the practice and keeps the leftover (Track 24 with 27 -> 25 with 2)", () => {
  const r = engine.raiseSkills({ skills: { track: 24 }, practice: { track: 27 } });
  assert.equal(r.character.skills.track, 25);
  assert.equal(r.character.practice.track, 2);
  assert.deepEqual(r.raised, [{ skill: "track", from: 24, to: 25 }]);
});

test("not enough practice: no raise", () => {
  const r = engine.raiseSkills({ skills: { track: 24 }, practice: { track: 24 } });
  assert.equal(r.character.skills.track, 24);
  assert.deepEqual(r.raised, []);
});

test("several raises at once when practice allows (10 with 23 -> 12 with 0)", () => {
  const r = engine.raiseSkills({ skills: { jump: 10 }, practice: { jump: 23 } });   // 11 + 12
  assert.equal(r.character.skills.jump, 12);
  assert.equal(r.character.practice.jump, 0);
});

test("skills stop at the cap of 100", () => {
  const r = engine.raiseSkills({ skills: { strike: 99 }, practice: { strike: 500 } });
  assert.equal(r.character.skills.strike, 100);
  assert.equal(r.character.practice.strike, 400);
});

test("a skill with no value yet starts at 0 (0->1 needs 1)", () => {
  const r = engine.raiseSkills({ skills: {}, practice: { deceive: 1 } });
  assert.equal(r.character.skills.deceive, 1);
});

test("learning from failure: roll each failed skill at session end, roll <= skill gains 1", () => {
  let c = { skills: { track: 30, climb: 20 } };
  c = engine.recordFailure(c, "track");
  c = engine.recordFailure(c, "track");          // counted once
  c = engine.recordFailure(c, "climb");
  assert.deepEqual(c.failedThisSession, ["track", "climb"]);
  const r = engine.endOfSession(c, { track: 30, climb: 21 });
  assert.deepEqual(r.learned, [{ skill: "track", roll: 30, gained: 1 }, { skill: "climb", roll: 21, gained: 0 }]);
  assert.equal(r.character.practice.track, 1);
  assert.equal(r.character.practice.climb, 0);
  assert.deepEqual(r.character.failedThisSession, []);
});

test("end of session: learning first, then raises; encounter limits reset", () => {
  // Track 24 with 24 practice: one short of 25. A learned point tips it over.
  const c = engine.recordFailure(
    { skills: { track: 24 }, practice: { track: 24 }, practiceEncounter: { track: "e1" } }, "track");
  const r = engine.endOfSession(c, { track: 5 });
  assert.deepEqual(r.raised, [{ skill: "track", from: 24, to: 25 }]);
  assert.equal(r.character.practice.track, 0);
  assert.deepEqual(r.character.practiceEncounter, {});
});

test("end of session with an rng rolls d100", () => {
  const c = engine.recordFailure({ skills: { track: 100 } }, "track");
  const r = engine.endOfSession(c, RpgSimpleEngine.seededRng(7));
  assert.equal(r.learned[0].gained, 1);                                         // any roll <= 100
  assert.ok(r.learned[0].roll >= 1 && r.learned[0].roll <= 100);
});

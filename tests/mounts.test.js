// The mounts module (CR-027): modules/mounts. Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");
const L = require("../engine/layout");

const M = L.layout(null, undefined, ["mounts"]), rules = loadRules(M);
const engine = RpgSimpleEngine.create(rules);

test("Ride is a physical skill only with the module; Primitive does not ride", () => {
  const has = l => l.readYaml("skills/skills.yaml").skills.find(s => s.id === "ride");
  assert.deepEqual(has(M), { id: "ride", name: "Ride", category: "physical" });
  assert.equal(has(L), undefined);
  assert.equal(loadRules().mounts, undefined);
  assert.ok(!L.readYaml("creatures/horse.yaml").rideable);
});

test("without a saddle or half-broken: one step harder, once, Extreme at most", () => {
  assert.equal(engine.rideDifficulty(), "normal");
  assert.equal(engine.rideDifficulty("normal", { saddle: false }), "difficult");
  assert.equal(engine.rideDifficulty("normal", { saddle: false, halfBroken: true }), "difficult");
  assert.equal(engine.rideDifficulty("extreme", { halfBroken: true }), "extreme");
});

test("a ranged attack from a moving mount is Difficult at least; melee and a standing mount are not harder", () => {
  const d = (difficulty, mode, moved) => engine.mountedAttackDifficulty(difficulty, { mode, moved });
  assert.deepEqual([d("normal", "ranged", true), d("easy", "firearm", true), d("extreme", "ranged", true)], ["difficult", "difficult", "extreme"]);
  assert.deepEqual([d("normal", "melee", true), d("normal", "ranged", false)], ["normal", "normal"]);
});

test("Ride roll: stay on, or fall with damage by the Failure Tier; a mount that goes down always throws its rider", () => {
  const ride = (roll, o = {}) => { const r = engine.resolveRide({ skill: 30, roll, ...o }); return [r.falls, r.damage]; };
  assert.deepEqual([30, 39, 57, 60, 80].map(r => ride(r)), [[false, 0], [true, 0], [true, 2], [true, 4], [true, 6]]);
  assert.deepEqual(ride(30, { down: true }), [true, 0]);
  assert.deepEqual(ride(30, { saddle: false }), [true, 2]);   // Difficult: skill 10, margin 20
});

test("carrying: 10 Slots with a rider, 20 without, none ridden without a saddle; a mount moves as its Movement says", () => {
  assert.deepEqual([{ ridden: true }, {}, { ridden: true, saddle: false }, { saddle: false }].map(engine.mountCapacity), [10, 20, 0, 20]);
  assert.deepEqual(["normal", "difficult", "extreme"].map(t => engine.terrainMovement(6, t)), [6, 4, 2]);
});

test("the module's rules text and data agree", () => {
  const md = fs.readFileSync(M.rulesFile("rpg v0.4 mounts.md"), "utf8"), names = Object.fromEntries(rules.resolution.failureTiers.map(t => [t.id, t.name]));
  assert.deepEqual(Object.keys(rules.mounts.fallDamage), Object.keys(names));
  for (const [id, n] of Object.entries(rules.mounts.fallDamage)) assert.ok(md.includes(`| ${names[id]} | ${n} |`), id);
  assert.ok(md.includes(`| Its rider, and saddlebags | ${rules.mounts.carries.ridden} |`) && md.includes(`| No rider | ${rules.mounts.carries.led} |`));
});

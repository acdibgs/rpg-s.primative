// Making a character (CR-032): the creation rules, the character code and file, the character page. Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const loadRules = require("../engine/load-rules");
const layout = require("../engine/layout");
const Code = require("../engine/character-code");
const C = require("../scripts/build-create");

const rules = loadRules(), E = require("../engine/engine").create(rules);
const context = { skills: layout.readYaml("skills/skills.yaml").skills, catalog: loadRules.loadCatalog() };
const quick = layout.readYaml("characters/quick_starts.yaml").quickStarts;
const packs = layout.readYaml("equipment/packages.yaml").packages;
const ada = { setting: "primitive", name: "Ada", concept: "", affinities: { physical: 10, mental: 5, social: 0 }, points: { throw: 10, track: 5 }, items: [{ id: "spear", qty: 1 }, { id: "hide_armor", qty: 1 }] };
const wrong = o => E.creationProblems({ ...ada, ...o }, context);

test("the creation numbers are those of the core rules", () => {
  const md = fs.readFileSync(layout.rulesFile("rpg v0.4 core.md"), "utf8").replace(/\r\n/g, "\n"), c = rules.creation;
  assert.ok(md.includes(`${c.skillPoints} Skill Points\n`));
  assert.ok(md.includes(c.affinities.values.map(v => `One Affinity +${v}\n`).join("")));
  assert.deepEqual(c.affinities.categories, [...new Set(context.skills.map(s => s.category))]);
});

test("a legal character has no problems; each mistake is named", () => {
  assert.deepEqual(wrong({}), []);
  assert.deepEqual(wrong({ points: { throw: 15 } }), [], "no limit for one skill");
  assert.deepEqual(wrong({ name: " " }), ["Give the character a name."]);
  assert.deepEqual(wrong({ affinities: { physical: 10, mental: 10, social: 0 } }), ["Affinities must be one +10, one +5, one +0."]);
  assert.deepEqual(wrong({ points: { throw: 14 } }), ["Spend exactly 15 skill points (1 left)."]);
  assert.deepEqual(wrong({ points: { throw: 17 } }), ["Spend exactly 15 skill points (2 too many)."]);
  assert.deepEqual(wrong({ points: { throw: 16, track: -1 } }), ["Points for Track must be a whole number, 0 or more."]);
  assert.deepEqual(wrong({ points: { shoot: 15 }, items: [{ id: "revolver", qty: 1 }, { id: "constructor", qty: 1 }] }),
    ['This setting has no skill "shoot".', 'This setting has no item "revolver".', 'This setting has no item "constructor".']);
});

test("what a character comes to: skills, armor, Slots, load and TL", () => {
  const s = E.characterSummary(ada, context);
  assert.deepEqual([s.skills.throw, s.skills.strike, s.skills.track, s.skills.persuade], [20, 10, 10, 0]);
  assert.deepEqual([s.armor, s.health, s.slots, s.load, s.movement], [1, 20, 4, "unburdened", 3]);
  assert.equal(s.tl, E.personTL({ skills: s.skills, items: ["spear", "hide_armor"] }, context.catalog));
  const heavy = E.characterSummary({ ...ada, items: [{ id: "canoe", qty: 3 }] }, context);
  assert.deepEqual([heavy.load, heavy.movement, heavy.effect], ["encumbered", 2, "Lose 1 Movement"]);
});

test("quick starts: hunter, scout, healer and talker, each legal, none over the free load", () => {
  assert.deepEqual(quick.map(q => q.id), ["hunter", "scout", "healer", "talker"]);
  for (const q of quick) {
    const items = packs.find(p => p.id === q.package).items.map(id => ({ id, qty: 1 }));
    assert.deepEqual(E.creationProblems({ ...q, items }, context), [], q.id);
    assert.ok(E.characterSummary({ ...q, items }, context).slots <= rules.encumbrance.capacity, q.id);
  }
});

test("the code and the file bring the same character back, also with line breaks and words around the code", () => {
  const ch = { ...ada, name: "Žofie <b>", concept: "Hunter's child, 雪" }, code = Code.code(ch);
  assert.match(code, /^RPGS1\.[\w-]+\.[a-z0-9]{7}$/);
  assert.ok(code.length < 400, "short enough for a message");
  const want = Code.clean(ch);
  assert.deepEqual(Code.read(code).character, want);
  assert.deepEqual(Code.read("Here is mine: " + code.replace(/(.{40})/g, "$1\n") + " thanks").character, want);
  assert.deepEqual(Code.read("\ufeff" + Code.fileText(ch)).character, want);
});

test("several codes in one text: each is read, a bad one does not stop the others", () => {
  const bo = { ...ada, name: "Bo" }, a = Code.code(ada), b = Code.code(bo), names = t => Code.readAll(t).map(r => (r.ok ? r.character.name : r.why));
  assert.deepEqual(names(`Ada: ${a}\nBo: ${b.slice(0, 30)}\n${b.slice(30)}`), ["Ada", "Bo"]);
  assert.deepEqual(names(`${a.slice(0, 50)}\nBo: ${b}`), ["The code is not complete: copy all of it, from RPGS to the end.", "Bo"]);
  assert.deepEqual(names(Code.fileText(ada)), ["Ada"]);
  assert.match(names("hello")[0], /not a character code/);
});

test("a person's attacks: every weapon with every skill, the one of the TL first, ties by skill then damage", () => {
  const list = (skills, items) => E.personAttacks({ skills: { dodge: 0, ...skills }, items }, context.catalog).map(a => `${a.weapon} ${a.action} ${a.skill}`);
  assert.deepEqual(list({ strike: 13, throw: 15 }, ["spear", "spear"]), ["spear throw 15", "spear strike 13", "unarmed strike 13"]);
  assert.deepEqual(list({ strike: 5, throw: 8 }, ["staff", "bow"]), ["bow throw 8", "staff strike 5", "unarmed strike 5"], "all TL 0");
});

test("a damaged code or a wrong file is refused with a reason", () => {
  const code = Code.code(ada), why = t => { const r = Code.read(t); assert.equal(r.ok, false); return r.why; };
  assert.match(why(""), /nothing to read/);
  assert.match(why("hello"), /not a character code/);
  assert.match(why(code.slice(0, -9)), /not complete/);
  assert.match(why(code.slice(0, 12) + (code[12] === "A" ? "B" : "A") + code.slice(13)), /damaged/);
  assert.match(why("{ bad"), /damaged/);
  assert.match(why('{"format":"other"}'), /not a character file/);
  assert.match(why('{"format":"rpg-simple-character","version":2}'), /newer/);
  assert.match(why(code.replace("RPGS1", "RPGS2")), /newer/);
});

test("reading keeps only known fields of the right type", () => {
  const c = Code.read(JSON.stringify({ format: Code.FORMAT, version: 1, setting: "../x", name: "A".repeat(99), concept: 5, health: 999, affinities: "x",
    points: { throw: "15", track: 3, "a b": 1 }, items: [{ id: "spear", qty: 1, slots: 0 }, { id: "spear", qty: 2 }, { id: "x y", qty: 1 }, { id: "rope", qty: -1 }, null] })).character;
  assert.deepEqual(c, { format: Code.FORMAT, version: 1, setting: "", name: "A".repeat(60), concept: "", affinities: {}, points: { track: 3 }, items: [{ id: "spear", qty: 3 }] });
});

test("src/create.html is up to date, has no harvested goods, and is linked from the home page", () => {
  assert.ok(!C.stale(), "run npm run build:create");
  const [p] = C.bundles();
  assert.ok(p.catalog.spear && p.catalog.food_rations && !p.catalog.venom);
  assert.ok(!p.skills.some(s => s.id === "shoot" || s.id === "ride"));
  assert.match(fs.readFileSync("src/index.html", "utf8"), /href="create\.html"/);
  assert.doesNotMatch(C.render(), /src="|href="http/, "one self-contained file");
});

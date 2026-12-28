// The layers (CR-025): engine/layout.js finds files over core, modules and a setting. Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const L = require("../engine/layout");

/** A small repo in a temp dir: { "rel/path": text }. */
function tempRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "layout-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
const base = {
  "core/data/skills/skills.yaml": "skills: []\n", "core/rules/b.md": "# B\n",
  "modules/guns/module.yaml": "id: guns\n", "modules/guns/data/rules/guns.yaml": "x: 1\n",
  "modules/boats/module.yaml": "id: boats\n", "modules/boats/data/rules/boats.yaml": "x: 1\n",
  "settings/west/setting.yaml": "id: west\nmodules: [guns]\n", "settings/west/rules/a.md": "# A\n"
};
const inRepo = (files, f) => { const dir = tempRepo(files); try { f(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); } };

test("Primitive: files come from the core, its modules and the setting", () => {
  const at = rel => L.label(L.file(rel));
  assert.equal(at("rules/resolution.yaml"), "core/data/rules/resolution.yaml");
  assert.equal(at("hazards/hazards.yaml"), "modules/wilderness/data/hazards/hazards.yaml");
  assert.equal(at("creatures/wolf.yaml"), "settings/primitive/data/creatures/wolf.yaml");
  assert.deepEqual(L.setting.modules, ["wilderness", "crafting"]);
});

test("a setting sees only its own modules, and rules files are listed over the layers by name", () => {
  inRepo(base, dir => {
    const w = L.layout("west", dir);
    assert.equal(w.files("rules/guns.yaml").length, 1);
    assert.equal(w.files("rules/boats.yaml").length, 0);
    assert.throws(() => w.file("rules/boats.yaml"), /no layer of west/);
    assert.deepEqual(w.rulesFiles().map(f => f.file), ["a.md", "b.md"]);
    assert.deepEqual(w.list("rules"), ["rules/guns.yaml"]);
  });
});

test("a value or rules file in two layers and an unknown module are errors", () => {
  inRepo({ ...base, "settings/west/data/rules/guns.yaml": "x: 2\n", "settings/west/rules/b.md": "# B\n" }, dir => {
    const w = L.layout("west", dir);
    assert.throws(() => w.file("rules/guns.yaml"), /more than one layer/);
    assert.throws(() => w.readYaml("rules/guns.yaml"), /"x" is in more than one layer/);
    assert.deepEqual(w.list("rules"), ["rules/guns.yaml"]);
    assert.throws(() => w.rulesFiles(), /more than one layer/);
  });
  inRepo({ ...base, "settings/west/setting.yaml": "id: west\nmodules: [trains]\n" }, dir => assert.throws(() => L.layout("west", dir), /no module "trains"/));
});

test("lists in several layers add up, core first; an id twice is an error", () => {
  const files = { ...base, "core/data/equipment/weapons.yaml": "weapons: [{ id: rock, slots: 1 }]\n", "settings/west/data/equipment/weapons.yaml": "weapons: [{ id: revolver, slots: 1 }]\n" };
  inRepo(files, dir => assert.deepEqual(L.layout("west", dir).readYaml("equipment/weapons.yaml").weapons.map(w => w.id), ["rock", "revolver"]));
  inRepo({ ...files, "settings/west/data/equipment/weapons.yaml": "weapons: [{ id: rock, slots: 2 }]\n" }, dir => assert.throws(() => L.layout("west", dir).readYaml("equipment/weapons.yaml"), /"rock" twice/));
});

test("tool kits: one rule everywhere, the setting's own name and contents", () => {
  const files = { ...base, "core/data/equipment/toolkits.yaml": "toolkits: [{ id: medical_kit, name: Medical Kit, slots: 1 }]\n" };
  const kits = text => ({ ...files, "settings/west/data/equipment/kits.yaml": text });
  inRepo(kits("kits: { medical_kit: { name: Doctor's Bag, contents: Carbolic and bandages } }\n"), dir =>
    assert.deepEqual(L.layout("west", dir).readYaml("equipment/toolkits.yaml").toolkits, [{ id: "medical_kit", name: "Doctor's Bag", slots: 1, contents: "Carbolic and bandages" }]));
  inRepo(kits("kits: { tool_belt: { contents: x } }\n"), dir => assert.throws(() => L.layout("west", dir).readYaml("equipment/toolkits.yaml"), /no kit "tool_belt"/));
});

test("borrow: one creature or item from another setting, and nothing else", () => {
  const files = { ...base,
    "settings/alps/setting.yaml": "id: alps\nmodules: []\n",
    "settings/alps/data/creatures/wolf.yaml": "id: wolf\n", "settings/alps/data/creatures/bear.yaml": "id: bear\n",
    "settings/alps/data/equipment/weapons.yaml": "weapons: [{ id: spear }, { id: bow }]\n" };
  const west = refs => ({ ...files, "settings/west/setting.yaml": `id: west\nmodules: []\nborrow: [${refs}]\n` });
  inRepo(west("alps/wolf, alps/spear"), dir => {
    const w = L.layout("west", dir);
    assert.deepEqual(w.list("creatures"), ["creatures/wolf.yaml"]);
    assert.equal(w.readYaml("creatures/wolf.yaml").id, "wolf");
    assert.deepEqual(w.readYaml("equipment/weapons.yaml").weapons.map(x => x.id), ["spear"]);
  });
  inRepo(west("alps/dragon"), dir => assert.throws(() => L.layout("west", dir), /borrow "alps\/dragon"/));
});

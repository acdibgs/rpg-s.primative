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
    assert.ok(w.find("rules/guns.yaml"));
    assert.equal(w.find("rules/boats.yaml"), null);
    assert.throws(() => w.file("rules/boats.yaml"), /no layer of west/);
    assert.deepEqual(w.rulesFiles().map(f => f.file), ["a.md", "b.md"]);
    assert.deepEqual(w.list("rules"), ["rules/guns.yaml"]);
  });
});

test("a file in two layers and an unknown module are errors", () => {
  inRepo({ ...base, "settings/west/data/rules/guns.yaml": "x: 2\n", "settings/west/rules/b.md": "# B\n" }, dir => {
    const w = L.layout("west", dir);
    assert.throws(() => w.file("rules/guns.yaml"), /more than one layer/);
    assert.throws(() => w.list("rules"), /more than one layer/);
    assert.throws(() => w.rulesFiles(), /more than one layer/);
  });
  inRepo({ ...base, "settings/west/setting.yaml": "id: west\nmodules: [trains]\n" }, dir => assert.throws(() => L.layout("west", dir), /no module "trains"/));
});

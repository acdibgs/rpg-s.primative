// The equipment tables in the rules (core, modules, Primitive's own chapter) match the data (CR-025 part 2). Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const L = require("../engine/layout");
const loadRules = require("../engine/load-rules");

const md = name => fs.readFileSync(L.rulesFile(`rpg v0.4 ${name}.md`), "utf8").replace(/\r\n/g, "\n");
/** The rows of every table whose heading row starts with these cells. */
function rows(text, ...head) {
  const out = [], lines = text.split("\n"), start = "| " + head.join(" | ") + " |";
  lines.forEach((l, i) => {
    if (!l.startsWith(start)) return;
    for (let j = i + 2; j < lines.length && lines[j].startsWith("|"); j++) out.push(lines[j].split("|").slice(1, -1).map(c => c.trim().replace("\\-", "-")));
  });
  return out;
}
const catalog = Object.values(loadRules.loadCatalog());
// The rules name the bundle, the data the thing in it.
const NAMES = { "Dart Bundle": "Dart", "Rock Pouch": "Rock", "Rock (Thrown)": "Rock" };
const item = name => { const x = catalog.find(x => x.name === (NAMES[name] || name)); assert.ok(x, "no item " + name); return x; };
const prim = md("primitive equipment"), core = md("core"), eq = md("equipment");
const kitSlots = text => [...text.matchAll(/### (\w+ Kit)\n\n\*\*Slots:\*\* (\d+)/g)].map(m => [m[1], Number(m[2])]);

test("weapon numbers: Primitive's table has every weapon, the core's examples agree", () => {
  const all = rows(prim, "Weapon", "Damage"), weapons = catalog.filter(x => x.type === "weapon");
  assert.deepEqual(all.map(r => item(r[0]).id).sort(), weapons.map(w => w.id).sort());
  const examples = rows(core, "Weapon", "Damage");
  assert.ok(examples.length >= 3);
  for (const [name, damage, reach, range, actions] of [...all, ...examples]) {
    const w = item(name);
    assert.deepEqual([damage, reach, range, actions.toLowerCase()], [String(w.damage), String(w.reach || "-"), String(w.range || "-"), w.actions.join(", ")], name);
  }
});

test("slots: every item is in a table with its slots, and common gear is the core's data", () => {
  const listed = [...rows(prim, "Item", "Slots"), ...rows(eq, "Item", "Slots")];
  for (const [name, slots] of listed) assert.equal(Number(slots), item(name).slots, name);
  const names = new Set(listed.map(r => item(r[0]).id));
  assert.deepEqual(catalog.filter(x => !names.has(x.id)).map(x => x.id).sort(), ["improvised_weapon", "unarmed"], "these two use no slots");
  const yaml = require("js-yaml"), coreData = ["weapons", "utilities", "toolkits"].flatMap(k => yaml.load(fs.readFileSync(`core/data/equipment/${k}.yaml`, "utf8"))[k]);
  assert.deepEqual([...rows(eq, "Item", "Slots").map(r => item(r[0]).id), "unarmed", "improvised_weapon"].sort(), coreData.map(x => x.id).sort());
});

test("armor: Primitive's table and the core's examples", () => {
  for (const [name, , armor] of rows(prim, "Item", "Slots", "Armor")) assert.equal(Number(armor), item(name).armor, name);
  for (const [name, armor] of rows(core, "Armor Kit", "Armor").filter(r => r[0] !== "None")) assert.equal(Number(armor), item(name + " Armor").armor, name);
});

test("tool kits: each kit's rule is in the core or a module, its contents in Primitive's chapter", () => {
  const rules = [eq, md("crafting"), md("wilderness")].flatMap(kitSlots);
  const kits = catalog.filter(x => x.type === "toolkit");
  // The Crafting Kit has its own chapter section, not a kit heading of level 3.
  const crafting = /## Crafting Kit\n\n\*\*Slots:\*\* (\d+)/.exec(md("crafting"));
  assert.deepEqual([...rules, ["Crafting Kit", Number(crafting[1])]].sort(), kits.map(k => [k.name, k.slots]).sort());
  assert.deepEqual(rows(prim, "Kit", "Contents").sort(), kits.map(k => [k.name, k.contents]).sort());
});

test("NPC equipment: Primitive's table and the role data", () => {
  const role = id => L.readYaml(`npc_templates/${id}.yaml`);
  const table = rows(prim, "Role", "Equipment");
  assert.equal(table.length, 8);
  for (const [name, gear] of table) {
    const [r, profession] = name.toLowerCase().split(": "), t = role(r);
    const ids = profession ? t.equipmentByProfession[profession] : t.equipment;
    const names = [...ids.map(id => catalog.find(x => x.id === id).name), ...(profession ? [] : t.otherEquipment || [])];
    assert.deepEqual(gear.split(", ").sort(), names.sort(), name);
  }
});

test("crafting projects: Primitive's table and the recipes", () => {
  const { recipes } = L.readYaml("crafting/recipes.yaml");
  const table = rows(prim, "Project", "Materials"), res = Object.fromEntries(catalog.map(x => [x.id, x.name]));
  assert.deepEqual(table.map(r => r[0]), recipes.map(r => r.name));
  recipes.forEach((r, i) => {
    const [, materials, tools, difficulty, scale] = table[i];
    const want = r.materials.map(m => /hide/.test(m.resource) ? `${m.quantity} ${res[m.resource]}${m.quantity > 1 ? "s" : ""}` : res[m.resource]).join(", ");
    assert.deepEqual([materials, tools, difficulty.toLowerCase(), scale.toLowerCase()], [want, r.requiredTools.map(t => res[t]).join(", ") || "None", r.difficulty, r.scale], r.name);
  });
});

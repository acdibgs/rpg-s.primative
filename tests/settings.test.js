// Settings side by side (CR-025 part 3): the layers stay apart, and a second setting goes through the real
// scripts (check, site pages, GM tool) without anything of Primitive's. Run: npm test
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const layout = require("../engine/layout");
const loadRules = require("../engine/load-rules");
const { layerProblems } = require("../scripts/layer-check");
const { settingBundles } = require("../scripts/build-gm");

const root = path.join(__dirname, "..");
/** A copy of the repo's own files with a second setting, West (the firearms and mounts modules, one gun, a borrowed wolf). */
function twoSettings() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "settings-"));
  for (const d of ["core", "modules", "settings", "engine", "scripts", "art", "src"])
    fs.cpSync(path.join(root, d), path.join(dir, d), { recursive: true, filter: p => !p.includes(path.join("src", "tools", "archive")) });
  for (const f of ["package.json", "CLAUDE.md"]) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  fs.symlinkSync(path.join(root, "node_modules"), path.join(dir, "node_modules"), "junction");
  fs.writeFileSync(path.join(dir, ".gitignore"), "node_modules\n");
  spawnSync("git", ["init", "-q"], { cwd: dir });   // the text check lists files with git
  const write = (rel, text) => { const p = path.join(dir, "settings/west", rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  write("setting.yaml", "id: west\nname: Dusty West\ndescription: Dust and cattle towns.\ncredits: Made by hand.\nsources: [A History of Dust]\nmodules: [firearms, mounts]\nborrow: [primitive/wolf]\n");
  write("data/equipment/weapons.yaml", "weapons:\n  - { id: revolver, name: Revolver, type: weapon, slots: 1, damage: 6, range: 8, actions: [shoot], tags: [repeating], module: firearms }\n");
  write("rules/rpg v0.4 west gear.md", "# West Gear\n\nA Revolver does 6 damage.\n");
  write("rules/rpg v0.4 bestiary.md", "# Bestiary\n\n<!-- BESTIARY START: generated from settings/west/data/creatures by npm run build:bestiary. Edit the YAML, not these cards. -->\n<!-- BESTIARY END -->\n");
  // CR-030: two hired guns (Shoot 35, Dodge 25, damage 6, no armor: TL 18 each) and a borrowed wolf (19).
  write("data/encounters/sample_encounters.yaml", "encounters:\n- id: creek_bank\n  name: The Creek Bank\n  type: combat\n  opposition:\n  - { npc: warrior, name: Hired gun, count: 2, skills: { shoot: 35, dodge: 25 }, equipment: [revolver] }\n  - { creature: wolf, count: 1 }\n  tl: 55\n");
  write("site.yaml", `home: "Dust and cattle towns."
players: [how to play, firearms, west gear]
order: [west gear]
pages:
  - { out: rules.html, title: "Dusty West: the rules", h1: The rules, lead: The rules., cover: { kicker: Rules, title: The Rules, creatures: [wolf] }, card: { name: The rules, text: All of them. } }
  - { out: how-to-play.html, title: "Dusty West: How to Play", h1: How to Play, files: [players], lead: For players., cover: { kicker: For players, title: How to Play } }
bestiary: { title: "Dusty West: Bestiary", lead: "{count} creature.", cover: { kicker: Bestiary, title: Bestiary, sub: "{count} creature." } }
`);
  return dir;
}

test("the core names no module or setting, a module no setting", () => assert.deepEqual(layerProblems(root), []));

test("the layer check finds a name, a folder and an id from a higher layer; an example in the rules is fine", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "layers-"));
  try {
    const files = {
      "settings/west/setting.yaml": "id: west\nname: Dusty West\n", "settings/west/data/creatures/bison.yaml": "id: bison\n",
      "modules/guns/data/guns.yaml": "guns:\n  - id: jam_check\n", "modules/guns/rules/guns.md": "In the Dusty West a gun jams.\n",
      "core/rules/a.md": "Examples from Dusty West.\nSee modules/guns.\n", "core/data/x.yaml": "uses: [jam_check, bison, other]\n", "core/schemas/s.json": "{ \"d\": \"settings/west/data\" }\n"
    };
    for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
    assert.deepEqual(layerProblems(dir), [
      "core/rules/a.md:2: names the module guns", "core/schemas/s.json:1: names the setting west", "modules/guns/rules/guns.md:1: names the setting Dusty West",
      'core/data/x.yaml: uses "jam_check", which only the module guns has', 'core/data/x.yaml: uses "bison", which only the setting west has']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("rules: a module's rules only with the module; the core alone has none (the simulator)", () => {
  const all = Object.keys(loadRules()), core = Object.keys(loadRules(layout.layout(null)));
  assert.deepEqual(all.filter(k => !core.includes(k)).sort(), ["crafting", "harvesting", "hazards"]);
});

test("a second setting goes through check, site and GM tool, with nothing of Primitive's", () => {
  const dir = twoSettings();
  try {
    const run = (...args) => { const env = { ...process.env }; delete env.RPG_SETTING; delete env.NODE_TEST_CONTEXT; const r = spawnSync(process.execPath, args, { cwd: dir, env, encoding: "utf8" }); return { code: r.status, out: r.stdout + r.stderr }; };
    const before = f => fs.readFileSync(path.join(root, "src", f), "utf8");
    for (const s of ["build-bestiary", "build-rules", "build-index"]) { const r = run("scripts/each-setting.js", `scripts/${s}.js`); assert.equal(r.code, 0, r.out); }
    { const r = run("scripts/build-create.js"); assert.equal(r.code, 0, r.out); }
    // Primitive's pages are the same as without West; West's are in their own folder.
    for (const f of ["rules.html", "how-to-play.html", "lost-hunter.html", "bestiary.html"]) assert.ok(fs.readFileSync(path.join(dir, "src", f), "utf8") === before(f), f + " changed");
    const west = f => fs.readFileSync(path.join(dir, "src/west", f), "utf8");
    assert.match(west("rules.html"), /href="\.\.\/index\.html"/);
    assert.ok(!/Harvesting Procedure|id="crafting"|id="wilderness"|id="alpine-world"/.test(west("rules.html")), "no module or Primitive chapter");
    assert.match(west("how-to-play.html"), /A Revolver does 6 damage/);
    assert.match(west("how-to-play.html"), /Empty Guns and Reloading/);
    assert.ok(!/Shoot Skill|Reloading/.test(before("rules.html") + before("how-to-play.html")), "no gun rule in Primitive's pages");
    for (const f of ["index.html", "rules.html", "how-to-play.html", "bestiary.html"]) {
      assert.ok(west(f).includes("Made by hand.") && !west(f).includes("Claude (AI)"), f + " ends with its own credits");
      assert.equal(west(f).includes("A History of Dust"), f === "rules.html", f + ": sources on the rules page only");
    }
    assert.match(west("bestiary.html"), /1 creature\./);
    assert.match(fs.readFileSync(path.join(dir, "src/index.html"), "utf8"), /href="west\/index\.html"/);

    const check = run("scripts/each-setting.js", "scripts/check-data.js");
    assert.equal(check.code, 0, check.out.split("\n").filter(l => /FAIL|Error|problem/.test(l)).join("\n") || check.out.slice(-800));
    assert.match(check.out, /=== Setting: west ===[\s\S]*All OK\s*$/);

    assert.match(west("index.html"), /href="\.\.\/create\.html\?setting=west"/);
    // The character page has both, each with its own skills and gear (CR-032).
    const made = JSON.parse(/const SETTINGS = (.*);/.exec(fs.readFileSync(path.join(dir, "src/create.html"), "utf8"))[1]), [cp, cw] = ["primitive", "west"].map(id => made.find(s => s.id === id));   // by id: the repo may have more settings
    const rides = s => s.skills.filter(k => k.id === "shoot" || k.id === "ride").length;
    assert.deepEqual([cp.id, rides(cp), !!cp.catalog.revolver, cw.id, rides(cw), !!cw.catalog.revolver, !!cw.catalog.spear], ["primitive", 0, false, "west", 2, true, false]);

    // The GM tool gets each setting's own things.
    const [p, w] = settingBundles([layout.layout("primitive", dir), layout.layout("west", dir)]);
    assert.equal(p.data.catalog.revolver, undefined);
    assert.ok(w.data.catalog.revolver && !w.data.catalog.spear);
    assert.deepEqual(w.data.creatures.map(c => c.id), ["wolf"]);
    assert.equal(w.rules.hazards, undefined);
    assert.ok(w.rules.firearms && !p.rules.firearms);
    assert.ok(w.data.skills.some(s => s.id === "shoot") && w.data.skills.some(s => s.id === "ride") && !p.data.skills.some(s => s.id === "shoot"));

    // A setting uses only what it can see: a hazard without the wilderness module is refused,
    // and a gun without the firearms module.
    const armory = path.join(dir, "settings/primitive/data/equipment/weapons.yaml");
    fs.appendFileSync(armory, "- { id: musket, name: Musket, type: weapon, slots: 2, damage: 12, range: 8, actions: [shoot], tags: [singleShot] }\n");
    fs.mkdirSync(path.join(dir, "settings/west/adventures/ride"), { recursive: true });
    fs.writeFileSync(path.join(dir, "settings/west/adventures/ride/adventure.yaml"), fs.readFileSync(path.join(root, "settings/primitive/adventures/lost_hunter/adventure.yaml"), "utf8").replace(/^id: .*/m, "id: ride").replace(/^credits: .*\n/m, ""));
    fs.appendFileSync(path.join(dir, "settings/primitive/data/creatures/horse.yaml"), "rideable: true\n");
    const fights = path.join(dir, "settings/west/data/encounters/sample_encounters.yaml");
    fs.appendFileSync(fights, ["{ npc: outlaw, name: A, count: 1 }", "{ npc: specialist, name: B, count: 1 }", "{ npc: warrior, name: C, count: 1, competence: ace, skills: { fly: 20 }, equipment: [cannon] }"]
      .map((o, i) => `- { id: bad${i}, name: Bad, type: combat, opposition: [${o}], tl: 1 }\n`).join(""));
    const bad = run("scripts/each-setting.js", "scripts/check-data.js");
    assert.equal(bad.code, 1);
    assert.match(bad.out, /ride[^\n]*required property 'credits'/);
    assert.match(bad.out, /ride[^\n]*unknown (hazard|equipment)/);
    for (const [who, what] of [["bad0 A", "unknown NPC role \"outlaw\""], ["bad1 B", "a Specialist needs a profession"], ["bad2 C", "unknown competence tier \"ace\""], ["bad2 C", "unknown skill \"fly\""], ["bad2 C", "unknown equipment \"cannon\""]])
      assert.ok(bad.out.includes(`encounter ${who}: ${what}`), what);
    assert.match(bad.out, /Horse: rideable needs the module "mounts"/);
    assert.match(bad.out, /weapon musket: unknown skill "shoot"/);
    assert.match(bad.out, /Failed for: primitive, west/);
  } finally {
    fs.unlinkSync(path.join(dir, "node_modules"));   // the link only, never what it points to
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a bestiary card has a Harvest heading only when there is something to harvest", () => {
  const { renderMarkdown, loadBestiary } = require("../scripts/build-bestiary");
  const b = loadBestiary(), one = harvest => renderMarkdown({ ...b, creatures: [{ ...b.creatures[0], harvest }] });
  assert.match(one({ meat: 2 }), /Harvest\r\n\r\nMeat: 2/);
  for (const none of [undefined, {}]) assert.doesNotMatch(one(none), /Harvest/);
});

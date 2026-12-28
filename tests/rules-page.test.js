"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const R = require("../scripts/build-rules");
const I = require("../scripts/build-index");

test("rules pages: every rules file on exactly one page (How to Play is shared), core first, all up to date", () => {
  const onPages = R.PAGES.flatMap(p => R.pageFiles(p).filter(f => !f.key.startsWith("handout ") && !R.PLAYERS.includes(f.key)).map(f => f.file));
  assert.strictEqual(R.pageFiles(R.PAGES[0])[0].key, "core");
  const rules = require("../engine/layout").rulesFiles().map(f => f.file).filter(f => !["rpg v0.4 how to play.md", "rpg v0.4 primitive weapons and kits.md"].includes(f)).sort();
  assert.deepStrictEqual([...onPages].sort(), rules);
  assert.ok(!R.pageFiles(R.PAGES[0]).some(f => f.key === "how to play"), "How to Play is not on the rules page");
  assert.deepStrictEqual(R.stale(), [], "run npm run build:rules");
});

test("How to Play (CR-020 part 4): its own page, and on The Lost Hunter after the handout", () => {
  const keys = out => R.pageFiles(R.PAGES.find(p => p.out === out)).map(f => f.key);
  assert.deepStrictEqual(keys("how-to-play.html"), ["how to play", "primitive weapons and kits"]);
  assert.deepStrictEqual(keys("lost-hunter.html"), ["handout lost_hunter", "how to play", "primitive weapons and kits", "training adventure"]);
  const lh = fs.readFileSync("src/lost-hunter.html", "utf8");
  const at = id => { const i = lh.indexOf(`<section class="file" id="${id}">`); assert.ok(i > 0, id); return i; };
  assert.ok(at("handout-lost-hunter") < at("how-to-play") && at("how-to-play") < at("training-adventure"));
  assert.match(lh, /settings\/primitive\/adventures\/lost_hunter\/handout\.md/);
});

test("Weapons and Kits (the players' gear page): the tables match the equipment data", () => {
  const L = require("../engine/layout");
  const md = fs.readFileSync(L.rulesFile("rpg v0.4 primitive weapons and kits.md"), "utf8");
  const rows = head => {
    const i = md.indexOf(head); assert.ok(i >= 0, head);
    const lines = md.slice(i).split("\n").slice(2), out = [];
    for (const l of lines) { if (!l.startsWith("|")) break; out.push(l.split("|").slice(1, -1).map(c => c.trim())); }
    return out;
  };
  const W = L.readYaml("equipment/weapons.yaml").weapons, K = L.readYaml("equipment/toolkits.yaml").toolkits;
  const w = rows("| Weapon | Damage | Use | Slots |");
  assert.deepStrictEqual(w.map(r => r[0]).sort(), W.map(x => x.name).sort());
  for (const x of W) {
    const r = w.find(r => r[0] === x.name);
    assert.strictEqual(Number(r[1]), x.damage, x.name + " damage");
    assert.strictEqual(Number(r[3]), x.slots, x.name + " slots");
    assert.strictEqual(/Strike/.test(r[2]), !!x.reach, x.name + " melee");
    assert.strictEqual(/reach/.test(r[2]), (x.reach || 0) > 1, x.name + " reach");
    assert.strictEqual((r[2].match(/range (\d+)/) || [])[1], x.range ? String(x.range) : undefined, x.name + " range");
  }
  const k = rows("| Kit | Slots | What it does |");
  assert.deepStrictEqual(k.map(r => [r[0], Number(r[1])]).sort(), K.map(x => [x.name, x.slots]).sort());
});

test("The Lost Hunter: the handout's characters match the adventure's", () => {
  const yaml = require("js-yaml");
  const adv = yaml.load(fs.readFileSync("settings/primitive/adventures/lost_hunter/adventure.yaml", "utf8"));
  const md = fs.readFileSync("settings/primitive/adventures/lost_hunter/handout.md", "utf8");
  const items = Object.fromEntries(Object.values(require("../engine/load-rules").loadCatalog()).map(x => [x.id, x.name]));
  const skills = Object.fromEntries(yaml.load(fs.readFileSync("core/data/skills/skills.yaml", "utf8")).skills.map(s => [s.id, s.name]));
  for (const c of adv.characters) {
    const row = md.split("\n").find(l => l.startsWith("| " + c.name + " |"));
    assert.ok(row, c.name);
    const [, armor, sk, gear] = row.split("|").slice(1, -1).map(x => x.trim());
    assert.strictEqual(Number(armor), c.armor, c.name + " armor");
    assert.deepStrictEqual(sk.split(", ").sort(), Object.entries(c.skills).map(([id, v]) => skills[id] + " " + v).sort(), c.name + " skills");
    assert.deepStrictEqual(gear.split(", ").sort(), c.equipment.map(id => items[id]).sort(), c.name + " gear");
  }
});

test("adventure pages: one for each other adventure with a handout, its cover from its fights", () => {
  const os = require("os"), path = require("path");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "advpages-"));
  try {
    const mk = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
    mk("adventures/lost_hunter/adventure.yaml", "id: lost_hunter\ntitle: The Lost Hunter\n");
    mk("adventures/lost_hunter/handout.md", "# The Lost Hunter (players)\n");
    mk("adventures/cold_pass/adventure.yaml", "id: cold_pass\ntitle: The Cold Pass\ncredits: Pass by <Ann>.\nsources: [A Pass Book]\nplayers: 3-5\nhook: Snow is coming.\nscenes:\n- encounterIds: [pass_wolves]\n");
    mk("adventures/cold_pass/encounters.yaml", "encounters:\n- id: pass_wolves\n  opposition:\n  - creature: wolf\n    count: 2\n  - creature: no_such_art\n");
    mk("adventures/cold_pass/handout.md", "# The Cold Pass (players)\n");
    mk("adventures/no_handout/adventure.yaml", "id: no_handout\ntitle: No Handout\n");
    const extra = R.allPages(tmp).filter(p => p.adventure);
    assert.deepStrictEqual(extra.map(p => p.out), ["adventure-cold-pass.html"]);
    assert.deepStrictEqual(extra[0].files, ["handout:cold_pass", "how to play", "primitive weapons and kits"]);
    assert.deepStrictEqual(extra[0].cover.creatures, ["wolf"]);
    assert.strictEqual(extra[0].cover.sub, "Snow is coming.");
    assert.ok(extra[0].credits.includes("Pass by &lt;Ann&gt;.") && extra[0].credits.includes("A Pass Book"));
    assert.deepStrictEqual(R.pageFiles(extra[0], tmp).map(f => f.key), ["handout cold_pass", "how to play", "primitive weapons and kits"]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("rules pages: the sample adventure and the bestiary cards are not on the rules page", () => {
  const rules = fs.readFileSync("src/rules.html", "utf8"), lh = fs.readFileSync("src/lost-hunter.html", "utf8");
  assert.ok(!R.pageFiles(R.PAGES[0]).some(f => f.key === "training adventure"));
  assert.doesNotMatch(rules, /BESTIARY START|id="beastiary-ibex"/);
  assert.match(rules, /id="creatures-creature-traits"/, "the Creature Framework stays");
  assert.match(rules, /<a href="bestiary.html">bestiary page<\/a>/);
  assert.match(lh, /<h1>The Lost Hunter<\/h1>/);
  assert.match(lh, /GM Quick Reference/);
  const md = "# Bestiary\n\n<!-- BESTIARY START: x -->\n## Wolf\n<!-- BESTIARY END -->\n# After\n";
  assert.strictEqual(R.pageMarkdown(md).includes("Wolf"), false);
  assert.match(R.pageMarkdown(md), /# After/);
});

test("rules page: the converter handles the markdown the rules use", () => {
  const ids = new Set();
  const r = R.renderFile("# Title\n\nSome **bold** and *it* and a\\-dash <b>.\n\n| A | B |\n|---|---|\n| 1 | x \\| y |\n\n```PlainText\na < b\n```\n\n2. two\n3. three\n\n- [Link](https://example.com)\n\n## Title\n", "t", ids);
  assert.strictEqual(r.title, "Title");
  assert.match(r.html, /<p>Some <b>bold<\/b> and <i>it<\/i> and a-dash &lt;b&gt;\.<\/p>/);
  assert.match(r.html, /<table><thead><tr><th>A<\/th><th>B<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td>x \| y<\/td><\/tr>/);
  assert.match(r.html, /<pre>a &lt; b<\/pre>/);
  assert.match(r.html, /<ol start="2"><li>two<\/li><li>three<\/li><\/ol>/);
  assert.match(r.html, /<a href="https:\/\/example.com">Link<\/a>/);
  assert.deepStrictEqual(r.heads.map(h => h.id), ["t-title", "t-title-2"]);
  assert.strictEqual(R.inline("[x](javascript:alert(1))").includes("<a"), false);
});

test("home page links the rules, How to Play, sample adventure and bestiary pages", () => {
  const home = I.render(I.listTools());
  for (const p of ["rules.html", "how-to-play.html", "lost-hunter.html", "bestiary.html"]) assert.match(home, new RegExp(`href="${p}"`));
});

test("cover sheets: the rules, adventure and bestiary pages open with the cover, logos and art inlined", () => {
  for (const p of ["src/rules.html", "src/how-to-play.html", "src/lost-hunter.html", "src/bestiary.html"]) {
    const html = fs.readFileSync(p, "utf8");
    assert.match(html, /<header class="cover">/, p);
    assert.match(html, /aria-label="RPG-Simple"/, p);
    assert.match(html, /aria-label="RollDamage"/, p);
    assert.match(html, /class="cv-frieze"><img src="data:image\/svg\+xml;base64,/, p);
  }
});

test("logos: two of each, up to date with scripts/art/make-logos.js", () => {
  const { logos } = require("../scripts/art/make-logos");
  const all = logos();
  assert.deepStrictEqual(Object.keys(all).sort(), ["rolldamage-icon-light.svg", "rolldamage-icon-one-color-light.svg", "rolldamage-icon-one-color.svg", "rolldamage-icon-small.svg", "rolldamage-icon.svg", "rolldamage-light.svg", "rolldamage-one-color-light.svg", "rolldamage-one-color.svg", "rolldamage.svg", "rpg-simple-light.svg", "rpg-simple.svg"]);
  for (const [f, text] of Object.entries(all)) assert.strictEqual(fs.readFileSync("art/logos/" + f, "utf8"), text, f + ": run npm run build:art");
});

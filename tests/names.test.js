"use strict";
// CR-022 (names: RPG-Simple is the game, Primitive its first setting, RollDamage the publisher) and
// CR-023 part 5 (the browser tab icon) on the site's generated pages and in the book settings.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const yaml = require("js-yaml");
const { faviconLink, ICON } = require("../scripts/favicon");

const PAGES = ["index.html", "rules.html", "how-to-play.html", "lost-hunter.html", "bestiary.html"];

test("tab icon: every generated site page has the small RollDamage die, inlined", () => {
  const link = faviconLink();
  assert.match(link, /^<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml;base64,/);
  assert.strictEqual(Buffer.from(link.match(/base64,([^"]+)"/)[1], "base64").toString("utf8"), fs.readFileSync(ICON, "utf8"));
  for (const p of PAGES) assert.ok(fs.readFileSync("src/" + p, "utf8").includes(link), p + " has the tab icon (rebuild it)");
});

test("names: the pages say RPG-Simple, the bestiary is Primitive's, nothing says Primitive RPG", () => {
  const page = p => fs.readFileSync("src/" + p, "utf8");
  for (const p of PAGES) assert.doesNotMatch(page(p), /Primitive RPG/, p);
  assert.match(page("index.html"), /<title>RPG-Simple<\/title>/);
  assert.match(page("index.html"), /<h1>RPG-Simple<\/h1>/);
  assert.match(page("index.html"), /first setting is Primitive/);
  assert.match(page("rules.html"), /<title>RPG-Simple: the rules<\/title>/);
  assert.match(page("lost-hunter.html"), /<title>The Lost Hunter, an RPG-Simple adventure for Primitive<\/title>/);
  assert.match(page("bestiary.html"), /<title>Primitive: Bestiary<\/title>/);
  for (const f of require("../engine/layout").rulesFiles()) assert.doesNotMatch(fs.readFileSync(f.path, "utf8"), /Primitive RPG/, f.file);
  assert.match(fs.readFileSync("core/rules/rpg v0.4 core.md", "utf8"), /The examples in these rules use Primitive/);
});

test("names: the book is RPG-Simple, for the Primitive setting", () => {
  const cfg = yaml.load(fs.readFileSync("settings/primitive/book.yaml", "utf8"));
  assert.strictEqual(cfg.title, "RPG-Simple");
  assert.strictEqual(cfg.subtitle, "Rules, Bestiary and The Lost Hunter for the Primitive setting");
  const src = fs.readFileSync("scripts/build-book.js", "utf8");
  assert.doesNotMatch(src, /primitive-rpg-v|Primitive RPG/);
});

test("names: the tools say RPG-Simple and have the tab icon (CR-022 part 2)", () => {
  const path = require("path");
  const latest = prefix => { const v = f => f.match(new RegExp("^" + prefix + "(\\d+)\\.(\\d+)\\.html$")); const fs2 = fs.readdirSync("src/tools").filter(v).sort((a, b) => { const x = v(a), y = v(b); return x[1] - y[1] || x[2] - y[2]; }); return path.join("src/tools", fs2[fs2.length - 1]); };
  const link = faviconLink();
  for (const [file, title] of [[latest("gmv"), /<title>RPG-Simple GM Tool v/], [latest("sim4v"), /<title>RPG-Simple Combat Simulator v/], ["src/players.html", /<title>Map - RPG-Simple<\/title>/]]) {
    const html = fs.readFileSync(file, "utf8");
    assert.match(html, title, file);
    assert.ok(html.includes(link), file + " has the tab icon");
    assert.doesNotMatch(html, /Primitive RPG|PrimitiveEngine/, file);
  }
  const E = require("../engine/engine");
  assert.strictEqual(E.version, "0.12.0");
  assert.strictEqual(typeof E.create, "function");
});

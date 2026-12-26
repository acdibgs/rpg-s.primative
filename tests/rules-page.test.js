"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const R = require("../scripts/build-rules");
const I = require("../scripts/build-index");

test("rules pages: every rules file on exactly one page, core first, all up to date", () => {
  const onPages = R.PAGES.flatMap(p => R.pageFiles(p).map(f => f.file));
  assert.strictEqual(R.pageFiles(R.PAGES[0])[0].key, "core");
  assert.deepStrictEqual([...onPages].sort(), fs.readdirSync("rules").filter(f => f.endsWith(".md")).sort());
  assert.deepStrictEqual(R.stale(), [], "run npm run build:rules");
});

test("rules pages: the sample adventure and the bestiary cards are not on the rules page", () => {
  const rules = fs.readFileSync("src/rules.html", "utf8"), lh = fs.readFileSync("src/lost-hunter.html", "utf8");
  assert.ok(!R.pageFiles(R.PAGES[0]).some(f => f.key === "training adventure"));
  assert.doesNotMatch(rules, /BESTIARY START|id="beastiary-ibex"/);
  assert.match(rules, /id="beastiary-creature-traits"/, "the Creature Framework stays");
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

test("home page links the rules, sample adventure and bestiary pages", () => {
  const home = I.render(I.listTools());
  for (const p of ["rules.html", "lost-hunter.html", "bestiary.html"]) assert.match(home, new RegExp(`href="${p}"`));
});

test("cover sheets: the rules, adventure and bestiary pages open with the cover, logos and art inlined", () => {
  for (const p of ["src/rules.html", "src/lost-hunter.html", "src/bestiary.html"]) {
    const html = fs.readFileSync(p, "utf8");
    assert.match(html, /<header class="cover">/, p);
    assert.match(html, /aria-label="RPG-Simple"/, p);
    assert.match(html, /aria-label="rolldamage"/, p);
    assert.match(html, /class="cv-frieze"><img src="data:image\/svg\+xml;base64,/, p);
  }
});

test("logos: two of each, up to date with scripts/art/make-logos.js", () => {
  const { logos } = require("../scripts/art/make-logos");
  const all = logos();
  assert.deepStrictEqual(Object.keys(all).sort(), ["rolldamage-light.svg", "rolldamage.svg", "rpg-simple-light.svg", "rpg-simple.svg"]);
  for (const [f, text] of Object.entries(all)) assert.strictEqual(fs.readFileSync("art/logos/" + f, "utf8"), text, f + ": run npm run build:art");
});

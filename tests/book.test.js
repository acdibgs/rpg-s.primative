// The book (scripts/build-book.js): what goes in, the index, the EPUB pieces. The PDF and EPUB builds
// themselves need Edge (npm run build:book); these tests check the parts that do not.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const B = require("../scripts/build-book");
const R = require("../scripts/build-rules");

const cfg = B.loadConfig();
const content = B.bookContent(cfg, (id, alt, kind) => `<img class="art-${kind}" alt="" src="${id}.png">`);

test("book.yaml names real rules files and creatures with art", () => {
  const keys = new Set(R.rulesFiles().map(f => f.key));
  for (const ch of cfg.chapters) {
    for (const key of B.chapterParts(ch)) {
      const h = R.HANDOUT.exec(key);
      assert.ok(h ? require("fs").existsSync(R.handoutPart(h[1]).path) : keys.has(key), `no rules file or handout ${key}`);
    }
    if (ch.art) assert.ok(require("fs").existsSync(`settings/primitive/art/creatures/${ch.art}.svg`), `no art for ${ch.art}`);
  }
  for (const k of ["paperback", "ereader"]) for (const p of ["width", "height", "top", "bottom", "inside", "outside", "font"]) assert.strictEqual(typeof cfg.formats[k][p], "number", `${k}.${p}`);
});

test("book: How to Play first, The Lost Hunter with its handout, every rules file in a chapter", () => {
  assert.strictEqual(content.chapters[0].title, "How to Play");
  const lh = content.chapters.find(c => c.title === "The Lost Hunter");
  assert.ok(lh.html.indexOf("The Situation") < lh.html.indexOf("GM Quick Reference"), "the handout comes before the GM part");
  const listed = new Set(cfg.chapters.flatMap(B.chapterParts));
  assert.deepStrictEqual(R.rulesFiles().filter(f => !listed.has(f.key)).map(f => f.file), []);
});

test("every chapter is in the book, with its sections and no site links", () => {
  assert.strictEqual(content.chapters.length, cfg.chapters.length);
  for (const c of content.chapters) {
    assert.ok(c.html.length > 1000, `${c.title} is nearly empty`);
    assert.ok(c.sections.length > 0, `${c.title} has no sections`);
    assert.ok(!/href="[a-z-]+\.html/.test(c.html), `${c.title} links to a site page`);
    assert.ok(!/<h1[ >]/.test(c.html), `${c.title} has a second chapter title`);
  }
  const core = content.chapters.find(c => c.title === "Core Rules");
  assert.ok(!core.sections.some(s => s.title === "Table of Contents"), "the core rules' own contents list is left out");
  assert.ok(core.sections.some(s => s.title === "Combat"));
});

test("the creature chapter has a card with art for every creature", () => {
  const { loadBestiary } = require("../scripts/build-bestiary");
  const b = loadBestiary();
  const html = content.chapters.find(c => c.file.includes("beastiary")).html;
  for (const c of b.creatures) {
    assert.ok(html.includes(`id="cr-${c.id}"`), `no card for ${c.name}`);
    if (b.art[c.id]) assert.ok(html.includes(`src="${c.id}.png"`), `no art for ${c.name}`);
  }
  assert.ok(!html.includes("BESTIARY START"), "the generated markdown cards are replaced");
});

test("index: longest name wins, one place per section, headings are main places, code and links are skipped", () => {
  const m = B.termMatcher(["Hide", "Thick Hide", "Hide Armor", "Strike", "Reach"]);
  const refs = [];
  const html = B.markIndex(`<h2 id="a">Reach</h2><p>Thick Hide and Hide Armor. Strike, Strikes, Strike.</p><pre>Strike</pre><p><a href="x">Hide</a></p><h3 id="b">More</h3><p>Hide.</p>`, m, refs, "Ch");
  assert.deepStrictEqual(refs.map(r => [r.term, r.section, r.main]), [["Reach", "a", true], ["Thick Hide", "a", false], ["Hide Armor", "a", false], ["Strike", "a", false], ["Hide", "b", false]]);
  assert.strictEqual(refs.find(r => r.term === "Strike").count, 3);
  assert.ok(html.includes('<pre>Strike</pre>') && html.includes('<a href="x">Hide</a>'));
  assert.strictEqual((html.match(/class="ix"/g) || []).length, 4);
});

test("index entries: one place per page, main first when capped, sorted by page", () => {
  const refs = [{ term: "X", id: "a", main: false, count: 1 }, { term: "X", id: "b", main: true, count: 1 }, { term: "X", id: "c", main: false, count: 1 }];
  const e = B.indexEntries(refs, id => ({ a: 5, b: 5, c: 2 })[id]);
  assert.deepStrictEqual(e[0].refs.map(r => r.id), ["c", "b"]);
  const many = Array.from({ length: 30 }, (_, i) => ({ term: "Y", id: "y" + i, main: i === 29, count: i % 3 }));
  const capped = B.indexEntries(many, id => Number(id.slice(1)))[0].refs;
  assert.strictEqual(capped.length, 15);
  assert.ok(capped.some(r => r.main), "the main place survives the cap");
});

test("the book has index places for the game's names and every target has a page to point at", () => {
  const terms = new Set(content.refs.map(r => r.term));
  for (const t of ["Strike", "Dodge", "Resistance", "Wolf", "Spear", "Threat Level"]) assert.ok(terms.has(t), `no index entry for ${t}`);
  const html = B.printHtml(cfg, content, cfg.formats.paperback, "paperback", null);
  for (const id of B.pageTargets(content)) assert.ok(html.includes(`id="${id}"`), `no element for ${id}`);
  assert.ok(html.includes("string-set:chapter") && html.includes("@page :left") && html.includes("@page :right"), "running headers and mirrored pages");
});

test("a long code block is cut into pieces of at most 16 lines and keeps every line", () => {
  const body = Array.from({ length: 40 }, (_, i) => (i % 7 === 6 ? "" : "line " + i)).join("\n");
  const html = B.splitPre(body);
  const pieces = [...html.matchAll(/<pre>([\s\S]*?)<\/pre>/g)].map(m => m[1].split("\n"));
  assert.ok(pieces.length >= 3 && pieces.every(p => p.length <= 16));
  assert.strictEqual(pieces.map(p => p.map((l, k) => (k === 0 && l === " " ? "" : l)).join("\n")).join("\n"), body);
  assert.ok(pieces.slice(1).some(p => p[0] === " "), "a cut at a blank line keeps it");
});

test("XHTML closes void elements; the ZIP writer keeps an EPUB's mimetype first and stored", () => {
  assert.strictEqual(B.xhtml('<p>a</p><hr><img src="x.png" alt="">'), '<p>a</p><hr/><img src="x.png" alt=""/>');
  const z = B.zip([{ name: "mimetype", data: "application/epub+zip", store: true }, { name: "OEBPS/a.xhtml", data: "<p>é</p>".repeat(50) }]);
  assert.strictEqual(z.toString("latin1", 30, 38), "mimetype");
  assert.strictEqual(z.toString("latin1", 38, 58), "application/epub+zip");
  const { files, order } = B.unzip(z);
  assert.deepStrictEqual(order, [{ name: "mimetype", method: 0 }, { name: "OEBPS/a.xhtml", method: 8 }]);
  assert.strictEqual(files["OEBPS/a.xhtml"].toString("utf8"), "<p>é</p>".repeat(50));
});

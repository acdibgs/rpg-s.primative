// The bestiary cards (rules markdown and src/bestiary.html) are generated from
// settings/primitive/data/creatures by scripts/build-bestiary.js. Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const B = require("../scripts/build-bestiary");

const b = B.loadBestiary();

test("the bestiary markdown and page match the creature data (npm run build:bestiary)", () => {
  const md = fs.readFileSync(B.mdFile, "utf8");
  assert.equal(B.updateMarkdown(md, b), md);
  assert.equal(fs.readFileSync(B.htmlFile, "utf8"), B.renderHtml(b));
});

test("the site has a copy of every creature's art (src/art/creatures, npm run build:bestiary)", () => {
  assert.deepEqual(B.artProblems(b), []);
  assert.equal(Object.keys(B.artFiles(b)).length, b.creatures.length);
});

test("a card shows the YAML: list by TL, stats, water movement, skills, attack, notes", () => {
  const md = B.renderMarkdown(b, "\n");
  const tls = b.creatures.map(c => c.tl);
  assert.deepEqual(tls, [...tls].sort((x, y) => x - y));
  assert.match(md, /\nWolf {16}19 {3}Native\n/);
  const wolf = md.slice(md.indexOf("## Wolf\n"), md.indexOf("---", md.indexOf("## Wolf\n")));
  assert.match(wolf, /Behavior: Pack Hunter\n\nTraits\n- Pack Hunter\n- Keen Tracker\n/);
  assert.match(wolf, /Strike: 50\nDodge: 40\nTrack: 60\n\nAttack\n\nBite\n/);
  assert.match(md, /Movement: 2 \(Land\)\nMovement: 4 \(Water\)/);   // alligator
  const changed = { ...b, creatures: b.creatures.map(c => c.id === "wolf" ? { ...c, tl: 99, notes: "Changed." } : c) };
  assert.match(B.renderMarkdown(changed, "\n"), /TL: 99[\s\S]*Changed\./);
});

test("every creature has an attack, notes and art on the page", () => {
  const html = B.renderHtml(b);
  for (const c of b.creatures) {
    assert.ok(c.attack && c.notes, c.id);
    assert.ok(html.includes(`data-creature-id="${c.id}"`), c.id + " art");
  }
});

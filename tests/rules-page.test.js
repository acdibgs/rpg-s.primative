"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const R = require("../scripts/build-rules");
const I = require("../scripts/build-index");

test("rules page: core rules first, every rules file once, up to date", () => {
  const files = R.rulesFiles();
  assert.strictEqual(files[0].key, "core");
  assert.strictEqual(new Set(files.map(f => f.file)).size, fs.readdirSync("rules").filter(f => f.endsWith(".md")).length);
  assert.strictEqual(fs.readFileSync(R.outFile, "utf8"), R.render(R.loadDocs()), "run npm run build:rules");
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

test("home page links the rules page", () => {
  assert.match(I.render(I.listTools()), /href="rules.html"/);
});

// src/index.html is the site's front page; it must match scripts/build-index.js.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { VIDEO, render, listTools, indexFile, toolsDir } = require("../scripts/build-index");

test("src/index.html is up to date (run npm run build:index)", () => {
  assert.equal(fs.readFileSync(indexFile, "utf8"), render(listTools()));
});

test("index links the latest version of each tool, by number not by name", () => {
  const html = render(["archive/gmv0.9.html", "gmv0.10.html", "sim4v0.57.html", "archive/sim4v0.56.html", "archive/apply-threat-update.html"]);
  const cards = html.split("<details>")[0];
  assert.match(cards, /href="tools\/gmv0\.10\.html"/);
  assert.match(cards, /href="tools\/sim4v0\.57\.html"/);
  assert.doesNotMatch(cards, /gmv0\.9\.html|sim4v0\.56\.html|apply-threat-update/);
  const older = html.split("<details>")[1];
  assert.match(older, /href="tools\/archive\/gmv0\.9\.html"/);
  assert.match(older, /href="tools\/archive\/sim4v0\.56\.html"/);
  assert.match(html, /GM Tool <span class="ver">v0\.10</);
  assert.match(render(["gmv0.04.html"]), />v0\.04</);   // version shown as written
  assert.doesNotMatch(older, /apply-threat-update/, "the retired helper is not listed");
});

test("the How to Play video is the first card and opens in a new tab", () => {
  const first = render(["gmv0.10.html"]).split('<a class="card"')[1];
  assert.match(first, new RegExp('^ href="' + VIDEO.url.replace(/\./g, "\\.") + '" target="_blank" rel="noopener"'));
  assert.match(first, /How to Play \(video\)/);
});

test("every link points to a file that exists", () => {
  const html = fs.readFileSync(indexFile, "utf8");
  for (const [, f] of html.matchAll(/href="tools\/([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(toolsDir, f)), f + " is missing");
  }
});

test("only the latest version of each tool is in src/tools; the rest are archived", () => {
  const top = listTools().filter(f => !f.includes("/"));
  assert.deepEqual(top.map(f => f.replace(/\d+\.\d+\.html$/, "")).sort(), ["gmv", "sim4v"]);
});

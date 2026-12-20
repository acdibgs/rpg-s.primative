// Text files are UTF-8 without BOM, one kind of line ending each (scripts/text-check.js).
// Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { textProblems } = require("../scripts/text-check");

test("UTF-8 text with one kind of line ending passes", () => {
  assert.deepEqual(textProblems(Buffer.from("Größe – ok\nline\n")), []);
  assert.deepEqual(textProblems(Buffer.from("a\r\nb\r\n")), []);
});

test("a BOM, Windows-1252 bytes and mixed line endings are caught", () => {
  assert.match(textProblems(Buffer.from([0xef, 0xbb, 0xbf, 0x61]))[0], /BOM/);
  assert.match(textProblems(Buffer.from([0x61, 0x96, 0x62]))[0], /not UTF-8/);   // en dash in Windows-1252
  assert.match(textProblems(Buffer.from("a\r\nb\n"))[0], /mixes line endings/);
});

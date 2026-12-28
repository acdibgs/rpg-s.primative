// Reads the tables of a world rules file (e.g. settings/primitive/rules/rpg v0.4 alpine world.md)
// so npm run check can compare settings/primitive/data/world/<id>.yaml with the markdown.
"use strict";

/** Cells of a markdown table row: "| a | b |" -> ["a", "b"]. */
const cells = line => line.trim().replace(/^\||\|$/g, "").split("|").map(s => s.trim());

/** The first table after line `from`: { header, rows } (rows are cell arrays). */
function tableAfter(lines, from) {
  let i = from;
  while (i < lines.length && !lines[i].startsWith("|")) {
    if (i > from && /^#{1,3} /.test(lines[i])) return null; // next heading first: no table
    i++;
  }
  if (i >= lines.length) return null;
  const header = cells(lines[i]);
  const rows = [];
  for (i += 2; i < lines.length && lines[i].startsWith("|"); i++) rows.push(cells(lines[i]));
  return { header, rows };
}

function headingIndex(lines, heading) {
  const i = lines.findIndex(l => l.trim() === heading);
  if (i < 0) throw new Error(`no heading "${heading}"`);
  return i;
}

const id = name => name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Parse the alpine world tables. Throws if a section or table is missing. */
function parseWorld(text) {
  const lines = text.split(/\r?\n/);
  const table = heading => {
    const t = tableAfter(lines, headingIndex(lines, heading));
    if (!t) throw new Error(`no table under "${heading}"`);
    return t;
  };

  const bands = table("### Altitude Bands").rows.map(([name, height, terrain]) => ({ id: id(name), name, height, terrain }));
  const seasonsT = table("## 3. The Seasons");
  const seasons = seasonsT.rows.map(([name, where, notes]) => ({ id: id(name), name, whereFolkAre: where, notes }));

  const travelT = table("### Travel");
  const travel = {};
  for (const [band, ...byseason] of travelT.rows) travel[id(band)] = Object.fromEntries(
    travelT.header.slice(1).map((s, k) => [id(s), byseason[k]]));

  // Section 8: every "### X" with a Roll | Season... table.
  const start = headingIndex(lines, "## 8. Encounters");
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  const encounterTables = [];
  for (let i = start + 1; i < end; i++) {
    if (!lines[i].startsWith("### ")) continue;
    const name = lines[i].slice(4).trim();
    const t = tableAfter(lines, i);
    if (!t || t.header[0] !== "Roll") continue;
    encounterTables.push({
      name,
      seasons: t.header.slice(1).map(id),
      rows: t.rows.map(([roll, ...byseason]) => {
        const m = roll.match(/^(\d+)-(\d+)$/);
        if (!m) throw new Error(`${name}: bad roll "${roll}"`);
        return { from: +m[1], to: +m[2], texts: byseason };
      })
    });
  }

  const signsT = table("### Folk Beliefs: the Knockers");
  const signs = signsT.rows.map(([sign, folkSay, realCause]) => ({ sign, folkSay, realCause }));
  const signRule = lines.find(l => l.startsWith("Reading a sign uses the Observation rule")) || "";

  return { bands, seasons, travel, encounterTables, signs, signRule, lines };
}

/** Every "Name (N)" in a cell: "Raid: Raiders (2) leading pack Horses (2)" ->
 *  [{ name: "Raiders", count: 2 }, { name: "Horses", count: 2 }].
 *  "herd" or "pack" between the name and the count is allowed (Wolf pack (2)). */
function countsIn(text) {
  return [...text.matchAll(/([A-Z][A-Za-z']*(?: [A-Z][A-Za-z']*)*)(?: herd| pack)? \((\d+)\)/g)]
    .map(m => ({ name: m[1], count: +m[2] }));
}

module.exports = { parseWorld, tableAfter, cells, id, countsIn };

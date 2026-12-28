// Adventures and encounters of a setting (CR-020, CR-025). One folder per adventure, named by its id:
//   settings/<setting>/adventures/<id>/adventure.yaml    the adventure (adventures/adventure.schema.json)
//                            encounters.yaml   optional: its own fights, a list under encounters:
//                            handout.md        optional: the players' handout
//                            maps/<id>.yaml    optional: ready-made battle maps
// Shared encounters stay in settings/<setting>/data/encounters/sample_encounters.yaml. Used by npm run check, the GM tool
// build and the tests, so they all read the same files.
"use strict";
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const layout = require("../engine/layout");

const FOLDER_FILES = new Set(["adventure.yaml", "encounters.yaml", "handout.md", "maps"]);

/**
 * { adventures, encounters, encounterFiles: [{ rel, encounters }], maps: [{ adventure, rel, map }], problems: [text] }.
 * adventures: sorted by id; encounters: the shared file first, then each adventure's, in folder order.
 * problems: files where they do not belong, a folder without adventure.yaml, an id that is not the folder
 * name, an encounter id used twice. Without arguments: the Primitive setting. With only dataDir, its adventures/
 * folder (the tests).
 */
function loadAdventures(dataDir = layout.dataDir, dir = dataDir === layout.dataDir ? layout.adventuresDir : path.join(dataDir, "adventures")) {
  const readFile = p => yaml.load(fs.readFileSync(p, "utf8"));
  const read = rel => readFile(path.join(dir, path.relative("adventures", rel)));
  const problems = [], adventures = [], encounterFiles = [], maps = [];
  const shared = "encounters/sample_encounters.yaml";
  if (fs.existsSync(path.join(dataDir, shared))) encounterFiles.push({ rel: shared, encounters: readFile(path.join(dataDir, shared)).encounters || [] });
  const entries = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)) : [];
  for (const e of entries) {
    if (!e.isDirectory()) { problems.push(`adventures/${e.name}: an adventure is a folder, adventures/<id>/adventure.yaml`); continue; }
    const base = `adventures/${e.name}`;
    for (const f of fs.readdirSync(path.join(dir, e.name))) if (!FOLDER_FILES.has(f)) problems.push(`${base}/${f}: not an adventure file (${[...FOLDER_FILES].join(", ")})`);
    if (!fs.existsSync(path.join(dir, e.name, "adventure.yaml"))) { problems.push(`${base}: no adventure.yaml`); continue; }
    const a = read(`${base}/adventure.yaml`);
    if (!a || a.id !== e.name) problems.push(`${base}/adventure.yaml: id "${a && a.id}" is not the folder name "${e.name}"`);
    adventures.push(a);
    const mapDir = path.join(dir, e.name, "maps");
    if (fs.existsSync(mapDir)) {
      if (!fs.statSync(mapDir).isDirectory()) problems.push(`${base}/maps: should be a folder of map files`);
      else for (const mf of fs.readdirSync(mapDir).sort()) {
        if (!mf.endsWith(".yaml")) { problems.push(`${base}/maps/${mf}: a map is a .yaml file`); continue; }
        const m = read(`${base}/maps/${mf}`);
        if (!m || m.id + ".yaml" !== mf) problems.push(`${base}/maps/${mf}: id "${m && m.id}" is not the file name`);
        maps.push({ adventure: e.name, rel: `${base}/maps/${mf}`, map: m });
      }
    }
    if (fs.existsSync(path.join(dir, e.name, "encounters.yaml"))) encounterFiles.push({ rel: `${base}/encounters.yaml`, encounters: read(`${base}/encounters.yaml`).encounters || [] });
  }
  const encounters = encounterFiles.flatMap(f => f.encounters);
  const seen = new Map();
  for (const f of encounterFiles) for (const x of f.encounters) {
    if (seen.has(x.id)) problems.push(`${f.rel}: encounter id "${x.id}" is also in ${seen.get(x.id)}`);
    else seen.set(x.id, f.rel);
  }
  return { adventures, encounters, encounterFiles, maps, problems };
}

/** "E3" as { c: 4, r: 2 } (the GM tool's hex names: column letter, row number from 1), or null. */
function parseHex(s) {
  const m = /^([A-Z])([1-9][0-9]?)$/.exec(String(s));
  return m ? { c: m[1].charCodeAt(0) - 65, r: Number(m[2]) - 1 } : null;
}

/**
 * The problems of a map beyond its schema: hexes outside the map, a hex with two kinds of ground, two starts on
 * one hex, a start on impassable ground, a start key that is neither party nor a known encounter id.
 */
function mapProblems(m, encounterIds) {
  const out = [], inside = h => { const p = parseHex(h); return p && p.c < m.cols && p.r < m.rows; };
  const ground = new Map();
  for (const [kind, hexes] of Object.entries(m.terrain || {})) for (const h of hexes) {
    if (!inside(h)) out.push(`terrain ${kind}: ${h} is outside the map (${m.cols} x ${m.rows})`);
    if (ground.has(h) && ground.get(h) !== kind) out.push(`${h} is both ${ground.get(h)} and ${kind}`);
    ground.set(h, kind);
  }
  for (const f of m.features || []) for (const h of f.at) if (!inside(h)) out.push(`feature "${f.text}": ${h} is outside the map`);
  const taken = new Map();
  for (const [who, hexes] of Object.entries(m.start || {})) {
    if (who !== "party" && !encounterIds.has(who)) out.push(`start: "${who}" is not party or an encounter id`);
    for (const h of hexes) {
      if (!inside(h)) out.push(`start ${who}: ${h} is outside the map`);
      if (ground.get(h) === "impassable") out.push(`start ${who}: ${h} is impassable`);
      if (taken.has(h)) out.push(`start: ${h} is used by both ${taken.get(h)} and ${who}`);
      taken.set(h, who);
    }
  }
  return out;
}

module.exports = { loadAdventures, parseHex, mapProblems, FOLDER_FILES };

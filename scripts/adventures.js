// Adventures and encounters from app/data (CR-020). One folder per adventure, named by its id:
//   app/data/adventures/<id>/adventure.yaml    the adventure (adventures/adventure.schema.json)
//                            encounters.yaml   optional: its own fights, a list under encounters:
//                            handout.md        optional: the players' handout
//                            maps/<id>.yaml    optional: ready-made battle maps
// Shared encounters stay in app/data/encounters/sample_encounters.yaml. Used by npm run check, the GM tool
// build and the tests, so they all read the same files.
"use strict";
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const FOLDER_FILES = new Set(["adventure.yaml", "encounters.yaml", "handout.md", "maps"]);

/**
 * { adventures, encounters, encounterFiles: [{ rel, encounters }], problems: [text] }.
 * adventures: sorted by id; encounters: the shared file first, then each adventure's, in folder order.
 * problems: files where they do not belong, a folder without adventure.yaml, an id that is not the folder
 * name, an encounter id used twice. read(rel) parses a file under dataDir (default: js-yaml).
 */
function loadAdventures(dataDir, read = rel => yaml.load(fs.readFileSync(path.join(dataDir, rel), "utf8"))) {
  const problems = [], adventures = [], encounterFiles = [];
  const shared = "encounters/sample_encounters.yaml";
  if (fs.existsSync(path.join(dataDir, shared))) encounterFiles.push({ rel: shared, encounters: read(shared).encounters || [] });
  const dir = path.join(dataDir, "adventures");
  const entries = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)) : [];
  for (const e of entries) {
    if (!e.isDirectory()) { problems.push(`adventures/${e.name}: an adventure is a folder, adventures/<id>/adventure.yaml`); continue; }
    const base = `adventures/${e.name}`;
    for (const f of fs.readdirSync(path.join(dir, e.name))) if (!FOLDER_FILES.has(f)) problems.push(`${base}/${f}: not an adventure file (${[...FOLDER_FILES].join(", ")})`);
    if (!fs.existsSync(path.join(dir, e.name, "adventure.yaml"))) { problems.push(`${base}: no adventure.yaml`); continue; }
    const a = read(`${base}/adventure.yaml`);
    if (!a || a.id !== e.name) problems.push(`${base}/adventure.yaml: id "${a && a.id}" is not the folder name "${e.name}"`);
    adventures.push(a);
    if (fs.existsSync(path.join(dir, e.name, "encounters.yaml"))) encounterFiles.push({ rel: `${base}/encounters.yaml`, encounters: read(`${base}/encounters.yaml`).encounters || [] });
  }
  const encounters = encounterFiles.flatMap(f => f.encounters);
  const seen = new Map();
  for (const f of encounterFiles) for (const x of f.encounters) {
    if (seen.has(x.id)) problems.push(`${f.rel}: encounter id "${x.id}" is also in ${seen.get(x.id)}`);
    else seen.set(x.id, f.rel);
  }
  return { adventures, encounters, encounterFiles, problems };
}

module.exports = { loadAdventures, FOLDER_FILES };

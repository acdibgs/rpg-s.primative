// Node only: where the files are (CR-025). Three layers, in this order:
//   core/                  rules (markdown), data (YAML), schemas: always on
//   modules/<id>/          module.yaml, rules, data: optional rules, named in a setting's modules list
//   settings/<id>/         setting.yaml, rules, data, art, maps, adventures, book.yaml
// Every script finds data and rules through here, so a file can move between layers without a code change.
//   const L = require("../engine/layout");      the Primitive setting
//   L.file("skills/skills.yaml")                the one layer that has it (full path)
//   L.list("creatures")                         every .yaml in that folder, all layers: ["creatures/bear.yaml", ...]
//   L.rulesFiles()                              every rules markdown file: [{ file, path }]
// A file in two layers at once is an error: a module or setting adds, it never replaces.
"use strict";
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const DEFAULT_SETTING = "primitive";
/** A path from the repo root with forward slashes, for messages and page footers. */
const label = p => path.relative(root, p).split(path.sep).join("/");
const filesIn = (dir, ext) => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(ext)).sort() : [];

/** The layout of one setting: the core, the setting's modules, the setting. base: another repo root (tests). */
function layout(id = DEFAULT_SETTING, base = root) {
  const settingDir = path.join(base, "settings", id);
  const setting = yaml.load(fs.readFileSync(path.join(settingDir, "setting.yaml"), "utf8"));
  const moduleDirs = (setting.modules || []).map(m => {
    const dir = path.join(base, "modules", m);
    if (!fs.existsSync(path.join(dir, "module.yaml"))) throw new Error(`setting ${id}: no module "${m}" (modules/${m}/module.yaml)`);
    return dir;
  });
  const layers = [path.join(base, "core"), ...moduleDirs, settingDir];

  /** The full path of a data file, or null when no layer has it. */
  function find(rel) {
    const hits = layers.map(l => path.join(l, "data", rel)).filter(p => fs.existsSync(p));
    if (hits.length > 1) throw new Error(`${rel} is in more than one layer: ${hits.map(p => path.relative(base, p)).join(", ")}`);
    return hits[0] || null;
  }
  function file(rel) {
    const p = find(rel);
    if (!p) throw new Error(`no layer of ${id} has data/${rel}`);
    return p;
  }
  /** The .yaml files of a data folder over all layers, by file name: ["<dir>/<file>"]. */
  function list(dir) {
    const names = layers.flatMap(l => filesIn(path.join(l, "data", dir), ".yaml")).sort();
    names.forEach(f => find(`${dir}/${f}`));   // throws on a name in two layers
    return names.map(f => `${dir}/${f}`);
  }
  /** Every rules markdown file over all layers, by file name: [{ file, path }]. */
  function rulesFiles() {
    const all = layers.flatMap(l => filesIn(path.join(l, "rules"), ".md").map(f => ({ file: f, path: path.join(l, "rules", f) })));
    all.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
    const twice = all.find((f, i) => i > 0 && all[i - 1].file === f.file);
    if (twice) throw new Error(`rules file "${twice.file}" is in more than one layer`);
    return all;
  }
  return {
    id, setting, layers, settingDir, find, file, list, rulesFiles,
    readYaml: rel => yaml.load(fs.readFileSync(file(rel), "utf8")),
    /** The full path of a rules file by its file name, or null. */
    rulesFile: name => (rulesFiles().find(f => f.file === name) || { path: null }).path,
    dataDir: path.join(settingDir, "data"),            // the setting's own data
    adventuresDir: path.join(settingDir, "adventures"),
    artDir: path.join(settingDir, "art"),
    bookFile: path.join(settingDir, "book.yaml")
  };
}

module.exports = { ...layout(), layout, label, root, schemaDir: path.join(root, "core/schemas"), DEFAULT_SETTING };

// Node only: where the files are (CR-025). Three layers, in this order:
//   core/                  rules (markdown), data (YAML), schemas: always on
//   modules/<id>/          module.yaml, rules, data: optional rules, named in a setting's modules list
//   settings/<id>/         setting.yaml, rules, data, art, maps, adventures, book.yaml
// Every script finds data and rules through here, so a file can move between layers without a code change.
//   const L = require("../engine/layout");      the Primitive setting
//   L.file("skills/skills.yaml")                the one layer that has it (full path)
//   L.list("creatures")                         every .yaml in that folder, all layers: ["creatures/bear.yaml", ...]
//   L.rulesFiles()                              every rules markdown file: [{ file, path }]
//   L.readYaml("equipment/weapons.yaml")        the parsed file; when several layers have it, all of them as one
// A layer adds and never replaces: a data file in several layers is read as one, its lists joined (core first).
// An id twice in such a list, any other key in two layers, or a rules file in two layers is an error.
// A setting can borrow one creature or item from another setting: borrow: [primitive/wolf] in setting.yaml.
"use strict";
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const DEFAULT_SETTING = "primitive";
const ITEM_LISTS = ["weapons", "armor", "toolkits", "utilities", "resources"];
const KIT_LIST = "equipment/toolkits.yaml";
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

  const load = p => yaml.load(fs.readFileSync(p, "utf8"));
  const borrowed = (setting.borrow || []).map(ref => borrow(ref));

  /** The full paths of a data file, one for each layer that has it (core first), and a borrowed creature's. */
  function files(rel) {
    return [...layers.map(l => path.join(l, "data", rel)).filter(p => fs.existsSync(p)),
      ...borrowed.filter(b => b.creature && `creatures/${b.id}.yaml` === rel).map(b => b.creature)];
  }
  /** The full path of a data file that only one layer has. */
  function file(rel) {
    const hits = files(rel);
    if (!hits.length) throw new Error(`no layer of ${id} has data/${rel}`);
    if (hits.length > 1) throw new Error(`${rel} is in more than one layer (readYaml joins them): ${hits.map(p => path.relative(base, p)).join(", ")}`);
    return hits[0];
  }
  /** What a borrow entry "<setting>/<id>" names: { id, creature: path } or { id, rel, key, item }. */
  function borrow(ref) {
    const [from, what] = ref.split("/"), data = path.join(base, "settings", from, "data");
    const creature = path.join(data, "creatures", what + ".yaml");
    if (fs.existsSync(creature)) return { id: what, creature };
    for (const f of filesIn(path.join(data, "equipment"), ".yaml"))
      for (const [key, list] of Object.entries(load(path.join(data, "equipment", f)) || {}))
        if (ITEM_LISTS.includes(key)) { const item = list.find(x => x.id === what); if (item) return { id: what, rel: "equipment/" + f, key, item }; }
    throw new Error(`setting ${id}: borrow "${ref}" is not a creature or item of settings/${from}`);
  }
  /** A data file, parsed: joined over the layers that have it, with borrowed items and the setting's kit names and contents. */
  function readYaml(rel) {
    const paths = files(rel), items = borrowed.filter(b => b.rel === rel);
    if (!paths.length && !items.length) throw new Error(`no layer of ${id} has data/${rel}`);
    const parts = [...paths.map(p => ({ at: path.relative(base, p), data: load(p) })), ...items.map(b => ({ at: "borrow", data: { [b.key]: [b.item] } }))];
    const out = parts.length ? { ...parts[0].data } : {};
    if (parts.length === 1 && rel !== KIT_LIST) return parts[0].data;
    for (const { at, data } of parts.slice(1)) for (const [k, v] of Object.entries(data)) {
      if (out[k] === undefined) { out[k] = v; continue; }
      if (!Array.isArray(out[k]) || !Array.isArray(v)) throw new Error(`${rel}: "${k}" is in more than one layer (${at})`);
      out[k] = [...out[k], ...v];
    }
    for (const [k, v] of Object.entries(out)) if (Array.isArray(v)) {
      const ids = v.map(x => x && x.id).filter(Boolean), twice = ids.find((x, i) => ids.indexOf(x) !== i);
      if (twice) throw new Error(`${rel}: ${k} has "${twice}" twice, in more than one layer`);
    }
    if (rel === KIT_LIST) {
      const own = files("equipment/kits.yaml").length ? readYaml("equipment/kits.yaml").kits : {};
      const bad = Object.keys(own).find(k => !out.toolkits.some(t => t.id === k));
      if (bad) throw new Error(`equipment/kits.yaml: no kit "${bad}"`);
      out.toolkits = out.toolkits.map(t => ({ ...t, ...own[t.id] }));
    }
    return out;
  }
  /** The .yaml files of a data folder over all layers, by file name: ["<dir>/<file>"]. */
  function list(dir) {
    const names = layers.flatMap(l => filesIn(path.join(l, "data", dir), ".yaml"));
    if (dir === "creatures") names.push(...borrowed.filter(b => b.creature).map(b => b.id + ".yaml"));
    return [...new Set(names)].sort().map(f => `${dir}/${f}`);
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
    id, setting, layers, settingDir, files, file, list, rulesFiles, readYaml,
    /** The full path of a rules file by its file name, or null. */
    rulesFile: name => (rulesFiles().find(f => f.file === name) || { path: null }).path,
    dataDir: path.join(settingDir, "data"),            // the setting's own data
    adventuresDir: path.join(settingDir, "adventures"),
    artDir: path.join(settingDir, "art"),
    bookFile: path.join(settingDir, "book.yaml")
  };
}

module.exports = { ...layout(), layout, label, root, schemaDir: path.join(root, "core/schemas"), DEFAULT_SETTING };

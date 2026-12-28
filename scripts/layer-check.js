// The layers stay apart (CR-025 part 6). Used by scripts/check-data.js and tests/settings.test.js.
//   - the core names no module and no setting, a module names no setting: not their folders (modules/<id>,
//     settings/<id>), and not a setting's name. A line of the core rules may use a setting as an example when it
//     says so ("Example"). Modules have ordinary words for names (crafting), so only their folders count.
//   - core data has no id that only a module or a setting defines; module data none that only a setting defines.
// That a setting uses only what it can see follows from the layout: check-data.js reads each setting by itself.
"use strict";
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const dirs = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name) : [];
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const yamlFiles = d => walk(path.join(d, "data")).filter(f => f.endsWith(".yaml"));

/** Every id defined (key id) and every other text value in a data folder. */
function scan(dir) {
  const ids = new Set(), values = [];
  const visit = (x, file, key) => {
    if (Array.isArray(x)) x.forEach(v => visit(v, file, key));
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) visit(v, file, k);
    else if (typeof x === "string") { if (key === "id") ids.add(x); else if (key !== "value") values.push({ file, value: x }); }   // value: a trait effect's own word (venom), not an id
  };
  for (const f of yamlFiles(dir)) visit(yaml.load(fs.readFileSync(f, "utf8")), f, null);
  return { ids, values };
}

/** Problems as texts; base: the repo root. */
function layerProblems(base) {
  const out = [], rel = f => path.relative(base, f).split(path.sep).join("/");
  const settings = dirs(path.join(base, "settings")).map(id => ({ id, dir: path.join(base, "settings", id), name: yaml.load(fs.readFileSync(path.join(base, "settings", id, "setting.yaml"), "utf8")).name }));
  const modules = dirs(path.join(base, "modules")).map(id => ({ id, dir: path.join(base, "modules", id) }));
  const word = s => new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  const inFolder = (kind, id) => new RegExp(`\\b${kind}/${id}\\b`);
  const text = (dir, banned, examples) => {
    for (const f of walk(dir).filter(f => /\.(md|yaml|json)$/.test(f)))
      fs.readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
        if (examples && f.endsWith(".md") && /\bexamples?\b/i.test(line)) return;
        for (const b of banned) if (b.re.test(line)) out.push(`${rel(f)}:${i + 1}: names ${b.what}`);
      });
  };
  const ofSettings = settings.flatMap(s => [{ re: inFolder("settings", s.id), what: `the setting ${s.id}` }, { re: word(s.name), what: `the setting ${s.name}` }]);
  const core = path.join(base, "core");
  text(core, [...ofSettings, ...modules.map(m => ({ re: inFolder("modules", m.id), what: `the module ${m.id}` }))], true);
  for (const m of modules) text(m.dir, ofSettings, false);

  const coreData = scan(core), moduleData = modules.map(m => ({ ...m, ...scan(m.dir) })), settingData = settings.map(s => ({ ...s, ...scan(s.dir) }));
  const uses = (from, known, others, kind) => {
    for (const { file, value } of from.values) {
      if (known.has(value)) continue;
      const o = others.find(x => x.ids.has(value));
      if (o) out.push(`${rel(file)}: uses "${value}", which only the ${kind} ${o.id} has`);
    }
  };
  uses(coreData, coreData.ids, moduleData, "module");
  uses(coreData, coreData.ids, settingData, "setting");
  const shared = new Set([...coreData.ids, ...moduleData.flatMap(m => [...m.ids])]);
  for (const m of moduleData) uses(m, shared, settingData, "setting");
  return out;
}

module.exports = { layerProblems };

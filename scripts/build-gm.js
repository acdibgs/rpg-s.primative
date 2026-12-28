// Build a new GM tool version from engine/gm.template.html.
//   npm run build:gm -- 0.01
// Inlines engine/engine.js and, for each setting (CR-025), its rules YAML and game data (creatures,
// equipment, packages, NPC templates, skills, worlds, campaigns) as JSON, so the result is one
// self-contained HTML file that works offline. Writes src/tools/gmv<version>.html
// and refuses to overwrite an existing version (old versions are never edited).
// Also writes src/players.html, the players' page of the online map (Route 2), from
// engine/players.template.html (unversioned: players keep one link; a test checks it is current).
const fs = require("fs");
const path = require("path");
const loadRules = require("../engine/load-rules");

const root = path.join(__dirname, "..");
const layout = require("../engine/layout");


/** Game data the GM tool needs besides the rules, for one setting. */
function loadGameData(L = layout) {
  const { readYaml } = L;
  const all = dir => L.list(dir).map(readYaml);   // every layer (engine/layout.js)
  const creatures = all("creatures");
  const npcTemplates = L.list("npc_templates")
    .filter(f => !f.endsWith("/competence.yaml"))
    .map(readYaml);
  return {
    creatures,
    npcTemplates,
    worlds: all("world"),          // setting tables (CR-005)
    campaigns: all("campaigns"),
    // Adventures (one folder each, CR-020) with their scenes and pre-generated characters; encounters from the
    // shared file and each adventure's own.
    // Each adventure carries its ready-made battle maps by id (CR-020 part 3).
    ...(({ adventures, encounters, maps }) => ({
      adventures: adventures.map(a => ({ ...a, maps: Object.fromEntries(maps.filter(m => m.adventure === a.id).map(m => [m.map.id, m.map])) })),
      encounters
    }))(require("./adventures").loadAdventures(L.dataDir, L.adventuresDir)),
    competence: readYaml("npc_templates/competence.yaml").competence,   // NPC tiers (npcs.md)
    generators: readYaml("generators/npc.yaml"),                        // d8 relationship, d10 motivation
    catalog: loadRules.loadCatalog(L),
    packages: L.has("equipment/packages.yaml") ? readYaml("equipment/packages.yaml").packages : [],
    quickStarts: L.has("characters/quick_starts.yaml") ? readYaml("characters/quick_starts.yaml").quickStarts : [],
    skills: readYaml("skills/skills.yaml").skills
  };
}

/** What the tool gets for each setting: { id, name, modules, rules, data }. The core is in each of them. */
function settingBundles(settings = layout.all()) {
  return settings.map(L => ({ id: L.id, name: L.setting.name, modules: L.setting.modules, rules: loadRules(L), data: loadGameData(L) }));
}

/** engine/map-view.js, checked for inlining. */
function mapView() {
  const js = fs.readFileSync(path.join(root, "engine/map-view.js"), "utf8");
  if (js.includes("</script")) throw new Error("map-view.js must not contain </script");
  return js;
}
/** engine/character-code.js, checked for inlining. */
function characterCode() {
  const js = fs.readFileSync(path.join(root, "engine/character-code.js"), "utf8");
  if (js.includes("</script")) throw new Error("character-code.js must not contain </script");
  return js;
}
/** The players' page (src/players.html) as text. */
function renderPlayers() {
  const t = fs.readFileSync(path.join(root, "engine/players.template.html"), "utf8");
  if (t.split("/*{{MAPVIEW}}*/").length !== 2) throw new Error("players template has no /*{{MAPVIEW}}*/");
  if (t.split("<!--{{FAVICON}}-->").length !== 2) throw new Error("players template has no <!--{{FAVICON}}-->");
  return t.replace("/*{{MAPVIEW}}*/", () => mapView()).replace("<!--{{FAVICON}}-->", () => require("./favicon").faviconLink());
}
const playersFile = path.join(root, "src/players.html");
function buildPlayers(out = playersFile) { fs.writeFileSync(out, renderPlayers()); return { out }; }

function build(version, outDir = path.join(root, "src/tools"), settings = layout.all()) {
  const out = path.join(outDir, `gmv${version}.html`);
  const existing = [out, path.join(outDir, "archive", `gmv${version}.html`)].find(p => fs.existsSync(p));
  if (existing) throw new Error(`${path.relative(root, existing)} already exists. Pick a new version number.`);
  const template = fs.readFileSync(path.join(root, "engine/gm.template.html"), "utf8");
  const engine = fs.readFileSync(path.join(root, "engine/engine.js"), "utf8");
  if (engine.includes("</script")) throw new Error("engine.js must not contain </script");
  // js-yaml (MIT) for loading and saving campaign YAML files in the browser.
  const jsyamlDir = path.dirname(require.resolve("js-yaml"));
  const jsyamlPkg = JSON.parse(fs.readFileSync(path.join(jsyamlDir, "package.json"), "utf8"));
  const jsyaml = fs.readFileSync(path.join(jsyamlDir, "dist/js-yaml.min.js"), "utf8");
  if (jsyaml.includes("</script")) throw new Error("js-yaml must not contain </script");
  const json = v => JSON.stringify(v).replace(/<\//g, "<\\/");
  const fill = (text, marker, value) => {
    if (text.split(marker).length < 2) throw new Error("Template has no " + marker);
    return text.split(marker).join(value);
  };
  let html = template;
  html = fill(html, "{{VERSION}}", version);
  html = fill(html, "<!--{{FAVICON}}-->", require("./favicon").faviconLink());
  html = fill(html, "/*{{ENGINE}}*/", engine);
  html = fill(html, "/*{{MAPVIEW}}*/", mapView());
  html = fill(html, "/*{{CHARCODE}}*/", characterCode());
  html = fill(html, "/*{{JSYAML}}*/", `/*! js-yaml ${jsyamlPkg.version}, MIT License, https://github.com/nodeca/js-yaml */\n` + jsyaml);
  html = fill(html, "/*{{SETTINGS}}*/null", json(settingBundles(settings)));
  fs.writeFileSync(out, html);
  return { out, bytes: html.length };
}

module.exports = { loadGameData, settingBundles, characterCode, build, renderPlayers, buildPlayers, playersFile };

if (require.main === module) {
  const version = process.argv[2];
  if (!/^\d+\.\d+$/.test(version || "")) {
    console.error("Usage: npm run build:gm -- <version>   e.g. 0.01");
    process.exit(1);
  }
  try {
    const { out, bytes } = build(version);
    console.log(`Wrote ${path.relative(root, out)} (${bytes} bytes)`);
    console.log(`Wrote ${path.relative(root, buildPlayers().out)} (the players' map page)`);
    console.log(`Wrote ${path.relative(root, require("./build-create").build().out)} (the character page)`);
    const index = require("./build-index").build();
    console.log(`Wrote ${path.relative(root, index.out)} (links the latest tools)`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

// Build a new simulator version from engine/sim.template.html.
//   npm run build:sim -- 0.57
// Inlines engine/engine.js, the core and firearms rules YAML (as JSON), and each setting's skills and gear, which it
// needs only to read a character's code (CR-033; engine/character-code.js), so the result is one
// self-contained HTML file that works offline. Writes src/tools/sim4v<version>.html
// and refuses to overwrite an existing version (old versions are never edited).
const fs = require("fs");
const path = require("path");
const loadRules = require("../engine/load-rules");

const root = path.join(__dirname, "..");

/** What the simulator gets for each setting: its skills, and its gear without what a fight or a check does not use. */
function settingGear() {
  const keep = ["id", "name", "type", "slots", "damage", "actions", "tags", "armor"];
  return require("./build-create").bundles().map(({ id, name, skills, catalog }) => ({ id, name, skills,
    catalog: Object.fromEntries(Object.entries(catalog).map(([k, item]) => [k, Object.fromEntries(keep.filter(f => item[f] !== undefined).map(f => [f, item[f]]))])) }));
}

/** The simulator as text. */
function render(version) {
  const engine = fs.readFileSync(path.join(root, "engine/engine.js"), "utf8");
  if (engine.includes("</script")) throw new Error("engine.js must not contain </script");
  const json = v => JSON.stringify(v).replace(/<\//g, "<\\/");
  const fill = (text, marker, value) => {
    if (text.split(marker).length < 2) throw new Error("Template has no " + marker);
    return text.split(marker).join(value);
  };
  let html = fs.readFileSync(path.join(root, "engine/sim.template.html"), "utf8");
  html = fill(html, "{{VERSION}}", version);
  html = fill(html, "<!--{{FAVICON}}-->", require("./favicon").faviconLink());
  html = fill(html, "/*{{ENGINE}}*/", engine);
  html = fill(html, "/*{{CHARCODE}}*/", require("./build-gm").characterCode());
  html = fill(html, "/*{{SETTINGS}}*/null", json(settingGear()));
  html = fill(html, "/*{{RULES}}*/null", json(loadRules(require("../engine/layout").layout(null, undefined, ["firearms"]))));
  return html;
}

module.exports = { render, settingGear };

if (require.main === module) {
  const version = process.argv[2];
  if (!/^\d+\.\d+$/.test(version || "")) {
    console.error("Usage: npm run build:sim -- <version>   e.g. 0.57");
    process.exit(1);
  }
  const out = path.join(root, "src/tools", `sim4v${version}.html`);
  const existing = require("./build-index").existingVersion(`sim4v${version}.html`);
  if (existing) {
    console.error(`${path.relative(root, existing)} already exists. Pick a new version number.`);
    process.exit(1);
  }
  const html = render(version);
  fs.writeFileSync(out, html);
  console.log(`Wrote ${path.relative(root, out)} (${html.length} bytes)`);
  const index = require("./build-index").build();
  console.log(`Wrote ${path.relative(root, index.out)} (links the latest tools)`);
}

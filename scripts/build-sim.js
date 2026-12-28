// Build a new simulator version from engine/sim.template.html.
//   npm run build:sim -- 0.57
// Inlines engine/engine.js and the core and firearms rules YAML (as JSON; no setting) so the result is one
// self-contained HTML file that works offline. Writes src/tools/sim4v<version>.html
// and refuses to overwrite an existing version (old versions are never edited).
const fs = require("fs");
const path = require("path");
const loadRules = require("../engine/load-rules");

const root = path.join(__dirname, "..");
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

const template = fs.readFileSync(path.join(root, "engine/sim.template.html"), "utf8");
const engine = fs.readFileSync(path.join(root, "engine/engine.js"), "utf8");
const rules = JSON.stringify(loadRules(require("../engine/layout").layout(null, undefined, ["firearms"])));
if (engine.includes("</script")) throw new Error("engine.js must not contain </script");

const fill = (text, marker, value) => {
  if (text.split(marker).length < 2) throw new Error("Template has no " + marker);
  return text.split(marker).join(value);
};
let html = template;
html = fill(html, "{{VERSION}}", version);
html = fill(html, "<!--{{FAVICON}}-->", require("./favicon").faviconLink());
html = fill(html, "/*{{ENGINE}}*/", engine);
html = fill(html, "/*{{RULES}}*/null", rules);
fs.writeFileSync(out, html);
console.log(`Wrote ${path.relative(root, out)} (${html.length} bytes)`);
const index = require("./build-index").build();
console.log(`Wrote ${path.relative(root, index.out)} (links the latest tools)`);

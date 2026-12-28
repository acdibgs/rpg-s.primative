// Build src/create.html, the character page for players (CR-032), from engine/create.template.html.
//   npm run build:create      (build:gm runs it too)
// One self-contained file with the engine and, for each setting, only what making a character needs. npm run check
// fails when it is out of date.
"use strict";
const fs = require("fs");
const path = require("path");
const layout = require("../engine/layout");
const { settingBundles, characterCode } = require("./build-gm");

const root = path.join(__dirname, "..");
const outFile = path.join(root, "src/create.html");
const RULES = ["resolution", "resistance", "combat", "recovery", "creation", "encumbrance", "threatLevel", "firearms", "mounts"];

/** What the page gets for each setting. Gear: everything a person can own from the start; not what is harvested. */
function bundles(settings = layout.all()) {
  const about = Object.fromEntries(settings.map(L => [L.id, L.setting]));
  return settingBundles(settings).map(({ id, name, rules, data }) => ({
    id, name, description: about[id].description, credits: about[id].credits,
    rules: Object.fromEntries(RULES.filter(k => rules[k]).map(k => [k, rules[k]])),
    skills: data.skills, packages: data.packages, quickStarts: data.quickStarts,
    catalog: Object.fromEntries(Object.entries(data.catalog).filter(([, i]) => i.category !== "harvest"))
  }));
}

function render(settings) {
  const engine = fs.readFileSync(path.join(root, "engine/engine.js"), "utf8");
  if (engine.includes("</script")) throw new Error("engine.js must not contain </script");
  const parts = {
    "<!--{{FAVICON}}-->": require("./favicon").faviconLink(),
    "/*{{ENGINE}}*/": engine,
    "/*{{CHARCODE}}*/": characterCode(),
    "/*{{SETTINGS}}*/null": JSON.stringify(bundles(settings)).replace(/<\//g, "<\\/")
  };
  let html = fs.readFileSync(path.join(root, "engine/create.template.html"), "utf8");
  for (const [marker, value] of Object.entries(parts)) {
    if (html.split(marker).length !== 2) throw new Error("create template: needs one " + marker);
    html = html.replace(marker, () => value);
  }
  return html;
}
const stale = () => !fs.existsSync(outFile) || fs.readFileSync(outFile, "utf8") !== render();
function build(out = outFile) { const html = render(); fs.writeFileSync(out, html); return { out, bytes: html.length }; }

module.exports = { bundles, render, stale, build, outFile };

if (require.main === module) {
  const { out, bytes } = build();
  console.log(`Wrote ${path.relative(root, out)} (${bytes} bytes)`);
}

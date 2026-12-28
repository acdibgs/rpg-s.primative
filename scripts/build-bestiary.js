// Build the bestiary cards from the creature data and art.
//   npm run build:bestiary
// Writes:
//   - the creature list and cards in the setting's bestiary rules (Primitive: rpg v0.4 beastiary.md), between the
//     BESTIARY START and BESTIARY END markers (the rest of the file is by hand);
//   - bestiary.html in the setting's site folder, the same cards with the art (texts: site.yaml, bestiary);
//   - src/art/creatures/<id>.svg, a copy of every setting's creature art for the site (the players'
//     page shows it in From GM items, CR-017 part 4). Only ./src is published.
// Source of truth: settings/<id>/data/creatures/*.yaml (stats, attack, notes),
// core/data/traits and behaviors (names), settings/<id>/art/creatures/<id>.svg (art).
// npm run check fails if any output is out of date.
"use strict";
const fs = require("fs");
const path = require("path");
const layout = require("../engine/layout");

const root = path.join(__dirname, "..");
// The setting's bestiary rules, or null: a setting without creatures needs none. (Primitive's file name is spelled "beastiary".)
const mdFile = (layout.rulesFiles().find(f => /^rpg v[\d.]+ bea?stiary\.md$/.test(f.file)) || { path: null }).path;
const text = (layout.site() || {}).bestiary;   // no page without its texts
const htmlFile = path.join(layout.siteDir, "bestiary.html");
const artDir = path.join(root, "src/art/creatures");
const START = `<!-- BESTIARY START: generated from settings/${layout.id}/data/creatures by npm run build:bestiary. Edit the YAML, not these cards. -->`;
const END = "<!-- BESTIARY END -->";

// Skills in card order: the card template's five first, then any others.
const SKILL_ORDER = ["strike", "dodge", "track", "sneak", "survival"];

const readYaml = layout.readYaml;
const artFile = layout.artFile;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Creatures (by TL, then name), names for traits, behaviors and skills, and the art. */
function loadBestiary() {
  const creatures = layout.list("creatures").map(readYaml)
    .sort((a, b) => a.tl - b.tl || a.name.localeCompare(b.name));
  const names = list => Object.fromEntries(list.map(x => [x.id, x.name]));
  const art = {};
  for (const c of creatures) {
    const f = artFile(c.id);
    if (fs.existsSync(f)) art[c.id] = fs.readFileSync(f, "utf8").trim();
  }
  return {
    creatures,
    traits: names(readYaml("traits/traits.yaml").traits),
    behaviors: names(readYaml("behaviors/behaviors.yaml").behaviors),
    skills: names(readYaml("skills/skills.yaml").skills),
    art
  };
}

const orderedSkills = c => Object.keys(c.skills || {})
  .sort((a, b) => (SKILL_ORDER.indexOf(a) + 1 || 99) - (SKILL_ORDER.indexOf(b) + 1 || 99));

/** The card lines for one creature (the Creature Card Format in the bestiary). */
function cardLines(c, b) {
  const movement = c.waterMovement !== undefined
    ? [`Movement: ${c.movement} (Land)`, `Movement: ${c.waterMovement} (Water)`]
    : [`Movement: ${c.movement}`];
  return [
    `## ${c.name}`, "",
    `TL: ${c.tl}`, `Origin: ${cap(c.origin)}`, `Size: ${cap(c.size)}`, `Behavior: ${b.behaviors[c.behavior.id]}`, "",
    "Traits", ...(c.traits || []).map(t => "- " + b.traits[t]), "",
    "Stats", "", `Health: ${c.health}`, `Armor: ${c.armor}`, ...movement, `Damage: ${c.damage}`, `Reach: ${c.reach}`, "",
    "Skills", "", ...orderedSkills(c).map(k => `${b.skills[k]}: ${c.skills[k]}`), "",
    "Attack", "", c.attack, "",
    ...(Object.keys(c.harvest || {}).length ? ["Harvest", "", ...Object.entries(c.harvest).map(([k, v]) => `${cap(k)}: ${v}`), ""] : []),
    "Notes", "", c.notes
  ];
}

/** The generated part of the bestiary markdown, markers included, joined with eol. */
function renderMarkdown(b, eol = "\r\n") {
  const list = b.creatures.map(c => `${c.name.padEnd(20)}${String(c.tl).padStart(2)}   ${cap(c.origin)}`);
  const lines = [START, "", "*Creatures by TL*", "", "```", ...list, "```", ""];
  for (const c of b.creatures) lines.push(...cardLines(c, b), "", "---", "");
  lines.push(END);
  return lines.join(eol);
}

/** The bestiary markdown with its generated part replaced. */
function updateMarkdown(text, b) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const s = text.indexOf(START), e = text.indexOf(END);
  if (s < 0 || e < s) throw new Error("The bestiary has no BESTIARY START / END markers.");
  return text.slice(0, s) + renderMarkdown(b, eol) + text.slice(e + END.length);
}

/** bestiary.html: the cards with their art. */
function renderHtml(b) {
  const count = s => s.replace("{count}", b.creatures.length);
  const row = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  const cards = b.creatures.map(c => {
    const movement = c.waterMovement !== undefined ? `${c.movement} land, ${c.waterMovement} water` : c.movement;
    return `<section class="card" id="${esc(c.id)}">
<h2>${esc(c.name)} <span class="tl">TL ${c.tl}</span></h2>
<p class="sub">${esc(cap(c.origin))} · ${esc(cap(c.size))} · ${esc(b.behaviors[c.behavior.id])}${(c.traits || []).length ? " · " + c.traits.map(t => esc(b.traits[t])).join(", ") : ""}</p>
${b.art[c.id] ? `<div class="art">${b.art[c.id]}</div>` : ""}
<div class="cols">
<table>${row("Health", c.health)}${row("Armor", c.armor)}${row("Movement", movement)}${row("Damage", c.damage)}${row("Reach", c.reach)}</table>
<table>${orderedSkills(c).map(k => row(b.skills[k], c.skills[k])).join("")}</table>
<table>${row("Attack", c.attack)}${Object.entries(c.harvest || {}).map(([k, v]) => row(cap(k), v)).join("")}</table>
</div>
<p>${esc(c.notes)}</p>
</section>`;
  }).join("\n");
  const toc = b.creatures.map(c => `<a href="#${esc(c.id)}">${esc(c.name)} <span>${c.tl}</span></a>`).join("\n");
  return `<!DOCTYPE html>
<!-- Generated by scripts/build-bestiary.js (npm run build:bestiary) from the creature data and art (settings/${layout.id}). Do not edit by hand. -->
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(text.title)}</title>
${require("./favicon").faviconLink()}
<style>
body{ font-family:Arial,sans-serif; max-width:900px; margin:auto; padding:20px; color:#222; }
h1{ margin:8px 0 4px; }
.lead{ color:#555; margin:0 0 16px; }
nav{ display:flex; flex-wrap:wrap; gap:6px; margin-bottom:20px; font-size:13px; }
nav a{ border:1px solid #ddd; border-radius:6px; padding:3px 8px; text-decoration:none; color:#2563eb; background:#f8f8f8; }
nav a span{ color:#6b7280; }
.card{ border:1px solid #ddd; border-radius:8px; padding:12px 16px; margin-bottom:16px; background:#faf7f0; }
.card h2{ margin:0; font-size:20px; }
.tl{ font-size:14px; color:#6b7280; font-weight:normal; }
.sub{ margin:2px 0 8px; color:#555; font-size:14px; }
.art svg{ width:100%; height:auto; display:block; }
.cols{ display:flex; flex-wrap:wrap; align-items:flex-start; gap:24px; margin-top:8px; }
table{ border-collapse:collapse; font-size:14px; }
th{ text-align:left; font-weight:normal; color:#555; padding:1px 12px 1px 0; }
td{ font-weight:bold; padding:1px 0; }
footer{ margin-top:28px; font-size:12px; color:#888; }
${require("./cover").coverCss()}
</style>
</head>
<body>
${require("./cover").coverHtml({ ...text.cover, sub: count(text.cover.sub || "") })}
<p><a href="${layout.siteHome}index.html">RPG-Simple</a></p>
<h1>Bestiary</h1>
<p class="lead">${count(text.lead)}</p>
<nav>
${toc}
</nav>
${cards}
<footer>${require("./credits").creditsHtml(layout.setting, { sources: false })}
Generated from the game data. Stats are the same as in the rules and the tools.</footer>
</body>
</html>
`;
}

/** The site's art files: { "<id>.svg": text } for every setting's creatures with art, copied byte for byte (a drawing goes by its id, so a shared one is the same). */
function artFiles() {
  const files = layout.all().flatMap(L => L.list("creatures").map(f => path.basename(f, ".yaml")).map(id => [id + ".svg", L.artFile(id)]));
  return Object.fromEntries(files.filter(([, p]) => fs.existsSync(p)).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([f, p]) => [f, fs.readFileSync(p, "utf8")]));
}
/** Problems with src/art/creatures: missing, changed or extra files. */
function artProblems() {
  const want = artFiles(), have = fs.existsSync(artDir) ? fs.readdirSync(artDir).filter(f => f.endsWith(".svg")) : [];
  return [
    ...Object.keys(want).filter(f => !have.includes(f) || fs.readFileSync(path.join(artDir, f), "utf8") !== want[f]).map(f => f + " is missing or out of date"),
    ...have.filter(f => !want[f]).map(f => f + " has no creature")
  ];
}
function writeArt() {
  const want = artFiles();
  fs.mkdirSync(artDir, { recursive: true });
  for (const f of fs.readdirSync(artDir)) if (f.endsWith(".svg") && !want[f]) fs.unlinkSync(path.join(artDir, f));
  for (const [f, text] of Object.entries(want)) fs.writeFileSync(path.join(artDir, f), text);
}

function build() {
  const b = loadBestiary();
  if (mdFile) fs.writeFileSync(mdFile, updateMarkdown(fs.readFileSync(mdFile, "utf8"), b));
  if (text) { fs.mkdirSync(layout.siteDir, { recursive: true }); fs.writeFileSync(htmlFile, renderHtml(b)); }
  writeArt();
  require("./build-rules").build();   // the bestiary cards are part of the rules page
  return { md: mdFile, html: htmlFile, count: b.creatures.length };
}

module.exports = { loadBestiary, renderMarkdown, updateMarkdown, renderHtml, build, artFiles, artProblems, mdFile, htmlFile, hasPage: !!text, artDir, START, END };

if (require.main === module) {
  const r = build();
  console.log(`Wrote ${r.count} cards to ${[r.md, text && r.html].filter(Boolean).map(f => path.relative(root, f)).join(" and ") || "no file (no bestiary rules or page)"}`);
}

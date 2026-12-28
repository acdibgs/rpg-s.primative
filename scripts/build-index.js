// Build src/index.html, the front page of the site (Azure deploys ./src). For another setting than the default
// (RPG_SETTING, CR-025) it is src/<id>/index.html: that setting's pages only; the front page has a card for it.
//   npm run build:index
// Links the latest GM tool and simulator found in src/tools, and lists the
// older versions, which live in src/tools/archive (build() moves them there:
// only the latest version of each tool stays in src/tools). build-gm.js and build-sim.js run it after writing a new
// version, and a test fails if src/index.html is out of date.
"use strict";
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const toolsDir = path.join(root, "src/tools");
const ARCHIVE = "archive";
const layout = require("../engine/layout");
const site = layout.site();
const isFront = layout.id === layout.DEFAULT_SETTING;
const indexFile = path.join(layout.siteDir, "index.html");

const TOOLS = [
  {
    prefix: "gmv",
    name: "GM Tool",
    text: "Run a session at the table: build the party, roll checks and hazards, run combat with initiative and traits, heal, craft and harvest, track Practice and the session log. Saves in your browser; works offline."
  },
  {
    prefix: "sim4v",
    name: "Combat Simulator",
    text: "Pit two sides against each other thousands of times: win chances, Threat Level (TL) per unit and side, a histogram, CSV export, characters from their code, and the \"Humans for 50/50\" calculator."
  }
];

// The "How to Play" tutorial video (video/tutorial, published on YouTube), first on the page.
const VIDEO = {
  url: "https://youtu.be/qwLwUYCsxTg",
  name: "How to Play (video)",
  text: "A 10-minute narrated tutorial for new players: the d100 roll, margins and tiers, fights, health, healing, getting better, gear, and the training adventure The Lost Hunter. Opens on YouTube."
};

// Only the versioned tools above are listed; other pages in src/tools (such as the
// retired apply-threat-update.html) are left off the front page (Ben decided).

const versionOf = (file, prefix) => {
  const m = path.posix.basename(file).match(new RegExp("^" + prefix + "(\\d+)\\.(\\d+)\\.html$"));
  return m ? { n: [Number(m[1]), Number(m[2])], text: m[1] + "." + m[2] } : null;
};
const byVersionDesc = (a, b) => b.v.n[0] - a.v.n[0] || b.v.n[1] - a.v.n[1];
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The page for the given list of files under src/tools (paths like "gmv0.07.html" or "archive/gmv0.06.html"). */
function render(files) {
  const cards = !isFront ? [] : [
    `<a class="card" href="${VIDEO.url}" target="_blank" rel="noopener">\n` +
    `  <h2>${VIDEO.name}</h2>\n` +
    `  <p>${esc(VIDEO.text)}</p>\n` +
    `</a>`
  ];
  const older = [];
  for (const t of isFront ? TOOLS : []) {
    const versions = files
      .map(f => ({ f, v: versionOf(f, t.prefix) }))
      .filter(x => x.v)
      .sort(byVersionDesc);
    if (!versions.length) continue;
    const [latest, ...rest] = versions;
    cards.push(
      `<a class="card" href="tools/${latest.f}">\n` +
      `  <h2>${t.name} <span class="ver">v${latest.v.text}</span></h2>\n` +
      `  <p>${esc(t.text)}</p>\n` +
      `</a>`
    );
    for (const r of rest) older.push(`<li><a href="tools/${r.f}">${t.name} v${r.v.text}</a></li>`);
  }

  // Another setting's page links the character page opened on that setting.
  cards.push(
    `<a class="card" href="${isFront ? "create.html" : `../create.html?setting=${layout.id}`}">\n` +
    `  <h2>Make a character</h2>\n` +
    `  <p>For players: choose skills and gear step by step, or start from a ready-made character. Save it, print it, or send your GM the code.</p>\n` +
    `</a>`
  );
  // Not versioned: the setting's pages with a card (site.yaml; scripts/build-rules.js) and the bestiary page (scripts/build-bestiary.js).
  const card = (href, name, text) => `<a class="card" href="${href}">\n  <h2>${esc(name)}</h2>\n  <p>${esc(text)}</p>\n</a>`;
  for (const p of site.pages) if (p.card) cards.push(card(p.out, p.card.name, p.card.text));
  // One card for each other adventure with a players' handout (adventure-<id>.html, made by build-rules.js).
  for (const p of require("./build-rules").allPages().filter(p => p.adventure)) cards.push(
    `<a class="card" href="${p.out}">\n` +
    `  <h2>Adventure: ${esc(p.h1)}</h2>\n` +
    `  <p>The players' handout and How to Play${p.cover.sub ? ". " + esc(p.cover.sub) : "."}</p>\n` +
    `</a>`
  );
  if (site.bestiary && site.bestiary.card) cards.push(card("bestiary.html", site.bestiary.card.name, site.bestiary.card.text));
  // The other settings: a card to each one's own front page.
  if (isFront) for (const L of layout.all()) if (L.id !== layout.id && L.site()) cards.push(card(L.id + "/index.html", "Setting: " + L.setting.name, L.setting.description));

  const name = isFront ? "RPG-Simple" : "RPG-Simple: " + esc(layout.setting.name);
  return `<!DOCTYPE html>
<!-- Generated by scripts/build-index.js (npm run build:index). Do not edit by hand. -->
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
${require("./favicon").faviconLink()}
<style>
body{ font-family:Arial,sans-serif; max-width:760px; margin:auto; padding:20px; color:#222; }
h1{ margin:8px 0 4px; }
.lead{ color:#555; margin:0 0 20px; }
.card{ display:block; border:1px solid #ddd; border-radius:8px; padding:12px 16px; margin-bottom:12px; background:#f8f8f8; color:inherit; text-decoration:none; }
.card:hover{ border-color:#3b82f6; background:#f1f5ff; }
.card h2{ margin:0 0 6px; font-size:18px; color:#2563eb; }
.card p{ margin:0; font-size:14px; line-height:1.4; }
.ver{ font-size:13px; color:#6b7280; font-weight:normal; }
details{ margin-top:20px; font-size:14px; }
summary{ cursor:pointer; color:#555; }
footer, .note{ margin-top:28px; font-size:12px; color:#888; }
</style>
</head>
<body>
<h1>${name}</h1>
<p class="lead">A skill-based d100 tabletop RPG from RollDamage. ${esc(site.home)}${isFront ? " Each tool is a single page that works offline." : ""}</p>${isFront ? "" : `
<p><a href="${layout.siteHome}index.html">RPG-Simple: the tools and the other settings</a></p>`}

${cards.join("\n\n")}

${!isFront ? "" : `<details>
<summary>Older versions and retired tools</summary>
<ul>
${older.join("\n")}
</ul>
</details>

<p class="note">Old versions are kept unchanged for reference in tools/archive. Use the latest.</p>
`}<footer>${require("./credits").creditsHtml(layout.setting, { sources: false })}</footer>
</body>
</html>
`;
}

/** The .html files under src/tools and src/tools/archive, as paths relative to src/tools. */
function listTools(dir = toolsDir) {
  const html = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith(".html")) : [];
  return [...html(dir), ...html(path.join(dir, ARCHIVE)).map(f => ARCHIVE + "/" + f)];
}

/**
 * Move everything in src/tools except the latest version of each tool into
 * src/tools/archive (old versions, and retired pages like apply-threat-update.html).
 * Files are moved, never changed. Returns the moved names.
 */
function archiveOld(dir = toolsDir) {
  const top = fs.readdirSync(dir).filter(f => f.endsWith(".html"));
  const keep = new Set(TOOLS.map(t => top.map(f => ({ f, v: versionOf(f, t.prefix) })).filter(x => x.v).sort(byVersionDesc)[0])
    .filter(Boolean).map(x => x.f));
  const moved = top.filter(f => !keep.has(f));
  if (moved.length) fs.mkdirSync(path.join(dir, ARCHIVE), { recursive: true });
  for (const f of moved) {
    const to = path.join(dir, ARCHIVE, f);
    if (fs.existsSync(to)) throw new Error(`src/tools/${ARCHIVE}/${f} already exists`);
    fs.renameSync(path.join(dir, f), to);
  }
  return moved;
}

/** The archived or current path of a tool version, if it exists (build scripts refuse to reuse a version). */
function existingVersion(file, dir = toolsDir) {
  return [path.join(dir, file), path.join(dir, ARCHIVE, file)].find(p => fs.existsSync(p)) || null;
}

function build() {
  if (!site) return { out: indexFile, bytes: 0 };   // no site.yaml: no pages
  if (isFront) archiveOld();
  fs.mkdirSync(layout.siteDir, { recursive: true });
  const html = render(listTools());
  fs.writeFileSync(indexFile, html);
  return { out: indexFile, bytes: html.length };
}

module.exports = { VIDEO, render, build, listTools, archiveOld, existingVersion, indexFile, toolsDir };

if (require.main === module) {
  const { out, bytes } = build();
  console.log(`Wrote ${path.relative(root, out)} (${bytes} bytes)`);
}

// Build the site's reading pages from the rules markdown (core, modules, setting: engine/layout.js), one HTML file each (PAGES below):
//   src/rules.html        the rules: core first, then the companions (the creature cards are left out:
//                         they are src/bestiary.html, made by build-bestiary.js)
//   src/lost-hunter.html  the sample adventure, The Lost Hunter: its players' handout
//                         (settings/primitive/adventures/lost_hunter/handout.md), How to Play, then the adventure
//                         (rpg v0.4 training adventure.md)
//   src/how-to-play.html  How to Play on its own (rpg v0.4 how to play.md), shared by every adventure
//   src/adventure-<id>.html  one for each other adventure with a handout.md: the handout, then How to Play
//                         (CR-020 part 4; made from the adventure folders, so a new handout needs no code)
//   npm run build:rules
// The rules markdown stays the source of truth; these pages are generated from it (never edit them by hand).
// A rules file that no page names goes on the rules page. npm run check fails if a page is out of date;
// build:bestiary rebuilds them too. The converter handles the markdown the rules use:
// headings, paragraphs, lists, tables, code blocks, bold, italic, links, backslash escapes and comments.
"use strict";
const fs = require("fs");
const path = require("path");
const { coverCss, coverHtml } = require("./cover");
const { faviconLink } = require("./favicon");
const { loadAdventures } = require("./adventures");
const layout = require("../engine/layout");

const root = path.join(__dirname, "..");
const ORDER = ["core", "how to play", "primitive weapons and kits", "equipment", "primitive equipment", "crafting", "encounters", "wilderness", "adventuring", "npcs", "creatures", "beastiary", "threat level", "alpine world", "training adventure"];
// files: rules file keys, or "handout:<adventure id>" for the setting's adventures/<id>/handout.md;
// null = every rules file no other page names. The adventure pages are added by allPages().
const PLAYERS = ["how to play", "primitive weapons and kits"];   // How to Play, then the setting's gear on one page
const PAGES = [
  { out: "rules.html", files: null, title: "RPG-Simple: the rules", h1: "The rules",
    cover: { kicker: "Rules", title: "The Rules", sub: "The core rules and the companion rules: everything you need to play, in one place.", creatures: ["aurochs", "horse", "ibex", "red_deer"] },
    lead: "The core rules first, then the companion rules, with contents. Generated from the rules markdown, so it always matches it. The creatures are on their own page, the <a href=\"bestiary.html\">bestiary</a>, the players' summary on <a href=\"how-to-play.html\">How to Play</a>, and the sample adventure on <a href=\"lost-hunter.html\">The Lost Hunter</a>. Print it or save it as a PDF from your browser." },
  { out: "how-to-play.html", files: PLAYERS, title: "RPG-Simple: How to Play", h1: "How to Play",
    cover: { kicker: "For players", title: "How to Play", sub: "Rolling, weapons and kits, fights, injury and healing: what a player needs at the table.", creatures: ["ibex", "wolf", "chamois"] },
    lead: "The rules a player needs at the table, shared by every adventure: hand it out with an adventure's players' handout. Generated from the rules markdown. The full rules are on <a href=\"rules.html\">the rules</a> page." },
  { out: "lost-hunter.html", files: ["handout:lost_hunter", ...PLAYERS, "training adventure"], title: "The Lost Hunter, an RPG-Simple adventure for Primitive", h1: "The Lost Hunter",
    cover: { kicker: "Sample adventure", title: "The Lost Hunter", sub: "A first evening for 2 to 4 new players. A young hunter is missing near the river: find him before dark.", creatures: ["chamois", "wolf", "red_deer"] },
    lead: "The sample adventure: a first evening for 2 to 4 new players. The players' handout and How to Play, then the GM quick reference and the full adventure. Generated from the rules markdown and the adventure's handout. The <a href=\"rules.html\">rules</a> and the <a href=\"bestiary.html\">bestiary</a> have their own pages." }
];
const outFile = path.join(root, "src", PAGES[0].out);
const BESTIARY_CARDS = /^# Bestiary\s*\n[\s\S]*?<!-- BESTIARY END -->[^\n]*\n?/m;

const HANDOUT = /^handout:([a-z0-9_]+)$/;
/** A handout as a page part: { key, file, src, path }. data: another data folder with an adventures/ folder (tests). */
function handoutPart(id, data) {
  const p = path.join(data ? path.join(data, "adventures") : layout.adventuresDir, id, "handout.md");
  return { key: "handout " + id, file: "handout.md", src: layout.label(p), path: p };
}
/** The parts of a page: [{ key, file, src, path }], rules files and handouts (a missing handout is left out). */
function pageFiles(page, data) {
  const all = rulesFiles();
  const named = new Set(PAGES.flatMap(p => p.files || []));
  if (!page.files) return all.filter(f => !named.has(f.key));
  return page.files.map(k => {
    const h = HANDOUT.exec(k);
    if (h) { const p = handoutPart(h[1], data); return fs.existsSync(p.path) ? p : null; }
    return all.find(f => f.key === k);
  }).filter(Boolean);
}
/** Creature ids in an adventure's fights that have art, for its cover (at most 4). */
function adventureCreatures(adv, encounters) {
  const ids = new Set(), byId = new Map(encounters.map(e => [e.id, e]));
  const walk = x => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if (k === "creature" && typeof v === "string") ids.add(v); else walk(v); } };
  for (const s of adv.scenes || []) for (const e of s.encounterIds || []) walk(byId.get(e));
  return [...ids].filter(id => fs.existsSync(path.join(layout.artDir, "creatures", id + ".svg"))).slice(0, 4);
}
/** Every page: PAGES, then adventure-<id>.html for each adventure with a handout.md that no page in PAGES names. */
function allPages(data) {
  const named = new Set(PAGES.flatMap(p => p.files || []));
  const { adventures, encounters } = loadAdventures(data);
  const extra = adventures.filter(a => a && a.id && !named.has("handout:" + a.id) && fs.existsSync(handoutPart(a.id, data).path)).map(a => {
    const creatures = adventureCreatures(a, encounters);
    return { out: `adventure-${a.id.replace(/_/g, "-")}.html`, files: ["handout:" + a.id, ...PLAYERS], adventure: a.id,
      title: `${a.title}, an RPG-Simple adventure for Primitive (players' handout)`, h1: a.title,
      cover: { kicker: "Adventure", title: a.title, sub: a.hook || "", creatures: creatures.length ? creatures : ["red_deer"] },
      lead: `The players' handout for ${esc(a.title)}${a.players ? `, for ${esc(String(a.players))} players` : ""}, then How to Play. The GM runs the adventure in the GM tool. Generated from the adventure's handout and the rules markdown. The <a href="rules.html">rules</a> and the <a href="bestiary.html">bestiary</a> have their own pages.` };
  });
  return [...PAGES, ...extra];
}
/** The rules version from the file names ("rpg v0.4 core.md" gives 0.4). */
function version(docs) { for (const d of docs) { const m = d.file.match(/^rpg v([\d.]+) /); if (m) return m[1]; } return "0.4"; }
/** A file's markdown as a page shows it: the generated creature cards become a link to the bestiary page. */
function pageMarkdown(md) {
  return md.replace(BESTIARY_CARDS, "# Bestiary\n\nEvery creature's card, with its art, is on the [bestiary page](bestiary.html), generated from the creature data.\n");
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = s => s.toLowerCase().replace(/\\/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

/** The rules files in reading order: [{ file, key, src, path }] (key: the name without "rpg v0.4 " and ".md"). */
function rulesFiles() {
  const files = layout.rulesFiles().map(f => ({ file: f.file, key: f.file.replace(/^rpg v[\d.]+ /, "").replace(/\.md$/, ""), src: layout.label(f.path), path: f.path }));
  const rank = f => { const i = ORDER.indexOf(f.key); return i < 0 ? ORDER.length : i; };
  return files.sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key));
}

/** Inline markdown: escapes, code, bold, italic, links (http and https, or another page of the site). */
function inline(text) {
  const keep = [];
  const hold = html => "\u0000" + (keep.push(html) - 1) + "\u0000";
  let s = text.replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, (m, ch) => hold(esc(ch)));
  s = s.replace(/`([^`]+)`/g, (m, code) => hold(`<code>${esc(code)}</code>`));
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|[a-z-]+\.html(?:#[a-z0-9-]+)?)\)/g, (m, t, url) => hold(`<a href="${esc(url)}">${esc(t)}</a>`));
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, "$1<i>$2</i>");
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[Number(i)]);
}

const cells = line => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim());
const isTableSep = line => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);

/**
 * One rules file as HTML. ids: a Set of ids already used on the page (headings get unique ids).
 * Returns { html, title, heads: [{ level, text, id }] }.
 */
function renderFile(md, prefix, ids) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [], heads = [];
  let title = "", i = 0, para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  const idFor = text => { let id = prefix + "-" + slug(text), n = 2; while (ids.has(id)) id = `${prefix}-${slug(text)}-${n++}`; ids.add(id); return id; };
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      flush();
      const code = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) code.push(lines[i]);
      out.push(`<pre>${esc(code.join("\n"))}</pre>`);
      i++; continue;
    }
    if (/^\s*<!--/.test(line)) { flush(); while (i < lines.length && !lines[i].includes("-->")) i++; i++; continue; }
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      flush();
      const level = h[1].length, text = h[2], id = idFor(text);
      if (level === 1 && !title) title = text.replace(/\\/g, "");
      heads.push({ level, text: text.replace(/\\/g, ""), id });
      out.push(`<h${Math.min(level + 1, 6)} id="${id}">${inline(text)}</h${Math.min(level + 1, 6)}>`);
      i++; continue;
    }
    if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) { flush(); out.push("<hr>"); i++; continue; }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      flush();
      const head = cells(line), rows = [];
      for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      out.push(`<table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>` +
        rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("") + "</tbody></table>");
      continue;
    }
    const li = line.match(/^\s*([-*]|\d+\.)\s+(.*)$/);
    if (li) {
      flush();
      const ordered = /\d/.test(li[1]), items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s*([-*]|\d+\.)\s+(.*)$/);
        if (m && /\d/.test(m[1]) === ordered) { items.push(m[2]); i++; }
        else if (items.length && /^\s{2,}\S/.test(lines[i])) { items[items.length - 1] += " " + lines[i].trim(); i++; }
        else break;
      }
      const tag = ordered ? "ol" : "ul", start = ordered ? Number(li[1]) : 1;
      out.push(`<${tag}${ordered && start !== 1 ? ` start="${start}"` : ""}>${items.map(t => `<li>${inline(t)}</li>`).join("")}</${tag}>`);
      continue;
    }
    if (!line.trim()) { flush(); i++; continue; }
    para.push(line.trim());
    i++;
  }
  flush();
  return { html: out.join("\n"), title, heads };
}

/** A whole page from [{ key, file, md }]; page: one of PAGES (default the rules page). */
function render(docs, page = PAGES[0]) {
  const ids = new Set(), parts = [];
  for (const d of docs) {
    const r = renderFile(pageMarkdown(d.md), slug(d.key), ids);
    parts.push({ ...d, ...r, id: slug(d.key) });
  }
  // One file: its top headings are the contents. Several: one entry per file.
  const one = parts.length === 1 ? parts[0] : null;
  const tocOne = one ? one.heads.map((h, i, a) => h.level !== 1 ? "" : (() => {
    const subs = []; for (let k = i + 1; k < a.length && a[k].level !== 1; k++) if (a[k].level === 2) subs.push(a[k]);
    return `<li><a href="#${h.id}">${esc(h.text)}</a>${subs.length ? `<details><summary>${subs.length} sections</summary><ul>${subs.map(x => `<li><a href="#${x.id}">${esc(x.text)}</a></li>`).join("")}</ul></details>` : ""}</li>`;
  })()).filter(Boolean).join("\n") : "";
  const toc = one ? tocOne : parts.map(p => {
    const subs = p.heads.filter(x => x.level === 2);
    return `<li><a href="#${p.id}">${esc(p.title || p.key)}</a>${subs.length ? `<details><summary>${subs.length} sections</summary><ul>${subs.map(x => `<li><a href="#${x.id}">${esc(x.text)}</a></li>`).join("")}</ul></details>` : ""}</li>`;
  }).join("\n");
  const body = parts.map(p => `<section class="file" id="${p.id}">\n<p class="src">${esc(p.src)}</p>\n${p.html}\n<p class="top"><a href="#top">Back to the contents</a></p>\n</section>`).join("\n\n");
  return `<!DOCTYPE html>
<!-- Generated by scripts/build-rules.js (npm run build:rules) from ${page.files ? parts.map(p => esc(p.src)).join(", ") : "the rules markdown"}. Do not edit by hand: edit the rules markdown or the handout. -->
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
${faviconLink()}
<style>
body{ font-family:Georgia,serif; max-width:860px; margin:auto; padding:20px; color:#222; line-height:1.45; background:#fdfcf8; }
a{ color:#2563eb; }
h1{ margin:8px 0 4px; }
h2{ margin:40px 0 6px; padding-top:10px; border-top:3px solid #c9bfa8; font-size:28px; }
h3{ margin:28px 0 6px; font-size:21px; border-bottom:1px solid #e2dccd; }
h4{ margin:20px 0 4px; font-size:17px; }
h5, h6{ margin:14px 0 4px; font-size:15px; }
.lead{ color:#555; margin:0 0 16px; }
#toc{ background:#f3efe4; border-radius:8px; padding:10px 16px; }
#toc > ul{ padding-left:18px; } #toc li{ margin:4px 0; }
#toc details{ display:inline; margin-left:8px; font-size:13px; color:#666; } #toc details ul{ columns:2; font-size:13px; }
.src{ font-family:Arial,sans-serif; font-size:12px; color:#888; margin:30px 0 -30px; }
.top{ font-family:Arial,sans-serif; font-size:12px; text-align:right; }
table{ border-collapse:collapse; margin:8px 0; font-size:15px; }
th, td{ border:1px solid #d6cfc0; padding:3px 8px; text-align:left; vertical-align:top; }
th{ background:#f3efe4; }
pre{ background:#f5f2ea; border:1px solid #e2dccd; border-radius:4px; padding:8px 10px; overflow-x:auto; font-size:14px; }
code{ background:#f5f2ea; padding:0 3px; border-radius:3px; }
hr{ border:0; border-top:1px solid #e2dccd; margin:18px 0; }
footer{ margin-top:28px; font-size:12px; color:#888; font-family:Arial,sans-serif; }
${coverCss()}
@media print{ body{ background:none; max-width:none; } #toc details, .top, .nav{ display:none; } h2{ page-break-before:always; } a{ color:inherit; text-decoration:none; } }
</style>
</head>
<body id="top">
${coverHtml({ ...page.cover, kicker: `RPG-Simple · ${page.cover.kicker} · v${version(docs)}` })}
<p class="nav"><a href="index.html">RPG-Simple</a></p>
<h1>${esc(page.h1)}</h1>
<p class="lead">${page.lead}</p>
<nav id="toc"><b>Contents</b>
<ul>
${toc}
</ul>
</nav>

${body}

<footer>Generated from ${page.files ? parts.map(p => esc(p.src)).join(", ") : "the rules markdown"} by scripts/build-rules.js.</footer>
</body>
</html>
`;
}

/** A page's parts with their text (default the rules page). */
function loadDocs(page = PAGES[0]) {
  return pageFiles(page).map(f => ({ ...f, md: fs.readFileSync(f.path, "utf8") }));
}

/** Every page: [{ page, out, html }]. */
function renderAll() {
  return allPages().map(page => ({ page, out: path.join(root, "src", page.out), html: render(loadDocs(page), page) }));
}

/** Adventure pages in src/ that no adventure makes any more (its folder or handout was removed). */
function orphans(all = renderAll()) {
  const made = new Set(all.map(p => p.page.out));
  return fs.readdirSync(path.join(root, "src")).filter(f => /^adventure-.*\.html$/.test(f) && !made.has(f));
}

/** Page files that are missing, out of date or left over (paths relative to src/). */
function stale() {
  const all = renderAll();
  return [...all.filter(p => !fs.existsSync(p.out) || fs.readFileSync(p.out, "utf8") !== p.html).map(p => p.page.out), ...orphans(all)];
}

function build() {
  const all = renderAll();
  for (const f of orphans(all)) fs.unlinkSync(path.join(root, "src", f));
  for (const p of all) fs.writeFileSync(p.out, p.html);
  return all.map(p => ({ out: p.out, bytes: p.html.length }));
}

module.exports = { ORDER, PAGES, PLAYERS, HANDOUT, handoutPart, allPages, adventureCreatures, rulesFiles, pageFiles, pageMarkdown, inline, renderFile, render, renderAll, loadDocs, stale, build, outFile };

if (require.main === module) {
  for (const { out, bytes } of build()) console.log(`Wrote ${path.relative(root, out)} (${Math.round(bytes / 1024)} KB)`);
}

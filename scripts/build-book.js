// The RPG-Simple book from the rules markdown: a paperback PDF, a PDF for e-ink readers and an EPUB
// (the Kindle file), with a title page, contents, an index, running headers and page numbers.
//   npm run build:book                    all three (needs Edge or Chrome, like the videos)
//   npm run build:book -- --only epub     one of paperback, ereader, epub
// Settings (title, credits, page sizes, chapter order, extra index terms) are in settings/<id>/book.yaml (one book for each setting that has it).
// The text comes from the rules markdown (core, modules, setting) through the rules page's converter (build-rules.js) and the creature cards
// from the creature data with their art. Output: book/build/ (not in git).
// Print layout: Paged.js (node_modules/pagedjs) lays the HTML out in pages in Edge, which prints the PDF.
// Page numbers in the contents and the index come from a first layout and are checked in the second.
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const url = require("url");
const yaml = require("js-yaml");
const R = require("./build-rules");
const { loadBestiary } = require("./build-bestiary");
const { logos } = require("./art/make-logos");
const { SITE } = require("./cover");
const layout = require("../engine/layout");
const { creditsHtml } = require("./credits");

const root = path.join(__dirname, "..");
const bookDir = path.join(root, "book");
const outDir = path.join(bookDir, "build");
// The default setting's book is rpg-simple-v0.4-...; another setting's has its id in the name.
const bookName = "rpg-simple" + (layout.id === layout.DEFAULT_SETTING ? "" : "-" + layout.id.replace(/_/g, "-"));
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const slug = s => s.toLowerCase().replace(/\\/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const stripTags = s => unesc(s.replace(/<[^>]+>/g, "")).trim();
const dataUri = svg => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
const BESTIARY_CARDS = /^# Bestiary\s*\n[\s\S]*?<!-- BESTIARY END -->[^\n]*\n?/m;
const CARDS_MARK = "BOOKCREATURECARDS";
const MAX_PAGES = 15; // index: at most this many page references a term (its main ones first, then the most mentions)

/** A chapter's parts: its file as a list (book.yaml gives one key or a list). */
function chapterParts(ch) { return Array.isArray(ch.file) ? ch.file : [ch.file]; }
function loadConfig(file = layout.bookFile) { return yaml.load(fs.readFileSync(file, "utf8")); }

/** A creature's art (three panels), or only its cave-painting panel (L2). */
function art(id, panelOnly) {
  const svg = fs.readFileSync(layout.artFile(id), "utf8");
  if (!panelOnly) return svg;
  const p = svg.replace(/viewBox="0 0 720 202" width="720" height="202"/, 'viewBox="240 0 240 180" width="240" height="180"');
  if (p === svg) throw new Error(`book: unexpected art layout in ${id}.svg`);
  return p;
}

/** Leaves out the top-level (#) sections with these titles. */
function dropSections(md, titles = []) {
  if (!titles.length) return md;
  let skip = false, fence = false;
  return md.replace(/\r\n/g, "\n").split("\n").filter(l => {
    if (/^```/.test(l)) fence = !fence;
    else if (!fence && /^# /.test(l)) skip = titles.includes(l.replace(/^#\s+/, "").trim());
    return !skip;
  }).join("\n");
}

/** The index terms: the names in the game data and the book's own list. */
function indexTerms(cfg, b = loadBestiary()) {
  const read = layout.readYaml;
  const names = [];
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (o.id && typeof o.name === "string") names.push(o.name); Object.values(o).forEach(walk); } };
  for (const f of ["skills/skills.yaml", "traits/traits.yaml", "behaviors/behaviors.yaml"]) walk(read(f));
  for (const f of ["armor", "resources", "toolkits", "utilities", "weapons"]) if (layout.has(`equipment/${f}.yaml`)) walk(read(`equipment/${f}.yaml`));
  names.push(...b.creatures.map(c => c.name), ...(cfg.index || []));
  return [...new Set(names.map(n => n.replace(/\s*\(.*?\)\s*/g, "").trim()).filter(Boolean))];
}

/** A matcher for the terms: longest first, as written, with an optional plural s or es. */
function termMatcher(terms) {
  const set = new Set(terms);
  const alt = [...set].sort((a, b) => b.length - a.length).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const re = new RegExp(`(?<![\\w-])(?:${alt})(?:es|s)?(?![\\w-])`, "g");
  const termOf = m => set.has(m) ? m : set.has(m.replace(/es$/, "")) ? m.replace(/es$/, "") : set.has(m.replace(/s$/, "")) ? m.replace(/s$/, "") : null;
  return { re, termOf, set };
}

/**
 * Marks index places in a chapter's HTML. The first mention of a term in each section (the text under a
 * heading) gets an anchor; a heading named for a term is its main place. Text in headings, code and links
 * is not marked. refs gets { term, id, main, section, sectionTitle, count }; returns the marked HTML.
 */
function markIndex(html, matcher, refs, chapter = "") {
  const parts = html.split(/(<[^>]+>)/);
  const byKey = new Map();
  let section = "", sectionTitle = chapter, skip = 0, head = null, headId = "", headText = "";
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.startsWith("<")) {
      const t = p.match(/^<(\/?)([a-z0-9]+)([^>]*)>/i);
      if (!t) continue;
      const close = t[1] === "/", name = t[2].toLowerCase();
      if (/^h[1-6]$/.test(name)) {
        if (!close) { head = name; headText = ""; headId = (t[3].match(/id="([^"]+)"/) || [])[1] || ""; }
        else if (head) {
          section = headId; sectionTitle = headText.trim(); head = null;
          const term = matcher.termOf(sectionTitle);
          if (term && headId) { const r = { term, id: headId, main: true, section, sectionTitle, chapter, count: 1 }; refs.push(r); byKey.set(term + "|" + section, r); }
        }
      } else if (["pre", "code", "a", "script", "style"].includes(name)) skip += close ? -1 : 1;
      continue;
    }
    if (head) { headText += unesc(p); continue; }
    if (skip || !p) continue;
    parts[i] = p.replace(matcher.re, m => {
      const term = matcher.termOf(m);
      if (!term) return m;
      const key = term + "|" + section, seen = byKey.get(key);
      if (seen) { seen.count++; return m; }
      const r = { term, id: "ix-" + (refs.length + 1), main: false, section, sectionTitle, chapter, count: 1 };
      refs.push(r); byKey.set(key, r);
      return `<span class="ix" id="${r.id}">${m}</span>`;
    });
  }
  return parts.join("");
}

/** A long code block as pieces of at most 16 lines, cut at blank lines where it can, shown as one block. */
function splitPre(body, max = 16) {
  const lines = body.split("\n"), parts = [];
  let cur = [];
  for (let i = 0; i < lines.length; i++) {
    cur.push(lines[i]);
    const blankNext = i + 1 < lines.length && !lines[i + 1].trim();
    if (cur.length >= max || (cur.length >= max * 0.6 && blankNext)) { parts.push(cur); cur = []; }
  }
  if (cur.length) parts.push(cur);
  return `<div class="pre-long">${parts.map(p => `<pre>${p.map((l, k) => (k === 0 && !l.trim() ? " " : l)).join("\n")}</pre>`).join("")}</div>`;
}

/** The creature cards, for the book (art as an image, so its filters keep their own ids). */
function creatureCards(b, img) {
  const row = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  const skills = c => Object.keys(c.skills || {});
  const list = `<table class="tl-list"><thead><tr><th>Creature</th><th>TL</th><th>Origin</th></tr></thead><tbody>${b.creatures.map(c => `<tr><td>${esc(c.name)}</td><td>${c.tl}</td><td>${esc(cap(c.origin))}</td></tr>`).join("")}</tbody></table>`;
  const cards = b.creatures.map(c => {
    const movement = c.waterMovement !== undefined ? `${c.movement} land, ${c.waterMovement} water` : c.movement;
    return `<div class="card">
<h3 id="cr-${esc(c.id)}">${esc(c.name)}</h3>
<p class="card-sub"><b>TL ${c.tl}</b> · ${esc(cap(c.origin))} · ${esc(cap(c.size))} · ${esc(b.behaviors[c.behavior.id])}${(c.traits || []).length ? " · " + c.traits.map(t => esc(b.traits[t])).join(", ") : ""}</p>
${b.art[c.id] ? img(c.id, c.name) : ""}
<div class="card-cols">
<table>${row("Health", c.health)}${row("Armor", c.armor)}${row("Movement", movement)}${row("Damage", c.damage)}${row("Reach", c.reach)}</table>
<table>${skills(c).map(k => row(b.skills[k], c.skills[k])).join("")}</table>
<table>${row("Attack", c.attack)}${Object.entries(c.harvest || {}).map(([k, v]) => row(cap(k), v)).join("")}</table>
</div>
<p class="card-notes">${esc(c.notes)}</p>
</div>`;
  }).join("\n");
  return list + "\n" + cards;
}

/**
 * The book's content, the same for every format: { chapters: [{ n, title, id, html, art, sections }], refs, version }.
 * img(id, alt, kind): the HTML for a creature picture (kind "card" or "opener"); print and EPUB differ.
 */
function bookContent(cfg = loadConfig(), img = (id, alt, kind) => `<img class="art-${kind}" alt="${esc(alt)}" src="${dataUri(art(id, kind === "opener"))}">`) {
  const files = R.rulesFiles();
  const b = loadBestiary();
  const matcher = termMatcher(indexTerms(cfg, b));
  const ids = new Set(), refs = [];
  const chapters = cfg.chapters.map((ch, k) => {
    // file: one rules file key, or a list of parts, each a rules file key or handout:<adventure id>.
    const parts = chapterParts(ch).map(key => {
      const h = R.HANDOUT.exec(key);
      const p = h ? R.handoutPart(h[1]) : files.find(x => x.key === key);
      if (!p || (h && !fs.existsSync(p.path))) throw new Error(`book.yaml: no ${h ? "handout" : "rules file"} "${key}"`);
      return p;
    });
    const f = { file: parts.map(p => p.src).join(", ") };
    let md = dropSections(parts.map(p => fs.readFileSync(p.path, "utf8").replace(/\s*$/, "\n")).join("\n"), ch.drop);
    md = md.replace(BESTIARY_CARDS, `# Bestiary\n\n${cfg.bestiaryLead}\n\n${CARDS_MARK}\n`);
    const n = k + 1, id = `ch${n}`;
    const r = R.renderFile(md, slug(Array.isArray(ch.file) ? ch.title : ch.file), ids);
    let html = r.html;
    // One top heading: it is the chapter title, so it goes and the others move up a level.
    if (r.heads.filter(h => h.level === 1).length === 1) {
      html = html.replace(/<h2 id="[^"]+">[\s\S]*?<\/h2>\n?/, "").replace(/<(\/?)h([3-6])\b/g, (m, s, l) => `<${s}h${l - 1}`);
    }
    html = html.replace(`<p>${CARDS_MARK}</p>`, () => creatureCards(b, (cid, alt) => img(cid, alt, "card")));
    html = html.replace(/<hr>\s*(?=<h[1-6][ >])/g, "").replace(/(?:\s*<hr>)+\s*$/, "");
    // A long code block (a character sheet, a worksheet) is cut into pieces that each stay on one page
    // (Paged.js 0.4.3 loses lines when it splits a <pre> itself); short ones stay together.
    html = html.replace(/<pre>([\s\S]*?)<\/pre>/g, (m, body) => body.split("\n").length > 18 ? splitPre(body) : m);
    // Tables of up to 12 rows stay on one page (no heading row left alone at the foot of a page).
    html = html.replace(/<table>([\s\S]*?)<\/table>/g, (m, body) => (body.match(/<tr>/g) || []).length <= 13 ? `<table class="keep">${body}</table>` : m);
    html = markIndex(html, matcher, refs, ch.title);
    const sections = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map(m => ({ id: m[1], title: stripTags(m[2]) }));
    return { n, id, title: ch.title, art: ch.art, file: f.file, html, sections };
  });
  for (const r of refs) r.chapterId = chapters.find(c => c.title === r.chapter).id;
  const v = (files[0] && files[0].file.match(/^rpg v([\d.]+) /)) || ["", "0.4"];
  return { chapters, refs, version: v[1], img };
}

/** The index: [{ term, refs }] sorted, each term's refs capped at MAX_PAGES (main ones first, then the most mentioned). */
function indexEntries(refs, pageOf = () => 0) {
  const by = new Map();
  for (const r of refs) { if (!by.has(r.term)) by.set(r.term, []); by.get(r.term).push(r); }
  return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0], "en", { sensitivity: "base" })).map(([term, list]) => {
    // One place per page (a main place wins), then the cap.
    const pages = new Map();
    for (const r of list) {
      const p = pageOf(r.id), cur = pages.get(p);
      if (!cur || (r.main && !cur.main) || (r.main === cur.main && r.count > cur.count)) pages.set(p, r);
    }
    let keep = [...pages.values()];
    if (keep.length > MAX_PAGES) keep = keep.sort((a, b) => (b.main - a.main) || (b.count - a.count)).slice(0, MAX_PAGES);
    return { term, refs: keep.sort((a, b) => pageOf(a.id) - pageOf(b.id) || a.id.localeCompare(b.id)) };
  });
}

// ---------------------------------------------------------------- print (Paged.js)

function printCss(fmt, kind, version) {
  const paper = kind === "paperback";
  const box = `font-family:Arial,sans-serif; font-size:6.5pt; letter-spacing:0.6pt; text-transform:uppercase; color:#6b6355;`;
  const num = `font-family:Arial,sans-serif; font-size:7.5pt; color:#3d372e;`;
  return `
@page { size:${fmt.width}in ${fmt.height}in; margin:${fmt.top}in ${fmt.outside}in ${fmt.bottom}in ${paper ? fmt.inside : fmt.outside}in; }
@page :left { margin-left:${fmt.outside}in; margin-right:${paper ? fmt.inside : fmt.outside}in;
  @top-left { content:string(chapter); ${box} }
  @bottom-left { content:counter(page); ${num} }
  @bottom-right { content:"RPG-Simple v${version}"; ${box} } }
@page :right { margin-left:${paper ? fmt.inside : fmt.outside}in; margin-right:${fmt.outside}in;
  @top-right { content:string(section); ${box} }
  @bottom-right { content:counter(page); ${num} }
  @bottom-left { content:"${SITE}"; ${box} text-transform:none; } }
@page front { @top-left { content:none; } @top-right { content:none; } @bottom-left { content:none; } @bottom-right { content:none; } }
@page chapter:first { @top-left { content:none; } @top-right { content:none; } }
@page :blank { @top-left { content:none; } @top-right { content:none; } @bottom-left { content:none; } @bottom-right { content:none; } }
html{ font-family:Georgia,serif; font-size:${fmt.font}pt; line-height:1.36; color:#1d1a16; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
body{ margin:0; }
p{ margin:0 0 0.5em; text-align:justify; hyphens:auto; orphans:2; widows:2; }
li{ text-align:left; } ul, ol{ margin:0 0 0.5em; padding-left:1.3em; } li{ margin:0 0 0.15em; }
a{ color:${paper ? "inherit" : "#24508f"}; text-decoration:none; }
${paper ? `.chapter a[href^="http"]::after{ content:" (" attr(href) ")"; font-size:0.85em; word-break:break-all; }` : ""}
h1, h2, h3, h4, h5, h6{ font-family:Georgia,serif; line-height:1.15; break-after:avoid; text-align:left; }
h2{ font-size:1.55em; margin:1.3em 0 0.35em; padding-bottom:2pt; border-bottom:0.6pt solid #b9ab8f; }
h3{ font-size:1.22em; margin:1.1em 0 0.3em; }
h4{ font-size:1.05em; margin:0.9em 0 0.25em; }
h5, h6{ font-size:1em; font-style:italic; margin:0.8em 0 0.2em; }
table{ width:100%; border-collapse:collapse; margin:0.3em 0 0.7em; font-size:0.8em; line-height:1.25; }
tr{ break-inside:avoid; } table.keep{ break-inside:avoid; } thead{ break-after:avoid; }
th, td{ border:0.5pt solid #cfc6b4; padding:1.5pt 4pt; text-align:left; vertical-align:top; }
thead th{ background:#ece5d6; }
pre{ white-space:pre-wrap; overflow-wrap:anywhere; font-family:Consolas,"Courier New",monospace; font-size:0.74em; line-height:1.3; background:#f4f0e6; border:0.5pt solid #e0d8c6; padding:4pt 6pt; margin:0.3em 0 0.7em; break-inside:avoid; }
.pre-long{ margin:0.3em 0 0.7em; }
.pre-long pre{ margin:0; border-width:0 0.5pt; padding-top:0; padding-bottom:0; }
.pre-long pre:first-child{ border-top-width:0.5pt; padding-top:4pt; }
.pre-long pre:last-child{ border-bottom-width:0.5pt; padding-bottom:4pt; }
.pre-long pre + pre{ margin-top:-0.5pt; }
code{ font-family:Consolas,"Courier New",monospace; font-size:0.9em; }
hr{ border:0; border-top:0.5pt solid #d6cdbb; margin:0.8em 0; }
/* Running headers: Paged.js 0.4.3 keeps one rule per string name, so each name has one selector list. */
.opener h1, .index h1{ string-set:chapter content(text); }
.chapter h2, .run, .ix-cols h4{ string-set:section content(text); }
.front{ page:front; }
.title-page{ height:${(fmt.height - fmt.top - fmt.bottom - 0.05).toFixed(2)}in; display:flex; flex-direction:column; justify-content:space-between; text-align:center; break-after:page; }
.title-page .logo svg{ width:85%; height:auto; }
.title-page h1{ font-size:2.6em; margin:0.2em 0 0.1em; border:0; text-align:center; }
.title-page .sub{ font-size:1.15em; color:#5a5246; text-align:center; margin:0; }
.title-page .ed{ font-family:Arial,sans-serif; font-size:0.8em; letter-spacing:1.5pt; text-transform:uppercase; color:#a3671a; text-align:center; margin-top:0.8em; }
.title-page .author{ font-size:1.1em; text-align:center; margin-top:1em; }
.title-page .frieze{ display:flex; gap:4%; justify-content:center; } .title-page .frieze img{ width:30%; }
.title-page .foot svg{ width:45%; height:auto; } .title-page .site{ font-family:Arial,sans-serif; font-size:0.75em; color:#6b6355; text-align:center; margin:0; }
.copyright{ ${paper ? "break-before:left;" : "break-before:page;"} height:${(fmt.height - fmt.top - fmt.bottom - 0.05).toFixed(2)}in; display:flex; flex-direction:column; justify-content:flex-end; font-size:0.82em; }
.copyright p{ text-align:left; margin:0 0 0.6em; } .copyright .source{ margin:0 0 0.2em; }
.toc{ break-before:${paper ? "right" : "page"}; }
.toc h1, .index h1{ font-size:1.9em; margin:0 0 0.6em; }
.toc ol{ list-style:none; padding:0; margin:0; }
.toc li{ display:flex; align-items:baseline; margin:0; }
.toc li.c{ font-weight:bold; margin-top:0.55em; } .toc li.s{ padding-left:1.2em; font-size:0.92em; }
.toc .t{ max-width:85%; } .toc .d{ flex:1; border-bottom:0.8pt dotted #a89f8e; margin:0 3pt; min-width:1em; transform:translateY(-2.5pt); }
.toc .p{ font-variant-numeric:tabular-nums; min-width:1.6em; text-align:right; }
.chapter{ page:chapter; break-before:${paper ? "right" : "page"}; }
.opener{ margin:0.25in 0 0.25in; }
.opener .num{ font-family:Arial,sans-serif; font-size:0.8em; letter-spacing:2pt; text-transform:uppercase; color:#a3671a; margin:0; text-align:left; }
.opener h1{ font-size:2.4em; margin:0.1em 0 0.3em; }
.run{ display:block; height:0; overflow:hidden; font-size:1pt; color:transparent; }
.opener img{ width:55%; display:block; border-radius:3pt; }
.card{ break-inside:avoid; border:0.6pt solid #c9bfa8; border-radius:3pt; padding:5pt 7pt; margin:0 0 7pt; background:#faf7f0; }
.card h3{ margin:0; }
.card-sub{ font-size:0.85em; color:#4a443a; margin:1pt 0 4pt; text-align:left; }
.art-card{ width:100%; margin:0 0 3pt; display:block; }
.card-cols{ display:flex; gap:8pt; align-items:flex-start; }
.card-cols table{ width:auto; flex:1 1 auto; margin:0; font-size:0.78em; }
.card-cols th, .card-cols td{ border:0; padding:0.5pt 3pt 0.5pt 0; } .card-cols th{ font-weight:normal; color:#5a5246; } .card-cols td{ font-weight:bold; }
.card-notes{ font-size:0.85em; margin:4pt 0 0; }
table.tl-list{ width:60%; }
.index{ break-before:${paper ? "right" : "page"}; page:chapter; }
.ix-cols{ columns:2; column-gap:12pt; font-size:0.8em; line-height:1.3; }
.ix-cols h4{ font-size:1.15em; margin:0.6em 0 0.15em; break-after:avoid; }
.ix-cols p{ margin:0 0 0.12em; padding-left:1em; text-indent:-1em; text-align:left; hyphens:manual; }
.ix-cols .main{ font-weight:bold; }
`;
}

/** The whole print book. pages: { id: page } from an earlier layout, or null (placeholders). */
function printHtml(cfg, content, fmt, kind, pages) {
  const pg = id => (pages ? pages[id] || "?" : "000");
  const lg = logos();
  const svgFit = s => s.replace(/ width="\d+" height="\d+"/, "");
  const credits = [cfg.author && `<p class="author">${esc(cfg.author)}</p>`].filter(Boolean).join("");
  const front = `<section class="front">
<div class="title-page">
  <div class="logo">${svgFit(lg["rpg-simple.svg"])}</div>
  <div><h1>${esc(cfg.title)}</h1><p class="sub">${esc(cfg.subtitle || "")}</p><p class="ed">Version ${esc(content.version)} · Playtest edition</p>${credits}</div>
  <div class="frieze">${cfg.frieze.map(a => `<img alt="" src="${dataUri(art(a, true))}">`).join("")}</div>
  <div class="foot">${svgFit(lg["rolldamage.svg"])}<p class="site">${SITE}</p></div>
</div>
<div class="copyright">
  <p><b>${esc(cfg.title)}</b>${cfg.subtitle ? ": " + esc(cfg.subtitle) : ""}. Version ${esc(content.version)}, playtest edition.</p>
  ${cfg.copyright ? `<p>${esc(cfg.copyright)}</p>` : ""}
  ${cfg[kind === "paperback" ? "isbnPaperback" : "isbnEbook"] ? `<p>ISBN ${esc(cfg[kind === "paperback" ? "isbnPaperback" : "isbnEbook"])}</p>` : ""}
  ${creditsHtml(layout.setting)}
  <p>The free tools (the GM tool, the combat simulator, the players' map and the bestiary) and the newest rules are at ${SITE}.</p>
  <p>Made from the rules text and the game data on ${new Date().toISOString().slice(0, 10)}.</p>
</div>
</section>`;
  const toc = `<section class="toc front"><h1>Contents</h1><ol>
${content.chapters.map(c => `<li class="c"><a class="t" href="#${c.id}">${c.n}. ${esc(c.title)}</a><span class="d"></span><span class="p">${pg(c.id)}</span></li>
${c.sections.map(s => `<li class="s"><a class="t" href="#${s.id}">${esc(s.title)}</a><span class="d"></span><span class="p">${pg(s.id)}</span></li>`).join("\n")}`).join("\n")}
<li class="c"><a class="t" href="#index">Index</a><span class="d"></span><span class="p">${pg("index")}</span></li>
</ol></section>`;
  const chapters = content.chapters.map(c => `<section class="chapter">
<div class="opener"><p class="num">Chapter ${c.n}</p><h1 id="${c.id}">${esc(c.title)}</h1><span class="run">${esc(c.title)}</span>${c.art ? content.img(c.art, "", "opener") : ""}</div>
${c.html}
</section>`).join("\n");
  const entries = indexEntries(content.refs, id => (pages ? pages[id] || 0 : 0));
  let letter = "";
  const ix = entries.map(e => {
    const L = e.term[0].toUpperCase(), headL = L !== letter ? `<h4>${(letter = L)}</h4>` : "";
    return `${headL}<p>${esc(e.term)} ${e.refs.map(r => `<a href="#${r.id}"${r.main ? ' class="main"' : ""}>${pg(r.id)}</a>`).join(", ")}</p>`;
  }).join("\n");
  return `<!DOCTYPE html>
<html lang="${esc(cfg.language || "en")}">
<head>
<meta charset="UTF-8">
<title>${esc(cfg.title)}</title>
<style>${printCss(fmtFix(fmt), kind, content.version)}</style>
<script>window.PagedConfig = { auto: true, after: function (flow) { window.__paged = flow.total || document.querySelectorAll(".pagedjs_page").length; } };</script>
<script src="paged.polyfill.js"></script>
</head>
<body>
${front}
${toc}
${chapters}
<section class="index"><h1 id="index">Index</h1>
<div class="ix-cols">
${ix}
</div></section>
</body>
</html>
`;
}
const fmtFix = f => ({ font: 9.5, top: 0.75, bottom: 0.7, inside: 0.75, outside: 0.5, ...f });

/** The places whose page numbers the book prints: contents and index targets. */
function pageTargets(content) {
  return ["index", ...content.chapters.flatMap(c => [c.id, ...c.sections.map(s => s.id)]), ...content.refs.map(r => r.id)];
}

async function printPdfs(cfg, kinds, edge) {
  const content = bookContent(cfg);
  const targets = pageTargets(content);
  fs.copyFileSync(path.join(root, "node_modules/pagedjs/dist/paged.polyfill.js"), path.join(outDir, "paged.polyfill.js"));
  const results = [];
  for (const kind of kinds) {
    const fmt = cfg.formats[kind];
    let pages = null, total = 0;
    for (let pass = 1; pass <= 3; pass++) {
      const file = path.join(outDir, `${kind}.html`);
      fs.writeFileSync(file, printHtml(cfg, content, fmt, kind, pages));
      const t0 = Date.now();
      await edge.open(url.pathToFileURL(file).href, "document.readyState === 'complete'");
      for (let i = 0; i < 1800 && !(await edge.ev("window.__paged || 0")); i++) await sleep(200);
      total = await edge.ev("window.__paged || 0");
      if (!total) throw new Error(`${kind}: Paged.js did not finish`);
      const got = await edge.ev(`(() => { const out = {}; document.querySelectorAll(".pagedjs_page").forEach(pg => { const n = Number(pg.dataset.pageNumber); pg.querySelectorAll("[id]").forEach(el => { if (!(el.id in out)) out[el.id] = n; }); }); return out; })()`);
      const missing = targets.filter(id => !got[id]);
      if (missing.length) throw new Error(`${kind}: not laid out: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? " ..." : ""}`);
      const moved = pages ? targets.filter(id => pages[id] !== got[id]) : targets;
      console.log(`  ${kind} pass ${pass}: ${total} pages in ${Math.round((Date.now() - t0) / 1000)} s${pages ? `, ${moved.length} page numbers moved` : ""}`);
      if (pages && !moved.length) break;
      if (pass === 3) throw new Error(`${kind}: page numbers still move after 3 layouts`);
      pages = got;
    }
    // Tables, code and pictures that run past the text area (the right edge of their page's content box).
    const overflow = await edge.ev(`[...document.querySelectorAll(".pagedjs_page_content")].filter(c => { const r = c.getBoundingClientRect().right + 1; return [...c.querySelectorAll("table, pre, img, .card")].some(e => e.getBoundingClientRect().right > r); }).length`);
    let pdf;
    try { pdf = await edge.cdp.send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, generateTaggedPDF: true, generateDocumentOutline: true }); }
    catch (e) { pdf = await edge.cdp.send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }); }
    const name = `${bookName}-v${content.version}-${kind}${kind === "paperback" ? `-${fmt.width}x${fmt.height}` : ""}.pdf`;
    fs.writeFileSync(path.join(outDir, name), Buffer.from(pdf.data, "base64"));
    results.push({ kind, name, pages: total, overflow });
  }
  return results;
}

// ---------------------------------------------------------------- EPUB

/** HTML from the converter as XHTML (void elements closed). */
const xhtml = html => html.replace(/<(hr|br|img|meta|link)\b([^>]*?)\s*\/?>/g, "<$1$2/>");

/** A ZIP file from [{ name, data, store }] (store: no compression; EPUB's mimetype must be first and stored). */
function zip(entries) {
  const local = [], central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8"), data = Buffer.isBuffer(e.data) ? e.data : Buffer.from(e.data, "utf8");
    const body = e.store ? data : zlib.deflateRawSync(data, { level: 9 });
    const crc = zlib.crc32(data), method = e.store ? 0 : 8;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(method, 8);
    h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(method, 10);
    c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    local.push(h, name, body); central.push(c, name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

/** The files in a ZIP: { name: Buffer } (for the tests and the check after a build). */
function unzip(buf) {
  const out = {}, order = [];
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < buf.readUInt16LE(e + 10); i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const body = buf.subarray(start, start + size);
    out[name] = method === 0 ? Buffer.from(body) : zlib.inflateRawSync(body);
    order.push({ name, method });
    p += 46 + nl + xl + cl;
  }
  return { files: out, order };
}

const EPUB_CSS = `body{ font-family:Georgia,serif; line-height:1.4; margin:0 0.3em; }
h1{ font-size:1.8em; margin:0.4em 0 0.4em; } h2{ font-size:1.4em; margin:1.2em 0 0.3em; border-bottom:1px solid #b9ab8f; }
h3{ font-size:1.15em; margin:1em 0 0.3em; } h4{ font-size:1.05em; } h5, h6{ font-size:1em; font-style:italic; }
p{ margin:0 0 0.5em; } table{ border-collapse:collapse; margin:0.4em 0 0.8em; font-size:0.85em; }
th, td{ border:1px solid #cfc6b4; padding:2px 5px; text-align:left; vertical-align:top; } thead th{ background:#ece5d6; }
pre{ white-space:pre-wrap; overflow-wrap:anywhere; font-family:monospace; font-size:0.8em; background:#f4f0e6; padding:4px 6px; }
.pre-long pre{ margin:0; }
code{ font-family:monospace; } hr{ border:0; border-top:1px solid #d6cdbb; }
.num{ font-family:sans-serif; font-size:0.8em; letter-spacing:0.15em; text-transform:uppercase; color:#a3671a; margin:1em 0 0; }
img.art-opener{ width:60%; } img.art-card{ width:100%; }
.card{ border:1px solid #c9bfa8; padding:0.4em 0.6em; margin:0 0 0.8em; page-break-inside:avoid; }
.card h3{ margin:0; } .card-sub{ font-size:0.85em; margin:0.1em 0 0.3em; }
.card-cols table{ font-size:0.8em; margin:0 0 0.3em; } .card-cols th, .card-cols td{ border:0; padding:0 0.6em 0 0; } .card-cols td{ font-weight:bold; }
.title{ text-align:center; } .title h1{ font-size:2.2em; } .title img{ width:80%; } .sub{ text-align:center; font-size:1.1em; }
.ix p{ margin:0 0 0.3em; } .ix .main{ font-weight:bold; }
nav ol{ list-style:none; padding-left:1em; }
`;

async function buildEpub(cfg, edge) {
  const imgs = new Map(); // file name -> { id, panel }
  const content = bookContent(cfg, (id, alt, kind) => {
    const name = `${id}${kind === "opener" ? "-panel" : ""}.png`;
    imgs.set(name, { id, panel: kind === "opener" });
    return `<img class="art-${kind}" alt="${esc(alt)}" src="images/${name}"/>`;
  });
  // The chapter openers and the title page use the cave-painting panel.
  for (const id of [cfg.frieze[0], ...content.chapters.map(c => c.art).filter(Boolean)]) imgs.set(`${id}-panel.png`, { id, panel: true });
  const V = content.version;
  const files = [];
  // Pictures: the art drawn to PNG (e-ink readers and Kindle handle PNG better than SVG with filters).
  await edge.cdp.send("Emulation.setDeviceMetricsOverride", { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false });
  await edge.open("about:blank", "true");
  await edge.cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 255, g: 255, b: 255, a: 1 } });
  for (const [name, { id, panel }] of imgs) {
    const w = panel ? 720 : 1440, h = panel ? 540 : 404;
    await edge.ev(`(async () => { document.documentElement.style.background = "#fff"; document.body.style.margin = 0; document.body.innerHTML = '<img id="a" width="${w}" height="${h}" src="${dataUri(art(id, panel))}">'; await document.getElementById("a").decode(); return true; })()`);
    const shot = await edge.cdp.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
    files.push({ name: `OEBPS/images/${name}`, data: Buffer.from(shot.data, "base64") });
  }
  // Cover: the site's cover sheet design at 1600 x 2560.
  const lg = logos();
  const { coverCss, coverHtml } = require("./cover");
  await edge.cdp.send("Emulation.setDeviceMetricsOverride", { width: 640, height: 1024, deviceScaleFactor: 2.5, mobile: false });
  const coverPage = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{margin:0;}${coverCss()} .cover{ min-height:100vh; height:100vh; margin:0; width:100vw; } .cover .cv-frieze{ flex-wrap:nowrap; } .cover .cv-frieze img{ flex:1 1 0; min-width:0; } .cover .cv-title{ font-size:64px; }</style></head><body>${coverHtml({ kicker: `Version ${V} · Playtest edition`, title: cfg.title, sub: cfg.subtitle, creatures: cfg.frieze })}</body></html>`;
  fs.writeFileSync(path.join(outDir, "cover.html"), coverPage);
  await edge.open(url.pathToFileURL(path.join(outDir, "cover.html")).href, "document.readyState === 'complete'");
  await sleep(400);
  const cover = Buffer.from((await edge.cdp.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 640, height: 1024, scale: 1 } })).data, "base64");
  files.push({ name: "OEBPS/images/cover.png", data: cover });
  fs.writeFileSync(path.join(outDir, `${bookName}-v${V}-cover.png`), cover);

  const page = (title, body, cls = "") => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${esc(cfg.language || "en")}" lang="${esc(cfg.language || "en")}">
<head><meta charset="UTF-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body${cls ? ` class="${cls}"` : ""}>
${body}
</body>
</html>
`;
  const file = c => `${c.id}.xhtml`;
  const fileOf = new Map(content.refs.map(r => [r.id, file(content.chapters.find(c => c.id === r.chapterId))]));
  const xhtmlFiles = [];
  xhtmlFiles.push({ id: "cover", name: "cover.xhtml", body: page("Cover", `<div style="text-align:center"><img src="images/cover.png" alt="${esc(cfg.title)}" style="max-width:100%;height:auto"/></div>`) });
  xhtmlFiles.push({ id: "titlepage", name: "title.xhtml", body: page(cfg.title, `<div class="title"><img src="images/${cfg.frieze[0]}-panel.png" alt=""/><h1>${esc(cfg.title)}</h1><p class="sub">${esc(cfg.subtitle || "")}</p><p class="sub">Version ${esc(V)} · Playtest edition</p>${cfg.author ? `<p class="sub">${esc(cfg.author)}</p>` : ""}</div>
<p>${cfg.copyright ? esc(cfg.copyright) + " " : ""}${cfg.isbnEbook ? "ISBN " + esc(cfg.isbnEbook) + ". " : ""}The free tools and the newest rules are at ${SITE}.</p>
${creditsHtml(layout.setting)}`) });
  for (const c of content.chapters) {
    xhtmlFiles.push({ id: c.id, name: file(c), body: page(c.title, xhtml(`<section epub:type="chapter"><p class="num">Chapter ${c.n}</p><h1 id="${c.id}">${esc(c.title)}</h1>${c.art ? content.img(c.art, "", "opener") : ""}\n${c.html}</section>`)) });
  }
  const refOrder = new Map(content.refs.map((r, i) => [r.id, i]));
  const entries = indexEntries(content.refs, id => refOrder.get(id));
  let letter = "";
  const ixBody = entries.map(e => {
    const L = e.term[0].toUpperCase(), h = L !== letter ? `<h2>${(letter = L)}</h2>` : "";
    return `${h}<p><b>${esc(e.term)}</b>: ${e.refs.map(r => `<a href="${fileOf.get(r.id)}#${r.id}"${r.main ? ' class="main"' : ""}>${esc(r.chapter === r.sectionTitle ? r.chapter : `${r.chapter}, ${r.sectionTitle}`)}</a>`).join("; ")}</p>`;
  }).join("\n");
  xhtmlFiles.push({ id: "index", name: "index.xhtml", body: page("Index", `<section epub:type="index" class="ix"><h1 id="index">Index</h1>\n${ixBody}</section>`) });
  // Navigation: EPUB 3 nav and the older NCX (some Kindle tools still read it).
  const navList = content.chapters.map(c => `<li><a href="${file(c)}#${c.id}">${c.n}. ${esc(c.title)}</a>${c.sections.length ? `<ol>${c.sections.map(s => `<li><a href="${file(c)}#${s.id}">${esc(s.title)}</a></li>`).join("")}</ol>` : ""}</li>`).join("\n");
  const nav = page("Contents", `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>
${navList}
<li><a href="index.xhtml#index">Index</a></li>
</ol></nav>
<nav epub:type="landmarks" hidden=""><ol><li><a epub:type="cover" href="cover.xhtml">Cover</a></li><li><a epub:type="toc" href="nav.xhtml">Contents</a></li><li><a epub:type="bodymatter" href="${file(content.chapters[0])}">${esc(content.chapters[0].title)}</a></li><li><a epub:type="index" href="index.xhtml">Index</a></li></ol></nav>`);
  let order = 0;
  const navPoint = (label, src, kids = "") => `<navPoint id="np${++order}" playOrder="${order}"><navLabel><text>${esc(label)}</text></navLabel><content src="${src}"/>${kids}</navPoint>`;
  const uuid = (() => { const h = crypto.createHash("sha1").update(cfg.title + " " + V).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; })();
  const ident = cfg.isbnEbook ? `urn:isbn:${cfg.isbnEbook.replace(/[^0-9X]/gi, "")}` : `urn:uuid:${uuid}`;
  const ncx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${ident}"/><meta name="dtb:depth" content="2"/></head>
<docTitle><text>${esc(cfg.title)}</text></docTitle><navMap>
${content.chapters.map(c => navPoint(`${c.n}. ${c.title}`, `${file(c)}#${c.id}`, c.sections.map(s => navPoint(s.title, `${file(c)}#${s.id}`)).join(""))).join("\n")}
${navPoint("Index", "index.xhtml#index")}
</navMap></ncx>
`;
  const imageFiles = files.filter(f => f.name.startsWith("OEBPS/images/"));
  for (const [name, { id, panel }] of imgs) if (!imageFiles.some(f => f.name.endsWith("/" + name))) throw new Error(`EPUB picture missing: ${name} (${id}, ${panel})`);
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${esc(cfg.language || "en")}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${ident}</dc:identifier>
<dc:title>${esc(cfg.title)}${cfg.subtitle ? ": " + esc(cfg.subtitle) : ""}</dc:title>
<dc:language>${esc(cfg.language || "en")}</dc:language>
${cfg.author ? `<dc:creator>${esc(cfg.author)}</dc:creator>` : ""}
${cfg.copyright ? `<dc:rights>${esc(cfg.copyright)}</dc:rights>` : ""}
<meta property="dcterms:modified">${modified}</meta>
<meta name="cover" content="cover-image"/>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="style.css" media-type="text/css"/>
${imageFiles.map(f => { const n = f.name.slice("OEBPS/".length); return n === "images/cover.png" ? `<item id="cover-image" href="${n}" media-type="image/png" properties="cover-image"/>` : `<item id="img-${slug(path.basename(n, ".png"))}" href="${n}" media-type="image/png"/>`; }).join("\n")}
${xhtmlFiles.map(x => `<item id="${x.id}" href="${x.name}" media-type="application/xhtml+xml"/>`).join("\n")}
</manifest>
<spine toc="ncx">
<itemref idref="cover" linear="yes"/>
<itemref idref="titlepage"/>
<itemref idref="nav"/>
${xhtmlFiles.slice(2).map(x => `<itemref idref="${x.id}"/>`).join("\n")}
</spine>
<guide><reference type="cover" title="Cover" href="cover.xhtml"/><reference type="toc" title="Contents" href="nav.xhtml"/><reference type="text" title="${esc(content.chapters[0].title)}" href="${file(content.chapters[0])}"/><reference type="index" title="Index" href="index.xhtml"/></guide>
</package>
`;
  const all = [
    { name: "mimetype", data: "application/epub+zip", store: true },
    { name: "META-INF/container.xml", data: `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n` },
    { name: "OEBPS/content.opf", data: opf },
    { name: "OEBPS/nav.xhtml", data: nav },
    { name: "OEBPS/toc.ncx", data: ncx },
    { name: "OEBPS/style.css", data: EPUB_CSS },
    ...xhtmlFiles.map(x => ({ name: `OEBPS/${x.name}`, data: x.body })),
    ...imageFiles
  ];
  // Every XML file must parse as XML (readers refuse a broken file): checked with the browser's parser.
  const xml = all.filter(f => /\.(xhtml|opf|ncx|xml)$/.test(f.name));
  const bad = await edge.ev(`(() => { const files = ${JSON.stringify(xml.map(f => [f.name, String(f.data)]))}; const p = new DOMParser(); return files.map(([n, t]) => { const d = p.parseFromString(t, n.endsWith(".xhtml") ? "application/xhtml+xml" : "application/xml"); const e = d.querySelector("parsererror"); return e ? n + ": " + e.textContent.slice(0, 200) : null; }).filter(Boolean); })()`);
  if (bad.length) throw new Error("EPUB XML errors:\n" + bad.join("\n"));
  // Every link inside the book must land on an id that exists.
  const ids = new Map(xhtmlFiles.map(x => [x.name, new Set([...x.body.matchAll(/ id="([^"]+)"/g)].map(m => m[1]))]));
  ids.set("nav.xhtml", new Set(["toc"]));
  const broken = [];
  for (const f of [...xhtmlFiles.map(x => ({ name: x.name, body: x.body })), { name: "nav.xhtml", body: nav }]) {
    for (const m of f.body.matchAll(/href="([a-z0-9-]+\.xhtml)(?:#([^"]+))?"/g)) if (!ids.has(m[1]) || (m[2] && !ids.get(m[1]).has(m[2]))) broken.push(`${f.name} -> ${m[1]}#${m[2] || ""}`);
  }
  if (broken.length) throw new Error("EPUB broken links:\n" + broken.slice(0, 10).join("\n"));
  const name = `${bookName}-v${V}.epub`;
  fs.writeFileSync(path.join(outDir, name), zip(all));
  return { kind: "epub", name, files: all.length, pictures: imageFiles.length, terms: entries.length };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
  const kinds = only ? [only] : ["paperback", "ereader", "epub"];
  if (kinds.some(k => !["paperback", "ereader", "epub"].includes(k))) throw new Error("--only takes paperback, ereader or epub");
  if (!fs.existsSync(layout.bookFile)) return console.log(`No book for ${layout.setting.name} (settings/${layout.id}/book.yaml).`);
  const cfg = loadConfig();
  const unlisted = R.rulesFiles().filter(f => !cfg.chapters.some(c => chapterParts(c).includes(f.key)));
  if (unlisted.length) console.log(`Note: not in the book (add to settings/${layout.id}/book.yaml to include): ${unlisted.map(f => f.file).join(", ")}`);
  fs.mkdirSync(outDir, { recursive: true });
  const { session } = require("../video/tutorial/shots");
  const results = [];
  await session({ out: path.join(outDir, ".edge"), scale: 1 }, async edge => {
    const print = kinds.filter(k => k !== "epub");
    if (print.length) results.push(...await printPdfs(cfg, print, edge));
    if (kinds.includes("epub")) results.push(await buildEpub(cfg, edge));
  });
  fs.rmSync(path.join(outDir, ".edge"), { recursive: true, force: true });
  for (const r of results) {
    const size = (fs.statSync(path.join(outDir, r.name)).size / 1048576).toFixed(1);
    console.log(`Wrote book/build/${r.name} (${size} MB${r.pages ? `, ${r.pages} pages` : ""}${r.overflow ? `, ${r.overflow} pages with something too wide` : ""}${r.terms ? `, ${r.files} files, ${r.pictures} pictures, ${r.terms} index terms` : ""})`);
  }
}

module.exports = { splitPre, chapterParts, loadConfig, bookContent, indexTerms, termMatcher, markIndex, indexEntries, dropSections, printHtml, pageTargets, xhtml, zip, unzip, creatureCards };

if (require.main === module) main().catch(e => { console.error(e.message || e); process.exit(1); });

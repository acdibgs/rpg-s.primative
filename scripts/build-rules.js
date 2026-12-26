// Build src/rules.html: every rules file in rules/ on one page, for reading and printing.
//   npm run build:rules
// The rules markdown stays the source of truth; this page is generated from it (never edit it by hand).
// Order: the core rules first, then the companions as the core rules list them, then any other
// rules file by name. npm run check fails if the page is out of date; build:bestiary rebuilds it too,
// since the bestiary cards live in the rules. The converter handles the markdown the rules use:
// headings, paragraphs, lists, tables, code blocks, bold, italic, links, backslash escapes and comments.
"use strict";
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const rulesDir = path.join(root, "rules");
const outFile = path.join(root, "src/rules.html");
const ORDER = ["core", "equipment", "crafting", "encounters", "adventuring", "npcs", "beastiary", "threat level", "alpine world", "training adventure"];

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = s => s.toLowerCase().replace(/\\/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

/** The rules files in reading order: [{ file, key }] (key: the name without "rpg v0.4 " and ".md"). */
function rulesFiles(dir = rulesDir) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".md")).map(file => ({ file, key: file.replace(/^rpg v[\d.]+ /, "").replace(/\.md$/, "") }));
  const rank = f => { const i = ORDER.indexOf(f.key); return i < 0 ? ORDER.length : i; };
  return files.sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key));
}

/** Inline markdown: escapes, code, bold, italic, links (http and https only). */
function inline(text) {
  const keep = [];
  const hold = html => "\u0000" + (keep.push(html) - 1) + "\u0000";
  let s = text.replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, (m, ch) => hold(esc(ch)));
  s = s.replace(/`([^`]+)`/g, (m, code) => hold(`<code>${esc(code)}</code>`));
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, t, url) => hold(`<a href="${esc(url)}">${esc(t)}</a>`));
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

/** The whole page from [{ key, file, md }]. */
function render(docs) {
  const ids = new Set(), parts = [];
  for (const d of docs) {
    const r = renderFile(d.md, slug(d.key), ids);
    parts.push({ ...d, ...r, id: slug(d.key) });
  }
  const toc = parts.map(p => {
    const subs = p.heads.filter(x => x.level === 2);
    return `<li><a href="#${p.id}">${esc(p.title || p.key)}</a>${subs.length ? `<details><summary>${subs.length} sections</summary><ul>${subs.map(x => `<li><a href="#${x.id}">${esc(x.text)}</a></li>`).join("")}</ul></details>` : ""}</li>`;
  }).join("\n");
  const body = parts.map(p => `<section class="file" id="${p.id}">\n<p class="src">rules/${esc(p.file)}</p>\n${p.html}\n<p class="top"><a href="#top">Back to the contents</a></p>\n</section>`).join("\n\n");
  return `<!DOCTYPE html>
<!-- Generated by scripts/build-rules.js (npm run build:rules) from rules/*.md. Do not edit by hand: edit the rules markdown. -->
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Primitive RPG: the rules</title>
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
@media print{ body{ background:none; max-width:none; } #toc details, .top, .nav{ display:none; } h2{ page-break-before:always; } a{ color:inherit; text-decoration:none; } }
</style>
</head>
<body id="top">
<p class="nav"><a href="index.html">Primitive RPG</a></p>
<h1>The rules</h1>
<p class="lead">Every rules file on one page, the core rules first. Generated from the rules markdown, so it always matches it. Print it or save it as a PDF from your browser.</p>
<nav id="toc"><b>Contents</b>
<ul>
${toc}
</ul>
</nav>

${body}

<footer>Generated from rules/*.md by scripts/build-rules.js.</footer>
</body>
</html>
`;
}

/** The rules files with their text. */
function loadDocs(dir = rulesDir) {
  return rulesFiles(dir).map(f => ({ ...f, md: fs.readFileSync(path.join(dir, f.file), "utf8") }));
}

function build() {
  const html = render(loadDocs());
  fs.writeFileSync(outFile, html);
  return { out: outFile, bytes: html.length };
}

module.exports = { ORDER, rulesFiles, inline, renderFile, render, loadDocs, build, outFile };

if (require.main === module) {
  const { out, bytes } = build();
  console.log(`Wrote ${path.relative(root, out)} (${Math.round(bytes / 1024)} KB)`);
}

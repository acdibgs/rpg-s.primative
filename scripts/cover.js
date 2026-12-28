// The cover sheet at the top of the site's reading pages (src/rules.html, src/lost-hunter.html, src/bestiary.html):
// the RPG-Simple logo, the page's title, a frieze of cave paintings from the setting's bestiary art, and the rolldamage
// logo with the site address. Everything is inlined (logos, art, background), so a saved or printed page keeps it.
// On screen it is a dark banner; in print it fills the first page on its own.
//   coverCss()                                 CSS for the page's <style>
//   coverHtml({ kicker, title, sub, creatures })  the cover; creatures: ids in the setting's art/creatures (cave-painting panel)
"use strict";
const fs = require("fs");
const path = require("path");
const { logos } = require("./art/make-logos");
const layout = require("../engine/layout");

const SITE = "rpgprimitive.rolldamage.com";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataUri = (svg) => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");

/** A logo's SVG without its fixed size, so CSS sizes it. */
const logo = name => logos()[name].replace(/ width="\d+" height="\d+"/, "").replace(/^<svg /, `<svg role="img" aria-label="${name.startsWith("rolldamage") ? "RollDamage" : "RPG-Simple"}" `);

/** The cave-painting panel (L2) of a creature's art, as an image. */
function painting(id) {
  const file = layout.artFile(id);
  if (!fs.existsSync(file)) throw new Error(`cover: no art for ${id}`);
  const svg = fs.readFileSync(file, "utf8").replace(/viewBox="0 0 720 202" width="720" height="202"/, 'viewBox="240 0 240 180" width="240" height="180"');
  if (!svg.includes('viewBox="240 0 240 180"')) throw new Error(`cover: unexpected art layout in ${id}.svg`);
  return `<img src="${dataUri(svg)}" alt="">`;
}

function coverCss() {
  const name = (layout.site() || {}).background;   // a file in the setting's art/backgrounds; without one the cover is plain dark
  const wall = name ? `, url("${dataUri(fs.readFileSync(path.join(layout.artDir, "backgrounds", name + ".svg"), "utf8"))}") center/cover` : "";
  return `
html{ overflow-x:hidden; }
.cover{ position:relative; box-sizing:border-box; width:100vw; margin:-20px calc(50% - 50vw) 28px; min-height:88vh; padding:48px 6vw 36px;
  display:flex; flex-direction:column; justify-content:space-between; gap:24px; color:#f2e8d5; font-family:Georgia,serif;
  background:linear-gradient(rgba(20,16,12,0.55), rgba(20,16,12,0.88))${wall}, #1c1914; }
.cover .cv-logo svg{ width:min(420px, 80%); height:auto; display:block; }
.cover .cv-kicker{ font-family:Arial,sans-serif; letter-spacing:3px; text-transform:uppercase; font-size:14px; color:#e0a043; margin:0 0 8px; }
.cover .cv-title{ font-size:clamp(44px, 8vw, 88px); line-height:1.02; margin:0; font-weight:bold; color:#f2e8d5; border:0; padding:0; }
.cover .cv-sub{ font-size:clamp(17px, 2.2vw, 22px); color:#c9b896; max-width:680px; margin:14px 0 0; }
.cover .cv-frieze{ display:flex; flex-wrap:wrap; align-items:flex-end; gap:2vw; }
.cover .cv-frieze img{ flex:1 1 160px; max-width:260px; height:auto; opacity:0.92; }
.cover .cv-foot{ display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; border-top:1px solid rgba(224,160,67,0.4); padding-top:14px; font-family:Arial,sans-serif; font-size:14px; color:#c9b896; }
.cover .cv-foot svg{ width:220px; height:auto; display:block; }
@media print{
  .cover{ width:auto; margin:0; min-height:0; height:100vh; page-break-after:always; break-after:page; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .cover .cv-frieze{ flex-wrap:nowrap; }
  .cover .cv-frieze img{ flex:1 1 0; min-width:0; }
}`;
}

function coverHtml({ kicker, title, sub, creatures = [] }) {
  return `<header class="cover">
<div>
  <div class="cv-logo">${logo("rpg-simple-light.svg")}</div>
</div>
<div>
  <p class="cv-kicker">${esc(kicker)}</p>
  <h1 class="cv-title">${esc(title)}</h1>
  ${sub ? `<p class="cv-sub">${esc(sub)}</p>` : ""}
</div>
<div class="cv-frieze">${creatures.map(painting).join("")}</div>
<div class="cv-foot"><span>${logo("rolldamage-light.svg")}</span><span>${SITE}</span></div>
</header>`;
}

module.exports = { coverCss, coverHtml, SITE };

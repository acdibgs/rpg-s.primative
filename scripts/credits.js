// Credits (CR-031): who made a setting or an adventure, and where AI was used. The texts are `credits` and the
// optional `sources` list in setting.yaml and adventure.yaml; the pages (build-rules, build-index, build-bestiary)
// and the book (build-book) show them.
"use strict";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The credits and sources of a setting or an adventure as HTML paragraphs ("" without any). sources: false leaves those out. */
function creditsHtml(of, { sources = true } = {}) {
  const list = (sources && of && of.sources) || [];
  return [of && of.credits ? `<p class="credits">${esc(of.credits)}</p>` : "",
    ...(list.length ? [`<p class="credits"><b>Sources</b></p>`, ...list.map(s => `<p class="credits source">${esc(s)}</p>`)] : [])].filter(Boolean).join("\n");
}

module.exports = { creditsHtml };

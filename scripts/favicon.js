// The browser tab icon for the site's generated pages (CR-023 part 5): the small RollDamage die,
// art/logos/rolldamage-icon-small.svg (made by scripts/art/make-logos.js), inlined so a saved page keeps it.
"use strict";
const fs = require("fs");
const path = require("path");

const ICON = path.join(__dirname, "..", "art", "logos", "rolldamage-icon-small.svg");

/** The <link rel="icon"> line for a page's <head>. */
function faviconLink() {
  const svg = fs.readFileSync(ICON);
  return `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${svg.toString("base64")}">`;
}

module.exports = { faviconLink, ICON };

#!/usr/bin/env node
/**
 * Write the logo SVGs: RollDamage (the publisher, rolldamage.com; drawn in rolldamage.js) and RPG-Simple (the game system).
 *
 * Usage: node make-logos.js OUT_DIR      (npm run build:art writes art/logos)
 * Each logo comes in two inks: <name>.svg for light backgrounds, <name>-light.svg for dark ones.
 * RollDamage also has icons (the die alone) and one-color versions.
 * Transparent background. The RollDamage words are outlines. The RPG-Simple words are SVG text in a common
 * system font (Georgia), each line held to a set width (textLength), so the layout holds in any font. For
 * print shops that need outlines, convert that text to paths once.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { rolldamageLogos } = require("./rolldamage");

const INK = {
  dark: { ink: "#2b2118", soft: "#6b5a45", ochre: "#c27a22", stone: "#3a3027" },
  light: { ink: "#f2e8d5", soft: "#c9b896", ochre: "#e0a043", stone: "#4a3d31" }
};

/** A ten-sided die seen face on (kite face in the middle), centred on cx, cy, height h. */
function d10(cx, cy, h, fill, line, lw) {
  const s = h / 100, P = (x, y) => `${(cx + (x - 50) * s).toFixed(1)},${(cy + (y - 50) * s).toFixed(1)}`;
  const outline = [P(50, 2), P(95, 38), P(90, 72), P(50, 98), P(10, 72), P(5, 38)].join(" ");
  const kite = [P(50, 2), P(75, 50), P(50, 68), P(25, 50)].join(" ");
  const facets = [[P(75, 50), P(95, 38)], [P(75, 50), P(90, 72)], [P(50, 68), P(50, 98)], [P(25, 50), P(10, 72)], [P(25, 50), P(5, 38)]];
  return `<polygon points="${outline}" fill="${fill}" stroke="${line}" stroke-width="${lw}" stroke-linejoin="round"/>
  <polygon points="${kite}" fill="none" stroke="${line}" stroke-width="${lw}" stroke-linejoin="round"/>
  ${facets.map(([a, b]) => `<line x1="${a.split(",")[0]}" y1="${a.split(",")[1]}" x2="${b.split(",")[0]}" y2="${b.split(",")[1]}" stroke="${line}" stroke-width="${lw}" stroke-linecap="round"/>`).join("\n  ")}`;
}

/** RPG-Simple: a painted d10 on a stone disc, and the words "RPG" and "Simple". */
function rpgSimple(c, id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 690 200" width="690" height="200">
<title>RPG-Simple</title>
<defs>
  <filter id="${id}-paint" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.04 0.09" numOctaves="3" seed="11" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="6"/>
  </filter>
  <filter id="${id}-stone" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/>
    <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.95  0 0 0 0 0.85  0 0 0 0.10 0"/>
    <feComposite in2="SourceGraphic" operator="in"/>
  </filter>
</defs>
<circle cx="100" cy="100" r="88" fill="${c.stone}"/>
<circle cx="100" cy="100" r="88" fill="#fff" filter="url(#${id}-stone)"/>
<circle cx="100" cy="100" r="88" fill="none" stroke="${c.ochre}" stroke-width="5" stroke-dasharray="16 7" opacity="0.8"/>
<g filter="url(#${id}-paint)">
  ${d10(100, 98, 120, "none", c.ochre, 8)}
</g>
<text x="212" y="118" font-family="Georgia, 'Times New Roman', serif" font-size="84" textLength="458" lengthAdjust="spacingAndGlyphs">
  <tspan font-weight="bold" fill="${c.ochre}">RPG</tspan><tspan fill="${c.soft}">-</tspan><tspan fill="${c.ink}">Simple</tspan>
</text>
<text x="216" y="160" font-family="Georgia, 'Times New Roman', serif" font-size="22" fill="${c.soft}" textLength="452" lengthAdjust="spacingAndGlyphs">SKILLS · ONE ROLL · NOTHING ELSE</text>
</svg>
`;
}

/** Every logo file: { "<name>.svg": text }. */
function logos() {
  const out = rolldamageLogos();
  for (const [ink, c] of Object.entries(INK)) {
    const sfx = ink === "dark" ? "" : "-light";
    out[`rpg-simple${sfx}.svg`] = rpgSimple(c, `rs${sfx}`);
  }
  return out;
}

module.exports = { logos };

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) { console.error("Usage: node make-logos.js OUT_DIR"); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  for (const [f, text] of Object.entries(logos())) fs.writeFileSync(path.join(dir, f), text);
  console.log(`Wrote ${Object.keys(logos()).length} logos to ${dir}`);
}

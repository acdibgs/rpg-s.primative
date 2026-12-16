#!/usr/bin/env node
/**
 * Write swappable background SVGs (transparent creature art sits on top).
 *
 * Usage: node make-backgrounds.js OUT_DIR
 * Each background scales to fill any box (preserveAspectRatio slice).
 */
"use strict";
const fs = require("fs");
const path = require("path");

const W = 240, H = 180;

function bg(name, base, noiseFreq, tint, alpha, cracks, seed) {
  let crack = "", crackRect = "";
  if (cracks) {
    crack = `<filter id="c" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="turbulence" baseFrequency="0.02 0.05" numOctaves="2" seed="${seed + 1}"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.18  -3 0 0 0 0.55"/>
  </filter>`;
    crackRect = `<rect width="${W}" height="${H}" filter="url(#c)" opacity="${cracks}"/>`;
  }
  const [r, g, b] = tint;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
<title>Background: ${name}</title>
<defs>
  <filter id="t" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="${noiseFreq}" numOctaves="4" seed="${seed}"/>
    <feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${alpha}"/>
  </filter>
  ${crack}
</defs>
<rect width="${W}" height="${H}" fill="${base}"/>
<rect width="${W}" height="${H}" filter="url(#t)"/>
${crackRect}
</svg>
`;
}

// name: [base colour, noise frequency, tint rgb, alpha row, crack opacity, seed]
const BACKGROUNDS = {
  "cave-wall": ["#c89d6a", "0.012 0.02", [0.78, 0.62, 0.42], "0.9 0.4 0 0 -0.35", 0.5, 12],
  "limestone": ["#d9d0c1", "0.015 0.03", [0.62, 0.58, 0.52], "0.9 0.3 0 0 -0.4", 0.35, 31],
  "ochre-rock": ["#a8743f", "0.01 0.018", [0.55, 0.3, 0.15], "1.0 0.3 0 0 -0.45", 0.4, 47],
  "parchment": ["#efe6d6", "0.02", [0.8, 0.7, 0.55], "0.6 0 0 0 -0.25", 0, 5],
};

module.exports = { bg, BACKGROUNDS };

if (require.main === module) {
  const out = process.argv[2];
  if (!out) {
    console.error("Usage: node make-backgrounds.js OUT_DIR");
    process.exit(1);
  }
  fs.mkdirSync(out, { recursive: true });
  for (const [name, [base, f, tint, alpha, cracks, seed]] of Object.entries(BACKGROUNDS)) {
    fs.writeFileSync(path.join(out, `${name}.svg`), bg(name, base, f, tint, alpha, cracks, seed));
    console.log("wrote", name);
  }
}

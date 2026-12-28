#!/usr/bin/env node
/**
 * Build one SVG per creature holding the three style-guide levels.
 *
 * Usage: node build-svg.js             every setting's creatures into its art/creatures
 *        node build-svg.js OUT_DIR     every drawing into OUT_DIR
 * Backgrounds are transparent: layer a file from backgrounds/ underneath.
 * Each file has three nested <svg> panels with ids <id>-L1, <id>-L2, <id>-L3
 * so a bestiary/card/token build can pull out any single level.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { CREATURES } = require("./creatures");

const CHAR = "#241611", DOCHRE = "#8B4513", ROCHRE = "#a54321", CLAY = "#c89d6a";
const PW = 240, PH = 180; // panel size

function defs(cid, seed) {
  return `<defs>
  <filter id="${cid}-rough" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="${seed}"/>
    <feDisplacementMap in="SourceGraphic" scale="4"/>
  </filter>
  <filter id="${cid}-pigment" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035 0.08" numOctaves="3" seed="${seed + 1}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="7" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="${seed + 2}" result="grain"/>
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.45" result="mask"/>
    <feComposite in="d" in2="mask" operator="in"/>
  </filter>
  <filter id="${cid}-charcoal" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="${seed + 3}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="${seed + 4}" result="g"/>
    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.5 2.1" result="m"/>
    <feComposite in="d" in2="m" operator="in"/>
  </filter>
  <linearGradient id="${cid}-shade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#4a3a30"/><stop offset="1" stop-color="#2c221c"/>
  </linearGradient>
  <linearGradient id="${cid}-fade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity="1"/>
    <stop offset="0.45" stop-color="#fff" stop-opacity="0.9"/>
    <stop offset="0.95" stop-color="#fff" stop-opacity="0.25"/>
  </linearGradient>
  <mask id="${cid}-fademask"><rect x="0" y="0" width="${PW}" height="${PH}" fill="url(#${cid}-fade)"/></mask>
</defs>`;
}

/** paths(list, {stroke_width: 2}) -> <path d=.. stroke-width="2"/> for each d */
function paths(ps, attrs = {}) {
  const a = Object.entries(attrs).map(([k, v]) => `${k.replace(/_/g, "-")}="${v}"`).join(" ");
  return ps.map((p) => `<path d="${p}" ${a}/>`).join("");
}

function lines(c, color, k) {
  return (c.lines || [])
    .map((l) => `<path d="${l.d}" fill="none" stroke="${color}" stroke-width="${l.w * k}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join("");
}

function level1(cid, c) {
  const m = c.scale_m;
  return `<svg id="${cid}-L1" x="0" y="0" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">
  <title>${c.name}: anatomical reconstruction</title>
  <g transform="translate(10,10)">
    <line x1="0" y1="140" x2="220" y2="140" stroke="#b9a98f" stroke-width="1"/>
    ${paths(c.far_legs, { fill: "#6b5a4e" })}
    <path d="${c.body}" fill="url(#${cid}-shade)"/>
    ${paths(c.features, { fill: "#2c221c", stroke: "#2c221c", stroke_width: "1" })}
    ${lines(c, "#2c221c", 1.0)}
    ${paths(c.landmarks, { fill: "none", stroke: "#8c7a6a", stroke_width: "0.8", stroke_dasharray: "2 2" })}
    <g transform="translate(0,152)" font-family="Georgia,serif" font-size="8" fill="#5a4a3e">
      <line x1="0" y1="0" x2="${m}" y2="0" stroke="#5a4a3e" stroke-width="1.5"/>
      <line x1="0" y1="-3" x2="0" y2="3" stroke="#5a4a3e"/><line x1="${m}" y1="-3" x2="${m}" y2="3" stroke="#5a4a3e"/>
      <text x="${m / 2}" y="12" text-anchor="middle">1 m</text>
    </g>
  </g>
</svg>`;
}

function level2(cid, c) {
  return `<svg id="${cid}-L2" x="${PW}" y="0" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">
  <title>${c.name}: cave painting</title>
  <g transform="translate(12,8) rotate(-2 110 75)">
    <g filter="url(#${cid}-pigment)" mask="url(#${cid}-fademask)">
      ${paths(c.far_legs, { fill: DOCHRE, opacity: "0.8" })}
      <path d="${c.body}" fill="${ROCHRE}"/>
      <path d="${c.body}" fill="${DOCHRE}" opacity="0.55" transform="translate(0,-4) scale(1,0.97)" clip-path="none"/>
    </g>
    <g filter="url(#${cid}-charcoal)" fill="none" stroke="${CHAR}" stroke-linecap="round" stroke-linejoin="round">
      <path d="${c.body}" stroke-width="3.2" stroke-dasharray="70 6 40 14 90 5 30 22"/>
      <path d="${c.body}" stroke-width="1.4" stroke-dasharray="25 9 60 4" transform="translate(0.8,0.6)"/>
      ${paths(c.far_legs, { stroke_width: "2", stroke_dasharray: "18 6" })}
      ${paths(c.ghost_legs, { stroke_width: "2.4", opacity: "0.75" })}
    </g>
    <g filter="url(#${cid}-charcoal)">
      ${paths(c.features, { fill: CHAR, stroke: CHAR, stroke_width: "2.4", stroke_linejoin: "round" })}
      ${lines(c, CHAR, 1.3)}
    </g>
  </g>
</svg>`;
}

/** Bold silhouette, no far legs/landmarks; thin parts thickened by a stroke; auto-fitted to the disc. */
function glyph(cid, c, size) {
  const xs = [], ys = [];
  for (const d of [c.body, ...c.features, ...(c.lines || []).map((l) => l.d)]) {
    const n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) { xs.push(n[i]); ys.push(n[i + 1]); }
  }
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = maxX - minX, h = maxY - minY;
  const cx = (maxX + minX) / 2, cy = (maxY + minY) / 2;
  const s = (Math.min(178 / w, 140 / h) * size) / 220;
  return `<g transform="translate(110 80) scale(${s.toFixed(3)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})">
      <path d="${c.body}" fill="${CHAR}" stroke="${CHAR}" stroke-width="5" stroke-linejoin="round"/>
      ${paths(c.features, { fill: CHAR, stroke: CHAR, stroke_width: "6", stroke_linejoin: "round", stroke_linecap: "round" })}
      ${lines(c, CHAR, 2.2)}
    </g>`;
}

function level3(cid, c) {
  return `<svg id="${cid}-L3" x="${2 * PW}" y="0" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">
  <title>${c.name}: game glyph</title>
  <svg id="${cid}-glyph" x="30" y="10" width="140" height="140" viewBox="-22 -52 264 264">
    <circle cx="110" cy="80" r="118" fill="${CLAY}" stroke="${ROCHRE}" stroke-width="10"/>
    ${glyph(cid, c, 220)}
  </svg>
  <g font-family="Georgia,serif" font-size="8" fill="#5a4a3e">
    <svg x="190" y="40" width="32" height="32" viewBox="-22 -52 264 264">
      <circle cx="110" cy="80" r="118" fill="${CLAY}" stroke="${ROCHRE}" stroke-width="10"/>
      ${glyph(cid, c, 220)}
    </svg>
    <text x="206" y="84" text-anchor="middle">32px</text>
    <svg x="198" y="100" width="16" height="16" viewBox="-22 -52 264 264">
      <circle cx="110" cy="80" r="118" fill="${CLAY}"/>
      ${glyph(cid, c, 220)}
    </svg>
    <text x="206" y="128" text-anchor="middle">16px</text>
  </g>
</svg>`;
}

function build(cid, c, seed) {
  const W = PW * 3, H = PH + 22;
  const labels = ["1 · Anatomical reconstruction", "2 · Cave painting", "3 · Game glyph"]
    .map((t, i) => `<text x="${PW * i + PW / 2}" y="${PH + 15}" text-anchor="middle">${t}</text>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-creature-id="${cid}">
<title>${c.name}</title>
<desc>Primitive (RPG-Simple) bestiary art for creature id "${cid}". Panels: #${cid}-L1, #${cid}-L2, #${cid}-L3 (glyph alone: #${cid}-glyph).</desc>
${defs(cid, seed)}
${level1(cid, c)}
${level2(cid, c)}
${level3(cid, c)}
<g font-family="Georgia,serif" font-size="10" fill="#5a4a3e">${labels}</g>
</svg>
`;
}

module.exports = { build };

if (require.main === module) {
  const out = process.argv[2];
  const targets = out ? [{ dir: out, has: () => true }] : require("../../engine/layout").all()
    .map(L => ({ dir: path.join(L.artDir, "creatures"), has: cid => fs.existsSync(path.join(L.dataDir, "creatures", cid + ".yaml")) }));
  for (const { dir, has } of targets) Object.entries(CREATURES).forEach(([cid, c], i) => {
    if (!has(cid)) return;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${cid}.svg`), build(cid, c, 7 + i * 11));
    console.log("wrote", cid);
  });
}

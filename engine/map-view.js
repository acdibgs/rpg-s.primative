// The encounter map as players see it: drawing and packing. Plain JS for Node and
// the browser (global MapView). Inlined into the GM tool and the players' page
// (src/players.html) by scripts/build-gm.js, so both draw the same map.
// A map state is { cols, rows, title, hexes: [{ c, r, terrain }], tokens: [{ c, r, label, name, side, down, dead }],
//   turn: { name, side } or null, area: [[c, r]] (where the party member whose turn it is can move),
//   want: { c, r } or null (the hex the players ask to move to),
//   log: ["R3: Scouty attacks Bear with Bow: roll 23, Good Success, 6 damage.", ...] newest first, at most 10 }
// (the GM tool's playersMapState()).
// Nothing here reads anything but its arguments.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MapView = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const FILLS = { normal: "#f4f1e8", difficult: "#dccb98", extreme: "#b48a52", impassable: "#4b4038", shallow: "#b9d9ef", deep: "#4f86c0", fog: "#b8c2d4" };
  const TERRAIN_NAMES = { difficult: "Difficult ground", extreme: "Extreme ground", impassable: "Impassable", shallow: "Shallow water", deep: "Deep water", fog: "Not seen yet" };
  const AREA_FILL = "rgba(56,161,105,0.3)", WANT_FILL = "rgba(246,192,0,0.55)";
  const esc = x => String(x).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  /** An SVG of a map state. opt.click: a function name called with (c, r) on a hex; opt.marks: { "c,r": fill } overlays. */
  function svg(st, opt = {}) {
    const R = 20, W = Math.sqrt(3) * R, pad = 22;
    const centre = (c, r) => [pad + W * (c + 0.5 * (r & 1)) + W / 2, pad + 1.5 * R * r + R];
    const poly = (c, r) => { const [x, y] = centre(c, r); return [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 30); return (x + R * Math.cos(a)).toFixed(1) + "," + (y + R * Math.sin(a)).toFixed(1); }).join(" "); };
    const width = Math.ceil(pad * 2 + W * (st.cols + 0.5)), height = Math.ceil(pad * 2 + 1.5 * R * (st.rows - 1) + 2 * R);
    const marks = { ...(opt.marks || {}) };
    for (const [c, r] of st.area || []) marks[c + "," + r] = marks[c + "," + r] || AREA_FILL;
    if (st.want) marks[st.want.c + "," + st.want.r] = WANT_FILL;
    const hexes = st.hexes.map(h => `<polygon points="${poly(h.c, h.r)}" fill="${FILLS[h.terrain] || FILLS.normal}" stroke="#999" stroke-width="1"${opt.click ? ` onclick="${opt.click}(${h.c},${h.r})"` : ""}/>` +
      (marks[h.c + "," + h.r] ? `<polygon points="${poly(h.c, h.r)}" fill="${marks[h.c + "," + h.r]}" pointer-events="none"/>` : "")).join("");
    const labels = [...Array(st.cols).keys()].map(c => { const [x] = centre(c, 0); return `<text x="${x.toFixed(1)}" y="12" font-size="10" text-anchor="middle" fill="#888">${String.fromCharCode(65 + c)}</text>`; }).join("") +
      [...Array(st.rows).keys()].map(r => { const [, y] = centre(0, r); return `<text x="8" y="${(y + 3).toFixed(1)}" font-size="10" text-anchor="middle" fill="#888">${r + 1}</text>`; }).join("");
    // Features (CR-020): labels from a ready-made map (a fire, cattle), small, near the top of the hex, above the ground.
    const features = (st.features || []).map(f => { const [x, y] = centre(f.c, f.r);
      return `<text x="${x.toFixed(1)}" y="${(y - 11).toFixed(1)}" font-size="7.5" font-family="sans-serif" text-anchor="middle" fill="#3b2f1e" stroke="#fff" stroke-width="2.5" paint-order="stroke" pointer-events="none">${esc(f.text)}<title>${esc(f.text)}</title></text>`; }).join("");
    const tokens = st.tokens.map(t => {
      const [x, y] = centre(t.c, t.r);
      const fill = t.dead || t.down ? "#888" : t.side === "party" ? "#2b6cb0" : "#c53030";
      return `<g pointer-events="none"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R * 0.7}" fill="${fill}" stroke="${t.selected ? "#f6c000" : "#fff"}" stroke-width="${t.selected ? 4 : 2}"/>
      <text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="11" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="#fff">${esc(t.label)}</text>
      ${t.dead ? `<path d="M${x - 9} ${y - 9} L${x + 9} ${y + 9} M${x + 9} ${y - 9} L${x - 9} ${y + 9}" stroke="#222" stroke-width="2"/>` : ""}<title>${esc(t.name)}</title></g>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${labels}${hexes}${features}${tokens}</svg>`;
  }

  /** The key under the map: the tokens shown, then the kinds of ground on the map. */
  function keyHtml(st) {
    const hex = f => String.fromCharCode(65 + f.c) + (f.r + 1);
    return st.tokens.map(t => `<li><b>${esc(t.label)}</b> ${esc(t.name)}${t.dead ? " (dead)" : t.down ? " (down)" : ""}</li>`).join("") +
      Object.entries(TERRAIN_NAMES).filter(([k]) => st.hexes.some(h => h.terrain === k))
        .map(([k, n]) => `<li><span style="display:inline-block;width:14px;height:14px;vertical-align:middle;border:1px solid #999;background:${FILLS[k]}"></span> ${n}</li>`).join("") +
      (st.features || []).map(f => `<li>${hex(f)}: ${esc(f.text)}</li>`).join("");
  }

  /** The line under the title: whose turn it is ("" outside combat). A name the players cannot see is left out. */
  function turnText(st) {
    if (!st.turn) return "";
    return st.turn.name ? `${st.turn.name}'s turn` : st.turn.side === "party" ? "A party member's turn" : "The enemies' turn";
  }

  /** The players' combat log as list items, newest first. */
  function logHtml(st) { return (st.log || []).map(l => `<li>${esc(l)}</li>`).join(""); }

  /** A map state for sending: normal hexes left out, so a 12 x 10 map fits one small message. */
  function pack(st) {
    const t = {};
    for (const h of st.hexes) if (h.terrain !== "normal") t[h.c + "," + h.r] = h.terrain;
    return { v: 1, cols: st.cols, rows: st.rows, title: st.title || "", t,
             tokens: st.tokens.map(x => ({ c: x.c, r: x.r, label: x.label, name: x.name, side: x.side, down: !!x.down, dead: !!x.dead })),
             turn: st.turn ? { name: st.turn.name || "", side: st.turn.side } : null,
             area: (st.area || []).map(([c, r]) => [c, r]), want: st.want ? { c: st.want.c, r: st.want.r } : null,
             log: (st.log || []).slice(0, 10).map(String), f: (st.features || []).slice(0, 40).map(x => [x.c, x.r, String(x.text)]) };
  }
  /** Back to a full map state; anything malformed gives null. */
  function unpack(p) {
    if (!p || p.v !== 1 || !(p.cols > 0 && p.cols <= 40) || !(p.rows > 0 && p.rows <= 40) || !Array.isArray(p.tokens)) return null;
    const t = p.t || {}, hexes = [];
    for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) hexes.push({ c, r, terrain: FILLS[t[c + "," + r]] ? t[c + "," + r] : "normal" });
    const tokens = p.tokens.filter(x => Number.isInteger(x.c) && Number.isInteger(x.r))
      .map(x => ({ c: x.c, r: x.r, label: String(x.label || ""), name: String(x.name || ""), side: x.side === "party" ? "party" : "enemy", down: !!x.down, dead: !!x.dead }));
    const inMap = (c, r) => Number.isInteger(c) && Number.isInteger(r) && c >= 0 && r >= 0 && c < p.cols && r < p.rows;
    const turn = p.turn && typeof p.turn === "object" ? { name: String(p.turn.name || ""), side: p.turn.side === "party" ? "party" : "enemy" } : null;
    const area = (Array.isArray(p.area) ? p.area : []).filter(h => Array.isArray(h) && inMap(h[0], h[1])).map(h => [h[0], h[1]]);
    const want = p.want && inMap(p.want.c, p.want.r) ? { c: p.want.c, r: p.want.r } : null;
    const log = (Array.isArray(p.log) ? p.log : []).slice(0, 10).map(l => String(l).slice(0, 200));
    const features = (Array.isArray(p.f) ? p.f : []).slice(0, 40).filter(x => Array.isArray(x) && inMap(x[0], x[1])).map(x => ({ c: x[0], r: x[1], text: String(x[2] || "").slice(0, 40) }));
    return { cols: p.cols, rows: p.rows, title: String(p.title || ""), hexes, tokens, turn, area, want, log, features };
  }

  return { FILLS, TERRAIN_NAMES, AREA_FILL, WANT_FILL, svg, keyHtml, turnText, logHtml, pack, unpack };
});

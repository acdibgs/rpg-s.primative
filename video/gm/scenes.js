// Primitive RPG "GM Guide" video: running the game and the GM tool, in ten short parts (one scene each).
// Built and played by video/tutorial (the same player and build script):
//   node video/gm/capture.js                          screenshots of the latest GM tool (build/shots/)
//   node video/tutorial/build.js --video gm --stills   one picture per scene to check (build/stills/)
//   node video/tutorial/build.js --video gm --parts    the ten parts (build/parts/*.mp4 and .vtt)
// Each line is one narration clip and one subtitle: a string, or [subtitle, spoken text].
// draw(st): st.i = current line, st.a(k) = fade-in since line k began (see video/tutorial/scenes.js).
// Facts from docs/tools.md (GM tool) and rules/rpg v0.4 core.md.
"use strict";
const D100 = "D one hundred";
const SITE = "rpgprimitive.rolldamage.com", SITE_SAY = "R P G primitive dot roll damage dot com";

// ---------- Screenshots (build/shots, made by capture.js) ----------
// The PNGs are 1.5 device pixels per CSS pixel; shots.json gives sizes and highlight boxes in CSS pixels.
const SHOT_SCALE = 1.5;
function shotInfo(name) { return (window.ASSETS && ASSETS.shots && ASSETS.shots[name]) || { w: 800, h: 400, hl: {} }; }
/**
 * Draws screenshot `name` fitted into the box (x, y, w, h), centred, on a light card.
 * o.crop = [cx, cy, cw, ch] in CSS pixels (default: the whole shot). Returns the placement for hl().
 */
function shot(name, x, y, w, h, o = {}) {
  const { alpha = 1, crop } = o; const info = shotInfo(name);
  const [cx, cy, cw, ch] = crop || [0, 0, info.w, Math.min(info.h, info.w * h / w * 4)];
  const s = Math.min(w / cw, h / ch), dw = cw * s, dh = ch * s, dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
  const geo = { name, s, cx, cy, cw, ch, x: dx, y: dy, w: dw, h: dh };
  if (alpha <= 0) return geo;
  g.save(); g.globalAlpha *= alpha; g.shadowColor = "rgba(0,0,0,0.55)"; g.shadowBlur = 24; g.shadowOffsetY = 6;
  rrect(dx - 8, dy - 8, dw + 16, dh + 16, 10); g.fillStyle = "#fbfaf6"; g.fill(); g.restore();
  img("shot:" + name, dx, dy, dw, dh, { alpha, sx: cx * SHOT_SCALE, sy: cy * SHOT_SCALE, sw: cw * SHOT_SCALE, sh: ch * SHOT_SCALE });
  return geo;
}
/** An ochre frame around a highlighted control of the shot drawn at geo (key from shots.json). */
function hl(geo, key, alpha, o = {}) {
  const b = shotInfo(geo.name).hl[key]; if (!b || alpha <= 0) return;
  const { pad = 6, label } = o;
  let x = geo.x + (b[0] - geo.cx) * geo.s - pad, y = geo.y + (b[1] - geo.cy) * geo.s - pad, w = b[2] * geo.s + 2 * pad, h = b[3] * geo.s + 2 * pad;
  const x1 = Math.min(x + w, geo.x + geo.w + 4), y1 = Math.min(y + h, geo.y + geo.h + 4); x = Math.max(x, geo.x - 4); y = Math.max(y, geo.y - 4); w = x1 - x; h = y1 - y;
  if (w <= 0 || h <= 0) return;
  g.save(); g.globalAlpha *= alpha; rrect(x, y, w, h, 8); g.fillStyle = "rgba(217,164,65,0.12)"; g.fill();
  g.lineWidth = 4; g.strokeStyle = C.ochre; g.stroke(); g.restore();
  if (label) chip(label, x + w / 2, y - 24, { size: 20, h: 34, align: "center", alpha, color: C.dark, fill: C.ochre, stroke: null, weight: "600" });
}
/** Frame area under the heading and above the subtitles. */
const AREA = { x: 60, y: 165, w: 1160, h: 405 };
/** A row of chips, each placed after the last. items: [text, opts] */
function chips(items, x, y, gap = 14) { items.forEach(([s, o]) => { x += chip(s, x, y, o) + gap; }); }
/** Chips in the heading row, ending at the right edge (clear of the subtitles). */
function chipsRight(items, y = 108, gap = 14) {
  const wid = items.map(([s, o]) => measure(s, (o && o.size) || 26, "body", (o && o.weight) || "") + 36);
  chips(items, 1220 - wid.reduce((a, b) => a + b + gap, -gap), y, gap);
}
/** Fade from one shot to the next at line k (0..1 over half a second). */
const swap = (st, k) => st.a(k, 0.5);
function wolf(x, y, w, alpha) { img("wolf", x, y, w, w * 0.75, { alpha, sx: 250, sy: 10, sw: 220, sh: 165 }); }

const SCENES = [
  {
    title: "Running the game",
    lines: [
      "This guide is for the Game Master: the player who runs Primitive RPG for everyone else.",
      "You describe the Copper Age Alps, play everyone the characters meet, and decide when a roll is needed.",
      ["You name the skill and the difficulty. The player rolls d100, and the rules do the rest.", `You name the skill and the difficulty. The player rolls ${D100}, and the rules do the rest.`],
      "Between scenes you track the days, the weather, and the threads of the story.",
      [`The free GM tool does the bookkeeping. Open it from the home page at ${SITE}.`, `The free GM tool does the bookkeeping. Open it from the home page at ${SITE_SAY}.`],
      "The home page also has all the rules on one page, and the How to Play video for your players.",
      "Read the core rules, then run The Lost Hunter: a first adventure for one evening."
    ],
    draw(st) {
      txt("PRIMITIVE RPG", 70, 140, { size: 26, color: C.ochre, weight: "600", alpha: clamp(st.t / 0.8) });
      txt("GM Guide", 70, 210, { size: 76, font: "head", weight: "bold", alpha: clamp(st.t / 1.0) });
      txt("Running the game, and the GM tool", 70, 258, { size: 28, color: C.dim, alpha: clamp((st.t - 0.4) / 0.8) });
      const items = [["Describe the world", 1], ["Play everyone else", 1], ["Call for rolls", 2], ["Track days and threads", 3]];
      items.forEach(([s, k], n) => chip(s, 70, 330 + n * 62, { alpha: st.a(k), color: n === 2 ? C.dark : C.ink, fill: n === 2 ? C.ochre : C.panel, stroke: n === 2 ? null : C.line, weight: n === 2 ? "600" : "" }));
      const geo = shot("home", 640, 150, 580, 440, { alpha: st.a(4) });
      hl(geo, "gm", st.a(4, 0.8) * (st.i === 4 ? 1 : 0.35));
      hl(geo, "rules", st.a(5) * (st.i === 5 ? 1 : 0.35));
      hl(geo, "video", st.a(5) * (st.i === 5 ? 1 : 0.35));
      wolf(80, 150, 130, 0.0);
    }
  },
  {
    title: "The GM tool",
    lines: [
      "The GM tool has tabs across the top, in the order a session tends to use them.",
      "Party, Campaign, Checks and Hazards, Combat, Healing, Crafting and Harvest, Session, and the Log.",
      "The header shows the day and the current scene. Practice is earned once per skill in each scene, so start a new scene when the situation changes.",
      "Everything is kept in your browser as you go, so closing the page loses nothing, and the tool works offline.",
      "Save to file keeps a copy, for a backup or another computer. Load file picks it up again.",
      ["Every roll box takes the roll made at the table. Leave it blank, and the tool rolls the d100 for you.", `Every roll box takes the roll made at the table. Leave it blank, and the tool rolls the ${D100} for you.`]
    ],
    draw(st) {
      head("The GM tool", "Part of the site, free");
      const geo = shot("tool", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) });
      hl(geo, "nav", st.a(0, 0.8) * (st.i <= 1 ? 1 : 0));
      hl(geo, "day", st.a(2) * (st.i === 2 ? 1 : 0), { label: "Day" });
      hl(geo, "scene", st.a(2) * (st.i === 2 ? 1 : 0), { label: "Scene" });
      hl(geo, "save", st.a(4) * (st.i === 4 ? 1 : 0));
      if (st.i === 3) chipsRight([["Saved in the browser", { alpha: st.a(3), color: C.dark, fill: C.ochre, stroke: null, weight: "600" }], ["Works offline", { alpha: st.a(3, 1) }]]);
      if (st.i === 5) chipsRight([["Type the table roll", { alpha: st.a(5) }], ["or leave it blank: d100", { alpha: st.a(5, 1) }]]);
    }
  },
  {
    title: "The party",
    lines: [
      "The Party tab holds the characters.",
      "To build one, give the three affinity groups plus ten, plus five and nothing, spend fifteen skill points, and pick a starting package of gear.",
      "Each card shows Health, skills, gear, slots, Movement and the character's Threat Level.",
      "For The Lost Hunter, a button on the Campaign tab adds the four ready-made characters: Karr, Nara, Dren and Sela.",
      "Other people come from templates: pick a role and a competence, from novice to master, and the tool sets their skills and gear.",
      "An NPC can join the party, or be added to a fight as an enemy."
    ],
    draw(st) {
      head("The party", "Party tab");
      const b = shot("builder", 60, 165, 540, 420, { alpha: st.a(0) });
      hl(b, "aff", st.a(1) * (st.i === 1 ? 1 : 0), { pad: 10 });
      hl(b, "points", st.a(1, 1.2) * (st.i === 1 ? 1 : 0));
      hl(b, "pkg", st.a(1, 1.6) * (st.i === 1 ? 1 : 0));
      hl(b, "template", st.a(4) * (st.i >= 4 ? 1 : 0));
      hl(b, "comp", st.a(4) * (st.i >= 4 ? 1 : 0));
      shot("party", 650, 165, 570, 420, { alpha: st.a(2), crop: [0, 0, 633, 470] });
      if (st.i === 3) chipsRight([["Karr", { alpha: st.a(3) }], ["Nara", { alpha: st.a(3) }], ["Dren", { alpha: st.a(3) }], ["Sela", { alpha: st.a(3) }]]);
    }
  },
  {
    title: "Checks and hazards",
    lines: [
      "When a character tries something uncertain, open Checks and Hazards.",
      "Pick who, the skill and the difficulty. Karr tracks at Difficult, so his Track of 30 counts as 10.",
      "Type the player's roll, or leave it blank. A 4 is a Basic success, with a margin of 6.",
      "Meaningful use earns Practice toward getting better, and failures are noted for learning from failure.",
      "An opposing skill gives Resistance, which lowers a success by tiers, just as in a fight.",
      "Hazards work the same way. Pick the hazard, and the tool shows its difficulty, the skill to use, and the aids that help. How bad a failure goes is your call, from its tier."
    ],
    draw(st) {
      head("Checks and hazards", "Checks & Hazards tab");
      const f = swap(st, 5);
      const c = shot("check", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) * (1 - f) });
      hl(c, "who", st.a(1) * (st.i === 1 ? 1 : 0) * (1 - f)); hl(c, "skill", st.a(1) * (st.i === 1 ? 1 : 0) * (1 - f)); hl(c, "diff", st.a(1, 1) * (st.i === 1 ? 1 : 0) * (1 - f));
      hl(c, "roll", st.a(2) * (st.i === 2 ? 1 : 0) * (1 - f)); hl(c, "result", st.a(2, 1) * (st.i === 2 || st.i === 3 ? 1 : 0) * (1 - f));
      hl(c, "tier", st.a(4) * (st.i === 4 ? 1 : 0) * (1 - f));
      const h = shot("hazard", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: f });
      hl(h, "hazard", f); hl(h, "info", st.a(5, 1.2)); hl(h, "result", st.a(5, 2));
    }
  },
  {
    title: "Building an encounter",
    lines: [
      "On the Combat tab, build the encounter: tick who takes part, then add creatures or hostile NPCs.",
      "The Threat panel compares Threat Levels. The four characters come to 40. One wolf is 19.",
      "Enemy over party is 48 percent. That is Easy, about a 97 percent win chance.",
      "Up to 75 percent is Easy. Past 110 is Dangerous, and past 150 Deadly.",
      "Watch for the cannot-hurt warning. If no one in the party can ever hit a creature, the fight is Deadly, whatever the numbers say.",
      "To look closer, the simulator on the site plays the same fight out many times."
    ],
    draw(st) {
      head("Building an encounter", "Combat tab");
      const geo = shot("encounter", AREA.x, AREA.y, AREA.w, 290, { alpha: st.a(0), crop: [0, 0, 1249, 262] });
      hl(geo, "creature", st.a(0, 1) * (st.i === 0 ? 1 : 0)); hl(geo, "enemies", st.a(0, 1.4) * (st.i === 0 ? 1 : 0));
      hl(geo, "threat", st.a(1) * (st.i === 1 || st.i === 2 ? 1 : 0));
      const bands = [["Easy", "75%", C.green], ["Easy to Fair", "90%", "#b6c25a"], ["Fair", "110%", "#c4b45a"], ["Dangerous", "150%", C.ochre], ["Deadly", "more", C.red]];
      bands.forEach(([n, up, col], k) => {
        const x = 70 + k * 228, a = st.a(3, 0.4 + k * 0.3);
        panel(x, 480, 212, 96, { alpha: a, fill: C.panel, stroke: col, lw: 3 });
        txt(n, x + 106, 518, { size: 26, align: "center", weight: "600", color: col, alpha: a });
        txt(k < 4 ? `up to ${up}` : "above 150%", x + 106, 554, { size: 22, align: "center", color: C.dim, alpha: a });
      });
      if (st.i === 4) chipsRight([["Cannot hurt it? Deadly.", { alpha: st.a(4), color: C.dark, fill: C.red, stroke: null, weight: "600" }]]);
      if (st.i === 5) chipsRight([["Simulator: the same fight, many times", { alpha: st.a(5) }]]);
    }
  },
  {
    title: "Running a fight",
    lines: [
      "Start combat rolls initiative for everyone. The lowest acts first, and the order holds for the whole fight.",
      "The turn is highlighted, and its attacker and weapon are already picked.",
      "Pick the target and type the roll. Dren rolls 4 against his Strike of 30.",
      "The wolf's Dodge of 40 gives Resistance 1, so his good success drops to Basic. Club damage 6, and the wolf is Hurt.",
      "Each turn is one action and one move. The tool refuses a second attack, unless you press Attack anyway for a ruling.",
      "Then press Next turn. Every attack goes into the combat log, and health is tracked for you."
    ],
    draw(st) {
      head("Running a fight", "Combat tab");
      const geo = shot("fight", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) });
      hl(geo, "order", st.a(0, 1) * (st.i === 0 || st.i === 1 ? 1 : 0));
      hl(geo, "weapon", st.a(1, 1) * (st.i === 1 ? 1 : 0));
      hl(geo, "roll", st.a(2) * (st.i === 2 ? 1 : 0));
      hl(geo, "result", st.a(3) * (st.i === 3 ? 1 : 0));
      if (st.i === 4) chipsRight([["1 action", { alpha: st.a(4) }], ["1 move", { alpha: st.a(4) }], ["Attack anyway: your ruling", { alpha: st.a(4, 1), color: C.dim }]]);
    }
  },
  {
    title: "The encounter map",
    lines: [
      "Under the fight is the encounter map: a grid of hexes.",
      "Paint the ground: difficult, extreme, shallow or deep water, or impassable.",
      "Place the tokens. On a character's turn, the green area shows how far their Movement takes them.",
      "A move outside it is refused, unless you choose Move anyway, for a dash or a ruling.",
      "Shaded hexes are hidden from the players. They see mist until you reveal them.",
      "Show the players' map window in a video call, or put the map online, which is the next part."
    ],
    draw(st) {
      head("The encounter map", "Combat tab");
      const geo = shot("map", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) });
      hl(geo, "map", st.a(0, 1) * (st.i === 0 || st.i === 2 ? 1 : 0));
      hl(geo, "tool", st.a(1) * (st.i === 1 || st.i === 4 ? 1 : 0));
      hl(geo, "side", st.a(2, 1) * (st.i === 2 || st.i === 3 ? 1 : 0));
      hl(geo, "share", st.a(5) * (st.i === 5 ? 1 : 0));
      if (st.i === 1) chipsRight([["Difficult", { alpha: st.a(1) }], ["Extreme", { alpha: st.a(1) }], ["Water", { alpha: st.a(1, 1) }], ["Impassable", { alpha: st.a(1, 1) }]]);
    }
  },
  {
    title: "Playing online",
    lines: [
      "Opened from the site, the map panel offers Share online.",
      "It gives one link that shows the map, and every character gets a link of their own.",
      "A player's own link shows their character and gear, and the map. On their turn, they can ask to move, and you accept or refuse.",
      "From GM sends notes and creature pictures to the whole party, or to one character only.",
      "Notes stay on the site until you take them back or clear them, so players can read them between sessions.",
      "Players find them on the From GM tab, newest first. A private note can be shared with the party."
    ],
    draw(st) {
      head("Playing online", "Share online");
      const f = swap(st, 5);
      const geo = shot("online", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) * (1 - f) });
      hl(geo, "links", st.a(1) * (st.i === 1 || st.i === 2 ? 1 - f : 0));
      hl(geo, "fromgm", st.a(3) * (st.i === 3 || st.i === 4 ? 1 - f : 0));
      const p = shot("players", AREA.x + 130, AREA.y + 20, AREA.w - 260, AREA.h - 40, { alpha: f });
      hl(p, "tabs", st.a(5, 1) * f); hl(p, "item", st.a(5, 1.6) * f);
    }
  },
  {
    title: "Healing, harvest and crafting",
    lines: [
      "After a fight, the Healing tab shows everyone's Health.",
      "For First Aid, pick the healer and the patient, tick the Medical Kit if one is used, and roll. Each patient gets one try a day.",
      "A full rest gives everyone five Health back.",
      "On Crafting and Harvest, a defeated creature can be harvested into the party's stores.",
      "Raw hide spoils after a few days, so craft it into gear in time. Broken gear can be repaired here too."
    ],
    draw(st) {
      head("Healing, harvest and crafting", "Healing  ·  Crafting & Harvest tabs");
      const f = swap(st, 3);
      const geo = shot("healing", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) * (1 - f) });
      hl(geo, "list", st.a(0, 1) * (st.i === 0 || st.i === 2 ? 1 - f : 0));
      hl(geo, "healer", st.a(1) * (st.i === 1 ? 1 : 0)); hl(geo, "kit", st.a(1, 1.4) * (st.i === 1 ? 1 : 0)); hl(geo, "result", st.a(1, 2) * (st.i === 1 ? 1 : 0));
      const h = shot("harvest", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: f });
      hl(h, "source", st.a(3, 1) * (st.i === 3 ? 1 : 0)); hl(h, "result", st.a(3, 1.6) * (st.i === 3 ? 1 : 0)); hl(h, "stores", st.a(4));
    }
  },
  {
    title: "Campaigns and the end of a session",
    lines: [
      "The Campaign tab runs the story. Starting a campaign sets the day, the season and the altitude.",
      "Next day moves the calendar on, applies planned events, and can roll an encounter.",
      "Threads are the story's moving parts, each with a clock. Adventure scenes have buttons that send their checks, hazards and fights to the right tab.",
      "The Players' view shows only what the party knows, to show on screen or print.",
      "At the end of a session, open the Session tab. The Practice table shows every skill's progress.",
      "End of session rolls learning from failure and raises skills. Then save to file, and you are ready for next time."
    ],
    draw(st) {
      head("Campaigns and the end of a session", "Campaign  ·  Session tabs");
      const f = swap(st, 4);
      const geo = shot("campaign", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: st.a(0) * (1 - f), crop: [0, 0, 1241, 560] });
      hl(geo, "today", st.a(0, 1) * (st.i <= 1 ? 1 - f : 0));
      const s = shot("session", AREA.x, AREA.y, AREA.w, AREA.h, { alpha: f, crop: [0, 0, 1256, 560] });
      hl(s, "practice", st.a(4, 1) * (st.i === 4 ? 1 : 0)); hl(s, "end", st.a(5));
    }
  }
];

// One part per scene, about a minute each.
const PARTS = SCENES.map((sc, i) => ({ title: sc.title, scenes: [i, i] }));
function partCard(n) {
  const p = PARTS[n - 1];
  return {
    title: `Part ${n}: ${p.title}`,
    lines: [`Primitive RPG, GM guide, part ${n}: ${p.title}.`],
    draw(st) {
      txt("PRIMITIVE RPG  ·  GM GUIDE", W / 2, 230, { size: 22, align: "center", color: C.dim, weight: "600", alpha: clamp(st.t / 0.6) });
      txt(`Part ${n}`, W / 2, 310, { size: 40, font: "head", align: "center", color: C.ochre, alpha: clamp(st.t / 0.6) });
      txt(p.title, W / 2, 390, { size: 60, font: "head", weight: "bold", align: "center", alpha: clamp((st.t - 0.2) / 0.6) });
      wolf(560, 430, 160, 0.35 * clamp(st.t / 1));
    }
  };
}

/** For build.js: the screenshots as images "shot:<name>", their sizes and boxes as ASSETS.shots. */
function assets(dir) {
  const fs = require("fs"), path = require("path");
  const sdir = path.join(dir, "build", "shots"), mf = path.join(sdir, "shots.json");
  if (!fs.existsSync(mf)) throw new Error("No screenshots: run node video/gm/capture.js first");
  const shots = JSON.parse(fs.readFileSync(mf, "utf8")), images = {};
  for (const k of Object.keys(shots)) images["shot:" + k] = "data:image/png;base64," + fs.readFileSync(path.join(sdir, k + ".png")).toString("base64");
  return { images, shots };
}

if (typeof module !== "undefined") module.exports = { SCENES, PARTS, partCard, assets, NAME: "primitive-rpg-gm-guide", TITLE: "Primitive RPG - GM Guide", PART_PREFIX: "primitive-rpg-gm" };

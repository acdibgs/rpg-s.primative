// RPG-Simple "Player's Page" video: the players' tools on the site (src/players.html), in six short parts.
// Built and played by video/tutorial (the same player and build script):
//   node video/players/capture.js                          screenshots of the real page (build/shots/)
//   node video/tutorial/build.js --video players --stills   one picture per scene to check (build/stills/)
//   node video/tutorial/build.js --video players --parts    the parts (build/parts/*.mp4 and .vtt)
// Each line is one narration clip and one subtitle: a string, or [subtitle, spoken text].
// draw(st): st.i = current line, st.a(k) = fade-in since line k began (see video/tutorial/scenes.js).
// shot(), hl(), chips() and chipsRight() are in video/tutorial/player.html.
// Facts from docs/tools.md (Online players' map, Turn and move requests, players' combat log, Player links, From GM).
"use strict";
const D100 = "D one hundred";
/** The screenshot sits on the right; the points on the left. */
const RIGHT = { x: 600, y: 160, w: 620, h: 430 };
function wolf(x, y, w, alpha) { img("wolf", x, y, w, w * 0.75, { alpha, sx: 250, sy: 10, sw: 220, sh: 165 }); }
/** Points down the left side: [text, line it appears on]; the current line's point is bright. */
function points(items, st, o = {}) {
  const { x = 70, y = 200, w = 490, size = 26 } = o;
  let yy = y;
  items.forEach(([s, k]) => {
    const a = st.a(k), lines = wrap(s, w - 30, size), now = st.i === k;
    if (a > 0) {
      g.save(); g.globalAlpha = a; g.fillStyle = now ? C.ochre : C.line; g.beginPath(); g.arc(x + 7, yy - 9, 6, 0, Math.PI * 2); g.fill(); g.restore();
      lines.forEach((ln, n) => txt(ln, x + 28, yy + n * 34, { size, alpha: a * (now ? 1 : 0.6), weight: now ? "600" : "" }));
    }
    yy += lines.length * 34 + 22;
  });
}
const swap = (st, k) => st.a(k, 0.5);
const on = (st, ...ks) => (ks.includes(st.i) ? 1 : 0);

const SCENES = [
  {
    title: "Your link",
    lines: [
      "This guide is for players. When your GM runs the game online, you get a link of your own.",
      "Open it on a phone, a tablet or a computer. There is nothing to install, and no account.",
      "Your page has three tabs: your character, the map, and notes from the GM.",
      "Keep your link to yourself. It is how the GM tool knows that it is you.",
      "Your character and the map are live while the GM tool is open. Notes from the GM can be read at any time.",
      "There is also a shared link, which shows the map only, for anyone watching."
    ],
    draw(st) {
      txt("RPG-SIMPLE", 70, 140, { size: 26, color: C.ochre, weight: "600", alpha: clamp(st.t / 0.8) });
      txt("Player's Page", 70, 205, { size: 64, font: "head", weight: "bold", alpha: clamp(st.t / 1.0) });
      points([["Your own link from the GM", 0], ["Phone, tablet or computer", 1], ["Character, Map, From GM", 2], ["Keep it to yourself", 3], ["Live while the GM tool is open", 4], ["Shared link: the map only", 5]], st, { y: 280 });
      const f = swap(st, 5);
      const c = shot("character", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: st.a(0) * (1 - f) });
      hl(c, "tabs", st.a(2) * on(st, 2, 4) * (1 - f)); hl(c, "who", st.a(3) * on(st, 3) * (1 - f));
      const m = shot("maplink", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: f });
      hl(m, "map", st.a(5, 1.2) * f);
    }
  },
  {
    title: "Your character",
    lines: [
      "The Character tab starts with your Health and how hurt you are, then your Movement, Armor and Slots.",
      "Your kit lists everything you carry, the slots it takes, and what it does.",
      "The bar shows your load. Up to ten slots costs you nothing. Carry more, and it starts to slow you down.",
      "Below are your fourteen skills in three groups, each with the Practice you have, and the Practice its next point needs.",
      "Only the GM changes Health, skills and Practice, and your page always shows the latest."
    ],
    draw(st) {
      head("Your character", "Character tab");
      points([["Health, Movement, Armor, Slots", 0], ["Your kit, and what each item does", 1], ["Your load", 2], ["Skills and Practice", 3], ["Changed by the GM, shown live", 4]], st);
      const f = swap(st, 3);
      const c = shot("character", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: st.a(0) * (1 - f) });
      hl(c, "who", st.a(0, 0.8) * on(st, 0) * (1 - f)); hl(c, "kit", st.a(1) * on(st, 1) * (1 - f)); hl(c, "load", st.a(2) * on(st, 2) * (1 - f));
      const s = shot("skills", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: f });
      hl(s, "skills", st.a(3, 1) * on(st, 3) * f);
    }
  },
  {
    title: "Your kit and notes",
    lines: [
      "You look after your own kit.",
      "Give hands an item to someone in the party. Drop leaves it behind.",
      "Pick up finds anything on the equipment and resources lists. Type a word, then press Pick up.",
      "Each change happens at once. The GM sees it in the log, and a message tells you it worked.",
      "Made a mistake? Undo takes back your last change.",
      "And My notes is yours to write in. It is saved with your character."
    ],
    draw(st) {
      head("Your kit and notes", "Character tab");
      points([["Give", 1], ["Drop", 1], ["Pick up", 2], ["At once, in the GM's log", 3], ["Undo", 4], ["My notes", 5]], st);
      const f = swap(st, 5);
      const k = shot("kitops", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: st.a(0) * (1 - f) });
      hl(k, "give", st.a(1) * on(st, 1) * (1 - f)); hl(k, "drop", st.a(1, 1.2) * on(st, 1) * (1 - f));
      hl(k, "pick", st.a(2) * on(st, 2) * (1 - f)); hl(k, "flash", st.a(3) * on(st, 3) * (1 - f)); hl(k, "undo", st.a(4) * on(st, 4) * (1 - f));
      const n = shot("notes", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: f });
      hl(n, "notes", st.a(5, 1) * f);
    }
  },
  {
    title: "Your turn on the map",
    lines: [
      "In a fight, your page opens on the Map tab. It shows the round, the turn order, and whose turn it is.",
      "On your turn, the green hexes show how far your Movement takes you.",
      "Tap a green hex, then press Ask the GM. Here, Nara asks to move to F7.",
      "The GM sees your request on their map, and moves you there, or tells you why not.",
      "Everyone sees the request in yellow. It goes when you move, or when the turn ends.",
      "Pale hexes are not seen yet. The GM reveals them as you go."
    ],
    draw(st) {
      head("Your turn on the map", "Map tab");
      points([["Round and turn order", 0], ["Green: where you can move", 1], ["Tap, then Ask the GM", 2], ["The GM moves you", 3], ["Yellow: the request", 4], ["Pale: not seen yet", 5]], st);
      const f = st.i === 3 ? st.a(3, 0.5) : st.i > 3 ? clamp(1 - st.a(4, 0.5)) : 0;
      const t = shot("turn", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: st.a(0) * (1 - f) });
      hl(t, "order", st.a(0, 1) * on(st, 0) * (1 - f)); hl(t, "map", st.a(1) * on(st, 1, 5) * (1 - f)); hl(t, "ask", st.a(2, 1) * on(st, 2, 4) * (1 - f));
      const r = shot("request", RIGHT.x - 20, RIGHT.y, RIGHT.w + 20, RIGHT.h, { alpha: f });
      hl(r, "side", st.a(3, 1.2) * f);
    }
  },
  {
    title: "Attacks and what happened",
    lines: [
      "Tap an enemy to see your attacks against it.",
      "For each weapon: the skill, the damage, the range, and the number to roll. Nara's bow needs 25 or under.",
      "Range is already counted in. The GM adds the rest, like cover, and the enemy's defence, which can lower how well you hit.",
      ["Roll your d100 and tell the GM, who makes the attack in the GM tool.", `Roll your ${D100} and tell the GM, who makes the attack in the GM tool.`],
      "Under the map, What happened tells the fight so far, newest first.",
      "You see only what your characters could see. What is hidden stays hidden."
    ],
    draw(st) {
      head("Attacks and what happened", "Map tab");
      points([["Tap an enemy", 0], ["The number to roll", 1], ["The GM adds cover and defence", 2], ["Roll, tell the GM", 3], ["What happened", 4], ["Only what you could see", 5]], st);
      const f = swap(st, 4);
      const m = shot("targetmap", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: st.a(0) * (1 - f) });
      hl(m, "target", st.a(0, 1) * on(st, 0, 1, 2, 3) * (1 - f));
      const t = shot("target", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: f });
      hl(t, "log", st.a(4, 1) * f);
    }
  },
  {
    title: "Notes from the GM",
    lines: [
      "The From GM tab holds the notes and pictures your GM sends.",
      "Some go to the whole party. Some are for you alone, marked Only you.",
      "New ones are marked New, and the page opens on them when you arrive.",
      "Filter them by All, Party, or Only me.",
      "A note for you alone can go to everyone: press Share with the party.",
      "Notes stay until the GM takes them away, so you can read them between sessions, even with the GM tool closed."
    ],
    draw(st) {
      head("Notes from the GM", "From GM tab");
      points([["Notes and pictures", 0], ["Party, or Only you", 1], ["New ones first", 2], ["All, Party, Only me", 3], ["Share with the party", 4], ["Read them any time", 5]], st);
      const s = shot("fromgm", RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, { alpha: st.a(0) });
      hl(s, "tabs", st.a(0, 1) * on(st, 0)); hl(s, "item", st.a(2) * on(st, 2)); hl(s, "filter", st.a(3) * on(st, 3)); hl(s, "share", st.a(4) * on(st, 4));
    }
  }
];

// One part per scene, about a minute each.
const PARTS = SCENES.map((sc, i) => ({ title: sc.title, scenes: [i, i] }));
function partCard(n) {
  const p = PARTS[n - 1];
  return {
    title: `Part ${n}: ${p.title}`,
    lines: [[`RPG-Simple, the player's page, part ${n}: ${p.title}.`, `R P G Simple, the player's page, part ${n}: ${p.title}.`]],
    draw(st) {
      txt("RPG-SIMPLE  ·  PLAYER'S PAGE", W / 2, 230, { size: 22, align: "center", color: C.dim, weight: "600", alpha: clamp(st.t / 0.6) });
      txt(`Part ${n}`, W / 2, 310, { size: 40, font: "head", align: "center", color: C.ochre, alpha: clamp(st.t / 0.6) });
      txt(p.title, W / 2, 390, { size: 60, font: "head", weight: "bold", align: "center", alpha: clamp((st.t - 0.2) / 0.6) });
      wolf(560, 430, 160, 0.35 * clamp(st.t / 1));
    }
  };
}

if (typeof module !== "undefined") module.exports = { SCENES, PARTS, partCard, NAME: "rpg-simple-players-page", TITLE: "RPG-Simple - The Player's Page", PART_PREFIX: "rpg-simple-players" };

// RPG-Simple "How to Play" tutorial video (Primitive setting): narration and pictures, one scene at a time.
// Each line is one narration clip and one subtitle. A line is either a string, or
// [subtitle, spoken text] when the speech engine needs help (for example "d100").
// draw(st) paints one frame. st.i = current line, st.a(k) = fade-in (0..1) since line k began,
// st.d(k) = seconds since line k began (negative before), st.p(k, s) = 0..1 over s seconds.
// Rules source: core/rules/rpg v0.4 core.md and settings/primitive/rules/rpg v0.4 training adventure.md.
"use strict";
const D100 = "D one hundred";
/** The cave-painting panel of the bestiary wolf art (settings/primitive/art/creatures/wolf.svg, panel 2). */
function wolf(x, y, w, alpha) { img("wolf", x, y, w, w * 0.75, { alpha, sx: 250, sy: 10, sw: 220, sh: 165 }); }
/** A row of chips, each placed after the last. items: [text, opts] */
function chips(items, x, y, gap = 16) { items.forEach(([s, o]) => { x += chip(s, x, y, o) + gap; }); }

const SCENES = [
  {
    title: "Title",
    lines: [
      ["Welcome to RPG-Simple, a skill-based tabletop roleplaying game.", "Welcome to R P G Simple, a skill-based tabletop roleplaying game."],
      "This video teaches you how to play, using version 0.4 of the rules.",
      "This video uses its first setting, Primitive: the Copper Age Alps, about five thousand three hundred years ago."
    ],
    draw(st) {
      wolf(890, 330, 340, 0.45 * st.a(0, 1.5));
      txt("RPG-Simple", W / 2, 230, { size: 104, font: "head", weight: "bold", align: "center", color: C.ochre, alpha: clamp(st.t / 1.2) });
      txt("How to Play", W / 2, 310, { size: 44, font: "head", align: "center", alpha: st.a(1) });
      txt("Rules version 0.4", W / 2, 360, { size: 26, align: "center", color: C.dim, alpha: st.a(1) });
      txt("Primitive: the Copper Age Alps, about 3300 BCE", W / 2, 420, { size: 30, align: "center", italic: true, alpha: st.a(2) });
    }
  },
  {
    title: "How a game works",
    lines: [
      "One player is the Game Master, or GM. Everyone else plays one character.",
      "The GM describes the world, and you say what your character does.",
      "When the outcome is uncertain, the GM names a skill, and you roll.",
      "There are no classes, no levels and no attributes. Your character is their skills.",
      "And every action, from climbing to fighting to talking, uses the same one roll."
    ],
    draw(st) {
      head("How a game works", "The basics");
      chip("1 Game Master", 70, 200, { alpha: st.a(0), color: C.ochre });
      chip("Players: one character each", 300, 200, { alpha: st.a(0) });
      const boxes = [["The GM", "describes the world", 1], ["You say", "what you do", 1], ["Uncertain?", "GM names a skill", 2], ["You roll", "d100", 2]];
      boxes.forEach(([a, b, k], n) => {
        const x = 70 + n * 290, al = st.a(k) * (k === 2 && n === 3 ? st.a(2, 1.4) : 1);
        panel(x, 260, 240, 120, { alpha: al });
        txt(a, x + 120, 308, { size: 30, align: "center", weight: "600", alpha: al, color: C.ochre });
        txt(b, x + 120, 348, { size: 24, align: "center", alpha: al });
        if (n < 3) arrow(x + 246, 320, x + 284, 320, { alpha: st.a(boxes[n + 1][2]) });
      });
      chips([["No classes", { alpha: st.a(3), color: C.dim }], ["No levels", { alpha: st.a(3), color: C.dim }], ["No attributes", { alpha: st.a(3), color: C.dim }],
        ["Just skills", { alpha: st.a(3, 1.2), color: C.dark, fill: C.ochre, stroke: null, weight: "600" }]], 70, 450);
      txt("One roll for everything.", 70, 540, { size: 34, font: "head", italic: true, alpha: st.a(4) });
    }
  },
  {
    title: "Your character",
    lines: [
      "Every character has 20 Health, and fourteen skills in three groups: physical, mental and social.",
      "To make a character, give one group plus ten, one group plus five, and one group nothing.",
      "That bonus goes on every skill in the group.",
      "Then share out fifteen more points among any skills you like.",
      "Finally, pick a starting package of gear, such as Hunter, Scout, Crafter, Healer or Gatherer.",
      "For your first game, you can take a ready-made character from the training adventure instead."
    ],
    draw(st) {
      head("Your character", "Character creation");
      chip("Health 20", 1080, 100, { alpha: st.a(0), color: C.dark, fill: C.green, stroke: null, weight: "600" });
      const groups = [
        ["Physical", 10, ["Move", "Jump", "Climb", "Sneak", "Strike", "Throw", "Dodge"]],
        ["Mental", 5, ["Track", "Survival", "Craft", "First Aid"]],
        ["Social", 0, ["Persuade", "Intimidate", "Deceive"]]
      ];
      const extra = { Strike: 8, Dodge: 5, Track: 2 };
      groups.forEach(([name, bonus, skills], c) => {
        const x = 70 + c * 300;
        panel(x, 165, 270, 330, { alpha: st.a(0) });
        txt(name, x + 20, 205, { size: 28, weight: "600", color: C.ochre, alpha: st.a(0) });
        chip(`+${bonus}`, x + 210, 196, { size: 22, alpha: st.a(1), color: C.dark, fill: C.ochre, stroke: null, weight: "600", align: "center" });
        skills.forEach((s, r) => {
          const y = 248 + r * 34;
          txt(s, x + 24, y, { size: 24, alpha: st.a(0) });
          const add = extra[s] ? Math.round(extra[s] * ease(st.p(3, 1.5))) : 0;
          txt(String(bonus + add), x + 240, y, { size: 24, align: "right", weight: "600", alpha: st.a(2), color: add ? C.green : C.ink });
        });
      });
      panel(990, 165, 220, 330, { alpha: st.a(3) });
      txt("+15 points", 1100, 215, { size: 30, align: "center", weight: "600", color: C.green, alpha: st.a(3) });
      ["Strike +8", "Dodge +5", "Track +2"].forEach((s, n) => txt(s, 1100, 270 + n * 40, { size: 24, align: "center", alpha: st.a(3, 0.5 + n * 0.4) }));
      txt("any skills", 1100, 420, { size: 22, align: "center", color: C.dim, alpha: st.a(3) });
      chips(["Hunter", "Scout", "Crafter", "Healer", "Gatherer"].map((s, n) => [s, { alpha: st.a(4, 0.4 + n * 0.25) }]), 70, 545);
      txt("or a ready-made hero", 800, 553, { size: 26, italic: true, color: C.ochre, alpha: st.a(5) });
    }
  },
  {
    title: "The roll",
    lines: [
      "Here is the one rule that runs the whole game.",
      ["Roll a d100: two ten-sided dice, read as a number from 1 to 100.", "Roll a " + D100 + ": two ten-sided dice, read as a number from 1 to 100."],
      "If the roll is equal to or under your skill, you succeed. If it is over, you fail.",
      "Say Nara has a Track skill of 35, and she rolls a 22.",
      "22 is under 35, so it's a success. The difference between them, 13, is called the margin.",
      "The margin decides how well it went."
    ],
    draw(st) {
      head("The roll", "The core mechanic");
      const rolled = st.d(3) >= 0;
      die(1040, 270, rolled ? 22 : 0, rolled ? st.p(3, 1.4) : ((Math.max(0, st.d(1)) / 1.6) % 1) * 0.99, { alpha: st.a(1), label: rolled ? "Nara rolls" : "d100" });
      txt("Roll ≤ Skill", 70, 240, { size: 58, font: "head", weight: "bold", color: C.green, alpha: st.a(2) });
      txt("success", 450, 240, { size: 34, color: C.green, alpha: st.a(2) });
      txt("Roll > Skill", 70, 310, { size: 58, font: "head", weight: "bold", color: C.red, alpha: st.a(2, 1) });
      txt("failure", 450, 310, { size: 34, color: C.red, alpha: st.a(2, 1) });
      chip("Nara  ·  Track 35", 70, 380, { alpha: st.a(3), color: C.ochre });
      // number line
      const x0 = 90, x1 = 1190, y = 490, X = v => x0 + (x1 - x0) * v / 100, al = st.a(4);
      if (al > 0) {
        g.save(); g.globalAlpha = al;
        g.fillStyle = C.green; g.globalAlpha = al * 0.35; g.fillRect(X(0), y - 10, X(35) - X(0), 20);
        g.fillStyle = C.red; g.fillRect(X(35), y - 10, X(100) - X(35), 20); g.restore();
        [0, 100].forEach(v => txt(String(v), X(v), y + 42, { size: 20, align: "center", color: C.dim, alpha: al }));
        txt("35 skill", X(35), y - 26, { size: 22, align: "center", color: C.ochre, weight: "600", alpha: al });
        g.save(); g.globalAlpha = al; g.fillStyle = C.ochre; g.fillRect(X(35) - 2, y - 16, 4, 32); g.fillStyle = C.blue; g.fillRect(X(22) - 2, y - 16, 4, 32); g.restore();
        txt("22 roll", X(22), y + 42, { size: 22, align: "center", color: C.blue, weight: "600", alpha: al });
        const m = st.a(4, 1.6);
        arrow(X(22), y + 62, X(35), y + 62, { color: C.green, alpha: m, headSize: 9 });
        txt("margin 13", X(28.5), y + 92, { size: 24, align: "center", color: C.green, weight: "600", alpha: m });
      }
      txt("Margin = how well it went", 330, 390, { size: 30, italic: true, font: "head", alpha: st.a(5) });
    }
  },
  {
    title: "Margins and tiers",
    lines: [
      "A margin of 0 to 9 is a Basic success. 10 to 29 is Good. 30 to 49 is Great. And 50 or more is Exceptional.",
      "Failures use the same bands: a Minor failure, a Failure, a Major failure, and a Critical failure.",
      "So Nara's margin of 13 is a Good success. She finds the trail, and also sees that Tarr is injured.",
      "Had she rolled a 61, she would have failed by 26. That's a plain Failure, and the party loses time.",
      "Skill, roll, margin, tier, outcome. That's the whole engine."
    ],
    draw(st) {
      head("Margins and tiers", "How well did it go?");
      const rows = [["Margin", "Success", "Failure"], ["0 - 9", "Basic", "Minor"], ["10 - 29", "Good", "Failure"], ["30 - 49", "Great", "Major"], ["50+", "Exceptional", "Critical"]];
      const dur = st.dur(0);
      table(70, 170, rows, {
        colW: [200, 260, 260], rowH: 56, size: 30,
        alpha: r => r === 0 ? st.a(0) : st.a(0, 0.3 + (r - 1) * dur / 4.5),
        cell: (r, c) => {
          if (c === 2 && r > 0) return { color: st.a(1) > 0 ? C.red : "rgba(0,0,0,0)" };
          if (c === 1 && r > 0) {
            const hl = r === 2 && st.i === 2;
            return { color: hl ? C.dark : C.green, fill: hl ? C.green : null, bold: hl };
          }
          return {};
        }
      });
      // failure column highlight
      if (st.i === 3) panel(532, 285, 256, 50, { fill: C.red, stroke: null, r: 8, alpha: st.a(3) }), txt("Failure", 546, 311, { size: 30, color: C.dark, base: "middle", weight: "600", alpha: st.a(3) });
      if (st.i >= 2) {
        const k = st.i === 2 ? 2 : 3, isFail = st.i === 3;
        if (st.i <= 3) {
          panel(840, 180, 380, 240, { alpha: st.a(k) });
          txt(isFail ? "Rolls 61" : "Rolls 22", 870, 230, { size: 32, weight: "600", alpha: st.a(k) });
          txt("Track 35", 870, 275, { size: 26, color: C.dim, alpha: st.a(k) });
          txt(isFail ? "fails by 26" : "margin 13", 870, 330, { size: 30, color: isFail ? C.red : C.green, alpha: st.a(k, 0.9) });
          txt(isFail ? "Failure: lose time" : "Good: trail + injury", 870, 380, { size: 26, weight: "600", alpha: st.a(k, 1.4) });
        }
      }
      const steps = ["Skill", "Roll", "Margin", "Tier", "Outcome"];
      steps.forEach((s, n) => {
        const x = 70 + n * 230, al = st.a(4, 0.3 + n * 0.45);
        chip(s, x, 530, { alpha: al, size: 28, fill: n === 4 ? C.ochre : C.panel, color: n === 4 ? C.dark : C.ink, weight: "600" });
        if (n < 4) arrow(x + 160, 530, x + 215, 530, { alpha: st.a(4, 0.3 + (n + 1) * 0.45) });
      });
    }
  },
  {
    title: "Difficulty and surroundings",
    lines: [
      "The GM can make a roll easier or harder by changing your skill for that roll.",
      "Easy adds 20. Difficult takes away 20. Extreme takes away 40. Only the hardest one counts.",
      "Following an old trail is Difficult, so Nara's Track of 35 becomes 15 for that roll.",
      "Surroundings move the tier instead. Good conditions raise a success by a tier, and bad ones lower it, by two tiers at most.",
      "They only move successes. A Basic success pushed lower becomes a failure, and a failure stays a failure.",
      "The right tool helps too. A Medical Kit adds a tier to a successful First Aid roll, and a log or a rope makes a river crossing one step easier."
    ],
    draw(st) {
      head("Difficulty and surroundings", "Changing the odds");
      table(70, 170, [["Difficulty", "Skill"], ["Easy", "+20"], ["Normal", "+0"], ["Difficult", "-20"], ["Extreme", "-40"]], {
        colW: [220, 140], rowH: 50, size: 28, align: ["left", "right"],
        alpha: r => r === 0 ? st.a(0) : st.a(1, 0.3 + r * 0.5),
        cell: (r) => (r === 3 && st.i === 2 ? { fill: C.ochre, color: C.dark, bold: true } : {})
      });
      if (st.a(2) > 0) {
        const p = ease(st.p(2, 2.5));
        txt("Track", 70, 470, { size: 30, alpha: st.a(2) });
        txt(String(Math.round(35 - 20 * p)), 170, 470, { size: 40, weight: "bold", color: p >= 1 ? C.ochre : C.ink, alpha: st.a(2) });
        txt("for this roll", 240, 470, { size: 24, color: C.dim, alpha: st.a(2, 2) });
      }
      // tier ladder
      const tiers = ["Exceptional", "Great", "Good", "Basic", "Failure"]; const lx = 620, ly = 180;
      tiers.forEach((s, n) => {
        const fail = n === 4;
        panel(lx, ly + n * 58, 230, 48, { alpha: st.a(3), fill: fail ? "#3a2420" : C.panel, stroke: fail ? C.red : C.line });
        txt(s, lx + 115, ly + n * 58 + 25, { size: 24, align: "center", base: "middle", alpha: st.a(3), color: fail ? C.red : C.ink });
      });
      panel(lx - 4, ly + 2 * 58 - 4, 238, 56, { alpha: st.a(3), fill: null, stroke: C.ochre, lw: 3 });
      arrow(lx + 260, ly + 2 * 58 + 18, lx + 260, ly + 1 * 58 + 30, { color: C.green, alpha: st.a(3, 1) });
      txt("good conditions: +1 tier", lx + 280, ly + 1 * 58 + 32, { size: 22, color: C.green, alpha: st.a(3, 1) });
      arrow(lx + 260, ly + 2 * 58 + 30, lx + 260, ly + 3 * 58 + 18, { color: C.red, alpha: st.a(3, 2) });
      txt("bad conditions: -1 tier", lx + 280, ly + 3 * 58 + 32, { size: 22, color: C.red, alpha: st.a(3, 2) });
      txt("(2 tiers at most)", lx + 280, ly + 2 * 58 + 32, { size: 20, color: C.dim, alpha: st.a(3, 2.5) });
      if (st.a(4) > 0) {
        arrow(lx - 20, ly + 3 * 58 + 24, lx - 20, ly + 4 * 58 + 24, { color: C.red, alpha: st.a(4, 1) });
        txt("Basic -1 = failure", lx + 290, ly + 4 * 58 + 30, { size: 22, color: C.red, weight: "600", alpha: st.a(4, 1) });
      }
      chip("Medical Kit: +1 tier to First Aid", 70, 545, { alpha: st.a(5, 0.6), size: 22 });
      chip("Log or rope: river one step easier", 520, 545, { alpha: st.a(5, 2.5), size: 22 });
    }
  },
  {
    title: "Noticing and choices",
    lines: [
      "There is no perception roll. You notice whatever a sensible person would.",
      "You only roll to understand what you find: tracks with Track, weather with Survival, and an injury with First Aid.",
      "And there is usually more than one way through. Running, hiding, talking or scaring a beast off is often safer than a fight."
    ],
    draw(st) {
      head("Noticing and choices", "No perception roll");
      txt("You notice what any sensible person would.", 70, 215, { size: 34, font: "head", italic: true, alpha: st.a(0) });
      [["Tracks", "Track"], ["Weather", "Survival"], ["An injury", "First Aid"]].forEach(([a, b], n) => {
        const x = 70 + n * 380, al = st.a(1, 0.5 + n * 1.1);
        panel(x, 260, 340, 130, { alpha: al });
        txt(a, x + 30, 315, { size: 32, weight: "600", alpha: al });
        txt("read with " + b, x + 30, 360, { size: 26, color: C.ochre, alpha: al });
      });
      chips([...["Run", "Hide", "Talk", "Scare it off"].map((s, n) => [s, { alpha: st.a(2, 0.4 + n * 0.5), color: C.green }]), ["Fight", { alpha: st.a(2, 2.6) * 0.8, color: C.dim }]], 70, 480);
      txt("More than one way through.", 70, 560, { size: 28, italic: true, color: C.dim, alpha: st.a(2, 1.5) });
    }
  },
  {
    title: "Fights: turns and moving",
    lines: [
      ["When a fight starts, everyone rolls a d100 once. The lowest roll goes first.", "When a fight starts, everyone rolls a " + D100 + " once. The lowest roll goes first."],
      "That order then stays the same for the whole fight.",
      "On your turn, you get one move and one action.",
      "The map is made of hexes. A character moves three hexes on open ground, two on difficult ground, and one on extreme ground.",
      "Some actions, like a long climb or treating a wound, take your whole turn.",
      "If the GM shares an online map, open your own link. On your turn, tap a green hex to ask to move there."
    ],
    draw(st) {
      head("Fights: turns and moving", "Initiative");
      const roll = [["Karr", 83], ["Nara", 48], ["Wolf", 12], ["Dren", 27]];
      const sorted = [...roll].sort((a, b) => a[1] - b[1]); const p = ease(st.p(0, 1.2) > 0 ? clamp((st.d(0) - 2.2) / 1.2) : 0);
      roll.forEach(([n, v], k) => {
        const y0 = 190 + k * 64, y1 = 190 + sorted.findIndex(s => s[0] === n) * 64, y = lerp(y0, y1, p), al = st.a(0);
        panel(70, y, 380, 52, { alpha: al, fill: n === "Wolf" ? "#3a2a22" : C.panel });
        txt(n, 92, y + 27, { size: 26, base: "middle", weight: "600", alpha: al, color: n === "Wolf" ? C.red : C.ink });
        txt(String(v), 430, y + 27, { size: 26, base: "middle", align: "right", alpha: al, color: C.ochre });
        if (p >= 1) txt(String(sorted.findIndex(s => s[0] === n) + 1), 50, y + 27, { size: 22, base: "middle", align: "center", color: C.dim, alpha: al });
      });
      txt("lowest first, order fixed", 70, 480, { size: 26, italic: true, color: C.ochre, alpha: st.a(1) });
      chip("1 move", 70, 540, { alpha: st.a(2), color: C.blue, weight: "600" });
      chip("1 action", 210, 540, { alpha: st.a(2, 0.9), color: C.ochre, weight: "600" });
      // hex map
      const R = 29, ox = 590, oy = 195, al = st.a(2);
      const terrain = (c, r) => (c === 6 && r <= 2) || (c === 7 && r <= 1) ? "snow" : (r >= 4 && c >= 4) ? "scree" : "open";
      for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) {
        const [x, y] = hexXY(c, r, ox, oy, R); const tr = terrain(c, r);
        const path = st.i >= 3 && r === 3 && c >= 1 && c <= 4;
        hex(x, y, R - 1, { alpha: al, fill: tr === "snow" ? "#5d6670" : tr === "scree" ? "#4a4133" : path ? "#3d4a2e" : "#2f2a20" });
      }
      const pm = ease(clamp((st.d(3) - 0.8) / 2));
      const [dx0, dy0] = hexXY(1, 3, ox, oy, R), [dx1] = hexXY(4, 3, ox, oy, R);
      token(lerp(dx0, dx1, st.d(3) >= 0 ? pm : 0), dy0, "D", { alpha: al, color: C.blue, r: 20 });
      const [wx, wy] = hexXY(5, 3, ox, oy, R); token(wx, wy, "W", { alpha: al, color: C.red, r: 20 });
      if (st.a(3) > 0) {
        [["Open", "3 hexes", "#2f2a20"], ["Difficult", "2 hexes", "#4a4133"], ["Extreme", "1 hex", "#5d6670"]].forEach(([a, b, f], n) => {
          const x = 570 + n * 210, y = 488, al2 = st.a(3, 1.5 + n * 0.6);
          hex(x + 14, y, 14, { fill: f, alpha: al2 }); txt(`${a}: ${b}`, x + 36, y + 8, { size: 22, alpha: al2 });
        });
      }
      txt("Whole turn: long climb, treating a wound", 570, 540, { size: 22, color: C.dim, alpha: st.a(4) });
      txt("Your own link: tap a green hex on your turn", 570, 575, { size: 22, color: C.blue, alpha: st.a(5) });
    }
  },
  {
    title: "Attacking",
    lines: [
      "To attack, roll Strike up close, or Throw at range. Only the attacker rolls.",
      "The defender's Dodge gives Resistance. Under 25 is none. 25 to 49 is one. 50 to 74 is two. And 75 or more is three.",
      "Each point of Resistance lowers your success by one tier. Below Basic, it's a miss.",
      "Dren the Warrior has Strike 30. He attacks a wolf with Dodge 40, which gives Resistance 1.",
      "Dren rolls a 4. That's a margin of 26: a Good success.",
      "Resistance drops it one tier, to Basic. It still hits."
    ],
    draw(st) {
      head("Attacking", "Only the attacker rolls");
      chip("Strike: up close", 70, 190, { alpha: st.a(0), color: C.ochre });
      chip("Throw: at range", 300, 190, { alpha: st.a(0, 1.2), color: C.ochre });
      table(70, 235, [["Defender's Dodge", "Resistance"], ["0 - 24", "0"], ["25 - 49", "1"], ["50 - 74", "2"], ["75+", "3"]], {
        colW: [260, 170], rowH: 44, size: 26, align: ["left", "center"],
        alpha: r => r === 0 ? st.a(1) : st.a(1, 0.6 + r * 0.9),
        cell: r => (r === 2 && st.i >= 3 ? { fill: C.ochre, color: C.dark, bold: true } : {})
      });
      // ladder
      const steps = ["Miss", "Basic", "Good", "Great", "Exc."]; const lx = 70, ly = 505;
      steps.forEach((s, n) => {
        panel(lx + n * 106, ly, 96, 46, { alpha: st.a(2), fill: n === 0 ? "#3a2420" : C.panel, stroke: n === 0 ? C.red : C.line });
        txt(s, lx + n * 106 + 48, ly + 24, { size: 21, align: "center", base: "middle", alpha: st.a(2), color: n === 0 ? C.red : C.ink });
      });
      txt("each Resistance: one step left", lx, ly + 78, { size: 20, color: C.dim, alpha: st.a(2) * (st.i < 4 ? 1 : 0) });
      if (st.i >= 4) {
        const pos = st.i >= 5 ? lerp(2, 1, ease(st.p(5, 1.2))) : 2;
        const mx = lx + pos * 106 + 48;
        g.save(); g.globalAlpha = st.a(4, 1.8); g.strokeStyle = C.green; g.lineWidth = 4; rrect(mx - 50, ly - 4, 100, 54, 10); g.stroke(); g.restore();
        if (st.i >= 5) txt("HIT", lx + 106 + 48, ly - 18, { size: 26, align: "center", weight: "bold", color: C.green, alpha: st.a(5, 1.6) });
      }
      // example card
      const al = st.a(3);
      panel(640, 175, 570, 400, { alpha: al });
      txt("Dren", 670, 225, { size: 32, weight: "600", alpha: al, color: C.blue });
      txt("Strike 30, club 6", 670, 260, { size: 22, color: C.dim, alpha: al });
      txt("Wolf", 1180, 225, { size: 32, weight: "600", align: "right", alpha: al, color: C.red });
      txt("Dodge 40: Resistance 1", 1180, 260, { size: 22, align: "right", color: C.dim, alpha: al });
      wolf(1040, 280, 140, al * 0.9);
      die(760, 400, 4, st.d(4) >= 0 ? st.p(4, 1.2) : 0.01, { alpha: st.a(4), size: 100, label: "" });
      txt("4 vs 30: margin 26", 880, 420, { size: 26, alpha: st.a(4, 1.6) });
      txt("Good", 880, 460, { size: 28, weight: "600", color: C.green, alpha: st.a(4, 1.8) });
      txt("- 1 tier = Basic hit", 960, 460, { size: 28, weight: "600", alpha: st.a(5, 0.8) });
    }
  },
  {
    title: "Damage",
    lines: [
      "Damage is the weapon's damage, plus 1 for Good, 2 for Great, or 3 for Exceptional, minus the target's Armor.",
      "Dren's club does 6. A Basic hit adds nothing, and the wolf has no armor. So that's 6 damage, and the wolf drops from 18 Health to 12.",
      "Now the wolf bites back. Its Strike is 50, and Dren's Dodge of 25 gives Resistance 1.",
      "It rolls a 12, for a margin of 38. That's Great, lowered to Good.",
      "The bite does 5, plus 1 for Good, minus 2 for Dren's thick hide armor. Dren takes 4."
    ],
    draw(st) {
      head("Damage", "Hitting hard");
      const parts = [["Weapon damage", C.ink], ["+ tier bonus", C.green], ["- Armor", C.red]];
      let x = 70; parts.forEach(([s, col], n) => { x += txt(s, x, 210, { size: 38, font: "head", weight: "bold", color: col, alpha: st.a(0, 0.5 + n * 1.5) }) + 24; });
      txt("Basic +0   Good +1   Great +2   Exceptional +3   (never below 0)", 70, 255, { size: 22, color: C.dim, alpha: st.a(0, 3) });
      // Dren hits wolf
      const a1 = st.a(1);
      panel(70, 290, 540, 270, { alpha: a1 });
      txt("Dren hits the wolf", 95, 335, { size: 28, weight: "600", alpha: a1 });
      txt("6 + 0 - 0 = 6", 95, 395, { size: 40, font: "head", weight: "bold", color: C.ochre, alpha: st.a(1, 1.5) });
      const wolfHp = 18 - 6 * ease(clamp((st.d(1) - 5.5) / 1.2));
      hpBar(95, 470, 360, st.d(1) >= 0 ? wolfHp : 18, 18, { alpha: a1, label: "Wolf Health" });
      // wolf bites back
      const a2 = st.a(2);
      panel(670, 290, 540, 270, { alpha: a2 });
      txt("The wolf bites back", 695, 335, { size: 28, weight: "600", alpha: a2 });
      txt("Strike 50 vs Dodge 25: Resistance 1", 695, 372, { size: 21, color: C.dim, alpha: a2 });
      die(1140, 352, 12, st.d(3) >= 0 ? st.p(3, 1.1) : 0.01, { alpha: st.a(3), size: 64, label: "" });
      txt("margin 38: Great, now Good", 695, 410, { size: 23, color: C.green, alpha: st.a(3, 1.5) });
      txt("5 + 1 - 2 = 4", 695, 455, { size: 36, font: "head", weight: "bold", color: C.ochre, alpha: st.a(4, 1.2) });
      const drenHp = 20 - 4 * ease(clamp((st.d(4) - 4) / 1.2));
      hpBar(695, 505, 360, st.d(4) >= 0 ? drenHp : 20, 20, { alpha: a2, label: "Dren Health", h: 26 });
    }
  },
  {
    title: "Health",
    lines: [
      "As your Health drops, you get worse.",
      "16 to 20 is Healthy, and 11 to 15 is Hurt. Neither has any effect.",
      "6 to 10 is Wounded, and you lose one hex of Movement.",
      "1 to 5 is Critical. Each turn, you may move or act, but not both.",
      "At 0 you are Incapacitated and can do nothing. Any more damage kills.",
      "Big creatures have more Health, so the GM scales these bands to fit them."
    ],
    draw(st) {
      head("Health", "Every character has 20");
      const rows = [["16 - 20", "Healthy", "no effect", C.green, 1], ["11 - 15", "Hurt", "no effect", "#c4b45a", 1], ["6 - 10", "Wounded", "lose 1 Movement", C.ochre, 2], ["1 - 5", "Critical", "move or act, not both", C.red, 3], ["0", "Incapacitated", "can't act; more damage kills", "#8a3a2a", 4]];
      rows.forEach(([r, s, e, col, k], n) => {
        const y = 175 + n * 66, al = st.a(k, 0.5 + (n === 1 ? 1.5 : 0)), cur = st.i === k;
        panel(70, y, 760, 56, { alpha: al, stroke: cur ? col : C.line, lw: cur ? 3 : 2 });
        panel(80, y + 10, 16, 36, { alpha: al, fill: col, stroke: null, r: 4 });
        txt(r, 115, y + 30, { size: 26, base: "middle", alpha: al, weight: "600" });
        txt(s, 250, y + 30, { size: 26, base: "middle", alpha: al, color: col, weight: "600" });
        txt(e, 470, y + 30, { size: 24, base: "middle", alpha: al });
      });
      const hp = st.i <= 1 ? lerp(20, 12, ease(st.p(1, 3))) : st.i === 2 ? 8 : st.i === 3 ? 3 : 0;
      hpBar(880, 220, 260, st.i >= 1 ? hp : 20, 20, { alpha: st.a(0), label: "Health" });
      if (st.a(5) > 0) {
        panel(880, 330, 330, 180, { alpha: st.a(5) });
        txt("Bear: 50 Health", 905, 375, { size: 26, weight: "600", alpha: st.a(5) });
        txt("at 12: 12 x 20 / 50", 905, 420, { size: 22, color: C.dim, alpha: st.a(5, 1.2) });
        txt("counts as 5: Critical", 905, 465, { size: 24, color: C.red, alpha: st.a(5, 2) });
      }
    }
  },
  {
    title: "Healing",
    lines: [
      "Once a day, each patient can be treated with First Aid.",
      "A success heals 1, 2, 3 or 4 Health, by tier. A failure uses up that day's try.",
      "A full rest heals 5 more, and the two add up.",
      "Someone at 0 Health needs a successful First Aid before rest can help them."
    ],
    draw(st) {
      head("Healing", "First Aid and rest");
      chip("First Aid: once a day per patient", 70, 195, { alpha: st.a(0), color: C.ochre });
      table(70, 240, [["First Aid result", "Heals"], ["Basic", "+1"], ["Good", "+2"], ["Great", "+3"], ["Exceptional", "+4"]], {
        colW: [260, 120], rowH: 46, size: 26, align: ["left", "center"],
        alpha: r => r === 0 ? st.a(1) : st.a(1, 0.4 + r * 0.6),
        cell: r => (r === 2 && st.i === 2 ? { fill: C.green, color: C.dark, bold: true } : {})
      });
      txt("Failure: no more tries today", 70, 500, { size: 22, color: C.red, alpha: st.a(1, 3.5) });
      chip("Full rest: +5", 560, 195, { alpha: st.a(2), color: C.green, weight: "600" });
      const p1 = ease(clamp((st.d(2) - 0.5) / 1)), p2 = ease(clamp((st.d(2) - 2) / 1.2));
      const hp = 9 + 2 * p1 + 5 * p2;
      hpBar(560, 280, 400, st.d(2) >= 0 ? hp : 9, 20, { alpha: st.a(2), label: "Good First Aid +2, then rest +5" });
      panel(560, 400, 650, 110, { alpha: st.a(3), stroke: C.red });
      txt("At 0 Health:", 590, 445, { size: 26, weight: "600", color: C.red, alpha: st.a(3) });
      txt("First Aid first, then rest can help.", 590, 485, { size: 26, alpha: st.a(3) });
    }
  },
  {
    title: "Getting better",
    lines: [
      "There are no levels. Skills improve by being used.",
      "When you use a skill in a way that matters, mark one Practice point for it. That's at most one per skill in each encounter.",
      "Repetitive, trivial or risk-free actions earn nothing.",
      "At the end of the session, roll each skill that failed at least once. If you roll under it, gain one more Practice point. You learn from failure.",
      "To raise a skill by one, you need Practice equal to the new level.",
      "Track 24 with 27 Practice rises to 25, and keeps the 2 left over. Skills top out at 100."
    ],
    draw(st) {
      head("Getting better", "Practice");
      chip("+1 Practice per skill, per encounter", 70, 200, { alpha: st.a(1), color: C.green });
      chips(["Repetitive", "Trivial", "Risk-free"].map((s, n) => [s + ": nothing", { alpha: st.a(2, 0.4 + n * 0.5), color: C.dim, size: 22 }]), 70, 270, 12);
      panel(70, 330, 540, 150, { alpha: st.a(3) });
      txt("End of session", 95, 375, { size: 26, weight: "600", color: C.ochre, alpha: st.a(3) });
      txt("Roll each skill that failed.", 95, 415, { size: 24, alpha: st.a(3, 1) });
      txt("Under it: +1 Practice", 95, 455, { size: 24, color: C.green, alpha: st.a(3, 2) });
      // advancement
      txt("Next level costs its own number", 680, 210, { size: 26, weight: "600", alpha: st.a(4) });
      txt("24 to 25: 25 Practice", 680, 250, { size: 24, color: C.dim, alpha: st.a(4, 1) });
      const al = st.a(5), up = st.d(5) >= 2.5;
      panel(680, 300, 520, 180, { alpha: al });
      txt(up ? "Track 25" : "Track 24", 705, 350, { size: 34, weight: "bold", alpha: al, color: up ? C.green : C.ink });
      const prac = up ? 2 : 27, need = up ? 26 : 25;
      txt(`Practice ${prac} / ${need}`, 1180, 350, { size: 24, align: "right", alpha: al, color: C.dim });
      panel(705, 385, 470, 26, { alpha: al, fill: C.dark, r: 8 });
      panel(708, 388, 464 * Math.min(1, prac / need), 20, { alpha: al, fill: up ? C.ochre : C.green, stroke: null, r: 6 });
      txt("leftover is kept", 705, 450, { size: 22, italic: true, color: C.ochre, alpha: up ? al : 0 });
      chip("Cap: 100", 70, 545, { alpha: st.a(5, 4), color: C.ochre });
    }
  },
  {
    title: "Gear and load",
    lines: [
      "Skills decide what you can do. Equipment decides how well it works.",
      "Weapons do 1 to 6 damage. Spears and staffs reach two hexes, and spears, bows and slings can strike from a distance.",
      "Beyond a weapon's range the shot is Difficult, beyond twice the range it's Extreme, and past three times, impossible.",
      "Armor runs from 0 for none to 3 for reinforced hide, and it simply takes that much off every hit.",
      "You can carry 10 slots of gear without trouble. 11 to 15 slots is Encumbered: minus one Movement. 16 or more is Overloaded: move or act each turn, not both.",
      "Copper weapons hit no harder than stone, but copper holds its edge, and it is worth a great deal in trade."
    ],
    draw(st) {
      head("Gear and load", "Equipment");
      table(70, 165, [["Weapon", "Dmg", "Reach / Range"], ["Club, stone or copper axe", "6", "1"], ["Spear", "5", "2 / 5"], ["Bow", "5", "range 10"], ["Sling", "4", "range 8"], ["Staff", "4", "2"], ["Flint knife", "4", "1"]], {
        colW: [330, 80, 170], rowH: 42, size: 23, align: ["left", "center", "left"],
        alpha: r => st.a(1, 0.3 + r * 0.35)
      });
      const rg = [["in range", "Normal", C.green], ["to x2", "-20", C.ochre], ["to x3", "-40", C.red], ["beyond", "no", "#8a3a2a"]];
      rg.forEach(([a, b, col], n) => {
        const x = 700 + n * 128, al = st.a(2, 0.4 + n * 0.8);
        panel(x, 165, 118, 74, { alpha: al, stroke: col });
        txt(a, x + 59, 194, { size: 20, align: "center", color: C.dim, alpha: al });
        txt(b, x + 59, 224, { size: 24, align: "center", weight: "600", color: col, alpha: al });
      });
      [["None", 0], ["Hide", 1], ["Thick hide", 2], ["Reinforced", 3]].forEach(([s, v], n) => {
        const x = 700 + n * 128, al = st.a(3, 0.4 + n * 0.5);
        txt(s, x + 59, 285, { size: 20, align: "center", color: C.dim, alpha: al });
        txt("Armor " + v, x + 59, 315, { size: 24, align: "center", weight: "600", alpha: al });
      });
      // slots bar
      const bx = 700, by = 375, bw = 500, al = st.a(4);
      const segs = [[0, 10, C.green, "0 - 10", "fine"], [10, 15, C.ochre, "11 - 15", "Encumbered"], [15, 20, C.red, "16+", "Overloaded"]];
      segs.forEach(([a, b, col, s, name], n) => {
        const x = bx + bw * a / 20, w = bw * (b - a) / 20, al2 = st.a(4, 0.5 + n * 1.8);
        panel(x + 2, by, w - 4, 34, { alpha: al2, fill: col, stroke: null, r: 6 });
        txt(s, x + w / 2, by + 18, { size: 20, align: "center", base: "middle", weight: "600", color: C.dark, alpha: al2 });
        txt(name, x + w / 2, by + 62, { size: 20, align: "center", alpha: al2 });
      });
      txt("Slots", bx, by - 12, { size: 22, color: C.dim, alpha: al });
      chip("Copper: no sharper, worth a fortune", 700, 545, { alpha: st.a(5), color: "#d98c4a", size: 22 });
    }
  },
  {
    title: "Your first adventure",
    lines: [
      "The training adventure, The Lost Hunter, is the best place to start.",
      "A young hunter named Tarr has not come home, and you have until dark to find him.",
      "Four ready characters are waiting: Karr the Hunter, Nara the Scout, Dren the Warrior, and Sela the Healer.",
      "You will read the signs, follow a trail, cross a river, face a wolf, and bring Tarr home.",
      "GMs will find the bestiary, the GM tool and a combat simulator on the project site.",
      "Gather your friends, grab your dice, and good hunting."
    ],
    hold: 1.5,
    draw(st) {
      head("The Lost Hunter", "Your first adventure");
      txt("Find Tarr and bring him home before dark.", 70, 205, { size: 32, font: "head", italic: true, alpha: st.a(1) });
      const heroes = [["Karr", "Hunter", "Track 30, Throw 25", "Spear"], ["Nara", "Scout", "Move 25, Climb 25", "Bow"], ["Dren", "Warrior", "Strike 30, Dodge 25", "Club, spear"], ["Sela", "Healer", "First Aid 30", "Staff, Medical Kit"]];
      heroes.forEach(([n, r, sk, gear], k) => {
        const x = 70 + k * 290, al = st.a(2, 0.5 + k * 1.1);
        panel(x, 240, 270, 170, { alpha: al });
        txt(n, x + 22, 285, { size: 30, weight: "600", alpha: al, color: C.ochre });
        txt("the " + r, x + 22, 318, { size: 22, color: C.dim, alpha: al });
        txt(sk, x + 22, 356, { size: 20, alpha: al });
        txt(gear, x + 22, 388, { size: 20, color: C.dim, alpha: al });
      });
      ["Discovery", "Tracking", "River", "Wolf", "Home"].forEach((s, n) => {
        const x = 70 + n * 215, al = st.a(3, 0.3 + n * 0.8);
        chip(s, x, 455, { alpha: al, size: 22, color: n === 3 ? C.red : C.ink });
        if (n < 4) arrow(x + 150, 455, x + 200, 455, { alpha: st.a(3, 0.3 + (n + 1) * 0.8), headSize: 9 });
      });
      txt("Bestiary  ·  GM tool  ·  Combat simulator", 70, 525, { size: 24, color: C.blue, alpha: st.a(4) });
      const e = st.a(5, 1.2);
      if (e > 0) { g.save(); g.fillStyle = `rgba(24,21,16,${e})`; g.fillRect(0, 0, W, H); g.restore(); }
      txt("Good hunting.", W / 2, 300, { size: 88, font: "head", weight: "bold", align: "center", color: C.ochre, alpha: e });
      txt("RPG-Simple  ·  rules v0.4", W / 2, 370, { size: 26, align: "center", color: C.dim, alpha: e });
      wolf(530, 400, 220, 0.6 * e);
    }
  }
];

// The short videos: about a minute each, whole scenes only (first and last scene index).
const PARTS = [
  { title: "Welcome", scenes: [0, 1] },
  { title: "Your character and the roll", scenes: [2, 3] },
  { title: "Margins and tiers", scenes: [4, 4] },
  { title: "Difficulty and surroundings", scenes: [5, 5] },
  { title: "Noticing, turns and moving", scenes: [6, 7] },
  { title: "Attacking", scenes: [8, 8] },
  { title: "Damage and health", scenes: [9, 10] },
  { title: "Healing and getting better", scenes: [11, 12] },
  { title: "Gear and load", scenes: [13, 13] },
  { title: "Your first adventure", scenes: [14, 14] }
];

/** The title card that opens part n (1-based). */
function partCard(n) {
  const p = PARTS[n - 1];
  return {
    title: `Part ${n}: ${p.title}`,
    lines: [[`RPG-Simple, part ${n}: ${p.title}.`, `R P G Simple, part ${n}: ${p.title}.`]],
    draw(st) {
      txt("RPG-SIMPLE  ·  HOW TO PLAY", W / 2, 230, { size: 22, align: "center", color: C.dim, weight: "600", alpha: clamp(st.t / 0.6) });
      txt(`Part ${n}`, W / 2, 310, { size: 40, font: "head", align: "center", color: C.ochre, alpha: clamp(st.t / 0.6) });
      txt(p.title, W / 2, 390, { size: 64, font: "head", weight: "bold", align: "center", alpha: clamp((st.t - 0.2) / 0.6) });
      wolf(560, 430, 160, 0.35 * clamp(st.t / 1));
    }
  };
}

if (typeof module !== "undefined") module.exports = { SCENES, PARTS, partCard };

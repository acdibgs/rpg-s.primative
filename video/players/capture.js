// Screenshots of the real players' page (src/players.html) for the players' video (video/players/scenes.js).
//   node video/players/capture.js
// Serves src/ on a local port, plays a Lost Hunter fight in the latest GM tool, and takes what the GM tool
// would send to Nara's page (its own playerState() and playersMapState(), after a real Give from her kit).
// Then it shows that in the players' page, so every number on screen is the tool's own. From GM items come
// from a stand-in for the server: nothing is sent anywhere. Writes build/shots/<name>.png and shots.json.
"use strict";
const path = require("path");
const { session, latestGmTool } = require("../tutorial/shots");

const ROOT = path.join(__dirname, "..", ".."), OUT = path.join(__dirname, "build", "shots");
const ROOM = "m3eb1bd439947eb76", ME = "p00112233aabbccdd";

// The From GM list, as /api/from-gm gives it to Nara's link.
const FROM_GM = [
  { id: "fg0000000003", title: "Wolf tracks at the ford", text: "Fresh prints in the mud, heading upstream. One animal, alone.", art: "wolf", to: "party", sharedBy: "Karr the Hunter", ago: 5 },
  { id: "fg0000000002", title: "What Nara saw", text: "A torn strip of leather on a thornbush, high on the bank. Only you noticed it.", art: "", to: "me", sharedBy: "", ago: 8 },
  { id: "fg0000000001", title: "Tarr's mother", text: "Tarr went hunting near the river yesterday and never came home. Bring him back before dark.", art: "", to: "party", sharedBy: "", ago: 60 }
];
const PLAYERS_PRE = `window.PLAYERS_NO_START = true;
  const fg = ${JSON.stringify(FROM_GM)}.map(it => ({ ...it, at: Date.now() - it.ago * 60000 }));
  window.fetch = async (u, o) => ({ ok: true, status: 200, json: async () => (String(u).includes("from-gm") ? { items: fg } : {}) });`;

async function main() {
  await session({ out: OUT, width: 1280, height: 900, scale: 1.5, serve: path.join(ROOT, "src") }, async ({ ev, open, shoot, viewport, url }) => {
    // ---------- The GM side: a party, a Give from Nara's page, then the wolf fight on Nara's turn.
    const gm = path.relative(path.join(ROOT, "src"), latestGmTool(ROOT)).replace(/\\/g, "/");
    console.log("GM tool: src/" + gm);
    await open(`${url}/${gm}`, "typeof S !== 'undefined' && typeof renderAll === 'function' && document.readyState === 'complete'");
    const data = JSON.parse(await ev(`(() => {
      localStorage.clear(); S = freshState(); window.confirm = () => true; window.alert = () => {}; window.open = () => null;
      renderAll(); $("cpPick").value = "lost_hunter"; startCampaign(); addPregens(); commit();
      const who = n => S.party.find(c => c.name.startsWith(n)), nara = who("Nara"), karr = who("Karr");
      nara.notes = "Tarr: young hunter, went to the river yesterday.\\nHis mother says he carries a red-dyed quiver.";
      const kit = nara.items.find(it => CAT[it.id].name === "Survival Kit");
      playerKit(nara, { op: "give", item: kit.id, to: karr.id });
      const before = playerState(nara);

      // The fight: tokens on the map, a river and mist on the right.
      switchTab("combat"); $("cbName").value = "The wolf"; $("cbCreature").value = "wolf"; $("cbCount").value = "1"; addEnemy(); startCombat();
      const c = S.combat, units = Object.values(c.units), key = u => (u.ref ? "c:" + u.ref : "u:" + u.id);
      const unit = n => units.find(u => u.ref && charById(u.ref).name.startsWith(n)), wolf = units.find(u => u.side === "enemy");
      const at = (u, q, r) => { mapSelect(key(u)); mapClick(q, r); };
      c.turn = 0; mapUi.tool = "move";
      at(unit("Karr"), 2, 4); at(unit("Nara"), 2, 6); at(unit("Dren"), 3, 6); at(unit("Sela"), 1, 7); at(wolf, 6, 4);
      mapUi.tool = "difficult"; [[4, 2], [4, 3], [5, 3]].forEach(([a, b]) => mapClick(a, b));
      mapUi.tool = "deep"; [[9, 0], [9, 1], [8, 2], [9, 3], [8, 4], [9, 5], [8, 6], [9, 7], [8, 8], [9, 9]].forEach(([a, b]) => mapClick(a, b));
      mapUi.tool = "hide"; for (let q = 10; q < 12; q++) for (let r = 0; r < 10; r++) mapClick(q, r);
      mapUi.tool = "move";
      // The wolf's turn: it closes in on Dren and bites.
      c.turn = c.order.indexOf(wolf.id); c.turnNo = (c.turnNo || 0) + 1; selectTurnDefaults(); commit();   // placing a token counts as its move: a fresh turn
      mapUi.tool = "move"; mapUi.sel = key(wolf); mapClick(4, 6); if (mapUi.pending) throw new Error("the wolf cannot move there: " + mapUi.pending.why);
      $("atTarget").value = unit("Dren").id; $("atTarget").dispatchEvent(new Event("change")); $("atRoll").value = "22"; doAttack();
      // On to Nara's turn.
      for (let i = 0; i < 10 && c.order[c.turn] !== unit("Nara").id; i++) nextTurn();
      selectTurnDefaults(); commit();
      const map = playersMapState(), occ = (q, r) => map.tokens.some(t => t.c === q && t.r === r);
      const ask = map.area.filter(([q, r]) => !occ(q, r)).sort((a, b) => (b[0] - a[0]) || (a[1] - b[1]))[0];
      return JSON.stringify({ before, during: playerState(nara), map: MapView.pack(map), ask, wolf: S.map.tokens[key(wolf)], naraId: nara.id });
    })()`));
    console.log(`  Nara asks for ${String.fromCharCode(65 + data.ask[0])}${data.ask[1] + 1}; the wolf is at ${String.fromCharCode(65 + data.wolf.c)}${data.wolf.r + 1}`);
    // The GM tool's side of a move request.
    await shoot({ name: "request", setup: `shareWant({ c: ${data.ask[0]}, r: ${data.ask[1]} }, ${JSON.stringify(data.naraId)}); renderMap();`,
      clip: [".mapwrap"], pad: 6, hl: { side: "#mapSide", map: "#mapSvg" } });

    // ---------- The shared map link (view only).
    await viewport(560, 1000);   // about a phone held sideways: the page as most players see it
    await open(`${url}/players.html?room=${ROOM}`, "typeof PlayersPage !== 'undefined' && document.readyState === 'complete'", PLAYERS_PRE);
    await shoot({ name: "maplink", setup: `PlayersPage.render(MapView.unpack(${JSON.stringify(data.map)}));`,
      clip: ["#s", "#tabMap"], pad: 10, maxH: 760, hl: { turn: "#turn", map: "#m" } });

    // ---------- Nara's own link.
    await open(`${url}/players.html?room=${ROOM}&me=${ME}`, "typeof PlayersPage !== 'undefined' && document.readyState === 'complete'", PLAYERS_PRE);
    const ME_BEFORE = JSON.stringify(data.before), ME_DURING = JSON.stringify(data.during), MAP = JSON.stringify(data.map);
    await shoot({ name: "character", setup: `PlayersPage.render(MapView.unpack(${MAP})); PlayersPage.renderMe(${ME_BEFORE}); PlayersPage.tab("char");`,
      clip: ["#who", "#tabs", "#flash", "#kit", "#load", "#undo"], pad: 10, hl: { who: "#who", tabs: "#tabs", kit: "#kit table", load: "#load" } });
    await shoot({ name: "skills", setup: ``, clip: ["#skills"], pad: 10, hl: { skills: "#skills" } });
    await shoot({ name: "notes", setup: ``, clip: ["#tabChar h2:last-of-type", "#notes"], pad: 10, hl: { notes: "#notes" } });
    await shoot({ name: "kitops", setup: `document.getElementById("pickQ").value = "rope"; PlayersPage.drawPick();`,
      clip: ["#flash", "#kit", "#load", "#undo", "#pickQ", "#pick"], pad: 10,
      hl: { flash: "#flash", give: "#kit select", drop: "#kit td.act button:last-of-type", undo: "#undo", pick: "#pick" } });
    await shoot({ name: "turn", setup: `PlayersPage.renderMe(${ME_DURING}); PlayersPage.tab("map"); PlayersPage.tap(${data.ask[0]}, ${data.ask[1]});`,
      clip: ["#t", "#turn", "#order", "#ask", "#m"], pad: 10, hl: { turn: "#turn", order: "#order", ask: "#ask", map: "#m" } });
    await shoot({ name: "target", setup: `PlayersPage.tap(${data.wolf.c}, ${data.wolf.r});`,
      clip: ["#target", "#logHead", "#log"], pad: 10, hl: { target: "#target table", log: "#log" } });
    await shoot({ name: "targetmap", setup: ``, clip: ["#m", "#target"], pad: 10, hl: { target: "#target", map: "#m" } });

    // ---------- From GM: read from the server, also with the GM tool closed.
    await open(`${url}/players.html?room=${ROOM}&me=${ME}`, "typeof PlayersPage !== 'undefined' && document.readyState === 'complete'", PLAYERS_PRE);
    await shoot({ name: "fromgm", setup: `localStorage.setItem("fromgm-seen-${ME}", JSON.stringify(["fg0000000001"])); await PlayersPage.loadInbox(); PlayersPage.renderMe(${ME_BEFORE}); PlayersPage.tab("fromgm");`,
      wait: 600, clip: ["#who", "#tabs", "#tabFromGm"], pad: 10, maxH: 900,
      hl: { tabs: "#tabFgBtn", filter: "#fgFilter", item: "#fgList .fg", share: "#fgList .fg button" } });
  });
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });

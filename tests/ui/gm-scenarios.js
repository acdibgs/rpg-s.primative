// GM tool browser scenarios, run by scripts/ui-test.js (npm run test:ui).
// Each scenario's code runs inside a freshly loaded GM tool (empty state) and
// records checks with ok(name, pass). It can use anything the tool defines.
// Add a scenario when a GM tool feature is added or a bug is fixed.
"use strict";

// Start The Crossing (optionally a changed copy, loaded as a campaign file).
const START = `
  const startCrossing = change => {
    if (change) { const c = JSON.parse(JSON.stringify(DATA.campaigns.find(x => x.id === "the_crossing"))); change(c); S.loadedCampaigns = [c]; }
    renderAll();
    $("cpPick").value = "the_crossing"; startCampaign(); S.camp.autoRoll = false; commit();
  };`;

// A stand-in for the map service: fetch answers /api/map-negotiate, WebSocket records what is sent.
// It also answers /api/from-gm (CR-017 part 4) from the list inbox.items, recording calls in inbox.calls
// (the real rules are api/src/inbox.js, tested in tests/inbox.test.js); inbox.status 503 = not set up.
const FAKE_NET = `
  const ROOM = "m3eb1bd439947eb76", SECRET = "0123456789abcdef0123456789abcdef";
  const sockets = [], fetched = [];
  class FakeWS {
    constructor(url, proto) { this.url = url; this.proto = proto; this.sent = []; this.readyState = 0; sockets.push(this); }
    send(t) { this.sent.push(JSON.parse(t)); }
    close() { this.readyState = 3; this.closed = true; }
    open() { this.readyState = 1; if (this.onopen) this.onopen(); }
    recv(m) { if (this.onmessage) this.onmessage({ data: JSON.stringify(m) }); }
  }
  window.WebSocket = FakeWS;
  const inbox = { calls: [], items: [], status: 200, n: 0 };
  const inboxAnswer = b => {
    if (b.gm) {
      if (b.op === "send") { const item = { id: "fg" + String(++inbox.n).padStart(4, "0"), ...b.item, at: Date.now(), sharedBy: "" }; inbox.items.unshift(item); return { item }; }
      if (b.op === "remove") { inbox.items = inbox.items.filter(i => i.id !== b.id); return { removed: b.id }; }
      if (b.op === "clear") { const removed = inbox.items.length; inbox.items = []; return { removed }; }
      return { moved: 0, items: inbox.items };
    }
    if (b.op === "share") { const it = inbox.items.find(i => i.id === b.id); it.to = "party"; it.sharedBy = "Nara"; return { item: it }; }
    return { name: "Nara", items: inbox.items };
  };
  window.fetch = async (u, o) => {
    const body = JSON.parse(o.body), gm = !!body.gm;
    if (String(u).includes("/api/from-gm")) {
      inbox.calls.push(body);
      if (inbox.status !== 200) return { ok: false, status: inbox.status, json: async () => ({ error: "From GM is not set up on this site (STORAGE_CONNECTION_STRING is missing)." }) };
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(inboxAnswer(body))) };
    }
    fetched.push({ u, body });
    // A player's group is "p" + the key here (the server hashes it: api/src/share.js playerGroup).
    const players = gm ? Object.fromEntries((body.players || []).map(k => [k, "p" + k])) : undefined;
    return { ok: true, status: 200, json: async () => ({ url: "wss://example/client/hubs/map?access_token=t", room: ROOM, role: gm ? "gm" : "player",
      listen: gm ? ROOM + "-hello" : ROOM, send: gm ? ROOM : ROOM + "-hello", players, me: body.me }) };
  };
  const tick = ms => new Promise(r => setTimeout(r, ms));`;

const MOUNTS = require("js-yaml").load(require("fs").readFileSync(require("path").join(__dirname, "../../modules/mounts/data/rules/mounts.yaml"), "utf8"));
const FIREARMS = require("js-yaml").load(require("fs").readFileSync(require("path").join(__dirname, "../../modules/firearms/data/rules/firearms.yaml"), "utf8"));

module.exports = [
  {
    name: "builder and party",
    code: `
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      commit();
      const b = charById("p1");
      ok("an Expert Warrior has Strike 70, Dodge 65", b.skills.strike === 70 && b.skills.dodge === 65);
      ok("the party list shows the NPC", $("partyList").innerHTML.includes("Brak"));`
  },
  {
    name: "campaign start (CR-005, CR-008, CR-010)",
    code: START + `
      startCrossing();
      ok("threads, NPCs and places are copied into the save", S.camp.threads.length > 5 && S.camp.npcs.length > 5 && S.camp.locations.length > 5);
      ok("the party starts at the start location, marked visited", S.camp.at === "home_village" && campPlace("home_village").visited);
      const d1 = S.log.find(l => l.text.startsWith("Planned for day 1"));
      ok("the day 1 planned line has its thread note (CR-010)", d1 && /\\[thread /.test(d1.text));
      ok("the planned table offers the day 1 buttons", $("cpCampaign").innerHTML.includes("Advance clock"));`
  },
  {
    name: "planned days (CR-008, missed days)",
    code: START + `
      startCrossing();
      const d1 = CAMPAIGN().days.find(d => d.day === 1), k = plannedKey(d1), t = threadById(d1.thread);
      plannedDiscover(k); plannedAdvance(k); plannedAdvance(k);
      ok("Mark discovered sets the thread discovered", t.status === "discovered");
      ok("Advance clock moves the clock once per planned day", t.clock.now === 1);
      nextDay(); nextDay(); nextDay();
      const missed = missedPlanned();
      ok("unhandled earlier planned days stay listed", missed.length >= 2 && !missed.some(d => d.day === 1));
      ok("the Earlier days section is shown", $("cpCampaign").innerHTML.includes("Earlier days, thread not yet handled"));
      const before = missed.length;
      plannedDismiss(plannedKey(missed[0]));
      ok("Dismiss removes a missed day without moving the clock", missedPlanned().length === before - 1);`
  },
  {
    name: "calendar threads at session end (CR-009)",
    code: START + `
      startCrossing();
      setThreadStatus("crossing", "discovered");
      const box = id => document.querySelector("#ssThreads input[data-id=" + id + "]");
      ok("a thread with a planned day ahead starts unticked", !box("crossing").checked);
      ok("the calendar note is shown", $("ssThreads").innerHTML.includes("left unticked to keep to the calendar"));
      advanceTicked();
      ok("the end-of-session advance leaves it alone", threadById("crossing").clock.now === 0);`
  },
  {
    name: "people, places, campaign files (CR-005 part 4)",
    code: START + `
      startCrossing();
      const bm = campNpc("braided_man");
      ok("an NPC card shows the secret folded", $("cpNpcs").innerHTML.includes("GM: secret"));
      npcJoinParty("ushan");
      ok("Join party builds the NPC at its competence", S.party.some(c => c.campaignNpc === "ushan" && c.skills.persuade === 40));
      npcToCombat("braided_man");
      ok("Enemy in Combat keeps the competence", S.setup.enemies[0].competence === bm.competence);
      partyAt("stone_ford");
      ok("Party here moves the party and marks the place visited", S.camp.at === "stone_ford" && campPlace("stone_ford").visited);
      const c = campaignNow();
      ok("the downloaded campaign passes the tool's checks", checkCampaign(c).length === 0);
      const back = jsyaml.load(jsyaml.dump(c));
      ok("it round-trips through YAML with today as the start", back.start.location === "stone_ford" && back.start.day === S.day);`
  },
  {
    name: "creature attacks in combat (v0.09)",
    code: `
      S.party.push(npcFromTemplate("hunter", "Ash", "p1"));
      commit();
      $("cbCreature").value = "wolf"; $("cbCount").value = 2; addEnemy();
      ok("the enemy list shows the attack", $("cbEnemies").innerHTML.includes("Bite"));
      startCombat();
      const w = Object.values(C().units).find(u => u.creatureId === "wolf");
      C().turn = C().order.indexOf(w.id); selectTurnDefaults();   // attacks happen on the attacker's turn (CR-016)
      $("atAttacker").value = w.id; renderAttack();
      ok("the Weapon list names the attack", $("atWeapon").selectedOptions[0].text.startsWith("Bite"));
      ok("the hint shows the notes", $("atHint").innerHTML.includes(creatureById("wolf").notes));
      $("atRoll").value = 5; doAttack();
      ok("the log says 'with Bite'", C().log.some(l => / attacks Ash with Bite/.test(l)));`
  },
  {
    name: "players' view leaks nothing (CR-007)",
    code: START + `
      S.party.push(npcFromTemplate("hunter", "Ash", "p1"));
      startCrossing();
      setThreadStatus("penance", "discovered"); setNpc("tavo", "status", "missing");
      signShown(S.camp.signs[0].id); signShown(S.camp.signs[1].id);
      S.camp.signs[1].reads = [{ who: "Ash", success: true, day: 1 }];
      partyAt("stone_ford");
      const pv = playersViewHtml(), leaks = [];
      for (const n of S.camp.npcs) {
        if (n.secret && pv.includes(esc(n.secret))) leaks.push("secret " + n.id);
        if (n.notes && pv.includes(esc(n.notes))) leaks.push("notes " + n.id);
        if (n.status === "unmet" && pv.includes("<b>" + esc(n.name) + "</b>")) leaks.push("unmet " + n.id);
      }
      for (const l of S.camp.locations) {
        if (l.notes && pv.includes(esc(l.notes))) leaks.push("place notes " + l.id);
        if (!l.visited && pv.includes(esc(l.name))) leaks.push("unvisited place " + l.id);
      }
      S.camp.signs.forEach((sg, i) => {
        if (i !== 1 && pv.includes(esc(sg.realCause))) leaks.push("real cause " + sg.id);
        if (!sg.shown && pv.includes(esc(sg.text))) leaks.push("sign not shown " + sg.id);
      });
      for (const t of S.camp.threads) if (t.status === "unseen" && pv.includes("<b>" + esc(t.name.replace(/ \\(arc\\)$/, "")) + "</b>")) leaks.push("unseen thread " + t.id);
      for (const d of CAMPAIGN().days) if (pv.includes(esc(d.text))) leaks.push("planned day " + d.day);
      ok("no secrets, notes, causes, unvisited places, unseen threads or planned days" + (leaks.length ? ": " + leaks.join(", ") : ""), !leaks.length);
      ok("a cause the party found is shown", pv.includes("Ash worked out: " + esc(S.camp.signs[1].realCause)));
      ok("met people and the party are shown", pv.includes("<b>Tavo</b>") && pv.includes("<b>Ash</b>"));`
  },
  {
    name: "encounter gates (CR-011)",
    code: START + `
      startCrossing(c => { c.encounterGates = [{ npcs: "Raiders", thread: "riders", minClock: 1, signs: ["unshod_hoofprints", "grass_knots", "hill_lights"] }]; });
      const row = WORLD().encounterTables.flatMap(t => t.rows).find(r => r.results.spring && (r.results.spring.npcs || []).some(n => n.name === "Raiders"));
      ok("the Valley table has a spring raid row", !!row);
      $("cpRoll").value = row.from; rollEncounter();
      const g = today().encounter.gated;
      ok("a raid before riders clock 1 is held back with a gate sign", g && ["unshod_hoofprints", "grass_knots", "hill_lights"].includes(g.sign));
      ok("no Send to Combat while held back", !$("cpEncounter").innerHTML.includes("Send to Combat"));
      for (const id of ["unshod_hoofprints", "grass_knots", "hill_lights"]) signById(id).shown = true;
      $("cpRoll").value = row.from; rollEncounter();
      ok("with every gate sign shown, no encounter", today().encounter.gated && today().encounter.gated.sign === null);
      moveClock("riders", 1);
      $("cpRoll").value = row.from; rollEncounter();
      ok("from clock 1 the raid works as before", !today().encounter.gated && $("cpEncounter").innerHTML.includes("Send to Combat"));`
  },
  {
    name: "training adventure as a campaign",
    code: `
      renderAll();
      $("cpPick").value = "lost_hunter"; startCampaign(); S.camp.autoRoll = false; commit();
      ok("the campaign starts in the spring Valley", today().season === "spring" && today().band === "valley");
      ok("the adventure ends with its credits (v0.41, CR-031)", $("cpThreads").textContent.includes("Credits: Published by RollDamage."));
      ok("the thread shows the five scenes of the adventure", $("cpThreads").innerHTML.includes("Adventure: The Lost Hunter") && ($("cpThreads").innerHTML.match(/<li><b>Scene /g) || []).length === 5);
      ok("the pre-generated characters can be added", $("cpCampaign").innerHTML.includes("Add the pre-generated characters (4)"));
      addPregens();
      const karr = S.party.find(p => p.name === "Karr the Hunter");
      ok("they join with their skills and gear", S.party.length === 4 && karr.skills.track === 30 && karr.items.some(i => i.id === "spear"));
      ok("the button is gone once they are in", !$("cpCampaign").innerHTML.includes("Add the pre-generated"));
      sendCheck("track", "difficult");
      ok("a scene check goes to the Checks tab", $("ckSkill").value === "track" && $("ckDiff").value === "difficult");
      sendHazard("calm_river_crossing");
      ok("the river crossing goes to the hazard check", $("hzHazard").value === "calm_river_crossing");
      sendEncounter("lost_hunter_wolf");
      ok("the wolf goes to Combat", S.setup.enemies.length === 1 && S.setup.enemies[0].creatureId === "wolf");`
  },
  {
    name: "adventure scenes at the table (CR-012)",
    code: `
      renderAll();
      $("cpPick").value = "lost_hunter"; startCampaign(); S.camp.autoRoll = false; commit();
      addPregens();
      const html = () => $("cpThreads").innerHTML;
      const sceneHtml = n => html().split("<li").filter(x => x.includes("<b>Scene " + n + ":"))[0] || "";
      ok("each scene has Start this scene", (html().match(/Start this scene/g) || []).length === 5);
      startAdventureScene("lost_hunter", "following_the_trail");
      ok("starting a scene names the tool scene after it", S.scene === "Scene 2: Following the Trail");
      ok("and moves the party to its place", S.camp.at === "wet_woods" && campPlace("wet_woods").visited);
      ok("the current scene is marked", sceneHtml(2).includes("Current scene") && !sceneHtml(2).includes("Start this scene"));
      sendCheck("track", "difficult", 0, true);
      ok("a scene check picks the best at Track (Karr, 30)", charById($("ckWho").value).name === "Karr the Hunter");
      $("ckRoll").value = "5"; doCheck();
      ok("Practice is earned in scene 2", $("ckResult").textContent.includes("+1 Practice in Track"));
      startAdventureScene("lost_hunter", "river_crossing");
      sendCheck("track", "difficult", 0, true);
      $("ckRoll").value = "5"; doCheck();
      ok("and again in scene 3", $("ckResult").textContent.includes("+1 Practice in Track"));
      ok("the river scene has no plain Move button, only the hazard", !sceneHtml(3).includes("Move (") && sceneHtml(3).includes("sceneHazard('find_tarr', 'river_crossing', 'calm_river_crossing')") && sceneHtml(3).includes("Survival ("));
      ok("the wolf scene has no Strike or Throw check, only Combat and Intimidate", !sceneHtml(4).includes("Strike (") && !sceneHtml(4).includes("Throw (") && sceneHtml(4).includes("Intimidate (") && sceneHtml(4).includes("to Combat"));
      ok("the harvest names its skills", /Harvest \\(The wolf was killed\\): Track or Survival/.test(html()));
      ok("the ending and follow-up hooks show", html().includes("After the last scene") && html().includes("Tarr survives") && html().includes("A larger wolf pack moves into the valley."));
      const loseTime = (html().match(/>Lose time \\(/g) || []).length;
      ok("scenes 1 to 3 have Lose time, the wolf and recovery do not", loseTime === 3 && !sceneHtml(4).includes("Lose time") && !sceneHtml(5).includes("Lose time"));
      const before = threadById("find_tarr").clock.now;
      moveClock("find_tarr", 1);
      ok("Lose time advances the thread clock by 1 and the button shows it", threadById("find_tarr").clock.now === before + 1 && sceneHtml(2).includes("clock " + (before + 1) + "/3"));
      moveClock("find_tarr", 3);
      ok("with the clock full the button gives way to a note", !html().includes(">Lose time (") && html().includes("clock full"));
      ok("the players' view follows the party", playersViewHtml().includes("The party is at " + campPlace("river").name));`
  },
  {
    name: "adventure progress (v0.16)",
    code: `
      renderAll();
      $("cpPick").value = "lost_hunter"; startCampaign(); S.camp.autoRoll = false; commit();
      addPregens();
      const html = () => $("cpThreads").innerHTML;
      const sceneHtml = n => html().split("<li").filter(x => x.includes("<b>Scene " + n + ":"))[0] || "";
      ok("progress starts at none done", html().includes("0 of 5 scenes done, not started"));
      startAdventureScene("lost_hunter", "discovery", "find_tarr");
      ok("starting scene 1 makes it current", html().includes("0 of 5 scenes done, now Scene 1: Discovery"));
      sceneCheck("find_tarr", "following_the_trail", "track", "difficult");
      $("ckRoll").value = "1"; doCheck();
      ok("a scene check offers to record its tier (Track 30-20=10, roll 1: margin 9, Basic)", $("ckRecord").innerHTML.includes("Record for Scene 2: Following the Trail: Success: Continue following trail"));
      recordScene("find_tarr", "following_the_trail", "success");
      ok("recording marks the scene done with its result", S.camp.adv.find_tarr.scenes.following_the_trail.status === "done" && sceneHtml(2).includes("done: Success"));
      ok("the record button turns into a note", $("ckRecord").innerHTML.includes("Recorded for Scene 2") && !$("ckRecord").innerHTML.includes("<button"));
      sceneCheck("find_tarr", "discovery", "track", "normal");
      $("ckRoll").value = "99"; doCheck();
      ok("a failure offers failure and Lose time", $("ckRecord").innerHTML.includes("Record for Scene 1: Discovery: Failure: Lose time") && $("ckRecord").innerHTML.includes(">Lose time (Find Tarr clock 0/3)"));
      sendCheck("survival", "normal"); $("ckRoll").value = "1"; doCheck();
      ok("a check not sent from the scene offers nothing", $("ckRecord").innerHTML === "");
      sceneHazard("find_tarr", "river_crossing", "calm_river_crossing");
      $("hzWho").value = S.party[1].id; $("hzSkill").value = "move"; $("hzRoll").value = "99"; doHazard();
      ok("a scene hazard offers to record too", $("hzRecord").innerHTML.includes("Record for Scene 3: River Crossing: Failure"));
      startAdventureScene("lost_hunter", "the_wolf", "find_tarr");
      ok("starting the next scene finishes the current one", S.camp.adv.find_tarr.scenes.discovery.status === "done" && html().includes("2 of 5 scenes done, now Scene 4: The Wolf"));
      endAdventure("find_tarr", "success");
      ok("the ending logs, resolves the thread and finishes the scene", threadById("find_tarr").status === "resolved" && S.camp.adv.find_tarr.scenes.the_wolf.status === "done" && S.log.some(l => l.text.includes("ends: success: Tarr survives")));
      ok("progress shows the ending, end buttons gone", html().includes("Ended: success") && !html().includes("End: failure"));
      hookThread("find_tarr", 0);
      const nt = threadById("find_tarr_hook1");
      ok("a follow-up hook becomes an unseen thread", nt && nt.status === "unseen" && nt.hook === "A larger wolf pack moves into the valley." && html().includes("(thread made)"));
      ok("the campaign file with the new thread is still valid", checkCampaign(campaignNow()).length === 0);
      const saved = JSON.parse(JSON.stringify(S));
      S = { ...freshState(), ...saved }; commit();
      ok("progress survives a save and load", html().includes("Ended: success") && sceneHtml(2).includes("done: Success"));`
  },
  {
    name: "adventure endings that change threads (v0.32, CR-020)",
    code: `
      renderAll();
      $("cpPick").value = "lost_hunter"; startCampaign(); S.camp.autoRoll = false; commit();
      const adv = adventureById("lost_hunter");
      adv.effects = { failure: [{ thread: "find_tarr", status: "engaged", clock: 1 }, { thread: "no_such_thread", clock: 1 }] };
      renderAll();
      const html = () => $("cpThreads").innerHTML;
      ok("an ending without effects says it resolves the thread", html().includes('End: success</button> <span class="hint">(Find Tarr: resolved)</span>'));
      ok("an ending with effects lists them, and a thread the campaign lacks", html().includes("(Find Tarr: engaged, clock +1; no_such_thread: clock +1 (not in this campaign))"));
      endAdventure("find_tarr", "failure");
      const t = threadById("find_tarr");
      ok("the effects apply: status and clock, not resolved", t.status === "engaged" && t.clock.now === 1);
      ok("each is logged, the missing thread is skipped", S.log.some(l => l.text.includes("Thread Find Tarr: clock 1/3")) && S.log.some(l => l.text.includes('Ending effect skipped: this campaign has no thread "no_such_thread"')));
      reopenAdventure("find_tarr");
      ok("clearing the ending leaves the thread as it is", t.status === "engaged" && t.clock.now === 1 && S.log.some(l => l.text.includes("thread statuses and clocks are left as they are")));
      t.clock.now = 3; endAdventure("find_tarr", "failure");
      ok("a clock never goes past its max", t.clock.now === 3);
      delete adv.effects;`
  },
  {
    name: "ready-made battle maps (v0.33, CR-020)",
    code: `
      renderAll();
      $("cpPick").value = "lost_hunter"; startCampaign(); S.camp.autoRoll = false; commit();
      addPregens();
      const adv = adventureById("lost_hunter"), sc = adv.scenes.find(s => s.id === "the_wolf");
      adv.maps = { rise: { id: "rise", title: "The rocky rise", cols: 14, rows: 9, terrain: { difficult: ["D4", "E4"], deep: ["A1"] },
                           features: [{ at: ["G2", "H2"], text: "Tarr" }], start: { party: ["B8", "C8", "D8"], lost_hunter_wolf: ["G4"] } } };
      sc.map = "rise"; renderAll();
      ok("a scene with a map offers Load map", $("cpThreads").innerHTML.includes("Load map: The rocky rise"));
      loadAdventureMap("lost_hunter", "rise");
      ok("the map takes its size, terrain and features", S.map.cols === 14 && S.map.rows === 9 && S.map.terrain["3,3"] === "difficult" && S.map.terrain["0,0"] === "deep" && S.map.features.length === 2);
      const placed = S.party.filter(ch => S.map.tokens["c:" + ch.id]);
      ok("three party members stand at the three start hexes, the fourth waits to be placed", placed.length === 3 && S.map.tokens["c:" + S.party[0].id].c === 1 && S.map.tokens["c:" + S.party[0].id].r === 7 && !S.map.tokens["c:" + S.party[3].id]);
      ok("loading is logged", S.log.some(l => l.text === "Map loaded: The rocky rise (14 x 9), 3 of the party at their start."));
      ok("the features are drawn on the GM's map", $("mapSvg").innerHTML.includes(">Tarr<"));
      sendEncounter("lost_hunter_wolf"); startCombat();
      const wolf = Object.values(C().units).find(u => u.side === "enemy"), wp = S.map.tokens["u:" + wolf.id];
      ok("starting the fight puts the wolf on its start hex", wp && wp.c === 6 && wp.r === 3 && S.log.some(l => l.text.includes("1 of 1 enemies placed at their start")));
      ok("the replay starts with the wolf in place and the features", C().rec.start.tokens["u:" + wolf.id].c === 6 && C().rec.start.features.length === 2);
      S.map.hidden[hexKey(7, 1)] = true;
      ok("players see only the features on revealed hexes", playersMapState().features.length === 1);
      const p = MapView.unpack(MapView.pack(playersMapState()));
      ok("features travel to the players' page and its key", p.features.length === 1 && p.features[0].text === "Tarr" && MapView.keyHtml(p).includes("G2: Tarr"));
      let said = "";
      window.alert = m => { said = m; };
      loadAdventureMap("lost_hunter", "rise");
      ok("loading during a fight is refused", said.includes("before the fight") && S.map.tokens["u:" + wolf.id]);
      delete adv.maps; delete sc.map;`
  },
  {
    name: "encounter map (v0.17)",
    code: `
      renderAll();
      $("cpPick").value = "lost_hunter"; startCampaign(); S.camp.autoRoll = false; commit();
      addPregens();
      const karr = S.party.find(p => p.name === "Karr the Hunter");
      ok("the map shows a 12 by 10 hex grid", ($("mapSvg").innerHTML.match(/<polygon/g) || []).length === 120);
      ok("outside combat the party can be placed", $("mapSide").innerHTML.includes("Not on the map") && $("mapSide").innerHTML.includes("Karr the Hunter"));
      mapSelect("c:" + karr.id); mapClick(2, 2);
      ok("placing a token logs it", S.map.tokens["c:" + karr.id].c === 2 && S.log[0].text === "Map: Karr the Hunter placed at C3.");
      mapUi.tool = "impassable"; mapClick(3, 2); mapUi.tool = "difficult"; mapClick(2, 3);
      ok("terrain is painted", S.map.terrain["3,2"] === "impassable" && S.map.terrain["2,3"] === "difficult");
      mapUi.tool = "move";
      ok("the placed token stays selected", mapUi.sel === "c:" + karr.id && $("mapSide").innerHTML.includes("Movement 3"));
      const reach = hexesWithin({ c: 2, r: 2 }, 3).map(h => h.c + "," + h.r);
      ok("Movement 3 goes around impassable: E3 in 3 steps, F3 (4 around the wall) not", reach.includes("4,2") && !reach.includes("3,2") && !reach.includes("5,2") && reach.includes("2,5"));
      ok("the side shows the terrain hexes for Movement 3", $("mapSide").innerHTML.includes("3 hexes on normal ground, 2 difficult, 1 extreme"));
      const saved = JSON.stringify(S.map.terrain);
      for (let r = 0; r < 10; r++) for (let c = 0; c < 12; c++) S.map.terrain[c + "," + r] = "difficult";
      const far = hs => Math.max(...hs.map(h => hexDistance({ c: 2, r: 2 }, h)));
      ok("all difficult ground: Movement 3 goes 2 hexes, Movement 4 (the wolf) 3", far(hexesReachable({ c: 2, r: 2 }, 3)) === 2 && far(hexesReachable({ c: 2, r: 2 }, 4)) === 3);
      for (const k of Object.keys(S.map.terrain)) S.map.terrain[k] = "extreme";
      ok("all extreme ground: Movement 3 goes 1 hex, Movement 7 goes 3", far(hexesReachable({ c: 2, r: 2 }, 3)) === 1 && far(hexesReachable({ c: 2, r: 2 }, 7)) === 3);
      // A corridor along row 3: C3 start, D3 difficult, E3 and F3 normal, everything else impassable.
      S.map.terrain = {};
      for (let r = 0; r < 10; r++) for (let c = 0; c < 12; c++) if (r !== 2 || c < 2 || c > 5) S.map.terrain[c + "," + r] = "impassable";
      S.map.terrain["3,2"] = "difficult";
      const lane = m => hexesReachable({ c: 2, r: 2 }, m).map(h => h.c + "," + h.r).sort().join(" ");
      ok("one difficult hex makes the whole move difficult: Movement 3 reaches D3 and E3, not F3", lane(3) === "3,2 4,2");
      ok("Movement 4 (difficult 3) reaches F3", lane(4) === "3,2 4,2 5,2");
      S.map.terrain = JSON.parse(saved);
      ok("hex distance counts steps", hexDistance({ c: 0, r: 0 }, { c: 3, r: 0 }) === 3 && hexDistance({ c: 0, r: 0 }, { c: 1, r: 3 }) === 3);
      mapClick(5, 2);
      ok("moving logs the distance", S.log[0].text === "Map: Karr the Hunter moves to F3 (3 hexes away).");
      sendEncounter("lost_hunter_wolf"); startCombat();
      const wolf = Object.values(S.combat.units).find(u => u.creatureId === "wolf");
      ok("in combat the wolf can be placed, Karr keeps his place", $("mapSide").innerHTML.includes("Wolf") && S.map.tokens["c:" + karr.id].c === 5);
      mapSelect("u:" + wolf.id); mapClick(10, 2);
      mapSelect("c:" + karr.id);
      ok("distances and range bands to the wolf (5 hexes: spear reach no, spear throw Normal, range 5)", /Wolf<\\/td><td>5 hexes<\\/td><td class="hint">[^<]*Spear Normal/.test($("mapSide").innerHTML) && !$("mapSide").innerHTML.includes("in reach"));
      mapUi.tool = "hide"; mapClick(10, 2); mapUi.tool = "move";
      const st = playersMapState();
      ok("the players' state shows fog on hidden hexes and no token there", st.hexes.find(h => h.c === 10 && h.r === 2).terrain === "fog" && !st.tokens.some(t => t.name === "Wolf"));
      ok("the players' state shows Karr and the terrain", st.tokens.some(t => t.name === "Karr the Hunter") && st.hexes.find(h => h.c === 3 && h.r === 2).terrain === "impassable");
      ok("the players' state carries no health numbers or skills", !/health|skills|tl"|movement/i.test(JSON.stringify(st)));
      const ph = playersMapHtml(st);
      ok("the players' map draws without click handlers", ph.svg.startsWith("<svg") && !ph.svg.includes("onclick") && ph.key.includes("Karr the Hunter"));
      window.open = window.realOpen;   // the runner stubs window.open; this scenario needs the real window
      openPlayersMap();
      const pw = playersMapWin, pm = () => pw.document.getElementById("m").innerHTML, pk = () => pw.document.getElementById("k").innerHTML;
      ok("the players' map window opens with the map and no wolf", pw && pm().includes("<svg") && !pm().includes("Wolf") && !pk().includes("Wolf") && pk().includes("Karr the Hunter"));
      mapAll(false);
      ok("the window follows changes: Reveal all shows the wolf there", pk().includes("Wolf") && pm().includes("<title>Wolf</title>"));
      mapAll(true); mapAll(false);
      pw.close();
      ok("Reveal all shows the wolf", playersMapState().tokens.some(t => t.name === "Wolf"));
      endCombat(); finishCombat();
      ok("after the fight enemy tokens leave the map, the party stays", !Object.keys(S.map.tokens).some(k => k.startsWith("u:")) && S.map.tokens["c:" + karr.id]);`
  },
  {
    name: "playtest fixes (v0.19)",
    code: `
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"), npcFromTemplate("hunter", "Aldo", "p2", "trained"));
      commit();
      $("cbCreature").value = "wolf"; $("cbCount").value = 2; addEnemy();
      ok("two wolves are named Wolf 1 and Wolf 2", S.setup.enemies.map(e => e.name).join() === "Wolf 1,Wolf 2");
      ok("their tokens read W1 and W2 (not W11, W22)", tokenShort({ name: "Wolf 1" }) === "W1" && tokenShort({ name: "Wolf 2" }) === "W2" &&
        tokenShort({ name: "Cave Lion 3" }) === "CL3" && tokenShort({ name: "Karr the Hunter" }) === "KT");
      mapSelect("c:p1"); mapClick(1, 1); mapSelect("c:p2"); mapClick(2, 1);
      startCombat();
      const c = S.combat, units = Object.values(c.units);
      units.forEach((u, i) => { u.init = 10 + i * 10; });   // Brak, Aldo, Wolf 1, Wolf 2
      sortOrder(); c.turn = 0; selectTurnDefaults(); commit();
      const w1 = units.find(u => u.name === "Wolf 1"), key = u => u.ref ? "c:" + u.ref : "u:" + u.id;
      ok("the token whose turn it is is selected", mapUi.sel === "c:p1");
      mapSelect("u:" + w1.id); mapClick(8, 1);
      ok("an enemy can be placed when it is not its turn", S.map.tokens["u:" + w1.id].c === 8);
      mapSelect("c:p2"); mapClick(3, 3);
      ok("Aldo cannot move on Brak's turn", S.map.tokens["c:p2"].c === 2 && S.map.tokens["c:p2"].r === 1);
      ok("the side says whose turn it is", $("mapSide").innerHTML.includes("Not Aldo's turn: only Brak can move now"));
      mapSelect("c:p1"); mapClick(1, 3);
      ok("Brak moves on his turn", S.map.tokens["c:p1"].r === 3 && S.log[0].text.startsWith("Map: Brak moves to"));
      nextTurn();
      ok("next turn selects Aldo's token", mapUi.sel === "c:p2");
      mapClick(3, 3);
      ok("Aldo moves on his turn", S.map.tokens["c:p2"].c === 3);
      mapSelect("u:" + w1.id); mapClick(7, 1);
      ok("Wolf 1 does not move on Aldo's turn", S.map.tokens["u:" + w1.id].c === 8);
      endCombat();
      ok("after the fight the clear button is at the top", /After the fight[\\s\\S]*?Clear the combat[\\s\\S]*?cbVenom/.test($("cbEnd").innerHTML));
      finishCombat();
      ok("Clear the combat returns to the encounter builder", S.combat === null && $("cbSetup").style.display === "" && $("cbEnd").style.display === "none");
      ok("outside combat any token moves again", (mapSelect("c:p2"), mapClick(4, 4), S.map.tokens["c:p2"].c === 4));`
  },
  {
    name: "water on the map (v0.20)",
    code: `
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      commit();
      // A river: column E (c 4) deep, columns D and F (c 3, 5) shallow, rows 1-10.
      for (let r = 0; r < 10; r++) { S.map.terrain["4," + r] = "deep"; S.map.terrain["3," + r] = "shallow"; S.map.terrain["5," + r] = "shallow"; }
      commit();
      ok("the map paints water", $("mapSvg").innerHTML.includes("#4f86c0") && $("mapSvg").innerHTML.includes("#b9d9ef"));
      const far = (from, hs) => Math.max(0, ...hs.map(h => hexDistance(from, h)));
      const keys = (from, m) => hexesReachable(from, m).map(h => h.c + "," + h.r);
      const wade = keys({ c: 3, r: 0 }, 3);
      ok("a walker wades 2 hexes along shallow water (difficult), not 3", wade.includes("3,2") && !wade.includes("3,3"));
      const swim = keys({ c: 4, r: 0 }, 3);
      ok("a walker goes 1 hex into deep water (extreme), not 2", swim.includes("4,1") && !swim.includes("4,2"));
      ok("from the bank a walker reaches the shallows but not the deep channel beyond", keys({ c: 2, r: 4 }, 3).includes("3,4") && !keys({ c: 2, r: 4 }, 3).includes("4,4"));
      $("cbCreature").value = "alligator"; addEnemy(); startCombat();
      const g = Object.values(S.combat.units).find(u => u.creatureId === "alligator"), gt = mapTokens().find(t => t.key === "u:" + g.id);
      ok("the alligator token is Aquatic with water Movement 4, Movement 2", gt.aquatic && gt.waterMovement === 4 && gt.movement === 2);
      const along = hexesReachable({ c: 4, r: 0 }, gt.movement, gt);
      ok("in water the alligator swims 4 hexes along the river", along.some(h => h.c === 4 && h.r === 4) && !along.some(h => h.r === 5));
      const bank = hexesReachable({ c: 7, r: 4 }, gt.movement, gt);
      ok("on land the alligator crawls 2 hexes, water counting as normal ground", far({ c: 7, r: 4 }, bank) === 2 && bank.some(h => h.c === 5 && h.r === 4));
      ok("a walker's area does not treat water as normal", !hexesReachable({ c: 7, r: 4 }, 2).some(h => h.c === 5 && h.r === 4));
      const order = S.combat.order, gi = order.indexOf(g.id), bi = order.findIndex(id => S.combat.units[id].ref === "p1");
      S.combat.turn = bi; selectTurnDefaults(); commit();
      mapSelect("c:p1"); mapClick(5, 4);
      mapClick(4, 4);
      ok("a walker entering deep water is told to make the River Crossing roll", S.log[0].text.includes("moves to E5") && S.log[0].text.includes("River Crossing Move roll"));
      S.combat.turn = gi; selectTurnDefaults(); commit();
      mapSelect("u:" + g.id); mapClick(4, 0); mapClick(4, 3);
      ok("an Aquatic creature entering deep water gets no roll", S.log[0].text.includes("moves to E4") && !S.log[0].text.includes("River Crossing"));
      ok("the side panel gives the alligator's water Movement", $("mapSide").innerHTML.includes("4 hexes when the whole move is in water"));
      const st = playersMapState();
      ok("players see the water", st.hexes.some(h => h.terrain === "deep") && playersMapHtml(st).key.includes("Deep water"));`
  },
  {
    name: "Move anyway and Nara's Throw (CR-014, v0.21)",
    code: `
      const nara = DATA.adventures.find(a => a.id === "lost_hunter").characters.find(c => c.name === "Nara the Scout");
      ok("Nara the Scout has Throw 25", nara.skills.throw === 25);
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      commit();
      mapSelect("c:p1"); mapClick(0, 0); mapClick(6, 0);
      ok("outside combat a token moves any distance", S.map.tokens["c:p1"].c === 6);
      mapClick(0, 0);
      $("cbCreature").value = "wolf"; addEnemy(); startCombat();
      const c = S.combat, b = Object.keys(c.units).find(id => c.units[id].ref === "p1");
      c.turn = c.order.indexOf(b); selectTurnDefaults(); commit();
      ok("Brak's token is selected on his turn", mapUi.sel === "c:p1");
      mapClick(6, 0);
      ok("a combat move beyond Movement 3 is refused", S.map.tokens["c:p1"].c === 0 && mapUi.pending && mapUi.pending.c === 6);
      ok("the side panel offers Move anyway", $("mapSide").innerHTML.includes("G1 is beyond Brak's Movement this turn") && $("mapSide").innerHTML.includes("mapMoveAnyway()"));
      mapMoveAnyway();
      ok("Move anyway makes the move and logs it", S.map.tokens["c:p1"].c === 6 && S.log[0].text === "Map: Brak moves to G1 (6 hexes away). Move anyway (GM): beyond its Movement.");
      ok("the offer is gone after the move", !mapUi.pending && !$("mapSide").innerHTML.includes("mapMoveAnyway()"));
      C().moved = {};   // a new turn (CR-016: one move a turn)
      mapClick(8, 0);
      ok("a move inside the green area goes through", S.map.tokens["c:p1"].c === 8 && !mapUi.pending);
      mapClick(11, 5); mapSelect("c:p1"); mapSelect("c:p1");
      ok("selecting again drops a refused move", !mapUi.pending);
      charById("p1").health = 0; C().moved = {};   // a new turn (CR-016: one move a turn)
      commit();
      mapClick(9, 0);
      ok("a token at 0 Health moves only with Move anyway", S.map.tokens["c:p1"].c === 8 && mapUi.pending && $("mapSide").innerHTML.includes("(cannot move)"));`
  },
  {
    name: "Specialist skills are picked when added (v0.22)",
    code: `
      renderAll();
      $("npcTemplate").value = "warrior"; renderNpcSpec();
      ok("no skill picker for a role with fixed skills", $("npcSpec").style.display === "none");
      $("npcTemplate").value = "specialist:scout"; renderNpcSpec();
      ok("a Specialist shows the skill picker", $("npcSpec").style.display === "" && $("npcSpec").innerHTML.includes("Primary (55)") && $("npcSpec").innerHTML.includes("Supporting (30)"));
      $("npcName").value = "Do"; $("npcComp").value = ""; addNPC();
      ok("adding without picks is refused with a message", S.party.length === 0 && $("npcMsg").textContent === "Pick the primary and secondary skills first.");
      $("npcPrimary").value = "track"; $("npcSecondary").value = "track"; addNPC();
      ok("the same primary and secondary is refused", S.party.length === 0 && $("npcMsg").textContent.includes("must differ"));
      $("npcSecondary").value = "throw";
      document.querySelector('#npcSpec .specSupport[value=sneak]').checked = true;
      document.querySelector('#npcSpec .specSupport[value=move]').checked = true;
      addNPC();
      const d = S.party[0];
      ok("the Scout gets Track 55, Throw 40, Sneak and Move 30, the rest 15", d && d.skills.track === 55 && d.skills.throw === 40 && d.skills.sneak === 30 && d.skills.move === 30 && d.skills.climb === 15);
      ok("the log names the skills", S.log[0].text.includes("Track 55, Throw 40, ") && S.log[0].text.includes("Sneak 30") && S.log[0].text.includes("Move 30") && S.log[0].text.endsWith("the rest 15."));
      ok("the picker is cleared for the next NPC", $("npcPrimary").value === "" && $("npcMsg").textContent === "");
      ok("a Scout with skills set has no warning", !$("partyList").innerHTML.includes("Skills not set"));
      $("npcPrimary").value = "firstAid"; $("npcSecondary").value = "survival"; $("npcComp").value = "expert"; $("npcTemplate").value = "specialist:healer";
      addNPC();
      const h = S.party[1];
      ok("competence shifts the picked skills: an Expert healer's primary is 70", h.skills.firstAid === 70 && h.skills.survival === 55 && h.skills.craft === 15);
      // An older save: a Specialist with every skill at 15
      const old = newCharacter({ id: "old1", name: "Old", concept: "Specialist (Scout)", kind: "npc", skills: blankSkills(15), items: [] });
      S.party.push(old); commit();
      ok("the party list warns about a Specialist whose skills are not set", $("partyList").innerHTML.includes("Skills not set: every skill is 15"));
      ok("the encounter builder warns too", $("cbSummary").innerHTML.includes("Old's skills are not set"));
      setSkill("old1", "throw", 40);
      ok("setting a skill clears the warning", !$("partyList").innerHTML.includes("Skills not set"));`
  },
  {
    name: "hostile Specialists are picked too (v0.22)",
    code: `
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      commit();
      $("cbNpc").value = "specialist:scout"; renderSpecPicker("cbNpc");
      ok("the encounter builder shows the picker for a hostile Specialist", $("cbNpcSpec").style.display === "" && $("cbNpcSpec").innerHTML.includes("Primary (55)"));
      addEnemyNpc();
      ok("adding without picks is refused", S.setup.enemies.length === 0 && $("cbNpcMsg").textContent === "Pick the primary and secondary skills first.");
      $("cbNpcPrimary").value = "throw"; $("cbNpcSecondary").value = "sneak";
      commit();
      ok("the picks survive a redraw of the builder", $("cbNpcPrimary").value === "throw" && $("cbNpcSecondary").value === "sneak");
      addEnemyNpc();
      const e = S.setup.enemies[0];
      ok("the enemy keeps its picks", e && e.picks.primary === "throw" && e.picks.secondary === "sneak");
      ok("the picker is cleared after adding", $("cbNpcPrimary").value === "");
      startCombat();
      const u = Object.values(S.combat.units).find(x => x.side === "enemy");
      ok("in combat the hostile Scout has Throw 55 and Sneak 40, the rest 15", u.skills.throw === 55 && u.skills.sneak === 40 && u.skills.dodge === 15);
      endCombat(); finishCombat();
      S.setup.enemies.push({ kind: "npc", templateId: "specialist:healer", name: "Teva" }); commit();
      ok("a hostile Specialist with no picks (campaign NPC, old save) is warned about", $("cbSummary").innerHTML.includes("Teva is a Specialist with no skills picked: every skill is 15"));
      $("cbNpc").value = "warrior"; renderSpecPicker("cbNpc");
      ok("no picker for a hostile Warrior", $("cbNpcSpec").style.display === "none");`
  },
  {
    name: "deep water crossings follow the path (v0.24)",
    code: `
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      commit();
      // A river down the map: D shallow, E deep, F shallow (columns 3-5), every row.
      const river = () => { S.map.terrain = {}; for (let r = 0; r < 10; r++) { S.map.terrain["3," + r] = "shallow"; S.map.terrain["4," + r] = "deep"; S.map.terrain["5," + r] = "shallow"; } commit(); };
      river();
      const roll = () => S.log[0].text.includes("River Crossing Move roll");
      mapSelect("c:p1"); mapClick(1, 4);
      mapClick(7, 4);
      ok("outside combat, crossing the river to the far bank reminds of the roll", S.log[0].text.includes("moves to H5") && roll());
      mapClick(8, 6);
      ok("a move on the far bank does not", !roll());
      mapClick(3, 6);
      ok("wading into the near shallows from the far side crosses deep water: reminder", roll());
      S.map.terrain["4,9"] = "shallow"; commit();   // a ford at E10
      mapClick(7, 4);
      ok("with a ford, a crossing that can avoid deep water gets no reminder", !roll());
      river();
      mapClick(1, 4);
      ok("starting on the far bank, crossing back reminds too", roll());
      // In combat: Movement 7 (extreme 3) crosses the channel in one move; Movement 3 cannot.
      charById("p1").movement = 7;
      $("cbCreature").value = "wolf"; addEnemy(); startCombat();
      const c = S.combat, b = Object.keys(c.units).find(id => c.units[id].ref === "p1");
      c.turn = c.order.indexOf(b); selectTurnDefaults(); commit();
      mapSelect("c:p1"); mapSelect("c:p1");
      mapClick(2, 4);
      ok("a combat move on dry land: no reminder", S.map.tokens["c:p1"].c === 2 && !roll());
      C().moved = {};   // a new turn (CR-016: one move a turn)
      mapClick(5, 4);
      ok("Movement 7 crosses D, E, F in one combat move, with the reminder", S.map.tokens["c:p1"].c === 5 && roll());
      charById("p1").movement = 3; C().moved = {};   // a new turn (CR-016: one move a turn)
      commit();
      mapClick(2, 4);
      ok("Movement 3 cannot cross in one combat move (refused)", S.map.tokens["c:p1"].c === 5 && mapUi.pending);
      mapMoveAnyway();
      ok("Move anyway across the river reminds of the roll", S.map.tokens["c:p1"].c === 2 && roll() && S.log[0].text.includes("Move anyway"));`
  },
  {
    name: "online players' map: the GM side (Route 2, v0.25)",
    code: `
      renderAll();
      ok("the room code matches the server's (api/src/share.js)", await shareRoomFor("0123456789abcdef0123456789abcdef") === "m3eb1bd439947eb76");
      await shareStart();
      ok("a local copy of the tool explains that sharing online needs the site", $("mapShare").textContent.includes("Open the GM tool from the site") && !(S.share && S.share.on));
      ` + FAKE_NET + `
      shareOnline = () => true;
      shareLink = room => "https://site.example/players.html?room=" + room;
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      S.share = { secret: SECRET };
      commit();
      await shareStart(); await tick(20);
      ok("it asks the function for a GM connection with the secret", fetched[0].u === "/api/map-negotiate" && fetched[0].body.gm === SECRET);
      const ws = sockets[0];
      ok("it connects with the Web PubSub JSON protocol", ws.proto === "json.webpubsub.azure.v1");
      ws.open();
      ok("it joins the hello group", ws.sent[0].type === "joinGroup" && ws.sent[0].group === ROOM + "-hello");
      ws.recv({ type: "ack", ackId: 1, success: true });
      const toRoom = () => ws.sent.filter(m => m.group === ROOM), last = () => toRoom()[toRoom().length - 1];
      ok("once joined it sends the map to the room", last().type === "sendToGroup" && last().group === ROOM && last().data.type === "map" && last().data.map.cols === 12);
      ok("the players' link and Stop button are shown", $("shareLinkBox").value === "https://site.example/players.html?room=" + ROOM && $("shareBtn").textContent === "Stop sharing online");
      ok("nothing sent carries the secret; the room's map carries no health or skills", !JSON.stringify(ws.sent).includes(SECRET) && !/health|skills|movement/i.test(JSON.stringify(toRoom())));
      let n = toRoom().length;
      mapSelect("c:p1"); mapClick(2, 2); await tick(400);
      ok("a map change is sent once things settle", toRoom().length === n + 1 && last().data.map.tokens.some(t => t.name === "Brak" && t.c === 2));
      n = ws.sent.length; renderAll(); await tick(400);
      ok("a redraw with no change sends nothing", ws.sent.length === n);
      n = toRoom().length;
      ws.recv({ type: "message", from: "group", group: ROOM + "-hello", dataType: "json", data: { type: "hello" } });
      ok("a player's hello gets the map at once", toRoom().length === n + 1 && last().data.type === "map");
      mapUi.tool = "hide"; mapClick(2, 2); mapUi.tool = "move"; await tick(400);
      ok("hiding a hex sends mist there and drops the token on it", last().data.map.t["2,2"] === "fog" && !last().data.map.tokens.some(t => t.name === "Brak"));
      shareStop();
      ok("Stop closes the connection and keeps the secret for next time", ws.closed && !S.share.on && S.share.secret === SECRET && $("shareBtn").textContent === "Share online");
      await shareStart(); await tick(20);
      const ws2 = sockets[1]; ws2.open(); ws2.recv({ type: "ack", ackId: 1, success: true });
      ok("starting again uses the same link", fetched[1].body.gm === SECRET && $("shareLinkBox").value.endsWith(ROOM));
      ws2.onclose();
      ok("a lost connection is retried", $("mapShare").textContent.includes("Connection lost") && share.timer);
      clearTimeout(share.timer);
      shareNewLink(); await tick(20);
      ok("New link makes a new secret and room", S.share.secret !== SECRET && !$("shareLinkBox").value.endsWith(ROOM));
      shareStop();`
  },
  {
    name: "online players' map: the players' page (Route 2, v0.25)",
    page: "players",
    room: "m3eb1bd439947eb76",
    code: FAKE_NET + `
      ok("the page reads the room code from its link", PlayersPage.room === ROOM);
      await PlayersPage.start();
      ok("it asks the function for a player connection with the room code", fetched[0].body.room === ROOM && !fetched[0].body.gm);
      const ws = sockets[0];
      ws.open();
      ok("it joins the room", ws.sent[0].type === "joinGroup" && ws.sent[0].group === ROOM);
      ws.recv({ type: "ack", ackId: 1, success: true });
      ok("once joined it says hello to the GM", ws.sent[1].type === "sendToGroup" && ws.sent[1].group === ROOM + "-hello" && ws.sent[1].data.type === "hello");
      const hexes = [0, 1].flatMap(r => [0, 1, 2].map(c => ({ c, r, terrain: c === 2 ? "deep" : "normal" })));
      const map = MapView.pack({ cols: 3, rows: 2, title: "Fight, round 1", hexes, tokens: [{ c: 0, r: 0, label: "W1", name: "Wolf 1", side: "enemy" }] });
      ws.recv({ type: "message", from: "group", group: ROOM, dataType: "json", data: { type: "map", map } });
      ok("the GM's map is drawn with its title and key", document.getElementById("t").textContent === "Fight, round 1" &&
        document.getElementById("m").innerHTML.includes("<svg") && document.getElementById("k").innerHTML.includes("Wolf 1") && document.getElementById("k").innerHTML.includes("Deep water"));
      ws.recv({ type: "message", from: "group", group: "someone-else", dataType: "json", data: { type: "map", map: { ...map, title: "Other" } } });
      ok("a message for another group is ignored", document.getElementById("t").textContent === "Fight, round 1");
      ws.onclose();
      ok("a lost connection says so and retries", document.getElementById("s").textContent.includes("Connection lost"));
      PlayersPage.stop();`
  },
  {
    name: "online players' map: a link with no room (Route 2, v0.25)",
    page: "players",
    room: "",
    code: `
      await PlayersPage.start();
      ok("the page asks for the GM's link", document.getElementById("s").textContent.includes("no room code"));`
  },
  {
    name: "online map: whose turn, green area, players' requests (v0.26)",
    code: `
      renderAll();
      ` + FAKE_NET + `
      shareOnline = () => true;
      shareLink = room => "https://site.example/players.html?room=" + room;
      S.party.push(npcFromTemplate("warrior", "Brak", "p1", "expert"));
      commit();
      mapSelect("c:p1"); mapClick(1, 1);
      ok("outside combat no turn and no area for players", (st => !st.turn && !st.area.length && !st.want)(playersMapState()));
      $("cbCreature").value = "wolf"; addEnemy(); startCombat();
      const c = S.combat, b = Object.keys(c.units).find(id => c.units[id].ref === "p1"), w = Object.keys(c.units).find(id => id !== b);
      mapSelect("u:" + w); mapClick(9, 1);
      mapUi.tool = "hide"; mapClick(9, 1); mapClick(1, 3); mapUi.tool = "move";
      c.turn = c.order.indexOf(b); selectTurnDefaults(); commit();
      let st = playersMapState();
      ok("on Brak's turn the players see his name", st.turn.name === "Brak" && st.turn.side === "party" && MapView.turnText(st) === "Brak's turn");
      ok("and his green area, on revealed hexes only", st.area.length > 5 && st.area.some(([q, r]) => q === 1 && r === 2) && !st.area.some(([q, r]) => q === 1 && r === 3));
      c.turn = c.order.indexOf(w); selectTurnDefaults(); commit();
      st = playersMapState();
      ok("on the hidden wolf's turn: no name, no area", st.turn.name === "" && st.turn.side === "enemy" && MapView.turnText(st) === "The enemies' turn" && !st.area.length);
      mapUi.tool = "reveal"; mapClick(9, 1); mapUi.tool = "move";
      ok("once the wolf is seen it is named, still no area", (s2 => s2.turn.name === "Wolf" && !s2.area.length)(playersMapState()));
      // Sharing, and a request from a player
      S.share = { secret: SECRET }; await shareStart(); await tick(20);
      const ws = sockets[0]; ws.open(); ws.recv({ type: "ack", ackId: 1, success: true });
      const want = (q, r, from = sharePlayerGroup("p1")) => ws.recv({ type: "message", from: "group", group: ROOM + "-hello", fromUserId: from, dataType: "json", data: { type: "want", c: q, r } });
      want(2, 1);
      ok("a request on the wolf's turn is ignored", !mapUi.want);
      c.turn = c.order.indexOf(b); selectTurnDefaults(); commit();
      want(1, 3);
      ok("a request for a hidden hex is ignored", !mapUi.want);
      want(9, 1);
      ok("a request for a hex with a token is ignored", !mapUi.want);
      want(2, 2, null);
      ok("a request from the shared map link is ignored (CR-017)", !mapUi.want);
      want(2, 2);
      ok("a request on Brak's turn is shown to the GM", mapUi.want && mapUi.want.c === 2 && $("mapSide").innerHTML.includes("Players' request:</b> Brak to C3 (1 hex)") && $("mapSvg").innerHTML.includes(MapView.WANT_FILL));
      await tick(400);
      const toRoom = () => ws.sent.filter(m => m.group === ROOM), last = () => toRoom()[toRoom().length - 1];
      ok("the request goes back out, so every player sees it", last().data.map.want && last().data.map.want.c === 2 && last().data.map.turn.name === "Brak");
      mapWantMove();
      ok("Move there makes the move and clears the request", S.map.tokens["c:p1"].c === 2 && S.map.tokens["c:p1"].r === 2 && !mapUi.want && S.log[0].text.startsWith("Map: Brak moves to C3"));
      want(8, 6);
      ok("a request beyond his Movement says so", $("mapSide").innerHTML.includes("beyond its Movement"));
      mapWantMove();
      ok("Move there then offers Move anyway", S.map.tokens["c:p1"].c === 2 && mapUi.pending && $("mapSide").innerHTML.includes("mapMoveAnyway()"));
      want(3, 2); mapWantClear();
      ok("Clear drops the request", !mapUi.want && !$("mapSide").innerHTML.includes("Players' request"));
      want(3, 2); nextTurn();
      ok("the next turn drops it too", !mapUi.want);
      ok("the room's map carries no health or skills", !/health|skills|movement/i.test(JSON.stringify(toRoom())));
      shareStop();`
  },
  {
    name: "players' page: whose turn and green area on the shared link, view only (v0.26, CR-017)",
    page: "players",
    room: "m3eb1bd439947eb76",
    code: FAKE_NET + `
      await PlayersPage.start();
      const ws = sockets[0]; ws.open(); ws.recv({ type: "ack", ackId: 1, success: true });
      const hexes = [0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => ({ c, r, terrain: c === 3 && r === 2 ? "fog" : "normal" })));
      const send = st => ws.recv({ type: "message", from: "group", group: ROOM, dataType: "json", data: { type: "map", map: MapView.pack(st) } });
      const base = { cols: 4, rows: 3, title: "Fight, round 1", hexes, tokens: [{ c: 0, r: 0, label: "KT", name: "Karr the Hunter", side: "party" }] };
      send({ ...base, turn: { name: "Karr the Hunter", side: "party" }, area: [[1, 0], [1, 1]] });
      const $ = id => document.getElementById(id);
      ok("the page says whose turn it is", $("turn").textContent.startsWith("Karr the Hunter's turn") && $("turn").textContent.includes("Green: where they can move"));
      ok("the green area is drawn, but the shared map cannot be clicked", $("m").innerHTML.includes(MapView.AREA_FILL) && !$("m").innerHTML.includes("onclick"));
      ok("no character tabs on the shared link", $("tabs").style.display === "none" && $("who").style.display === "none");
      const n = ws.sent.length;
      PlayersPage.want(1, 1);
      ok("and it sends no move requests", ws.sent.length === n);
      send({ ...base, turn: { name: "", side: "enemy" }, area: [] });
      ok("on the enemies' turn: no name, no area", $("turn").textContent === "The enemies' turn" && !$("m").innerHTML.includes(MapView.AREA_FILL));
      send({ ...base, turn: null, area: [] });
      ok("outside combat the turn line is empty", $("turn").textContent === "");
      PlayersPage.stop();`
  },
  {
    name: "Specialist weapon skill warning (CR-015, v0.27)",
    code: `
      renderAll();
      $("npcTemplate").value = "specialist:scout"; renderNpcSpec();
      const gap = () => $("npcGap").textContent;
      ok("before any pick the Scout is warned about its bow", gap() === "Carries Bow (Throw): Throw is not picked, so it attacks at 15.");
      $("npcPrimary").value = "survival"; $("npcPrimary").onchange();
      $("npcSecondary").value = "strike"; $("npcSecondary").onchange();
      ok("Survival and Strike (the playtest Scout) still warn", gap().includes("Throw is not picked"));
      const box = document.querySelector('#npcSpec .specSupport[value=throw]'); box.checked = true; box.onchange();
      ok("Throw as a supporting skill clears the warning", gap() === "");
      box.checked = false; box.onchange();
      $("npcComp").value = ""; addNPC();
      const d = S.party[0];
      ok("the Scout can still be added (a warning, not a refusal)", d && d.skills.throw === 15);
      ok("its party card carries the warning", $("partyList").innerHTML.includes("Carries Bow (Throw): Throw is not picked"));
      ok("and the encounter builder's Threat panel", $("cbSummary").innerHTML.includes(d.name + ": Carries Bow (Throw)"));
      setSkill(d.id, "throw", 40);
      ok("raising Throw clears both", !$("partyList").innerHTML.includes("Carries Bow") && !$("cbSummary").innerHTML.includes("Carries Bow"));
      $("npcTemplate").value = "specialist:crafter"; renderNpcSpec();
      ok("a Crafter with a club is told about Strike", gap() === "Carries Club (Strike): Strike is not picked, so it attacks at 15.");
      $("npcTemplate").value = "specialist:healer"; renderNpcSpec();
      ok("a Healer with a staff likewise", gap().startsWith("Carries Staff (Strike)"));
      $("cbNpc").value = "specialist:scout"; renderSpecPicker("cbNpc");
      ok("the hostile picker warns too", $("cbNpcGap").textContent.startsWith("Carries Bow (Throw)"));
      $("cbNpcPrimary").value = "track"; $("cbNpcSecondary").value = "sneak"; addEnemyNpc();
      ok("a hostile Scout added without Throw is warned about in the Threat panel", $("cbSummary").innerHTML.includes("Specialist (Scout): Carries Bow (Throw)"));
      $("npcTemplate").value = "warrior"; renderNpcSpec();
      ok("no warning area for a role with fixed skills", $("npcSpec").style.display === "none");`
  },
  {
    name: "one attack and one move a turn; the players' combat log (CR-016, v0.28)",
    code: `
      S.party.push(npcFromTemplate("hunter", "Scouty", "p1", "expert"));
      commit();
      mapSelect("c:p1"); mapClick(1, 1);
      $("cbCreature").value = "bear"; addEnemy(); startCombat();
      const c = S.combat, sc = Object.keys(c.units).find(id => c.units[id].ref === "p1"), bear = Object.keys(c.units).find(id => id !== sc);
      mapSelect("u:" + bear); mapClick(4, 1);
      c.turn = c.order.indexOf(sc); selectTurnDefaults(); commit();
      const attack = (who, roll, weapon) => { $("atAttacker").value = who; attackerChanged(true); $("atTarget").value = who === sc ? bear : sc;
        if (weapon) $("atWeapon").value = weapon; $("atRoll").value = roll; doAttack(); };
      attack(bear, 10);
      ok("the Bear cannot attack on Scouty's turn", c.log.length === 1 && $("atResult").textContent.includes("Not Bear's turn (it is Scouty's).") && $("atResult").innerHTML.includes("doAttack(true)"));
      ok("the refused roll is kept for Attack anyway", $("atRoll").value === "10");
      doAttack(true);
      ok("Attack anyway makes the attack and logs it", c.log[0].includes("Bear attacks Scouty with Claws") && c.log[0].includes("Attack anyway (GM)."));
      attack(sc, 90, "spear:throw");
      ok("Scouty attacks on his turn, the log names the weapon", c.log[0].includes("Scouty attacks Bear with Spear (Throw"));
      attack(sc, 5, "spear:throw");
      ok("a second attack in the same turn is refused", $("atResult").textContent.includes("Scouty has already attacked this turn.") && !c.log[0].includes("Roll 5 "));
      mapSelect("c:p1"); mapSelect("c:p1"); mapClick(1, 2);
      ok("Scouty moves once", S.map.tokens["c:p1"].r === 2);
      mapClick(1, 3);
      ok("a second move in the same turn is refused, with Move anyway", S.map.tokens["c:p1"].r === 2 && $("mapSide").innerHTML.includes("Scouty has already moved this turn.") && $("mapSide").innerHTML.includes("mapMoveAnyway()"));
      mapMoveAnyway();
      ok("Move anyway logs a second move", S.map.tokens["c:p1"].r === 3 && S.log[0].text.endsWith("Move anyway (GM): a second move this turn."));
      nextTurn(); while (c.order[c.turn] !== sc) nextTurn();
      attack(sc, 95, "spear:throw");
      ok("after a full round Scouty may attack again", c.log[0].includes("Roll 95 vs"));
      // The players' log
      let st = playersMapState();
      ok("the players' log has moves and attacks, newest first", st.log[0].startsWith("R2: Scouty attacks Bear with Spear: roll 95, ") && st.log.some(l => /^R1: Scouty moves to B3\\.$/.test(l)));
      ok("an attack line gives roll, tier and damage", st.log.some(l => /^R1: Bear attacks Scouty with Claws: roll 10, [A-Za-z ]+Success, \\d+ damage\\.$/.test(l)));
      ok("no skill values, Resistance or health in the players' log", !/Throw \\d|Strike \\d|Resistance|->|\\/\\d/.test(st.log.join(" ")));
      mapUi.tool = "hide"; mapClick(4, 1); mapUi.tool = "move";
      c.turn = c.order.indexOf(bear); selectTurnDefaults(); commit();
      attack(bear, 50);
      st = playersMapState();
      ok("an unseen attacker is 'Something', with no attack named", st.log[0].startsWith("R2: Something attacks Scouty: roll 50"));
      mapSelect("u:" + bear); mapClick(4, 2);
      ok("an unseen move is not in the players' log", playersMapState().log[0] === st.log[0]);
      ok("the GM log still has everything", c.log[0].includes("Bear attacks Scouty with Claws (Strike"));
      openPlayersMap.toString(); window.open = window.realOpen; openPlayersMap();
      ok("the players' window shows the log", playersMapWin.document.getElementById("log").innerHTML.includes("Something attacks Scouty"));
      playersMapWin.close();
      for (let i = 0; i < 12; i++) plog("filler " + i);
      ok("the players see the last 10 lines", playersMapState().log.length === 10 && playersMapState().log[0].endsWith("filler 11"));
      endCombat();
      ok("after the fight the players' log is empty", playersMapState().log.length === 0);`
  },
  {
    name: "players' page: the combat log (CR-016, v0.28)",
    page: "players",
    room: "m3eb1bd439947eb76",
    code: FAKE_NET + `
      await PlayersPage.start();
      const ws = sockets[0]; ws.open(); ws.recv({ type: "ack", ackId: 1, success: true });
      const hexes = [0, 1].flatMap(r => [0, 1].map(c => ({ c, r, terrain: "normal" })));
      const send = st => ws.recv({ type: "message", from: "group", group: ROOM, dataType: "json", data: { type: "map", map: MapView.pack(st) } });
      send({ cols: 2, rows: 2, title: "Fight, round 2", hexes, tokens: [], turn: null, area: [], log: [] });
      ok("no log heading before anything happens", document.getElementById("logHead").style.display === "none");
      send({ cols: 2, rows: 2, title: "Fight, round 2", hexes, tokens: [], turn: null, area: [],
        log: ["R2: Scouty attacks Bear with Bow: roll 23, Good Success, 6 damage.", "R1: Scouty moves to B2.", "R1: <b>x</b>"] });
      const log = document.getElementById("log");
      ok("the log is shown, newest first", document.getElementById("logHead").style.display === "" && log.children.length === 3 && log.children[0].textContent.startsWith("R2: Scouty attacks Bear with Bow"));
      ok("log text is escaped", log.innerHTML.includes("&lt;b&gt;") && !log.querySelector("b"));
      PlayersPage.stop();`
  },
  {
    name: "encounter replay (CR-016 part 2, v0.29)",
    code: `
      renderAll();
      ok("no replays yet", $("rpEmpty").style.display === "" && $("rpView").style.display === "none");
      S.party.push(npcFromTemplate("hunter", "Scouty", "p1", "expert"));
      commit();
      mapUi.tool = "difficult"; mapClick(2, 2); mapUi.tool = "move";
      mapSelect("c:p1"); mapClick(1, 1);
      $("cbCreature").value = "bear"; addEnemy(); startCombat();
      const c = S.combat, sc = Object.keys(c.units).find(id => c.units[id].ref === "p1"), bear = Object.keys(c.units).find(id => id !== sc);
      ok("the fight starts its record with the map", c.rec && c.rec.start.terrain["2,2"] === "difficult" && c.rec.start.tokens["c:p1"].c === 1 && c.rec.start.names["u:" + bear].name === "Bear");
      mapSelect("u:" + bear); mapClick(6, 1);                                            // 1 place
      mapUi.tool = "hide"; mapClick(6, 1); mapUi.tool = "move";                          // 2 hide
      c.turn = c.order.indexOf(sc); selectTurnDefaults(); commit();
      mapSelect("c:p1"); mapSelect("c:p1"); mapClick(1, 2);                              // 3 move
      $("atAttacker").value = sc; attackerChanged(true); $("atTarget").value = bear; $("atWeapon").value = "spear:throw"; $("atRoll").value = 3; doAttack();   // 4 attack
      nextTurn();                                                                        // 5 turn
      mapUi.tool = "reveal"; mapClick(6, 1); mapUi.tool = "move";                        // 6 reveal
      mapRemove("u:" + bear);                                                            // 7 remove
      ok("taking a token off the map is logged now", S.log[0].text === "Map: Bear taken off the map.");
      ok("seven steps recorded, each with its round", c.rec.events.map(e => e.type).join() === "place,hide,move,attack,turn,reveal,remove" && c.rec.events.every(e => e.round >= 1));
      endCombat(); finishCombat();
      ok("Clear the combat files the fight under Replays", S.replays.length === 1 && S.replays[0].name === "Fight" && $("rpView").style.display === "");
      const svgTokens = () => ($("rpSvg").innerHTML.match(/<title>[^<]+<\\/title>/g) || []).join();
      ok("the replay starts at the start: Scouty at B2, no Bear yet", $("rpStep").textContent.includes("Step 0 of 7") && svgTokens() === "<title>Scouty</title>" && $("rpSvg").innerHTML.includes(MapView.FILLS.difficult));
      rpGo(1);
      ok("Next: the Bear is placed (marked)", svgTokens().includes("Bear") && $("rpLines").textContent.includes("Bear placed at G2") && $("rpSvg").innerHTML.includes(MapView.WANT_FILL));
      rpGo(4);
      ok("step 4 is Scouty's attack, with the GM's line", $("rpLines").children[0].textContent.startsWith("R1: Scouty attacks Bear with Spear (Throw") && $("rpStep").textContent.includes("round 1"));
      rpUi.players = true; renderReplay();
      ok("players' view: the hidden Bear is not drawn and the attack line is the players' one", !svgTokens().includes("Bear") && $("rpLines").children[0].textContent.startsWith("R1: Scouty attacks something with Spear: roll 3") && $("rpSvg").innerHTML.includes(MapView.FILLS.fog));
      ok("players' view leaves out the placing and the hiding", !$("rpLines").textContent.includes("placed") && !$("rpLines").textContent.includes("hidden"));
      rpUi.players = false; rpGo(6);
      ok("after the reveal the Bear shows again", svgTokens().includes("Bear"));
      rpGo(Infinity);
      ok("End: the Bear is off the map", $("rpStep").textContent.includes("Step 7 of 7") && !svgTokens().includes("Bear"));
      rpGo(2); rpPlay();
      ok("Play runs on its own and shows Pause", $("rpPlayBtn").textContent === "Pause");
      await new Promise(r => setTimeout(r, 1150));
      ok("one step a second", rpUi.step === 3);
      rpPlay();
      ok("Pause stops it", !rpUi.timer && $("rpPlayBtn").textContent === "Play");
      // The record survives a save file, and replays load from another save without touching this game
      const saved = JSON.parse(JSON.stringify(S));
      ok("the replay is in the save", saved.replays[0].events.length === 7);
      const partyBefore = S.party.length;
      rpUi.fromFile.push({ ...saved.replays[0], id: "file1", name: "Fight (from old.json)" }); renderReplay();
      ok("a replay from another save is listed and the party is untouched", [...$("rpPick").options].some(o => o.text.startsWith("Fight (from old.json)")) && S.party.length === partyBefore);
      rpPick("file1");
      ok("and it plays", $("rpStep").textContent.includes("Step 0 of 7"));
      rpDelete();
      ok("Delete removes the chosen replay", rpList().length === 1);
      for (let i = 0; i < 11; i++) { $("cbCreature").value = "wolf"; addEnemy(); startCombat(); endCombat(); finishCombat(); }
      ok("only the last 10 fights are kept", S.replays.length === 10);`
  },
  {
    name: "player links: character, kit and turn for each player (CR-017, v0.30)",
    code: `
      renderAll();
      ` + FAKE_NET + `
      shareOnline = () => true;
      shareLink = room => "https://site.example/players.html?room=" + room;
      S.party.push(newCharacter({ id: "p1", name: "Brak", kind: "pc", skills: { ...blankSkills(20), strike: 40 }, items: ["club"] }));
      S.party.push(newCharacter({ id: "p2", name: "Nara", kind: "pc", skills: { ...blankSkills(20), strike: 30, throw: 25 }, items: ["spear", "rope", "hide_armor"] }));
      S.share = { secret: SECRET }; commit();
      await shareStart(); await tick(20);
      ok("the GM's connection asks for a group for each party member", fetched[0].body.players.length === 2 && fetched[0].body.players.every(k => /^[0-9a-f]{16}$/.test(k)));
      const ws = sockets[0]; ws.open(); ws.recv({ type: "ack", ackId: 1, success: true });
      const g1 = sharePlayerGroup("p1"), g2 = sharePlayerGroup("p2");
      ok("each party member gets their own link", $("shareLink-p2").value === "https://site.example/players.html?room=" + ROOM + "&me=" + g2 && g1 && g1 !== g2);
      const meOf = g => ws.sent.filter(m => m.group === g && m.data.type === "me").pop().data.me;
      let me = meOf(g2);
      ok("Nara's page gets her sheet: Health, Movement, Armor, Slots", me.name === "Nara" && me.health === 20 && me.armor === 1 && me.slots === 5 && me.load === "unburdened" && me.movement === BASE_MOVE);
      ok("her kit says what each item does", me.items.some(i => i.name === "Spear" && i.what.includes("Damage") && i.what.includes("range 5")) && me.items.some(i => i.name === "Hide Armor" && i.what === "Armor 1"));
      ok("her 14 skills in three groups, with Practice toward the next point", me.skills.length === 14 && new Set(me.skills.map(x => x.group)).size === 3 && me.skills.find(x => x.id === "throw").next === 26);
      ok("Brak's page does not carry Nara's sheet", meOf(g1).name === "Brak" && !meOf(g1).items.some(i => i.id === "spear"));
      const say = (g, data) => ws.recv({ type: "message", from: "group", group: ROOM + "-hello", fromUserId: g, dataType: "json", data });
      say(g2, { type: "kit", op: "give", item: "rope", to: "p1" }); await tick(20);
      ok("Give moves the item at once and logs it", !has(charById("p2"), "rope") && has(charById("p1"), "rope") && S.log[0].text === "Nara gives the Rope to Brak (player's page).");
      me = meOf(g2);
      ok("her page hears back, with Undo", me.flash.text === "You gave the Rope to Brak." && me.undo === "gives the Rope to Brak" && meOf(g1).items.some(i => i.id === "rope"));
      say(g2, { type: "kit", op: "undo" }); await tick(20);
      ok("Undo takes it back", has(charById("p2"), "rope") && !has(charById("p1"), "rope") && S.log[0].text.startsWith("Nara undoes: gives the Rope to Brak"));
      say(g2, { type: "kit", op: "pickup", item: "canoe" }); await tick(20);
      me = meOf(g2);
      ok("Pick up adds from the equipment lists; Slots and load follow", has(charById("p2"), "canoe") && me.slots === 9 && me.load === "loaded");
      say(g2, { type: "kit", op: "pickup", item: "made_up" }); say(g2, { type: "kit", op: "drop", item: "bow" }); await tick(20);
      ok("unknown items and items she lacks are refused", meOf(g2).flash.ok === false && !has(charById("p2"), "made_up"));
      say(g1, { type: "kit", op: "give", item: "spear", to: "p1" }); await tick(20);
      ok("a page can change only its own character", has(charById("p2"), "spear") && !has(charById("p1"), "spear"));
      say(undefined, { type: "kit", op: "drop", item: "club" });
      ok("the shared map link changes nothing", has(charById("p1"), "club"));
      say(g2, { type: "notes", text: "Owe Brak a rope." });
      ok("My notes are saved with the character", charById("p2").notes === "Owe Brak a rope.");
      // A fight: turn order, Your turn, and the numbers to roll
      mapSelect("c:p1"); mapClick(1, 1); mapSelect("c:p2"); mapClick(1, 2);
      $("cbCreature").value = "wolf"; addEnemy(); startCombat();
      const c = S.combat, n2 = Object.keys(c.units).find(id => c.units[id].ref === "p2"), w = Object.keys(c.units).find(id => c.units[id].side === "enemy");
      mapSelect("u:" + w); mapClick(8, 2);
      mapUi.tool = "hide"; mapClick(8, 2); mapUi.tool = "move";
      c.turn = c.order.indexOf(n2); selectTurnDefaults(); commit(); await tick(400);
      me = meOf(g2);
      ok("on her turn: Your turn, with the round", me.turn.mine && me.turn.round === 1 && !meOf(g1).turn.mine);
      ok("the turn order leaves out the unseen wolf", me.turn.order.length === 2 && me.turn.order.some(u => u.me && u.now));
      ok("an unseen enemy is not a target", me.targets.length === 0);
      mapUi.tool = "reveal"; mapClick(8, 2); mapUi.tool = "move"; await tick(400);
      me = meOf(g2);
      const t = me.targets[0], throwSpear = t && t.attacks.find(a => a.weapon === "Spear" && a.skill === "Throw"), stab = t && t.attacks.find(a => a.weapon === "Spear" && a.skill === "Strike");
      ok("a seen wolf 7 hexes away: Spear thrown is Difficult, roll 5 or under", t && t.dist === 7 && throwSpear.diff === "Difficult" && throwSpear.roll === 5);
      ok("and out of reach for Strike and Unarmed", stab.roll === null && stab.note.includes("out of reach") && t.attacks.some(a => a.weapon === "Unarmed" && a.roll === null));
      ok("it never carries the wolf's numbers", !/dodge|resistance|health|armor/i.test(JSON.stringify(me.targets)));
      say(g1, { type: "want", c: 2, r: 2 });
      ok("a move request from Brak on Nara's turn is ignored", !mapUi.want);
      say(g2, { type: "want", c: 2, r: 2 });
      ok("Nara's request on her turn reaches the GM", mapUi.want && mapUi.want.key === "c:p2" && $("mapSide").innerHTML.includes("Nara to C3"));
      S.party.push(newCharacter({ id: "p3", name: "Teva", kind: "pc", skills: blankSkills(20), items: [] })); commit(); await tick(400);
      ok("a new party member gets a link (the GM's connection is renewed)", sockets.length === 2 && fetched[1].body.players.length === 3);
      shareStop();`
  },
  {
    name: "players' page: a player's own link (CR-017, v0.30)",
    page: "players",
    room: "m3eb1bd439947eb76",
    me: "p00112233aabbccdd",
    code: FAKE_NET + `
      const $ = id => document.getElementById(id), ME = "p00112233aabbccdd";
      ok("the page reads its player link", PlayersPage.mine === ME);
      await PlayersPage.start();
      ok("it asks for a player connection with its group", fetched[0].body.room === ROOM && fetched[0].body.me === ME);
      const ws = sockets[0]; ws.open();
      ok("it joins the room and its own group", ws.sent[0].group === ROOM && ws.sent[1].type === "joinGroup" && ws.sent[1].group === ME);
      ws.recv({ type: "ack", ackId: 1, success: true }); ws.recv({ type: "ack", ackId: 2, success: true });
      ok("then says hello", ws.sent[2].data.type === "hello");
      const meMsg = me => ws.recv({ type: "message", from: "group", group: ME, dataType: "json", data: { type: "me", me } });
      const skills = ["move", "strike", "track"].map((id, i) => ({ id, name: id === "move" ? "Move" : id === "strike" ? "Strike" : "Track", group: i < 2 ? "physical" : "mental", value: 25, practice: 2, next: 26 }));
      const base = { v: 1, id: "p2", name: "Nara", health: 14, maxHealth: 20, state: "hurt", movement: 3, oneActionOrMovement: false, armor: 1, slots: 7, capacity: 10,
        load: "loaded", loadEffect: "None", loads: [{ id: "unburdened", min: 0, max: 5 }, { id: "loaded", min: 6, max: 10 }, { id: "encumbered", min: 11, max: 15 }, { id: "overloaded", min: 16, max: null }],
        items: [{ id: "spear", name: "Spear", qty: 1, slots: 2, what: "Damage 5, reach 2, range 5, Strike, Throw" }, { id: "rope", name: "Rope", qty: 1, slots: 1, what: "" }],
        skills, notes: "Owe Brak a rope.", party: [{ id: "p1", name: "Brak" }], pick: [{ id: "canoe", name: "Canoe", slots: 4 }, { id: "rope", name: "Rope", slots: 1 }],
        undo: "", flash: null, turn: null, targets: [] };
      meMsg(base);
      ok("the header shows name, Health and state, Movement, Armor and Slots", ["Nara", "Health 14/20", "Hurt", "Movement 3", "Armor 1", "Slots 7"].every(x => $("who").textContent.includes(x)));
      ok("outside a fight it opens on the Character tab", $("tabChar").style.display === "" && $("tabMap").style.display === "none");
      ok("the kit lists each item with Give and Drop", $("kit").textContent.includes("Spear") && $("kit").innerHTML.includes("PlayersPage.kit('give','spear'") && $("kit").innerHTML.includes("PlayersPage.kit('drop','rope')"));
      ok("the slot bar names the load state", $("load").textContent.includes("7 Slots: Loaded") && $("load").querySelectorAll(".bar span").length === 16);
      ok("skills in their groups with Practice", $("skills").textContent.includes("Physical") && $("skills").textContent.includes("Mental") && $("skills").textContent.includes("Practice 2/26"));
      ok("notes are filled in", $("notes").value === "Owe Brak a rope.");
      let n = ws.sent.length;
      PlayersPage.kit("give", "rope", "p1");
      const last = () => ws.sent[ws.sent.length - 1];
      ok("Give sends the request to the GM", ws.sent.length === n + 1 && last().group === ROOM + "-hello" && last().data.type === "kit" && last().data.op === "give" && last().data.to === "p1");
      meMsg({ ...base, items: [base.items[0]], undo: "gives the Rope to Brak", flash: { n: 1, text: "You gave the Rope to Brak.", ok: true } });
      ok("the answer shows, with Undo", $("flash").textContent === "You gave the Rope to Brak." && $("undo").textContent === "Undo: gives the Rope to Brak" && !$("kit").textContent.includes("Rope"));
      $("pickQ").value = "can"; PlayersPage.drawPick();
      ok("Pick up searches the lists", $("pick").textContent.includes("Canoe") && !$("pick").textContent.includes("Rope"));
      $("notes").value = "Owe Brak a rope. And a meal."; PlayersPage.notesChanged(); await tick(900);
      ok("notes are sent after typing stops", last().data.type === "notes" && last().data.text.endsWith("And a meal."));
      // The map tab in a fight
      const hexes = [0, 1, 2].flatMap(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => ({ c, r, terrain: "normal" })));
      const tokens = [{ c: 0, r: 0, label: "N", name: "Nara", side: "party" }, { c: 7, r: 0, label: "W", name: "Wolf", side: "enemy" }];
      ws.recv({ type: "message", from: "group", group: ROOM, dataType: "json", data: { type: "map", map: MapView.pack({ cols: 8, rows: 3, title: "Fight, round 2", hexes, tokens, turn: { name: "Nara", side: "party" }, area: [[1, 0], [1, 1]] }) } });
      const fight = { ...base, turn: { round: 2, mine: true, order: [{ name: "Nara", me: true, now: true, out: false }, { name: "Wolf", me: false, now: false, out: false }] },
        targets: [{ name: "Wolf", c: 7, r: 0, dist: 7, attacks: [{ weapon: "Spear", skill: "Throw", value: 25, damage: 5, diff: "Difficult", roll: 5, note: "" }, { weapon: "Spear", skill: "Strike", value: 30, damage: 5, diff: "", roll: null, note: "out of reach (reach 2)" }] }] };
      meMsg(fight); PlayersPage.tab("map");
      ok("Your turn, round 2, and the turn order", $("turn").textContent.startsWith("Your turn, round 2") && $("order").textContent.includes("Nara (you)") && $("order").textContent.includes("Wolf"));
      ok("her own token is marked", $("m").innerHTML.includes('stroke="#f6c000"'));
      n = ws.sent.length;
      PlayersPage.tap(1, 1);
      ok("tapping a green hex offers Ask the GM, without sending yet", ws.sent.length === n && $("ask").textContent.includes("Ask the GM: move to B2") && $("m").innerHTML.includes(MapView.WANT_FILL));
      PlayersPage.want(1, 1);
      ok("Ask sends the request", last().data.type === "want" && last().data.c === 1 && last().data.r === 1 && $("ask").style.display === "none");
      PlayersPage.tap(7, 0);
      ok("tapping the wolf shows distance and the roll for each weapon", $("target").textContent.includes("7 hexes away") && $("target").textContent.includes("Roll 5 or under") && $("target").textContent.includes("out of reach"));
      n = ws.sent.length;
      meMsg({ ...fight, turn: { ...fight.turn, mine: false } }); PlayersPage.tap(1, 0); PlayersPage.want(1, 0);
      ok("not her turn: no asking", ws.sent.length === n && $("ask").style.display === "none" && !$("turn").textContent.startsWith("Your turn"));
      PlayersPage.stop();`
  },
  {
    name: "From GM: send, ready-made items, take back, clear, new link (CR-017 part 4, v0.31)",
    code: START + FAKE_NET + `
      shareOnline = () => true;
      shareLink = room => "https://site.example/players.html?room=" + room;
      startCrossing();
      S.party.push(newCharacter({ id: "p1", name: "Brak", kind: "pc", skills: blankSkills(20), items: [] }));
      S.party.push(newCharacter({ id: "p2", name: "Nara", kind: "pc", skills: blankSkills(20), items: [] }));
      S.share = { secret: SECRET }; commit();
      ok("no From GM panel before sharing", $("fromGmBox").style.display === "none");
      await shareStart(); await tick(20);
      const ws = sockets[0]; ws.open(); ws.recv({ type: "ack", ackId: 1, success: true }); await tick(20);
      const sync = inbox.calls.find(c => c.op === "sync");
      ok("connecting syncs the roster: key, character and name for each player", sync && sync.gm === SECRET && sync.players.length === 2 && sync.players.some(p => p.id === "p2" && p.name === "Nara" && /^[0-9a-f]{16}$/.test(p.key)));
      ok("the From GM panel shows while sharing, to the party or one player", $("fromGmBox").style.display === "" && $("fgTo").innerHTML.includes("Only Nara") && $("fgArt").innerHTML.includes("Wolf"));
      $("fgTo").value = "p2"; $("fgTitle").value = "A dream"; $("fgText").value = "You saw a white wolf."; $("fgArt").value = "wolf";
      await fromGmSend();
      const sent = inbox.calls.find(c => c.op === "send");
      ok("Send goes to the server: title, text, picture and character", sent && sent.gm === SECRET && sent.item.to === "p2" && sent.item.art === "wolf" && sent.item.text === "You saw a white wolf.");
      ok("it is listed and logged, and open pages are told", $("fgList").textContent.includes("A dream") && $("fgList").textContent.includes("Only Nara") && S.log[0].text === 'From GM: "A dream" sent to Nara.' && ws.sent.some(m => m.group === ROOM && m.data && m.data.type === "fromgm"));
      ok("the form is cleared for the next one", $("fgTitle").value === "" && $("fgText").value === "" && $("fgArt").value === "");
      await fromGmSend();
      ok("a title is needed", $("fgMsg").textContent.includes("title") && inbox.calls.filter(c => c.op === "send").length === 1);
      await fromGmRemove(inbox.items[0].id);
      ok("Take back removes it", inbox.items.length === 0 && S.log[0].text === 'From GM: "A dream" taken back.' && $("fgList").textContent.includes("Nothing sent yet"));
      // Ready-made items keep the Players' view limits
      const met = S.camp.npcs[0], unmet = S.camp.npcs[1], seen = S.camp.threads[0], hidden = S.camp.threads[1];
      met.status = "met"; met.secret = "SECRET-TEXT"; unmet.status = "unmet"; seen.status = "discovered"; hidden.status = "unseen"; hidden.hook = "HIDDEN-HOOK";
      renderFromGm();
      const ready = fromGmReady(), all = JSON.stringify(ready);
      ok("ready-made: people met and threads found", ready.some(r => r.title === met.name) && ready.some(r => r.group === "What is going on" && r.title.startsWith(seen.name.replace(/ \\(arc\\)$/, ""))));
      ok("never the unmet, secrets or unseen threads", !ready.some(r => r.title === unmet.name) && !all.includes("SECRET-TEXT") && !all.includes("HIDDEN-HOOK"));
      fromGmUseReady(String(ready.findIndex(r => r.title === met.name)));
      ok("choosing one fills the title and text", $("fgTitle").value === met.name);
      $("fgTo").value = "party"; await fromGmSend();
      $("fgTitle").value = "The ford"; await fromGmSend();
      await fromGmClear();
      ok("Clear all empties the list (after asking)", inbox.items.length === 0 && inbox.calls.some(c => c.op === "clear") && S.log[0].text === "From GM: cleared (2 items).");
      const n = inbox.calls.length;
      ws.recv({ type: "message", from: "group", group: ROOM + "-hello", fromUserId: sharePlayerGroup("p2"), dataType: "json", data: { type: "fromgm" } }); await tick(20);
      ok("a player sharing an item: the tool reads the list again and tells the pages", inbox.calls.length === n + 1 && inbox.calls[n].op === "list" && ws.sent.filter(m => m.data && m.data.type === "fromgm").length >= 5);
      charById("p2").name = "Nara Swift"; shareSend(false); await tick(20);
      ok("a renamed character is synced again", inbox.calls.filter(c => c.op === "sync").pop().players.some(p => p.name === "Nara Swift"));
      shareNewLink(); await tick(50);
      const adopt = inbox.calls.find(c => c.op === "adopt");
      ok("a new room link moves the items to the new room", adopt && adopt.old === SECRET && adopt.gm === S.share.secret && adopt.gm !== SECRET && !S.share.adoptFrom);
      inbox.status = 503; fromGm.synced = ""; await fromGmSync(true);
      ok("not set up on the site: the panel says so", $("fgMsg").textContent.includes("not set up") && $("fgMsg").textContent.includes("docs/tools.md"));
      shareStop();
      ok("stopping sharing hides the panel", $("fromGmBox").style.display === "none");`
  },
  {
    name: "players' page: the From GM tab (CR-017 part 4, v0.31)",
    page: "players",
    room: "m3eb1bd439947eb76",
    me: "p00112233aabbccdd",
    code: FAKE_NET + `
      const $ = id => document.getElementById(id), ME = "p00112233aabbccdd";
      localStorage.removeItem("fromgm-seen-" + ME);
      inbox.items = [{ id: "fg0002", title: "A dream", text: "You saw\\na white wolf.", art: "wolf", at: 2000, to: "me", sharedBy: "" },
                     { id: "fg0001", title: "The ford", text: "Waist deep.", art: "", at: 1000, to: "party", sharedBy: "" }];
      await PlayersPage.start(); await tick(50);
      ok("it reads From GM from the server with its own link", inbox.calls[0] && inbox.calls[0].room === ROOM && inbox.calls[0].me === ME && inbox.calls[0].op === "list");
      ok("tabs show at once; new items open the From GM tab", $("tabs").style.display === "" && $("tabFromGm").style.display === "" && $("tabFgBtn").className === "on");
      const cards = [...$("fgList").querySelectorAll(".fg")];
      ok("newest first, marked Only you and Party, with New", cards.length === 2 && cards[0].textContent.includes("A dream") && cards[0].textContent.includes("Only you") && cards[1].textContent.includes("Party") && $("fgList").querySelectorAll(".new").length === 2);
      ok("the picture is the creature's art on the site", $("fgList").innerHTML.includes('src="/art/creatures/wolf.svg"'));
      ok("line breaks are kept, and only own items can be shared", $("fgList").innerHTML.includes("You saw<br>a white wolf.") && $("fgList").querySelectorAll("button").length === 1);
      PlayersPage.tab("char");
      ok("with the GM tool closed the Character tab says so", $("charWait").style.display === "");
      PlayersPage.tab("fromgm");
      ok("items seen before lose the New mark", $("fgList").querySelectorAll(".new").length === 0 && $("tabFgBtn").textContent === "From GM");
      PlayersPage.filter("party");
      ok("the Party filter", $("fgList").textContent.includes("The ford") && !$("fgList").textContent.includes("A dream"));
      PlayersPage.filter("me");
      ok("the Only me filter", !$("fgList").textContent.includes("The ford") && $("fgList").textContent.includes("A dream"));
      PlayersPage.filter("all");
      await tick(20);
      const ws = sockets[0]; ws.open(); ws.recv({ type: "ack", ackId: 1, success: true }); ws.recv({ type: "ack", ackId: 2, success: true });
      await PlayersPage.shareItem("fg0002");
      ok("Share with the party: the server is asked and the GM tool told", inbox.calls.some(c => c.op === "share" && c.id === "fg0002" && c.me === ME) && ws.sent.some(m => m.group === ROOM + "-hello" && m.data.type === "fromgm"));
      ok("it now shows as the party's, shared by Nara", $("fgList").textContent.includes("shared by Nara") && $("fgList").querySelectorAll("button").length === 0);
      PlayersPage.tab("char");
      inbox.items.unshift({ id: "fg0003", title: "Signs at the ford", text: "", art: "", at: 3000, to: "party", sharedBy: "" });
      ws.recv({ type: "message", from: "group", group: ROOM, dataType: "json", data: { type: "fromgm" } }); await tick(50);
      ok("the GM tool's word reads the list again; the tab counts the new one", $("tabFgBtn").textContent === "From GM (1 new)");
      inbox.status = 503; await PlayersPage.loadInbox();
      ok("not set up on the site: it says so", $("fgMsg").textContent.includes("not set up"));
      PlayersPage.stop();`
  },
  {
    name: "save files: metadata, safe loading, failed saves, a copy without links (v0.34, CR-021)",
    code: `
      const $ = id => document.getElementById(id);
      const tick = ms => new Promise(r => setTimeout(r, ms));
      const files = [], realClick = HTMLAnchorElement.prototype.click, realUrl = URL.createObjectURL, realSet = Storage.prototype.setItem;
      URL.createObjectURL = b => { files.push({ blob: b }); return "blob:x"; };
      HTMLAnchorElement.prototype.click = function () { files[files.length - 1].name = this.download; };
      try {
        // Part 3: a save that fails shows a warning until one works.
        Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
        commit();
        ok("a failed save shows the warning, saying the storage is full", $("saveWarn").style.display === "" && $("saveWarnWhy").textContent.includes("full"));
        Storage.prototype.setItem = realSet; commit();
        ok("the next save that works hides it", $("saveWarn").style.display === "none");
        // Part 4: Save to file, no online links: saves at once with the _save block.
        S = freshState(); S.day = 5; log("Something happened."); commit();
        exportState(); await tick(10);
        const f1 = JSON.parse(await files[0].blob.text());
        ok("no online links: saved at once, named by the day", files[0].name === "rpg-simple-day5.json" && $("saveMenu").style.display === "none");
        ok("the file starts with _save: format, tool version, date", Object.keys(f1)[0] === "_save" && f1._save.format === 1 && f1._save.tool === TOOL_VERSION && !isNaN(Date.parse(f1._save.saved)) && f1._save.campaign === null);
        // Part 5: with online links, a choice.
        S.share = { secret: "a".repeat(32), players: { p1: "b".repeat(16) } };
        exportState();
        ok("with online links, Save to file asks which", $("saveMenu").style.display === "" && $("saveMenu").textContent.includes("anyone with this file can run your online map"));
        saveToFile(false); await tick(10);
        const f2 = JSON.parse(await files[1].blob.text());
        ok("the copy leaves out the links and is named -copy", f2.share === undefined && files[1].name === "rpg-simple-day5-copy.json" && S.share.secret === "a".repeat(32));
        exportState(); saveToFile(true); await tick(10);
        ok("the whole game keeps them", JSON.parse(await files[2].blob.text()).share.secret === "a".repeat(32));
        delete S.share; commit();
        // Part 2: a bad file changes nothing and says why.
        const before = JSON.stringify(S);
        loadSaveText("{oops", "broken.json");
        ok("a damaged file: says why, game unchanged", $("loadDialog").style.display === "" && $("loadDialogBody").textContent.includes("not JSON") && JSON.stringify(S) === before);
        closeLoadDialog();
        loadSaveText(JSON.stringify({ day: 2 }), "other.json");
        ok("JSON that is not a save: says so", $("loadDialogBody").textContent.includes("not a GM tool save file") && JSON.stringify(S) === before);
        closeLoadDialog();
        // A good file over a game in progress: shown side by side first.
        const file = JSON.stringify({ _save: { format: 1, tool: "0.34", saved: "2026-12-26T12:00:00.000Z", campaign: null }, ...freshState(), day: 9, party: [{ id: "c1", name: "Sela" }] });
        loadSaveText(file, "sela.json");
        const box = $("loadDialogBody").textContent;
        ok("the dialog shows the file and the game it replaces", box.includes("In the file") && box.includes("Sela") && box.includes("by GM tool v0.34") && box.includes("replaced") && JSON.stringify(S) === before);
        closeLoadDialog();
        ok("Cancel changes nothing", $("loadDialog").style.display === "none" && S.day === 5);
        loadSaveText(file, "sela.json");
        [...$("loadDialogBody").querySelectorAll("button")].find(b => b.textContent === "Save the current game first").click(); await tick(10);
        ok("Save the current game first: downloads it, then loads", files[3].name === "rpg-simple-day5.json" && JSON.parse(await files[3].blob.text()).day === 5 && S.day === 9 && S.party[0].name === "Sela");
        ok("the loaded game has no _save block, and the log says so", S._save === undefined && S.log[0].text === "Loaded sela.json." && $("loadDialog").style.display === "none");
        // Nothing in progress: loads at once; an old file without _save loads.
        S = freshState(); commit();
        loadSaveText(JSON.stringify({ day: 3, party: [] }), "old.json");
        ok("a fresh game loads at once, and an old file loads", $("loadDialog").style.display === "none" && S.day === 3);
      } finally {
        HTMLAnchorElement.prototype.click = realClick; URL.createObjectURL = realUrl; Storage.prototype.setItem = realSet;
      }`
  },
  {
    name: "keep a file on this computer (v0.35, CR-021 part 1)",
    code: `
      const $ = id => document.getElementById(id), tick = ms => new Promise(r => setTimeout(r, ms));
      const realPicker = window.showSaveFilePicker, realStore = keepStore, realDelay = KEEP_DELAY;
      const mem = {}, written = [];
      let perm = "granted", failNext = "";
      const fakeHandle = name => ({ name,
        queryPermission: async () => perm, requestPermission: async () => { perm = "granted"; return perm; },
        createWritable: async () => { if (failNext) { const e = new DOMException("no", failNext); failNext = ""; throw e; } let text = ""; return { write: async x => { text += x; }, close: async () => { written.push({ name, text }); } }; } });
      keepStore = { get: async () => mem.file, put: async v => { mem.file = v; }, del: async () => { delete mem.file; } };
      KEEP_DELAY = 30;
      try {
        delete window.showSaveFilePicker; renderKeep();
        ok("a browser that cannot write a chosen file: no button", $("keepBox").style.display === "none");
        let picked = 0;
        window.showSaveFilePicker = async opts => { picked++; ok("the dialog suggests the save file name", opts.suggestedName === saveFileName(S)); return fakeHandle("crossing.json"); };
        renderKeep();
        ok("with it: Keep a file on this computer", $("keepBox").textContent.includes("Keep a file on this computer"));
        S.day = 6; commit();
        await keepStart(); await tick(10);
        ok("picking a file writes the game at once, with the _save block", written.length >= 1 && JSON.parse(written[written.length - 1].text).day === 6 && JSON.parse(written[written.length - 1].text)._save.format === 1);
        ok("the bar shows the file, when it was written, and Stop", $("keepBox").textContent.includes("crossing.json") && $("keepBox").textContent.includes("written") && $("keepBox").textContent.includes("Stop"));
        ok("the handle is kept with the game id", mem.file && mem.file.gameId === S.gameId);
        const n = written.length;
        S.day = 7; commit(); S.day = 8; commit();
        ok("not written at once after a change", written.length === n);
        await tick(80);
        ok("written once, shortly after the last change", written.length === n + 1 && JSON.parse(written[n].text).day === 8);
        // A reload: same game, permission still granted, carries on; not granted, Reconnect.
        keep.status = "off"; keep.handle = null; perm = "prompt";
        await keepRestore();
        ok("after a reload without permission: Reconnect <file>", keep.status === "reconnect" && $("keepBox").textContent.includes("Reconnect crossing.json"));
        S.day = 9; commit(); await tick(80);
        ok("nothing is written while it waits to reconnect", JSON.parse(written[written.length - 1].text).day === 8);
        await keepReconnect(); await tick(10);
        ok("Reconnect writes again", keep.status === "on" && JSON.parse(written[written.length - 1].text).day === 9);
        keep.status = "off"; keep.handle = null; perm = "granted";
        await keepRestore();
        ok("after a reload with permission: carries on", keep.status === "on");
        // A write the browser refuses: Reconnect; another error: says so.
        failNext = "NotAllowedError"; await keepWrite();
        ok("permission lost while writing: Reconnect", keep.status === "reconnect");
        await keepReconnect();
        failNext = "InvalidStateError"; await keepWrite();
        ok("another write error is shown by the file", keep.status === "on" && $("keepBox").textContent.includes("Could not write the file"));
        await keepWrite();
        ok("the next good write clears it", !$("keepBox").textContent.includes("Could not write"));
        // Load file: the loaded game must not write over this file.
        const before = written.length;
        loadSaveText(JSON.stringify({ day: 2, party: [] }), "other.json");
        [...$("loadDialogBody").querySelectorAll("button")].find(b => b.textContent === "Load").click();
        S.day = 3; commit(); await tick(80);
        ok("after Load file: nothing more is written to the old file", written.length === before && keep.status === "released" && !mem.file);
        ok("the bar says why and offers a file for this game", $("keepBox").textContent.includes("A different game was loaded") && $("keepBox").textContent.includes("crossing.json") && $("keepBox").textContent.includes("Keep a file for this game"));
        // A record from another game is not reconnected.
        mem.file = { handle: fakeHandle("old.json"), name: "old.json", gameId: "someoneelse" };
        keep.status = "off"; await keepRestore();
        ok("a kept file of another game is dropped, not reconnected", keep.status === "off" && !mem.file);
        // Reset releases too; Stop turns it off.
        await keepStart(); await tick(10);
        resetAll();
        ok("Reset stops writing to the file", keep.status === "released" && $("keepBox").textContent.includes("reset"));
        await keepStart(); await tick(10);
        await keepStop();
        ok("Stop: off, and nothing kept", keep.status === "off" && !mem.file && $("keepBox").textContent.includes("Keep a file on this computer") && picked === 3);
      } finally {
        await keepStop();
        if (realPicker) window.showSaveFilePicker = realPicker; else delete window.showSaveFilePicker;
        keepStore = realStore; KEEP_DELAY = realDelay; renderKeep();
      }`
  },
  {
    name: "the GM tool says RPG-Simple and shows the campaign's setting (v0.36, CR-022)",
    code: `
      const $ = id => document.getElementById(id);
      ok("title and heading say RPG-Simple", document.title.startsWith("RPG-Simple GM Tool") && document.querySelector("h1").textContent.startsWith("RPG-Simple GM Tool"));
      ok("the tab icon is there", !!document.querySelector('link[rel="icon"][href^="data:image/svg+xml;base64,"]'));
      ok("no campaign: no setting shown", $("settingTag").textContent === "" && getComputedStyle($("settingTag")).display === "none");
      S.camp = { ...S.camp, active: true, worldId: "alpine", campaignId: null }; commit();
      ok("a running campaign shows its setting", $("settingTag").textContent === "Primitive setting" && $("settingTag").title === "The Alpine World");
      S.camp = { ...S.camp, active: false }; commit();
      ok("ended: hidden again", $("settingTag").textContent === "");`
  },
  {
    name: "each setting has its own lists, modules and campaigns (v0.37, CR-025)",
    code: `
      const $ = id => document.getElementById(id);
      const texts = id => [...$(id).options].map(o => o.textContent).join("|");
      const seen = el => getComputedStyle(el).display !== "none";
      ok("one setting: nothing to choose", $("settingBox").hidden && S.setting === "primitive");
      const primitiveHazards = texts("hzHazard"), primitiveCatalog = CAT;
      // A second setting without modules, with a revolver, a shooting skill and its own world and campaign.
      const p = SETTINGS[0], w = JSON.parse(JSON.stringify(p));
      w.id = "west"; w.name = "West"; w.modules = [];
      delete w.rules.hazards; delete w.rules.harvesting; delete w.rules.crafting;
      w.data.creatures = w.data.creatures.filter(c => c.id === "wolf");
      w.data.skills.push({ id: "shoot", name: "Shoot", category: "physical" });
      w.data.catalog.revolver = { id: "revolver", name: "Revolver", type: "weapon", slots: 1, damage: 6, range: 8, actions: ["strike"] };
      delete w.data.catalog.spear;
      // Its data name no hazard (npm run check refuses that without the module).
      const strip = x => { if (Array.isArray(x)) x.forEach(strip); else if (x && typeof x === "object") for (const k of Object.keys(x)) { if (k === "hazard" || k === "hazardIds" || k === "hazards") delete x[k]; else strip(x[k]); } };
      strip(w.data);
      w.data.worlds = [{ ...w.data.worlds[0], id: "plains", name: "The Plains" }];
      w.data.campaigns = [{ ...w.data.campaigns[0], id: "dust", title: "Dust", world: "plains" }];
      SETTINGS.push(w); renderAll();
      ok("two settings: a list", !$("settingBox").hidden && texts("settingPick") === "Primitive|West");
      $("pcName").value = "Ada"; [...document.querySelectorAll("#pcPoints input")][0].value = 15; createPC();
      ok("a Primitive character has no Shoot", S.party.length === 1 && S.party[0].skills.shoot === undefined);
      pickSetting("west");
      ok("West: its own things only", CAT.revolver && !CAT.spear && texts("cbCreature").includes("Wolf") && !texts("cbCreature").includes("Bear") && texts("ckSkill").includes("Shoot") && SKILL_IDS.includes("shoot"));
      ok("the character gets the new skill", S.party[0].skills.shoot === 0);
      ok("no modules: no hazard, harvest, craft or repair", [...document.querySelectorAll("[data-module]")].length === 4 && [...document.querySelectorAll("[data-module]")].every(el => !seen(el)) && $("tabChecks").textContent === "Checks" && $("tabCraft").textContent === "Stores");
      nextDay();
      ok("a day passes and a check rolls", ($("ckWho").value = S.party[0].id, $("ckSkill").value = "shoot", $("ckRoll").value = 50, doCheck(), $("ckResult").textContent.length > 5));
      const save = JSON.stringify(S);
      pickSetting("primitive");
      ok("back to Primitive: all of it is back", CAT === primitiveCatalog && texts("hzHazard") === primitiveHazards && !texts("ckSkill").includes("Shoot") && [...document.querySelectorAll("[data-module]")].every(el => !el.hidden) && $("tabCraft").textContent === "Crafting & Harvest");
      ok("the campaign list names the settings", texts("cpPick").includes("West: Dust") && texts("cpPick").includes("Primitive: "));
      $("cpPick").value = "dust"; startCampaign();
      ok("a campaign brings its setting", S.setting === "west" && SETTING.id === "west" && $("settingTag").textContent === "West setting" && $("settingPick").disabled);
      ok("its Campaign tab has no travel check", !$("cpTravel").textContent.includes("Travel ("));
      const click = t => [...$("loadDialogBody").querySelectorAll("button")].find(b => b.textContent === t).click();
      const old = { day: 3, scene: "Old", sceneNo: 1, nextId: 5, party: [], stores: { counts: {}, lots: [] }, setup: { out: [], enemies: [] }, combat: null, defeated: [], log: [] };
      loadSaveText(JSON.stringify(old), "old.json"); click("Load");
      ok("a save without a setting is Primitive", S.setting === "primitive" && SETTING.id === "primitive" && S.day === 3);
      loadSaveText(save, "west.json"); click("Load");
      ok("a West save opens in West", SETTING.id === "west" && S.party[0].name === "Ada");
      loadSaveText(JSON.stringify({ ...old, setting: "moon" }), "moon.json");
      ok("a save of an unknown setting is refused", $("loadDialogBody").textContent.includes("not in this GM tool") && SETTING.id === "west" && S.party[0].name === "Ada");`
  },
  {
    name: "guns: Shoot, empty, Reload, two guns, a slow gun (v0.38, CR-026)",
    code: `
      const $ = id => document.getElementById(id);
      ok("Primitive has no Shoot and no gun", !SKILL_IDS.includes("shoot") && !E.attackSkills.firearm);
      const w = JSON.parse(JSON.stringify(SETTINGS[0]));
      w.id = "west"; w.name = "West"; w.modules = ["firearms"];
      w.rules.firearms = ${JSON.stringify(FIREARMS)};
      w.data.skills.push({ id: "shoot", name: "Shoot", category: "physical" });
      const gun = (id, name, damage, range, tags) => { w.data.catalog[id] = { id, name, type: "weapon", slots: 1, damage, range, actions: ["shoot"], tags }; };
      gun("revolver", "Revolver", 10, 8, ["repeating"]); gun("matchlock", "Matchlock", 12, 8, ["singleShot", "slow"]);
      SETTINGS.push(w); S.setting = "west";
      renderAll();
      const ada = newCharacter({ name: "Ada", kind: "pc", skills: { ...blankSkills(10), shoot: 30 }, items: ["revolver", "matchlock"] });
      S.party.push(ada); commit();
      ok("TL: the revolver with Shoot", charTL(ada) === E.threatLevel({ shoot: 30, dodge: 10, damage: 10, armor: 0, health: 20 }));
      S.setup.enemies.push({ kind: "creature", creatureId: "bear", name: "Bear" }); startCombat();
      const c = C(), u = Object.values(c.units).find(x => x.ref), foe = Object.values(c.units).find(x => !x.ref);
      const myTurn = () => { do nextTurn(); while (c.order[c.turn] !== u.id); };
      const shoot = (weapon, roll) => { $("atAttacker").value = u.id; $("atWeapon").value = weapon + ":shoot"; renderAttack(); $("atRoll").value = roll; doAttack(); };
      const button = () => [...$("atHint").querySelectorAll("button")].find(b => b.textContent.startsWith("Reload"));
      myTurn(); shoot("revolver", 79);
      ok("a miss by 49: still loaded", $("atResult").textContent.includes("Shoot 30") && !isEmpty(u, { mode: "firearm", value: "revolver:shoot" }) && !button());
      myTurn(); shoot("revolver", 80);
      ok("a miss by 50: empty, and the page says so", $("atResult").textContent.includes("The Revolver is empty.") && $("atWeapon").selectedOptions[0].textContent.includes("EMPTY") && button().textContent === "Reload (an Action)");
      button().click();
      ok("no reload in the same turn", $("atResult").textContent.includes("already attacked this turn") && emptyGuns(u, "revolver") === 1);
      myTurn(); shoot("revolver", 5);
      ok("an empty gun does not shoot", $("atResult").textContent.includes("is empty. Reload it first"));
      $("atRoll").value = "";
      S.map.tokens["c:" + ada.id] = { c: 1, r: 1 }; S.map.tokens["u:" + foe.id] = { c: 3, r: 1 }; delete S.map.hidden[hexKey(3, 1)];
      const seen = () => playerState(ada).targets[0].attacks.find(a => a.weapon === "Revolver");
      ok("the player's page: empty", seen().roll === null && seen().note === "empty: reload first");
      button().click();
      ok("reloaded, and that was the Action", emptyGuns(u, "revolver") === 0 && $("atResult").textContent.includes("Ada reloads the Revolver.") && c.pub[0].includes("Ada reloads."));
      ok("the player's page: Shoot at the revolver's range", seen().skill === "Shoot" && seen().diff === "Normal" && seen().roll === 30 && playerState(ada).skills.some(s => s.name === "Shoot"));
      shoot("revolver", 5);
      ok("no shot in the turn of the reload", $("atResult").textContent.includes("Ada has already reloaded this turn."));
      $("atRoll").value = "";
      myTurn(); shoot("matchlock", 5);
      ok("single-shot: empty after a hit", $("atResult").textContent.includes("The Matchlock is empty.") && button().textContent === "Reload (Movement and Action)");
      myTurn(); $("atWeapon").value = "matchlock:shoot"; renderAttack();
      c.moved = { ["c:" + ada.id]: c.turnNo }; button().click();
      ok("a slow gun is not reloaded after moving", $("atResult").textContent.includes("takes the whole turn") && emptyGuns(u, "matchlock") === 1);
      myTurn(); $("atWeapon").value = "matchlock:shoot"; renderAttack(); button().click();
      ok("a slow reload takes Movement too", emptyGuns(u, "matchlock") === 0 && c.moved["c:" + ada.id] === c.turnNo);
      ada.items.find(i => i.id === "revolver").qty = 2;
      myTurn(); shoot("revolver", 95);
      ok("two revolvers: one is empty", $("atResult").textContent.includes("One Revolver is empty.") && $("atHint").textContent.includes("1 of 2 empty") && !$("atWeapon").selectedOptions[0].textContent.includes("EMPTY"));
      myTurn(); shoot("revolver", 95);
      ok("the second shoots, then both are empty", $("atHint").textContent.includes("2 of 2 empty") && $("atWeapon").selectedOptions[0].textContent.includes("EMPTY"));`
  },
  {
    name: "people in an encounter go to Combat (v0.39, CR-030)",
    code: `
      const $ = id => document.getElementById(id);
      const prof = Object.keys(npcRole(NPC_ROLES.find(r => r.prof).key).t.equipmentByProfession)[0];
      DATA.encounters.push({ id: "raid", name: "The Raid", type: "combat", tl: 0, opposition: [
        { npc: "warrior", name: "Raider", count: 2, skills: { strike: 35, dodge: 25 }, equipment: ["club"] },
        { creature: "wolf", count: 1 },
        { npc: "warrior", name: "Raid leader", count: 1, competence: "veteran" },
        { npc: "specialist", profession: prof, name: "Smith", count: 1, skills: { strike: 30 } },
        { npc: "sheriff", name: "Sheriff", count: 1 }, { creature: "dragon", count: 2 }] });
      S.party.push(newCharacter({ name: "Ada", kind: "pc", skills: blankSkills(30), items: ["club"] })); commit();
      sendEncounter("raid");
      ok("people and creatures, numbered, in the order listed", S.setup.enemies.map(e => e.name).join() === "Raider 1,Raider 2,Wolf,Raid leader,Smith");
      ok("TL by the same formula", enemyTL(S.setup.enemies[0]) === E.threatLevel({ strike: 35, dodge: 25, damage: 6, armor: 0, health: 20 }));
      ok("what cannot be placed is named", $("cbSummary").textContent.includes("Not in this fight: 1 x Sheriff") && $("cbSummary").textContent.includes("2 x dragon") && S.log.some(l => l.text.includes("not in this fight: 1 x Sheriff, 2 x dragon")));
      ok("own skills count as set for a Specialist", !$("cbSummary").textContent.includes("Smith is a Specialist with no skills"));
      S.map.start = { raid: [{ c: 5, r: 1 }, { c: 6, r: 1 }, { c: 7, r: 1 }, { c: 8, r: 1 }, { c: 9, r: 1 }] };
      startCombat();
      const foes = Object.values(C().units).filter(u => u.side === "enemy");
      const raider = foes[0], leader = foes[3];
      ok("their skills, equipment and armor", raider.skills.strike === 35 && raider.skills.move === 35 && raider.items.map(i => i.id).join() === "club" && raider.armor === 0);
      ok("a tier moves the role's skills", leader.skills.strike === 55 && leader.skills.dodge === 50 && leader.armor === 2);
      ok("start hexes in the order listed", foes.every((u, i) => S.map.tokens["u:" + u.id].c === 5 + i));
      ok("the note goes with the fight", S.setup.notPlaced === undefined);`
  },
  {
    name: "riding: mount, move, shoot from the saddle, hurt horse, falls, saddlebags (v0.40, CR-027)",
    code: `
      const $ = id => document.getElementById(id);
      const w = JSON.parse(JSON.stringify(SETTINGS[0]));
      w.id = "west"; w.name = "West"; w.modules = ["mounts"];
      w.rules.mounts = ${JSON.stringify(MOUNTS)};
      w.data.skills.push({ id: "ride", name: "Ride", category: "physical" });
      const cardText = () => $("partyList").textContent;
      const ada = newCharacter({ name: "Ada", kind: "pc", skills: { ...blankSkills(30) }, items: ["bow", "club", "club"] });
      S.party.push(ada); commit();
      ok("Primitive: no mounts", !cardText().includes("mount") && !rideables().length);
      w.data.creatures.find(c => c.id === "horse").rideable = true;
      SETTINGS.push(w); S.setting = "west"; ada.skills.ride = 30; commit();
      addMount(ada.id, "mount-" + ada.id);
      const m = ada.mount;
      ok("a horse on the card", cardText().includes("Horse: Health 35/35") && cardText().includes("Saddlebags 0 of 20 Slots") && playerState(ada).movement === 3);
      bagMove(ada.id, 0);
      ok("the bow goes in the bags", m.bags[0].id === "bow" && !ada.items.some(i => i.id === "bow") && bagSlots(m) === 2 && playerState(ada).mount.bags[0] === "Bow");
      bagMove(ada.id, 0, true);
      ok("and back", !m.bags.length && ada.items.some(i => i.id === "bow"));
      m.bags = [{ id: "club", qty: 6 }]; commit(); toggleRide(ada.id);
      ok("12 Slots in the bags are too much to ride with", !m.riding && cardText().includes("Too much to ride with"));
      m.bags = []; commit();
      S.setup.enemies.push({ kind: "npc", templateId: "warrior", name: "Raider" }); startCombat();
      const c = C(), u = Object.values(c.units).find(x => x.ref), foe = Object.values(c.units).find(x => !x.ref), key = "c:" + ada.id;
      const turnOf = x => { do nextTurn(); while (c.order[c.turn] !== x.id); };
      const button = t => [...$("rideBox").querySelectorAll("button")].find(b => b.textContent.startsWith(t));
      S.map.tokens = { [key]: { c: 1, r: 1 }, ["u:" + foe.id]: { c: 12, r: 1 } };
      turnOf(u); button("Mount").click();
      ok("mounting takes the Movement", m.riding && c.moved[key] === c.turnNo && c.pub[0].includes("Ada mounts."));
      button("Dismount").click();
      ok("no dismount in the same turn", m.riding && $("atResult").textContent.includes("has already moved this turn"));
      const tok = () => mapTokens().find(t => t.key === key);
      ok("one token with the horse's Movement", tok().movement === 6 && tokenShort(tok()) === "A+" && playersMapState().tokens.some(t => t.name === "Ada (riding)") && playerState(ada).movement === 6);
      turnOf(u); mapUi.sel = key; mapUi.tool = "move"; mapClick(6, 1);
      ok("5 hexes in one move", S.map.tokens[key].c === 6 && c.rode[key] === c.turnNo);
      $("atAttacker").value = u.id; $("atWeapon").value = "bow:throw"; renderAttack();
      ok("the box for a moving horse is ticked", $("atRode").checked && playerState(ada).targets[0].attacks.find(a => a.weapon === "Bow").diff === "Difficult");
      $("atRoll").value = 11; doAttack();
      ok("a ranged attack is Difficult", $("atResult").textContent.includes("Difficult") && !$("atResult").textContent.includes("damage."));
      turnOf(u); $("atWeapon").value = "bow:throw"; renderAttack();
      ok("a horse that stands: no change", !$("atRode").checked);
      const hit = (roll, aim) => { turnOf(foe); $("atTarget").value = u.id; renderAttack(); $("atAim").value = aim; renderAttack(); $("atRoll").value = roll; doAttack(); };
      hit(5, "mount");
      ok("the horse is hit with its own numbers", m.health < 35 && ada.health === 20 && $("atResult").textContent.includes("Raider attacks Ada's Horse") && $("atResult").textContent.includes("Ride roll to stay on"));
      $("rideRoll-" + u.id).value = 20; button("Ride").click();
      ok("she stays on", m.riding && !Object.keys(c.rideRolls).length && $("atResult").textContent.includes("stays on"));
      hit(5, "rider");
      ok("the rider is hit with her own", ada.health < 20 && !Object.keys(c.rideRolls).length);
      ada.health = 20; hit(5, "mount");
      $("rideRoll-" + u.id).value = 57; button("Ride").click();
      ok("she falls: 2 damage, on foot again", !m.riding && ada.health === 18 && tok().movement === 3 && $("atAimBox").hidden);
      m.riding = true; m.health = 1; commit(); hit(5, "mount");
      ok("the horse goes down: the roll is only to land well", m.health === 0 && $("rideBox").textContent.includes("to land well"));
      $("rideRoll-" + u.id).value = 20; button("Ride").click();
      ok("a success: no damage, but off", !m.riding && ada.health === 18 && $("atResult").textContent.includes("lands well"));
      turnOf(foe); $("atAttacker").value = foe.id; renderAttack(); button("Give Raider a mount").click(); button("Mount").click();
      ok("an enemy can ride too", ridingOf(foe) && mapTokens().find(t => t.key === "u:" + foe.id).movement === 6);
      m.health = 20; m.riding = true; ada.health = 1; commit(); hit(5, "rider");
      ok("a rider who goes down slides off, without a roll", ada.health <= 0 && !m.riding && !Object.keys(c.rideRolls).length && $("atResult").textContent.includes("slides off the Horse"));`
  },
  {
    name: "the character page: points, affinities, gear, quick starts, code (CR-032)",
    page: "create",
    code: `
      const click = sel => document.querySelector(sel).click(), txt = id => $(id).textContent;
      const aff = (c, v) => { const el = document.querySelector('[data-aff="' + c + '"]'); el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
      const type = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event("input")); };
      ok("nothing chosen: cannot finish", $("copy").disabled && $("save").disabled && $("print").disabled && txt("problems").includes("Give the character a name") && txt("problems").includes("15 left") && $("codeBox").hidden);
      ok("one setting: no choice of setting, no Shoot or Ride", $("settingStep").hidden && !$("v-shoot") && !$("v-ride"));
      ok("Custom to start with: no affinity set, the player chooses each", $("custom").classList.contains("on") && document.querySelector('[data-aff="physical"]').value === "" && txt("affNote").includes("Still to choose: Physical, Mental, Social") && txt("v-throw") === "skill 0" && txt("problems").includes("Affinities must be"));
      type("name", "Ada <i>x</i>");
      aff("mental", "10"); aff("physical", "10");
      ok("nothing changes by itself; the same value twice is pointed out", ch.affinities.mental === 10 && ch.affinities.physical === 10 && ch.affinities.social === undefined && txt("affNote").includes("+10 is used more than once") && txt("affNote").includes("Still to choose: Social"));
      aff("physical", "5"); aff("social", "0");
      ok("one of each: set", txt("affNote") === "All three are set." && txt("v-track") === "skill 10" && !txt("problems").includes("Affinities"));
      for (let i = 0; i < 17; i++) click('[data-plus="track"]');
      ok("15 points at most, all on one skill if you like", ch.points.track === 15 && txt("v-track") === "skill 25" && txt("left") === "0 points left" && document.querySelector('[data-plus="move"]').disabled);
      ok("ready to finish, names are escaped", !$("copy").disabled && txt("problems").includes("Ready") && !document.querySelector("#sheet i") && txt("sheet").includes("Ada <i>x</i>"));
      click('[data-minus="track"]');
      ok("a point back: not finished", $("copy").disabled && txt("problems").includes("1 left"));
      click('[data-plus="move"]');
      click('[data-package="hunter"]');
      ok("a package fills the gear", ch.items.length === 4 && txt("load").includes("8 Slots: Loaded") && txt("bar").includes("Armor 1"));
      $("gear").value = "tent"; $("addGear").click(); click('[data-more="tent"]');
      ok("12 Slots: says what it costs, but it is allowed", txt("load").includes("12 Slots: Encumbered") && txt("load").includes("Lose 1 Movement") && txt("bar").includes("Movement 2") && !$("copy").disabled);
      ok("harvested goods are not offered", ![...$("gear").options].some(o => o.value === "venom") && [...$("gear").options].some(o => o.value === "bow"));
      const r = CharacterCode.read($("code").value);
      ok("the code holds the character", r.ok && r.character.name === "Ada <i>x</i>" && r.character.points.track === 14 && r.character.items.find(i => i.id === "tent").qty === 2);
      for (const q of ["hunter", "scout", "healer", "talker"]) { click('[data-quick="' + q + '"]'); ok("quick start " + q, !$("copy").disabled && document.querySelector('[data-quick="' + q + '"]').classList.contains("on") && pointsLeft() === 0); }
      click('[data-quick="hunter"]');
      ok("the TL is shown", /TL [1-9]/.test(txt("bar")) && txt("sheet").includes("Threat Level"));
      start(CharacterCode.read(localStorage.getItem(STORE + ":primitive")).character);
      ok("the draft is kept in the browser", $("name").value === "Ada <i>x</i>" && ch.points.throw === 5);
      ok("no sideways scrolling", document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      $("custom").click();
      ok("Custom after a quick start clears the choices, not the name", !Object.keys(ch.affinities).length && !ch.items.length && pointsLeft() === 15 && $("name").value === "Ada <i>x</i>" && $("custom").classList.contains("on"));
      aff("social", "10"); start(CharacterCode.read(localStorage.getItem(STORE + ":primitive")).character);
      ok("a half-made choice is kept in the draft", ch.affinities.social === 10 && Object.keys(ch.affinities).length === 1);
      $("again").click();
      ok("start again clears it", !$("name").value && !ch.items.length && pointsLeft() === 15);`
  },
  {
    name: "the character page: a link to one setting, a draft for each setting (CR-032)",
    page: "create",
    code: `
      const w = JSON.parse(JSON.stringify(SETTINGS[0]));
      Object.assign(w, { id: "west", name: "West", quickStarts: [{ ...w.quickStarts[0], id: "drover", name: "Drover" }], packages: [w.packages[0]] });
      w.skills.push({ id: "ride", name: "Ride", category: "physical" }); delete w.catalog.bow;
      SETTINGS.push(w);
      const type = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event("input")); };
      const pick = id => { const el = document.querySelector('[name="setting"][value="' + id + '"]'); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); };
      window.confirm = () => { throw new Error("nothing to ask"); };
      boot("");
      ok("without a link: the first setting, with a choice", W.id === "primitive" && !$("settingStep").hidden && document.querySelector('[data-quick="hunter"]'));
      document.querySelector('[data-quick="hunter"]').click(); type("name", "Ada");
      boot("?setting=west");
      ok("the link opens its setting, empty, with only its own things", W.id === "west" && ch.name === "" && !ch.items.length && $("v-ride") && !document.querySelector('[data-quick="hunter"]') && document.querySelector('[data-quick="drover"]') && ![...$("gear").options].some(o => o.value === "bow") && document.querySelector('[value="west"]').checked);
      type("name", "Bo"); document.querySelector('[data-plus="ride"]').click();
      boot("?setting=primitive");
      ok("the other draft is untouched", ch.name === "Ada" && ch.points.throw === 5 && ch.items.length === 4);
      pick("west");
      ok("switching brings that setting's draft back", ch.name === "Bo" && ch.points.ride === 1);
      boot("");
      ok("without a link: the setting used last", W.id === "west" && ch.name === "Bo");
      localStorage.clear(); for (const k of Object.keys(memory)) delete memory[k];
      boot("?setting=nowhere");
      ok("an unknown setting: the first one", W.id === "primitive" && !ch.name);
      localStorage.clear(); for (const k of Object.keys(memory)) delete memory[k];
      localStorage.setItem(STORE, CharacterCode.fileText({ ...blank("primitive"), name: "Old" })); boot("");
      ok("a draft from the first version of the page is still found", ch.name === "Old");`
  },
  {
    name: "simulator: characters from their code (v0.62, CR-033)",
    page: "sim",
    code: `
      const $ = id => document.getElementById(id), msg = s => $(s + "Message").textContent, members = s => [...$(s).querySelectorAll(".member")];
      ok("a sample on each side to start with", readRoster("sideA")[0].name === "Hunter" && readRoster("sideB")[0].name === "Raider");
      members("sideB")[0].querySelector(".hp").value = 25;
      const w = JSON.parse(JSON.stringify(SETTINGS[0]));
      Object.assign(w, { id: "west", name: "West" }); w.skills.push({ id: "shoot", name: "Shoot", category: "physical" });
      w.catalog.musket = { id: "musket", name: "Musket", type: "weapon", slots: 2, damage: 12, actions: ["shoot"], tags: ["singleShot", "slow"] };
      SETTINGS.push(w);
      const aff = { physical: 10, mental: 5, social: 0 };
      const ada = { setting: "primitive", name: "Ada <b>", affinities: aff, points: { throw: 5, strike: 3, dodge: 7 }, items: [{ id: "spear", qty: 1 }, { id: "hide_armor", qty: 1 }] };
      const bo = { setting: "west", name: "Bo", affinities: aff, points: { shoot: 14 }, items: [{ id: "musket", qty: 1 }, { id: "club", qty: 1 }] };
      const a = CharacterCode.code(ada), b = CharacterCode.code(bo), lost = CharacterCode.code({ ...ada, setting: "moon", name: "Lu" });
      $("sideACodes").value = "Ada: " + a; addCodes("sideA");
      let r = readRoster("sideA")[0];
      ok("the untouched sample makes room", members("sideA").length === 1 && msg("sideA").startsWith("Removed the sample Hunter."));
      ok("numbers of the character", r.name === "Ada <b>" && [r.health, r.strike, r.dodge, r.damage, r.armor].join() === "20,15,17,5,1" && !r.tags.length && !firearmsOn());
      ok("the message names setting, weapon and TL, the same as shown", msg("sideA").includes("Added Ada <b> (Primitive): Spear (Throw 15, damage 5), TL " + threatOf(r)) && !msg("sideA").includes("Not by") && !$("sideACodes").value);
      const menu = members("sideA")[0].querySelector(".weapon");
      ok("the menu: spear thrown or in the hand, and Unarmed", [...menu.options].map(o => o.textContent).join("|") === "Spear (Throw 15, damage 5)|Spear (Strike 13, damage 5)|Unarmed (Strike 13, damage 1)");
      menu.value = "2"; menu.dispatchEvent(new Event("change", { bubbles: true })); r = readRoster("sideA")[0];
      ok("another weapon brings its numbers", r.strike === 13 && r.damage === 1 && members("sideA")[0].querySelector(".unitThreatValue").textContent === String(threatOf(r)));
      $("sideBCodes").value = a.slice(0, 40) + "\\n" + b + "\\n" + lost + "\\n" + a; addCodes("sideB");
      ok("several codes: the bad ones are named, the others added", members("sideB").length === 3 && !msg("sideB").includes("sample") && readRoster("sideB")[0].health === 25 && msg("sideB").includes("Not added, Code 1: The code is not complete") && msg("sideB").includes('Not added, Code 3: Lu was made for "moon"') && $("sideBCodes").value);
      ok("rules broken: said, and added anyway", msg("sideB").includes("Added Bo (West): Musket (Shoot 24, damage 12)") && msg("sideB").includes("Not by the creation rules: Spend exactly 15 skill points (1 left)."));
      ok("a gun ticks Firearms and is set", firearmsOn() && readRoster("sideB")[1].tags.join() === "singleShot");
      const bm = members("sideB")[1].querySelector(".weapon"); bm.value = "1"; bm.dispatchEvent(new Event("change", { bubbles: true }));
      ok("back to a club: no gun", readRoster("sideB")[1].tags.length === 0 && readRoster("sideB")[1].damage === 6);
      const file = new File([CharacterCode.fileText(ada)], "ada.json"), input = { files: [file, new File(["{}"], "bad.json")], value: "x" };
      await loadCharacterFiles(input, "sideA");
      ok("saved files too, a wrong one by its name", members("sideA").length === 2 && msg("sideA").includes("Not added, bad.json:"));
      addCombatant("sideA");
      ok("a normal member has no weapon menu", !members("sideA")[2].querySelector(".weapon"));
      $("simulationCount").value = 50; $("runBtn").click();
      ok("they fight", $("results").textContent.length > 20 && lastResults.length === 50);`
  },
  {
    name: "a player's character from a file or code (v0.42, CR-032)",
    code: `
      const made = { setting: "primitive", name: "Ada <b>", concept: "Hunter", affinities: { physical: 10, mental: 5, social: 0 }, points: { throw: 15 }, items: [{ id: "spear", qty: 2 }, { id: "hide_armor", qty: 1 }] };
      const box = () => $("ccResult").textContent, give = ch => { $("ccText").value = CharacterCode.code(ch); checkCharacterText($("ccText").value); };
      checkCharacterText("hello");
      ok("a wrong code says so", box().includes("not a character code") && !S.party.length);
      give(made);
      ok("a good one: shown, no problem", box().includes("Throw 25") && box().includes("Spear x2") && !box().includes("Not by the rules") && box().includes("Add to the party") && !$("ccResult").querySelector("div > b > b"));
      $("ccResult").querySelector("button").click();
      const c = S.party[0];
      ok("in the party, with the page's numbers", c.name === "Ada <b>" && c.kind === "pc" && c.skills.throw === 25 && c.skills.track === 5 && c.items[0].qty === 2 && armorOf(c) === 1 && !$("ccText").value && !box());
      give(made);
      ok("the same name twice is pointed out", box().includes("already has a character called Ada <b>"));
      checkCharacterText(CharacterCode.fileText({ ...made, setting: "west", name: "Bo", points: { throw: 12, shoot: 8 }, items: [{ id: "revolver", qty: 1 }, { id: "club", qty: 1 }] }));
      ok("problems are listed", box().includes("made for west") && box().includes("5 too many") && box().includes('no skill "shoot"') && box().includes('no item "revolver"') && box().includes("Add anyway"));
      $("ccResult").querySelector("button").click();
      ok("the GM can accept it anyway: only what this game has", S.party[1].name === "Bo" && S.party[1].skills.shoot === undefined && S.party[1].items.map(i => i.id).join() === "club" && S.log[0].text.includes("Accepted by the GM"));
      $("pcName").value = "Cy"; createPC();
      ok("the builder uses the same rules", $("pcMsg").textContent === "Spend exactly 15 skill points (15 left)." && $("pcRules").textContent.startsWith("One +10, one +5, one +0. Then spend 15"));`
  },
  {
    name: "old save files load",
    code: `
      const old = { day: 3, scene: "Old", sceneNo: 1, nextId: 5, party: [], stores: { counts: {}, lots: [] }, setup: { out: [], enemies: [] }, combat: null, defeated: [], log: [] };
      S = { ...freshState(), ...old };
      commit();
      ok("a save from before the Campaign tab renders", $("dayNo").textContent === "3" && S.camp && S.days);`
  }
];

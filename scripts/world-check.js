// Cross-checks for world and campaign data (CR-005 part 1). Used by
// scripts/check-data.js and tests/world-campaign.test.js. Each function
// returns a list of problems (empty = fine); schema validation is separate.
"use strict";
const { parseWorld, countsIn } = require("./world-md");

const lc = s => String(s).toLowerCase();
const DIFFS = ["easy", "normal", "difficult", "extreme"];

/**
 * ctx: { creatureById: Map, npcRoles: Map(id -> template), hazardById: Map,
 *        severities: {minor: {difficulty, tierModifier}, ...}, skillIds: Set }
 * markdown: the text of the world's rules file.
 */
function checkWorld(w, markdown, ctx) {
  const out = [];
  const bad = msg => out.push(`world ${w.id}: ${msg}`);
  let md;
  try { md = parseWorld(markdown); } catch (e) { return [`world ${w.id}: ${w.source}: ${e.message}`]; }

  // Bands and seasons: same ids, names and text, in the same order.
  const same = (label, yamlList, mdList, keys) => {
    if (yamlList.length !== mdList.length) return bad(`${label}: ${yamlList.length} in YAML, ${mdList.length} in ${w.source}`);
    yamlList.forEach((y, i) => keys.forEach(k => {
      if ((y[k] ?? "") !== (mdList[i][k] ?? "")) bad(`${label} ${y.id}: ${k} "${y[k]}" differs from the rules "${mdList[i][k]}"`);
    }));
  };
  same("band", w.bands, md.bands, ["id", "name", "height", "terrain"]);
  same("season", w.seasons, md.seasons, ["id", "name", "whereFolkAre", "notes"]);
  const bandIds = new Set(w.bands.map(b => b.id)), seasonIds = w.seasons.map(s => s.id);

  // Travel: every band x season cell, and "closed" notes like "Extreme, passes closed".
  if (!ctx.skillIds.has(w.travel.skill)) bad(`travel: unknown skill "${w.travel.skill}"`);
  const closed = w.travel.closed || [];
  for (const b of bandIds) for (const s of seasonIds) {
    const cell = (md.travel[b] || {})[s];
    const y = (w.travel.difficulty[b] || {})[s];
    if (cell === undefined) { bad(`travel ${b}/${s}: not in the rules table`); continue; }
    const [d, ...rest] = cell.split(",").map(x => x.trim());
    if (y !== lc(d)) bad(`travel ${b}/${s}: YAML ${y}, rules say ${d}`);
    const note = closed.find(c => c.band === b && c.season === s);
    if (rest.length && (!note || note.text !== rest.join(", "))) bad(`travel ${b}/${s}: the rules say "${rest.join(", ")}", YAML closed says ${note ? `"${note.text}"` : "nothing"}`);
    if (!rest.length && note) bad(`travel ${b}/${s}: YAML closed "${note.text}" is not in the rules`);
  }
  for (const b of Object.keys(w.travel.difficulty)) if (!bandIds.has(b)) bad(`travel: unknown band "${b}"`);
  for (const c of w.travel.conditions || []) if (!md.lines.includes("- " + c)) bad(`travel condition not in the rules: "${c}"`);
  // "one step harder" in the conditions must match harshSteps.
  const WORDS = ["zero", "one", "two", "three"];
  if (!(w.travel.conditions || []).some(c => c.includes(`${WORDS[w.travel.harshSteps]} step`)))
    bad(`travel: harshSteps ${w.travel.harshSteps}, but no condition says "${WORDS[w.travel.harshSteps]} step"`);
  // Cold: the paragraph as written, and the difficulties it names.
  if (w.travel.cold) {
    const cold = w.travel.cold, Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    if (!md.lines.includes(cold.text)) bad("travel cold: text is not a paragraph of the rules");
    if (!cold.text.includes(`rolls are ${Cap(cold.difficulty)}`)) bad(`travel cold: the rules text does not say "rolls are ${Cap(cold.difficulty)}"`);
    if (!cold.text.includes(`In a storm they are ${Cap(cold.storm)}`)) bad(`travel cold: the rules text does not say "In a storm they are ${Cap(cold.storm)}"`);
  }

  // Encounter tables: same tables and cells as the rules; each band in one table.
  if (w.encounterTables.length !== md.encounterTables.length)
    bad(`${w.encounterTables.length} encounter tables in YAML, ${md.encounterTables.length} in the rules`);
  const covered = new Map();
  w.encounterTables.forEach((t, ti) => {
    const mt = md.encounterTables.find(x => x.name === t.name);
    if (!mt) return bad(`encounter table "${t.name}" is not in the rules`);
    if (ti !== md.encounterTables.indexOf(mt)) bad(`encounter table "${t.name}" is out of order`);
    for (const b of t.bands) {
      if (!bandIds.has(b)) bad(`table ${t.id}: unknown band "${b}"`);
      if (covered.has(b)) bad(`band ${b} is in tables ${covered.get(b)} and ${t.id}`);
      covered.set(b, t.id);
    }
    let next = 1;
    t.rows.forEach((r, ri) => {
      const where = `table ${t.id} ${r.from}-${r.to}`;
      if (r.from !== next || r.to < r.from) bad(`${where}: rows must run 1-${t.die} without gaps or overlaps`);
      next = r.to + 1;
      const mr = mt.rows[ri];
      if (!mr || mr.from !== r.from || mr.to !== r.to) bad(`${where}: the rules row is ${mr ? mr.from + "-" + mr.to : "missing"}`);
      for (const s of seasonIds) {
        const res = r.results[s];
        if (!res) { bad(`${where}: no ${s} result`); continue; }
        const k = mt.seasons.indexOf(s);
        if (mr && res.text !== mr.texts[k]) bad(`${where} ${s}: YAML "${res.text}", rules "${mr.texts[k]}"`);
        checkResult(res, `${where} ${s}`, ctx).forEach(m => out.push(`world ${w.id}: ${m}`));
      }
      for (const s of Object.keys(r.results)) if (!seasonIds.includes(s)) bad(`${where}: unknown season "${s}"`);
    });
    if (next !== t.die + 1) bad(`table ${t.id}: rows end at ${next - 1}, expected ${t.die}`);
  });
  for (const b of bandIds) if (!covered.has(b)) bad(`band ${b} has no encounter table`);

  // Signs: same as the Folk Beliefs table; skills named in the reading rule.
  if (w.signs) {
    same("sign", w.signs.list, md.signs, ["sign", "folkSay", "realCause"]);
    const ids = w.signs.list.map(s => s.id);
    if (new Set(ids).size !== ids.length) bad("sign ids are not unique");
    for (const sk of w.signs.skills) {
      if (!ctx.skillIds.has(sk)) bad(`signs: unknown skill "${sk}"`);
      if (!lc(md.signRule).includes(lc(sk))) bad(`signs: skill ${sk} is not named in the rules ("Reading a sign ...")`);
    }
  }
  return out;
}

/** One encounter cell: ids exist, every "Name (N)" is listed, stated difficulties match. */
function checkResult(res, where, ctx) {
  const out = [];
  const bad = msg => out.push(`${where}: ${msg}`);
  const listed = [];
  for (const c of res.creatures || []) {
    const cr = ctx.creatureById.get(c.id);
    if (!cr) { bad(`unknown creature "${c.id}"`); continue; }
    listed.push({ names: [cr.name, cr.name + "s"], count: c.count, label: c.id });
  }
  for (const n of res.npcs || []) {
    if (!ctx.npcRoles.has(n.role)) bad(`unknown NPC role "${n.role}"`);
    listed.push({ names: [n.name], count: n.count, label: n.name });
  }
  const said = countsIn(res.text);
  for (const s of said) {
    const i = listed.findIndex(l => l.names.includes(s.name) && l.count === s.count);
    if (i < 0) bad(`"${s.name} (${s.count})" is in the text but not listed under creatures or npcs`);
    else listed.splice(i, 1);
  }
  for (const l of listed) bad(`${l.label} (${l.count}) is listed but the text does not say "(${l.count})" for it`);

  for (const key of ["hazard", "crossing"]) {
    if (res[key] && !ctx.hazardById.has(res[key])) bad(`unknown hazard "${res[key]}"`);
  }
  if (res.check) {
    if (!ctx.skillIds.has(res.check.skill)) bad(`unknown skill "${res.check.skill}"`);
  }
  // "(Survival, Extreme, -1 Tier)" in the text must match the hazard or check.
  const m = res.text.match(/\(([A-Z][a-z]+), (Easy|Normal|Difficult|Extreme)(?:, -(\d) Tiers?)?\)/);
  if (m) {
    const [skill, diff, tier] = [lc(m[1]), lc(m[2]), m[3] ? -m[3] : 0];
    let have;
    if (res.hazard && ctx.hazardById.has(res.hazard)) {
      const h = ctx.hazardById.get(res.hazard), sev = ctx.severities[h.severity];
      have = { skills: h.suggestedSkills || [], diff: sev.difficulty, tier: h.tierModifier };
    } else if (res.check) {
      have = { skills: [res.check.skill], diff: res.check.difficulty, tier: res.check.tierModifier || 0 };
    }
    if (!have) bad(`the text states "${m[0]}" but there is no hazard or check`);
    else if (!have.skills.includes(skill) || have.diff !== diff || have.tier !== tier)
      bad(`the text says ${m[0]}, but the data gives ${have.skills.join("/")}, ${have.diff}, tier ${have.tier}`);
  }
  if (res.check && !DIFFS.includes(res.check.difficulty)) bad(`bad difficulty "${res.check.difficulty}"`);
  return out;
}

/**
 * ctx: as for checkWorld plus { worlds: Map(id -> world), adventureIds: Set, adventureById?: Map(id -> adventure) }.
 */
function checkCampaign(c, ctx) {
  const out = [];
  const bad = msg => out.push(`campaign ${c.id}: ${msg}`);
  const w = ctx.worlds.get(c.world);
  if (!w) return [`campaign ${c.id}: unknown world "${c.world}"`];
  const bandIds = new Set(w.bands.map(b => b.id)), seasonIds = new Set(w.seasons.map(s => s.id));
  const worldSigns = new Set(((w.signs || {}).list || []).map(s => s.id));

  const unique = (list, what) => {
    const ids = (list || []).map(x => x.id);
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dup.length) bad(`duplicate ${what} id(s): ${[...new Set(dup)].join(", ")}`);
    return new Set(ids);
  };
  const threads = unique(c.threads, "thread"), npcs = unique(c.npcs, "npc"),
        locations = unique(c.locations, "location"), signs = unique(c.signs, "sign");
  const need = (set, id, what, where) => { if (id !== undefined && !set.has(id)) bad(`${where}: unknown ${what} "${id}"`); };

  need(seasonIds, c.start.season, "season", "start");
  need(bandIds, c.start.band, "band", "start");
  need(locations, c.start.location, "location", "start");
  for (const a of c.adventures || []) need(ctx.adventureIds, a, "adventure", "adventures");

  for (const d of c.days || []) {
    const where = `day ${d.day}`;
    need(seasonIds, d.season, "season", where);
    need(threads, d.thread, "thread", where);
    need(locations, d.location, "location", where);
  }
  for (const t of c.threads || []) {
    const where = `thread ${t.id}`;
    if (t.clock.now > t.clock.max) bad(`${where}: clock ${t.clock.now} is past its max ${t.clock.max}`);
    for (const s of t.steps || []) if (s.at > t.clock.max) bad(`${where}: step at ${s.at} is past the clock max ${t.clock.max}`);
    need(ctx.adventureIds, t.adventure, "adventure", where);
    const adv = t.adventure && ctx.adventureById && ctx.adventureById.get(t.adventure);
    for (const sc of (adv && adv.scenes) || []) need(locations, sc.location, "location", `${where} adventure ${adv.id} scene ${sc.id}`);
    // The threads an ending changes (CR-020) must be in every campaign that runs the adventure.
    for (const [k, list] of Object.entries((adv && adv.effects) || {})) for (const ef of list) need(threads, ef.thread, "thread", `${where} adventure ${adv.id} effects ${k}`);
    (t.npcs || []).forEach(x => need(npcs, x, "npc", where));
    (t.locations || []).forEach(x => need(locations, x, "location", where));
    (t.signs || []).forEach(x => need(signs, x, "sign", where));
    for (const sc of t.scenes || []) {
      (sc.primarySkills || []).forEach(x => need(ctx.skillIds, x, "skill", `${where} scene ${sc.id}`));
      (sc.hazardIds || []).forEach(x => need(ctx.hazardById, x, "hazard", `${where} scene ${sc.id}`));
      need(locations, sc.location, "location", `${where} scene ${sc.id}`);
    }
  }
  for (const n of c.npcs || []) {
    const where = `npc ${n.id}`;
    const tpl = ctx.npcRoles.get(n.role);
    if (!tpl) bad(`${where}: unknown role "${n.role}"`);
    else {
      // A template with professions (Specialist) needs one: it sets the equipment and the GM tool role.
      const profs = Object.keys(tpl.equipmentByProfession || {});
      if (n.profession !== undefined && !profs.includes(n.profession)) bad(`${where}: profession "${n.profession}" is not one of the ${n.role} template's (${profs.join(", ") || "none"})`);
      if (n.profession === undefined && profs.length) bad(`${where}: a ${n.role} needs a profession (${profs.join(", ")})`);
    }
    need(locations, n.location, "location", where);
  }
  for (const l of c.locations || []) need(bandIds, l.band, "band", `location ${l.id}`);
  for (const s of c.signs || []) {
    const where = `sign ${s.id}`;
    need(worldSigns, s.worldSign, "world sign", where);
    need(ctx.skillIds, s.skill, "skill", where);
    need(threads, s.thread, "thread", where);
    need(locations, s.location, "location", where);
  }
  // Encounter gates (CR-011): the NPC group must appear in the world's encounter tables.
  const groups = new Set();
  for (const t of w.encounterTables || []) for (const r of t.rows) for (const res of Object.values(r.results)) for (const n of res.npcs || []) groups.add(n.name);
  for (const g of c.encounterGates || []) {
    const where = `encounter gate ${g.npcs}`;
    if (!groups.has(g.npcs)) bad(`${where}: no result in the ${w.id} encounter tables has the NPC group "${g.npcs}" (${[...groups].join(", ") || "none"})`);
    need(threads, g.thread, "thread", where);
    const th = (c.threads || []).find(t => t.id === g.thread);
    if (th && (g.minClock < 1 || g.minClock > th.clock.max)) bad(`${where}: minClock ${g.minClock} is not between 1 and the ${th.id} clock max ${th.clock.max}`);
    (g.signs || []).forEach(x => need(signs, x, "sign", where));
  }
  return out;
}

module.exports = { checkWorld, checkResult, checkCampaign };

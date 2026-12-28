// Data checks for RPG-Simple.  Run:  npm run check
// It runs once for each setting (scripts/each-setting.js, CR-025): the core, that setting's modules and its own files.
// What a setting does not have (a module, a world, a site page) is not checked for it.
//
// 1. Schemas: every schema in core/schemas compiles and every filled data
//    file (core, modules, setting: engine/layout.js) validates against its schema.
// 2. TL drift: each creature's tl in its YAML must match
//    every place the rules docs (and CLAUDE.md) state that creature's TL,
//    and the bestiary card's stats must match the YAML stats.
//    The formula TL is shown for information only: a measured TL from the
//    simulator's "Humans for 50/50" calculator may differ on purpose.
// 3. Art: every creature has art/creatures/<id>.svg in its setting, and every art SVG is
//    up to date with its source in scripts/art (npm run build:art).
//
// Exit code 1 if anything fails.

const fs = require("fs");
const path = require("path");
const Ajv2020 = require("ajv/dist/2020");
const yaml = require("js-yaml");
const RpgSimpleEngine = require("../engine/engine");
const loadRules = require("../engine/load-rules");

const root = path.join(__dirname, "..");
const layout = require("../engine/layout");
const { schemaDir } = layout;

let failures = 0;
const fail = msg => { failures++; console.log("  FAIL " + msg); };
const read = f => fs.readFileSync(f, "utf8");
const loadYaml = layout.readYaml;
/** A list of a data file that a setting may not have (no such module, no armor, ...). */
const listIn = (rel, key) => (layout.has(rel) && loadYaml(rel)[key]) || [];
const hasModule = id => layout.setting.modules.includes(id);
/** The file names in a data folder, over all layers. */
const yamlIn = dir => layout.list(dir).map(f => f.slice(dir.length + 1));

// ---------------------------------------------------------------- schemas

console.log("Schemas");
const ajv = new Ajv2020({ allErrors: true, strict: false });
const schemaIds = [];
for (const dir of fs.readdirSync(schemaDir)) {
  const full = path.join(schemaDir, dir);
  if (dir.startsWith("_") || !fs.statSync(full).isDirectory()) continue;
  for (const f of fs.readdirSync(full).filter(f => f.endsWith(".json"))) {
    const id = dir + "/" + f;
    const text = read(path.join(full, f));
    if (!text.trim()) { fail(id + ": empty file"); continue; }
    try {
      const schema = JSON.parse(text);
      if (schema.$id !== id) fail(`${id}: $id is "${schema.$id}", expected "${id}"`);
      ajv.addSchema(schema, id);
      schemaIds.push(id);
    } catch (e) { fail(id + ": " + e.message); }
  }
}
for (const id of schemaIds) {
  try { ajv.getSchema(id); } catch (e) { fail(id + ": " + e.message); }
}
console.log(`  ${schemaIds.length} schemas loaded`);

// ------------------------------------------------------------------- data

console.log("Data");
function validate(schemaId, items, label) {
  let check;
  try { check = ajv.getSchema(schemaId); } catch (e) { return fail(`${label}: schema ${schemaId} is broken`); }
  if (!check) return fail(`${label}: no schema ${schemaId}`);
  items.forEach((item, i) => {
    if (check(item)) return;
    const why = check.errors.map(e =>
      `${e.instancePath || "/"} ${e.message}` +
      (e.params.additionalProperty ? ` (${e.params.additionalProperty})` : "")).join("; ");
    fail(`${label} ${(item && item.id) || i}: ${why}`);
  });
  console.log(`  ${label}: ${items.length} checked`);
}

// The setting and the modules (CR-025): each folder has its file, with the folder name as id.
for (const [kind, dir] of [["setting", "settings"], ["module", "modules"]]) {
  const found = fs.readdirSync(path.join(root, dir)).sort().map(id => {
    const file = path.join(root, dir, id, kind + ".yaml");
    if (!fs.existsSync(file)) { fail(`${dir}/${id}: no ${kind}.yaml`); return null; }
    const x = yaml.load(read(file));
    if (!x || x.id !== id) fail(`${dir}/${id}/${kind}.yaml: id "${x && x.id}" is not the folder name`);
    return x;
  }).filter(Boolean);
  validate(`settings/${kind}.schema.json`, found, dir);
}

// The core, the modules and the settings stay apart.
require("./layer-check").layerProblems(root).forEach(p => fail("layers: " + p));
if (layout.site()) validate("settings/site.schema.json", [layout.site()], "site.yaml");

const creatureFiles = yamlIn("creatures");
const creatures = creatureFiles.map(f => {
  const c = loadYaml("creatures/" + f);
  if (c.id + ".yaml" !== f) fail(`creatures/${f}: id "${c.id}" does not match the file name`);
  return c;
});
validate("actors/creature.schema.json", creatures, "creatures");
validate("equipment/weapon.schema.json", listIn("equipment/weapons.yaml", "weapons"), "weapons");
validate("equipment/armor.schema.json", listIn("equipment/armor.yaml", "armor"), "armor");
validate("equipment/toolkit.schema.json", listIn("equipment/toolkits.yaml", "toolkits"), "toolkits");
validate("core/skill.schema.json", loadYaml("skills/skills.yaml").skills, "skills");
const traits = loadYaml("traits/traits.yaml").traits;
const behaviors = loadYaml("behaviors/behaviors.yaml").behaviors;
validate("core/trait.schema.json", traits, "traits");
validate("core/behavior-template.schema.json", behaviors, "behaviors");
const weapons = listIn("equipment/weapons.yaml", "weapons");
const armors = listIn("equipment/armor.yaml", "armor");
const toolkits = listIn("equipment/toolkits.yaml", "toolkits");
const utilities = listIn("equipment/utilities.yaml", "utilities");
const resources = listIn("equipment/resources.yaml", "resources");
const crafting = hasModule("crafting") ? { recipes: [], ...loadYaml("crafting/recipes.yaml") } : { recipes: [] };
const npcFiles = yamlIn("npc_templates").filter(f => f !== "competence.yaml");
const npcTemplates = npcFiles.map(f => loadYaml("npc_templates/" + f));
const hazardData = hasModule("wilderness") ? loadYaml("hazards/hazards.yaml") : { hazards: [], severities: {} };
// Adventures are folders (CR-020); encounters come from the shared file and each adventure's encounters.yaml.
const advData = require("./adventures").loadAdventures();
const { adventures, encounters } = advData;
advData.problems.forEach(fail);
validate("equipment/utility.schema.json", utilities, "utilities");
validate("equipment/resource.schema.json", resources, "resources");
validate("crafting/recipe.schema.json", crafting.recipes, "recipes");
validate("actors/npc-template.schema.json", npcTemplates, "npc templates");
validate("encounters/hazard.schema.json", hazardData.hazards, "hazards");
for (const ef of advData.encounterFiles) validate("encounters/encounter.schema.json", ef.encounters, ef.rel);
validate("adventures/adventure.schema.json", adventures, "adventures");
for (const m of advData.maps) validate("adventures/map.schema.json", [m.map], m.rel);
npcFiles.forEach((f, i) => { if (npcTemplates[i].id + ".yaml" !== f) fail(`npc_templates/${f}: id "${npcTemplates[i].id}" does not match the file name`); });

// --------------------------------------------------------------- TL drift

// TL formula and difficulty bands come from the rules engine
// (numbers in core/data/rules/threat_level.yaml). Whole numbers only.
const engine = RpgSimpleEngine.create(loadRules());
const formulaTL = u => engine.threatLevel(u);

console.log("TL drift");
const base = formulaTL(engine.baseline);
if (base !== 10) fail(`baseline person gives TL ${base}, expected 10`);

const byName = new Map(creatures.map(c => [c.name.toLowerCase(), c]));
const docs = layout.rulesFiles().map(f => ({ name: f.file, lines: read(f.path).split(/\r?\n/) }));
docs.push({ name: "CLAUDE.md", lines: read(path.join(root, "CLAUDE.md")).split(/\r?\n/) });
const seen = new Map(creatures.map(c => [c.id, 0]));

function compare(c, tl, where) {
  seen.set(c.id, seen.get(c.id) + 1);
  if (tl !== c.tl) fail(`${c.name}: YAML tl ${c.tl}, but ${where} says ${tl}`);
}

const NAME = "([A-Z][A-Za-z'-]*(?: [A-Z][A-Za-z'-]*)*)";
for (const doc of docs) {
  doc.lines.forEach((line, i) => {
    const where = `${doc.name}:${i + 1}`;
    let m;
    // "Bear (TL 36)"
    for (m of line.matchAll(new RegExp(NAME + " \\(TL (\\d+)\\)", "g"))) {
      const c = byName.get(m[1].toLowerCase());
      if (c) compare(c, +m[2], where);
    }
    // "| Snake | 8 | 17 |" in a table whose header names a TL column
    if ((m = line.match(/^\|\s*([^|]+?)\s*\|/))) {
      const c = byName.get(m[1].toLowerCase());
      if (c) {
        let h = i;
        while (h > 0 && doc.lines[h - 1].startsWith("|")) h--;
        const header = doc.lines[h].split("|").map(s => s.trim());
        const col = header.findIndex(s => s === "TL" || s === "New TL");
        if (col > 0) compare(c, +line.split("|")[col].trim(), where);
      }
    }
    // Bestiary list "Snake              17" and CLAUDE.md "Snake 17, Wolf 19, ..."
    if (/^Current TLs:/.test(line)) {
      for (m of line.matchAll(new RegExp(NAME + " (\\d+)", "g"))) {
        const c = byName.get(m[1].toLowerCase());
        if (c) compare(c, +m[2], where);
      }
    }
    if ((m = line.match(/^([A-Z][A-Za-z' -]*?)\s{2,}(\d+)\s*$/))) {
      const c = byName.get(m[1].toLowerCase());
      if (c) compare(c, +m[2], where);
    }
    // A line that is just the name ("## Wolf", "### Wolf", "- Wolf"),
    // followed within 3 lines by "TL: 19" or "- TL 19"
    if ((m = line.match(/^(?:#+ |- )?([A-Z][A-Za-z' -]*?)\s*$/))) {
      const c = byName.get(m[1].toLowerCase());
      if (c) {
        for (let j = i + 1; j <= i + 3 && j < doc.lines.length; j++) {
          const t = doc.lines[j].match(/^(?:- )?TL:? (\d+)\s*$/);
          if (t) { compare(c, +t[1], `${doc.name}:${j + 1}`); break; }
        }
      }
    }
  });
}

// Bestiary cards: the stats must match the YAML too.
const bestiary = docs.find(d => / bea?stiary\.md$/.test(d.name)) || { lines: [] };   // the cards (the setting)
const framework = docs.find(d => / creatures\.md$/.test(d.name));   // traits and behavior templates (the core)
const STATS = { Health: "health", Armor: "armor", Movement: "movement", Damage: "damage", Reach: "reach" };
const SKILLS = { Strike: "strike", Dodge: "dodge", Track: "track", Sneak: "sneak", Survival: "survival" };
for (const c of creatures) {
  const start = bestiary.lines.findIndex(l => l === "## " + c.name);
  if (start < 0) { fail(`${c.name}: no card in the bestiary`); continue; }
  let end = bestiary.lines.findIndex((l, i) => i > start && (l.startsWith("## ") || l === "---"));
  if (end < 0) end = bestiary.lines.length;
  const card = {};
  for (const l of bestiary.lines.slice(start + 1, end)) {
    // "Movement: 2 (Land)" / "Movement: 4 (Water)" on aquatic creatures
    const m = l.match(/^([A-Za-z]+): (\S+)(?: \((Land|Water)\))?\s*$/);
    if (m) card[m[3] === "Water" ? "Water Movement" : m[1]] = m[2];
  }
  const want = (label, yamlValue) => {
    const text = card[label];
    const value = text === undefined || text === "—" || text === "-" ? undefined : +text;
    if (value !== yamlValue) fail(`${c.name}: YAML ${label.toLowerCase()} ${yamlValue ?? "none"}, bestiary card says ${text ?? "nothing"}`);
  };
  for (const [label, key] of Object.entries(STATS)) want(label, c[key]);
  if (card["Water Movement"] !== undefined || c.waterMovement !== undefined) want("Water Movement", c.waterMovement);
  for (const [label, key] of Object.entries(SKILLS)) want(label, c.skills[key]);
}

for (const c of creatures) {
  if (seen.get(c.id) === 0) fail(`${c.name}: TL not found in any doc`);
}

// ------------------------------------------------- traits and behaviors

console.log("Traits and behaviors");
const traitById = new Map(traits.map(t => [t.id, t]));
const behaviorById = new Map(behaviors.map(b => [b.id, b]));
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

// The YAML must hold exactly the traits and templates the creature rules define.
function headingsIn(section) {
  const start = framework.lines.findIndex(l => l === "## " + section);
  const end = framework.lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return framework.lines.slice(start, end).filter(l => l.startsWith("### ")).map(l => l.slice(4).trim());
}
const ruleTraits = headingsIn("Creature Traits"), ruleBehaviors = headingsIn("Behavior Templates");
if (!sameSet(ruleTraits, traits.map(t => t.name)))
  fail(`traits.yaml names [${traits.map(t => t.name)}] differ from the creature rules [${ruleTraits}]`);
if (!sameSet(ruleBehaviors, behaviors.map(b => b.name)))
  fail(`behaviors.yaml names [${behaviors.map(b => b.name)}] differ from the creature rules [${ruleBehaviors}]`);
const behaviorTypes = ajv.getSchema("core/behavior.schema.json").schema.properties.type.enum;
if (!sameSet(behaviorTypes, behaviors.map(b => b.id)))
  fail(`behavior.schema.json types [${behaviorTypes}] differ from behaviors.yaml ids [${behaviors.map(b => b.id)}]`);

// Each creature: traits and behavior exist, and match its bestiary card.
for (const c of creatures) {
  for (const t of c.traits || []) if (!traitById.has(t)) fail(`${c.name}: unknown trait "${t}"`);
  if (!behaviorById.has(c.behavior.type)) fail(`${c.name}: unknown behavior "${c.behavior.type}"`);
  if (c.behavior.id !== c.behavior.type) fail(`${c.name}: behavior id "${c.behavior.id}" differs from type "${c.behavior.type}"`);

  const start = bestiary.lines.findIndex(l => l === "## " + c.name);
  if (start < 0) continue;
  const card = bestiary.lines.slice(start + 1, bestiary.lines.findIndex((l, i) => i > start && l === "---"));
  const cardBehavior = (card.find(l => l.startsWith("Behavior: ")) || "").slice(10).trim();
  const yamlBehavior = (behaviorById.get(c.behavior.type) || {}).name;
  if (cardBehavior !== yamlBehavior) fail(`${c.name}: YAML behavior ${yamlBehavior}, bestiary card says ${cardBehavior || "nothing"}`);
  const t0 = card.indexOf("Traits");
  const cardTraits = [];
  for (let i = t0 + 1; t0 >= 0 && i < card.length && !/^Stats/.test(card[i]); i++)
    if (card[i].startsWith("- ")) cardTraits.push(card[i].slice(2).trim());
  const yamlTraits = (c.traits || []).map(t => (traitById.get(t) || {}).name || t);
  if (!sameSet(cardTraits, yamlTraits)) fail(`${c.name}: YAML traits [${yamlTraits}], bestiary card [${cardTraits}]`);
}
console.log(`  ${traits.length} traits, ${behaviors.length} behaviors, ${creatures.length} creatures cross-checked`);

console.log("  Creature            YAML  Formula  Doc mentions");
for (const c of [...creatures].sort((a, b) => a.tl - b.tl)) {
  const f = formulaTL({ ...c.skills, health: c.health, damage: c.damage, armor: c.armor });
  const note = f === c.tl ? "" : `  (formula ${f}; fine if ${c.tl} was measured)`;
  console.log(`  ${c.name.padEnd(19)} ${String(c.tl).padStart(4)}  ${String(f).padStart(7)}  ${String(seen.get(c.id)).padStart(12)}${note}`);
}

// ------------------------------------------------------ cross references

console.log("References");
const ids = list => new Set(list.map(x => x.id));
const skillIds = ids(loadYaml("skills/skills.yaml").skills);
const toolkitIds = ids(toolkits);
const resourceIds = ids(resources);
const harvestIds = new Set(resources.filter(r => r.category === "harvest").map(r => r.id));
const itemIds = new Set([...ids(weapons), ...ids(armors), ...toolkitIds, ...ids(utilities)]);
const carryIds = new Set([...itemIds, ...resourceIds]);
const creatureById = new Map(creatures.map(c => [c.id, c]));
const hazardIds = ids(hazardData.hazards);
const encounterById = new Map(encounters.map(e => [e.id, e]));
let refs = 0;
const need = (set, id, what, where) => { refs++; if (!set.has(id)) fail(`${where}: unknown ${what} "${id}"`); };
const skillsIn = (list, where) => (list || []).forEach(s => need(skillIds, s, "skill", where));

// Skills and weapon actions of a module (Shoot) only with that module.
for (const w of weapons) skillsIn(w.actions, `weapon ${w.id}`);
for (const c of creatures) skillsIn(Object.keys(c.skills || {}), c.name);
for (const n of npcTemplates) skillsIn(Object.keys(n.skills || {}), `npc ${n.id}`);
for (const c of creatures) if (c.rideable && !hasModule("mounts")) fail(`${c.name}: rideable needs the module "mounts", which ${layout.id} does not use`);

for (const r of crafting.recipes) {
  need(carryIds, r.itemId, "item or resource", `recipe ${r.name}`);
  r.materials.forEach(m => need(resourceIds, m.resource, "resource", `recipe ${r.name}`));
  r.requiredTools.forEach(t => need(toolkitIds, t, "toolkit", `recipe ${r.name}`));
  if (!(r.scale in crafting.scales)) fail(`recipe ${r.name}: scale ${r.scale} has no time in scales`);
}
if (hasModule("wilderness")) for (const c of creatures)   // without the module nobody harvests
  Object.keys(c.harvest || {}).forEach(h => need(harvestIds, h, "harvest resource", c.name));
for (const n of npcTemplates) {
  (n.equipment || []).forEach(e => need(carryIds, e, "equipment", `npc ${n.id}`));
  Object.values(n.equipmentByProfession || {}).flat().forEach(e => need(carryIds, e, "equipment", `npc ${n.id}`));
}
// An item that needs a rule module is only for settings that use it (CR-025).
for (const it of [...weapons, ...armors, ...toolkits, ...utilities, ...resources])
  if (it.module && !layout.setting.modules.includes(it.module)) fail(`item ${it.id}: needs the module "${it.module}", which ${layout.id} does not use`);
// Starting packages: items exist and add up to the stated total.
const catalog = loadRules.loadCatalog();
for (const pk of listIn("equipment/packages.yaml", "packages")) {
  pk.items.forEach(i => need(carryIds, i, "equipment", `package ${pk.name}`));
  try {
    const sum = engine.slotsCarried(pk.items, catalog);
    if (sum !== pk.totalSlots) fail(`package ${pk.name}: items add up to ${sum} slots, but totalSlots says ${pk.totalSlots}`);
  } catch (e) { fail(`package ${pk.name}: ${e.message}`); }
}
// Quick starts of the character page (CR-032): each is a legal new character with a package of the setting.
{
  const quick = listIn("characters/quick_starts.yaml", "quickStarts"), packs = new Map(listIn("equipment/packages.yaml", "packages").map(p => [p.id, p]));
  validate("actors/quick-start.schema.json", quick, "quick starts");
  for (const q of quick) {
    if (!packs.has(q.package)) fail(`quick start ${q.id}: no package "${q.package}"`);
    for (const p of engine.creationProblems(q, { skills: loadYaml("skills/skills.yaml").skills, catalog })) fail(`quick start ${q.id}: ${p}`);
  }
}
for (const t of traits) skillsIn(t.against, `trait ${t.id}`);
for (const h of hazardData.hazards) {
  skillsIn(h.suggestedSkills, `hazard ${h.id}`);
  const sev = hazardData.severities[h.severity];
  if (sev.difficultyModifier !== h.difficultyModifier || sev.tierModifier !== h.tierModifier)
    fail(`hazard ${h.id}: modifiers ${h.difficultyModifier}/${h.tierModifier} differ from ${h.severity} (${sev.difficultyModifier}/${sev.tierModifier})`);
  if (sev.difficultyModifier !== engine.rules.resolution.difficultyModifiers[sev.difficulty])
    fail(`hazard severity ${h.severity}: ${sev.difficulty} is not ${sev.difficultyModifier}`);
  try { engine.hazardDifficulty(h, { aid: true }); } catch (e) { fail(e.message); }
}

for (const id of hazardData.deepWater || []) need(hazardIds, id, "hazard", "hazards.yaml deepWater");

/** TL of one creature or person (CR-030) in an encounter; what the entry names must exist in the setting. */
function creatureTL(o, where) {
  need(creatureById, o.creature, "creature", where);
  return (creatureById.get(o.creature) || { tl: 0 }).tl;
}
function personTL(o, where) {
  const role = npcTemplates.find(n => n.id === o.npc), tiers = loadYaml("npc_templates/competence.yaml").competence;
  need(ids(npcTemplates), o.npc, "NPC role", where);
  if (o.competence !== undefined) need(ids(tiers), o.competence, "competence tier", where);
  skillsIn(Object.keys(o.skills || {}), where);
  (o.equipment || []).forEach(i => need(carryIds, i, "equipment", where));
  if (!role) return 0;
  const professions = Object.keys(role.equipmentByProfession || {});
  const needsOne = professions.length || role.skillStructure;   // a Specialist, also where the setting has no gear for one yet
  if (needsOne && !professions.includes(o.profession)) { fail(`${where}: a ${role.name} needs a profession (${professions.join(", ") || "the setting has none: equipmentByProfession"}), not "${o.profession}"`); return 0; }
  if (!needsOne && o.profession !== undefined) fail(`${where}: a ${role.name} has no profession`);
  const sheet = engine.npcSheet(role, { skillIds: [...skillIds], profession: o.profession, skills: o.skills, equipment: o.equipment,
    primary: (tiers.find(t => t.id === o.competence) || {}).primarySkill });
  return engine.personTL({ ...sheet, health: role.health }, catalog);
}

// Encounter TL = sum of opposition TL; rating must match Enemy TL / Party TL.
for (const e of encounters) {
  let sum = 0;
  for (const o of e.opposition) {
    sum += (o.npc === undefined ? creatureTL(o, `encounter ${e.id}`) : personTL(o, `encounter ${e.id} ${o.name}`)) * o.count;
  }
  if (sum !== e.tl) fail(`encounter ${e.id}: tl ${e.tl}, but the opposition adds up to ${sum}`);
  (e.stages || []).forEach(s => skillsIn(s.skills, `encounter ${e.id}`));
  if (e.party && e.rating) {
    const want = engine.difficulty(e.tl / e.party.tl).id;
    if (want !== e.rating) fail(`encounter ${e.id}: rating ${e.rating}, but TL ${e.tl} vs party ${e.party.tl} is ${want}`);
  }
}
for (const a of adventures) {
  for (const s of a.scenes) {
    skillsIn(s.primarySkills, `${a.id} scene ${s.id}`);
    (s.hazardIds || []).forEach(h => need(hazardIds, h, "hazard", `${a.id} scene ${s.id}`));
    (s.encounterIds || []).forEach(x => need(new Set(encounterById.keys()), x, "encounter", `${a.id} scene ${s.id}`));
  }
  for (const c of a.characters || []) c.equipment.forEach(e => need(carryIds, e, "equipment", `${a.id} ${c.name}`));
  // Ready-made battle maps (CR-020): a scene's map is one of the adventure's; each map fits together.
  const myMaps = advData.maps.filter(m => m.adventure === a.id);
  for (const s of a.scenes) if (s.map !== undefined && !myMaps.some(m => m.map.id === s.map)) fail(`${a.id} scene ${s.id}: no map "${s.map}" in adventures/${a.id}/maps`);
  for (const m of myMaps) for (const p of require("./adventures").mapProblems(m.map, new Set(encounterById.keys()))) fail(`${m.rel}: ${p}`);
  // Endings that change threads (CR-020): every key is an ending the adventure has.
  for (const k of Object.keys(a.effects || {})) if (!(a.conclusion || {})[k]) fail(`${a.id}: effects "${k}" is not an ending in conclusion (${Object.keys(a.conclusion || {}).join(", ") || "none"})`);
  if (a.harvest) {
    skillsIn(a.harvest.skills, `${a.id} harvest`);
    Object.keys(a.harvest.resources).forEach(r => need(harvestIds, r, "harvest resource", `${a.id} harvest`));
  }
}
console.log(`  ${refs} references checked`);

// ------------------------------------------------- world and campaigns

// World tables (data/world) must match their rules markdown cell by cell;
// campaigns (data/campaigns) must refer only to things that exist.
console.log("World and campaigns");
{
  const { checkWorld, checkCampaign } = require("./world-check");
  const worldFiles = yamlIn("world"), campaignFiles = yamlIn("campaigns");
  const worlds = worldFiles.map(f => loadYaml("world/" + f));
  const campaigns = campaignFiles.map(f => loadYaml("campaigns/" + f));
  validate("world/world.schema.json", worlds, "worlds");
  validate("campaigns/campaign.schema.json", campaigns, "campaigns");
  worldFiles.forEach((f, i) => { if (worlds[i].id + ".yaml" !== f) fail(`world/${f}: id "${worlds[i].id}" does not match the file name`); });
  campaignFiles.forEach((f, i) => { if (campaigns[i].id + ".yaml" !== f) fail(`campaigns/${f}: id "${campaigns[i].id}" does not match the file name`); });
  const ctx = {
    creatureById, skillIds,
    npcRoles: new Map(npcTemplates.map(n => [n.id, n])),
    hazardById: new Map(hazardData.hazards.map(h => [h.id, h])),
    severities: hazardData.severities,
    worlds: new Map(worlds.map(w => [w.id, w])),
    adventureIds: new Set(adventures.map(a => a.id)),
    adventureById: new Map(adventures.map(a => [a.id, a]))
  };
  for (const w of worlds) {
    const source = layout.rulesFile(w.source);
    if (!source) { fail(`world ${w.id}: source "${w.source}" is not a rules file`); continue; }
    checkWorld(w, read(source), ctx).forEach(fail);
  }
  for (const c of campaigns) checkCampaign(c, ctx).forEach(fail);
  console.log(`  ${worlds.length} world(s) matched with the rules, ${campaigns.length} campaign(s) cross-checked`);
}

// NPC generators (core/data/generators/npc.yaml) must match the npcs.md tables.
{
  const { tableAfter } = require("./world-md");
  const gen = loadYaml("generators/npc.yaml");
  validate("generators/npc-generators.schema.json", [gen], "npc generators");
  const lines = read(layout.rulesFile(gen.source)).split(/\r?\n/);
  for (const [key, heading] of [["relationship", "### Relationship Generator"], ["motivation", "### Motivation Generator"]]) {
    const at = lines.findIndex(l => l.trim() === heading);
    const t = at < 0 ? null : tableAfter(lines, at);
    if (!t) { fail(`npc generators: no table under "${heading}" in ${gen.source}`); continue; }
    const g = gen[key], rules = t.rows.map(r => r[1].toLowerCase());
    if (t.header[0] !== "d" + g.die) fail(`npc generators ${key}: die ${g.die}, the rules table is ${t.header[0]}`);
    if (g.results.length !== g.die) fail(`npc generators ${key}: ${g.results.length} results for a d${g.die}`);
    t.rows.forEach((r, i) => { if (+r[0] !== i + 1) fail(`npc generators ${key}: rules row ${i + 1} is numbered ${r[0]}`); });
    if (JSON.stringify(rules) !== JSON.stringify(g.results)) fail(`npc generators ${key}: [${g.results}] differ from the rules [${rules}]`);
  }
  console.log("  npc generators matched with the rules");
}

// ----------------------------------------------------------- rules tables

console.log("Rules tables");
const R = f => loadYaml("rules/" + f);
// Bands must start at `from`, have no gaps or overlaps, and (if `to` is
// given) end there; the last band may be open-ended.
function bands(list, lo, hi, label, from, to) {
  let next = from;
  list.forEach((b, i) => {
    if (b[lo] !== next) fail(`${label}: band ${i + 1} starts at ${b[lo]}, expected ${next}`);
    next = b[hi] === undefined ? Infinity : b[hi] + 1;
  });
  if (to !== undefined && next !== to + 1) fail(`${label}: bands end at ${next - 1}, expected ${to}`);
}
const resolution = R("resolution.yaml");
bands(resolution.successTiers, "minMargin", "maxMargin", "success tiers", 0);
bands(resolution.failureTiers, "minMargin", "maxMargin", "failure tiers", 0);
bands(R("resistance.yaml").resistance, "min", "max", "resistance", 0, 100);
bands([...R("recovery.yaml").healthStates].reverse(), "min", "max", "health states", 0, R("recovery.yaml").baseHealth);
bands(R("encumbrance.yaml").states, "min", "max", "encumbrance", 0);
for (const [id, item] of Object.entries(loadRules.loadCatalog())) if (!Number.isInteger(item.slots)) fail(`item ${id} has no slots`);
bands(R("threat_level.yaml").durability.dodgeMultipliers, "min", "max", "TL dodge multipliers", 0);
if (formulaTL(engine.baseline) !== engine.baseline.tl) fail("threat_level.yaml: baseline does not give its own tl");
const successIds = resolution.successTiers.map(t => t.id);
if (!sameSet(Object.keys(R("combat.yaml").successTierBonus), successIds)) fail("combat.yaml successTierBonus keys differ from the success tiers");
if (!sameSet(Object.keys(R("recovery.yaml").firstAid.healing), successIds)) fail("recovery.yaml firstAid healing keys differ from the success tiers");
if (crafting.results && !sameSet(Object.keys(crafting.results), [...successIds, ...resolution.failureTiers.map(t => t.id)])) fail("recipes.yaml results keys differ from the tiers");
const comp = loadYaml("npc_templates/competence.yaml").competence.map(c => c.primarySkill);
if (comp.some((v, i) => i > 0 && v <= comp[i - 1])) fail("competence tiers are not in rising order");
console.log("  tiers, resistance, health, encumbrance, TL dodge bands, competence checked");

// ------------------------------------------------------------------- art

console.log("Art");
{
  // One SVG per creature, named by its id, and every SVG up to date with
  // scripts/art (the source). Rebuild with `npm run build:art`.
  const { CREATURES } = require("./art/creatures");
  const { build } = require("./art/build-svg");
  const { bg, BACKGROUNDS } = require("./art/make-backgrounds");
  const { artDir } = layout, at = layout.label(artDir);
  // Its own creatures: a borrowed one's art is checked with the setting it comes from.
  const ids = creatures.map(c => c.id).filter(id => fs.existsSync(path.join(layout.dataDir, "creatures", id + ".yaml")));
  const everywhere = new Set(layout.all().flatMap(L => L.list("creatures").map(f => path.basename(f, ".yaml"))));
  const sourceIds = Object.keys(CREATURES);
  for (const id of ids) if (!sourceIds.includes(id)) fail(`art: no drawing for creature "${id}" in scripts/art/creatures.js`);
  for (const id of sourceIds) if (!everywhere.has(id)) fail(`art: scripts/art/creatures.js has "${id}", which is not a creature id of any setting`);
  const svgDir = path.join(artDir, "creatures"), svgs = (fs.existsSync(svgDir) ? fs.readdirSync(svgDir) : []).filter(f => f.endsWith(".svg"));
  for (const f of svgs) if (!ids.includes(f.replace(/\.svg$/, ""))) fail(`${at}/creatures/${f}: not named by a creature id`);
  const stale = file => fail(`${file}: out of date with scripts/art (run npm run build:art)`);
  Object.entries(CREATURES).forEach(([id, c], i) => {
    if (!ids.includes(id)) return;
    const file = path.join(artDir, "creatures", id + ".svg");
    if (!fs.existsSync(file)) return fail(`${at}/creatures/${id}.svg is missing`);
    if (read(file).replace(/\r\n/g, "\n") !== build(id, c, 7 + i * 11)) stale(`${at}/creatures/${id}.svg`);
  });
  // The drawn backgrounds are all for the default setting (build:art).
  if (layout.id === layout.DEFAULT_SETTING) for (const [name, [base, f, tint, alpha, cracks, seed]] of Object.entries(BACKGROUNDS)) {
    const file = path.join(artDir, "backgrounds", name + ".svg");
    if (!fs.existsSync(file)) fail(`${at}/backgrounds/${name}.svg is missing`);
    else if (read(file).replace(/\r\n/g, "\n") !== bg(name, base, f, tint, alpha, cracks, seed)) stale(`${at}/backgrounds/${name}.svg`);
  }
  const { logos } = require("./art/make-logos");
  for (const [f, text] of Object.entries(logos())) {
    const file = path.join(root, "art", "logos", f);
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) stale("art/logos/" + f);
  }
  console.log(`  ${svgs.length} creature SVGs, ${Object.keys(BACKGROUNDS).length} backgrounds, ${Object.keys(logos()).length} logos checked`);
}

// rules.html, how-to-play.html, lost-hunter.html (settings/<id>/site.yaml) and adventure-<id>.html are generated from the rules markdown and the adventure handouts.
{
  const R = require("./build-rules");
  const bad = R.stale();
  for (const f of bad) fail(`${layout.label(layout.siteDir)}/${f} is out of date with the rules markdown or an adventure handout (or left over): run npm run build:rules`);
  if (!bad.length && R.PAGES.length) console.log(`  rules pages: ${R.allPages().map(p => p.out).join(", ")} up to date`);
}

// Bestiary cards and bestiary.html are generated from the creature data; a setting without creatures needs neither.
{
  const B = require("./build-bestiary");
  const b = B.loadBestiary();
  const md = B.mdFile && read(B.mdFile);
  if (md === null) { if (creatures.length) fail("no bestiary rules file (rpg v0.4 bestiary.md) for the creatures"); }
  else try { if (B.updateMarkdown(md, b) !== md) fail("bestiary cards are out of date with the creature data: run npm run build:bestiary"); }
  catch (e) { fail("bestiary: " + e.message); }
  if (B.hasPage && (!fs.existsSync(B.htmlFile) || read(B.htmlFile) !== B.renderHtml(b))) fail(layout.label(B.htmlFile) + " is out of date: run npm run build:bestiary");
  for (const p of B.artProblems(b)) fail("src/art/creatures/" + p + ": run npm run build:bestiary");
  console.log(`  bestiary: ${b.creatures.length} generated cards and site art up to date`);
}

// The front page of another setting (the site's own front page is checked by npm test, with the tools).
if (layout.id !== layout.DEFAULT_SETTING && layout.site()) {
  const I = require("./build-index");
  if (!fs.existsSync(I.indexFile) || read(I.indexFile) !== I.render([])) fail(layout.label(I.indexFile) + " is out of date: run npm run build:index");
}

// The character page holds every setting's skills and gear (CR-032); checked once.
if (layout.id === layout.DEFAULT_SETTING) {
  const C = require("./build-create");
  if (C.stale()) fail("src/create.html is out of date with the rules, skills or gear: run npm run build:create");
  else console.log("  create.html (the character page) up to date");
}

// Text files: UTF-8 without BOM, one kind of line ending per file.
{
  const { checkTextFiles } = require("./text-check");
  const r = checkTextFiles(root);
  r.problems.forEach(p => fail("text: " + p));
  console.log(`  text files: ${r.files} checked (UTF-8, no BOM, one line ending each)`);
}

console.log(failures ? `\n${failures} problem(s)` : "\nAll OK");
process.exitCode = failures ? 1 : 0;

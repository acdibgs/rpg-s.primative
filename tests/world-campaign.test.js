// World and campaign data (CR-005 part 1): app/data/world must match its
// rules markdown, and campaigns must refer only to things that exist.
// Run: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const Ajv2020 = require("ajv/dist/2020");
const { checkWorld, checkCampaign } = require("../scripts/world-check");

const root = path.join(__dirname, "..");
const data = rel => yaml.load(fs.readFileSync(path.join(root, "app/data", rel), "utf8"));
const ADV = require("../scripts/adventures").loadAdventures(path.join(root, "app/data"));
const yamlFiles = dir => fs.readdirSync(path.join(root, "app/data", dir)).filter(f => f.endsWith(".yaml"));

const world = data("world/alpine.yaml");
const markdown = fs.readFileSync(path.join(root, "rules", world.source), "utf8");
const hazards = data("hazards/hazards.yaml");
const templates = yamlFiles("npc_templates").filter(f => f !== "competence.yaml").map(f => data("npc_templates/" + f));
const ctx = {
  creatureById: new Map(yamlFiles("creatures").map(f => data("creatures/" + f)).map(c => [c.id, c])),
  skillIds: new Set(data("skills/skills.yaml").skills.map(s => s.id)),
  npcRoles: new Map(templates.map(t => [t.id, t])),
  hazardById: new Map(hazards.hazards.map(h => [h.id, h])),
  severities: hazards.severities,
  worlds: new Map([[world.id, world]]),
  adventureIds: new Set(ADV.adventures.map(a => a.id)),
  adventureById: new Map(ADV.adventures.map(a => [a.id, a]))
};
const copy = x => JSON.parse(JSON.stringify(x));
const cell = (w, table, from, season) => w.encounterTables.find(t => t.id === table).rows.find(r => r.from === from).results[season];

// A small campaign that uses every part of the format.
const sample = {
  id: "sample", title: "Sample", world: "alpine",
  start: { day: 1, season: "spring", band: "valley", location: "riverfeld" },
  adventures: ["lost_hunter"],
  days: [{ day: 3, text: "Traders arrive at the ford.", thread: "riders", location: "stone_ford" },
         { day: 40, season: "summer", text: "The herds go up." }],
  threads: [{
    id: "riders", name: "The Riders", hook: "Hoofprints no one can name.", status: "unseen", clock: { now: 0, max: 4 },
    steps: [{ at: 1, text: "Hoofprints near the pass." }, { at: 4, text: "The raid comes." }],
    scenes: [{ id: "tracks", name: "Strange tracks", type: "discovery", primarySkills: ["track"], hazardIds: ["steep_slope"] }],
    npcs: ["kor"], locations: ["stone_ford"], signs: ["hoofprints"]
  }],
  npcs: [
    { id: "kor", name: "Kor", role: "leader", competence: "veteran", status: "met", primaryMotivation: "duty",
      relationships: [{ type: "rival", target: "teva" }, { type: "ally", target: "party" }], location: "riverfeld" },
    { id: "teva", name: "Teva", role: "specialist", profession: "healer", competence: "expert", secret: "Knows who moved the flood stones." }
  ],
  locations: [{ id: "riverfeld", name: "Riverfeld", band: "valley", kind: "Valley Village", visited: true },
              { id: "stone_ford", name: "Stone Ford", band: "valley" }],
  signs: [{ id: "hoofprints", worldSign: "unshod_hoofprints", text: "Prints of an unknown beast in the mud",
            realCause: "Pack horses of raiders", skill: "track", difficulty: "normal", thread: "riders", location: "stone_ford" }]
};

test("the alpine world YAML matches the rules markdown", () => {
  assert.deepEqual(checkWorld(world, markdown, ctx), []);
});

test("a changed cell, count or listed creature is caught", () => {
  let w = copy(world);
  cell(w, "slope", 76, "spring").text = "Wolf pack (4)";
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /YAML "Wolf pack \(4\)", rules "Wolf pack \(2\)"/);

  w = copy(world);
  cell(w, "slope", 76, "spring").creatures[0].count = 3;
  const msgs = checkWorld(w, markdown, ctx).join("\n");
  assert.match(msgs, /"Wolf \(2\)" is in the text but not listed/);
  assert.match(msgs, /wolf \(3\) is listed but the text does not say/);

  w = copy(world);
  delete cell(w, "valley", 91, "spring").npcs;
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /"Raiders \(2\)" is in the text but not listed/);
});

test("an edit to the markdown that the YAML does not follow is caught", () => {
  const edited = markdown.replace("| 56-70 | Boar (1) |", "| 56-70 | Boar (2) |");
  assert.notEqual(edited, markdown);
  assert.match(checkWorld(world, edited, ctx).join("\n"), /valley 56-70 spring: YAML "Boar \(1\)", rules "Boar \(2\)"/);
});

test("a stated difficulty must match the hazard data", () => {
  const w = copy(world);
  cell(w, "pasture", 86, "summer").hazard = "whiteout";   // text says (Survival, Difficult)
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /says \(Survival, Difficult\), but the data gives survival, extreme, tier -1/);
});

test("travel cells, closed passes and row ranges are checked", () => {
  let w = copy(world);
  w.travel.difficulty.valley.summer = "normal";
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /travel valley\/summer: YAML normal, rules say Easy/);

  w = copy(world);
  w.travel.closed = [];
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /travel ice\/winter: the rules say "passes closed"/);

  w = copy(world);
  w.encounterTables[0].rows[1].from = 37;
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /without gaps or overlaps/);
});

test("the cold rule and harsh steps must match the rules text", () => {
  let w = copy(world);
  w.travel.cold.difficulty = "normal";
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /does not say "rolls are Normal"/);
  w = copy(world);
  w.travel.harshSteps = 2;
  assert.match(checkWorld(w, markdown, ctx).join("\n"), /harshSteps 2, but no condition says "two step"/);
});

test("the sample campaign is valid against the schema and its references", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const schemaDir = path.join(root, "app/schemas");
  for (const dir of fs.readdirSync(schemaDir).filter(d => fs.statSync(path.join(schemaDir, d)).isDirectory()))
    for (const f of fs.readdirSync(path.join(schemaDir, dir)).filter(f => f.endsWith(".json")))
      ajv.addSchema(JSON.parse(fs.readFileSync(path.join(schemaDir, dir, f), "utf8")), dir + "/" + f);
  const valid = ajv.getSchema("campaigns/campaign.schema.json");
  assert.ok(valid(sample), JSON.stringify(valid.errors));
  assert.ok(!valid({ ...sample, threads: [{ ...sample.threads[0], status: "lost" }] }), "unknown status is refused");
  assert.ok(!valid({ ...sample, npcs: [{ ...sample.npcs[0], status: "ally" }] }), "ally is a relationship, not an NPC status");
  assert.deepEqual(checkCampaign(sample, ctx), []);
});

test("broken campaign references are caught", () => {
  const c = copy(sample);
  c.world = "atlantis";
  assert.match(checkCampaign(c, ctx).join("\n"), /unknown world "atlantis"/);

  const d = copy(sample);
  d.start.band = "sea";
  d.threads[0].clock.now = 5;
  d.threads[0].npcs = ["nobody"];
  d.npcs[1].profession = "potter";
  d.signs[0].worldSign = "dragon_tracks";
  d.locations.push({ id: "riverfeld", name: "Riverfeld again", band: "valley" });
  const msgs = checkCampaign(d, ctx).join("\n");
  assert.match(msgs, /start: unknown band "sea"/);
  assert.match(msgs, /clock 5 is past its max 4/);
  assert.match(msgs, /thread riders: unknown npc "nobody"/);
  assert.match(msgs, /profession "potter" is not one of the specialist template's/);
  assert.match(msgs, /unknown world sign "dragon_tracks"/);
  assert.match(msgs, /duplicate location id\(s\): riverfeld/);

  const g = copy(sample);
  g.encounterGates = [{ npcs: "Raiders", thread: g.threads[0].id, minClock: 1, signs: [g.signs[0].id] }];
  assert.deepEqual(checkCampaign(g, ctx), []);
  g.encounterGates.push({ npcs: "Dragons", thread: "nope", minClock: 99, signs: ["no_sign"] });
  const gm = checkCampaign(g, ctx).join("\n");
  assert.match(gm, /encounter gate Dragons: no result in the alpine encounter tables has the NPC group "Dragons"/);
  assert.match(gm, /encounter gate Dragons: unknown thread "nope"/);
  assert.match(gm, /encounter gate Dragons: unknown sign "no_sign"/);

  // A scene's location must be a location of the campaign: its own scenes and those of its thread's adventure.
  const l = copy(sample);
  l.threads[0].scenes[0].location = "moon";
  l.threads[0].adventure = "lost_hunter";
  const lm = checkCampaign(l, ctx).join("\n");
  assert.match(lm, /thread riders scene tracks: unknown location "moon"/);
  assert.match(lm, /thread riders adventure lost_hunter scene the_wolf: unknown location "rocky_rise"/);

  const e = copy(sample);
  delete e.npcs[1].profession;
  assert.match(checkCampaign(e, ctx).join("\n"), /npc teva: a specialist needs a profession \(healer, /);
});

# CLAUDE.md - Primitive RPG (rpg-s)

A simple tabletop-style RPG ("Primitive RPG"): skill-based, d100, primitive-era setting. The goal is to automate as much of it as possible: rules documents, structured data (YAML), a combat simulator, and eventually a rules engine.

Owner: Ben. Windows. Project root is the folder holding this file.

## Layout

```
rules/     Human-readable rules (markdown). Source of truth for design.
app/
  data/    YAML game data (creatures, skills, weapons, armor, toolkits, resistance, traits, behaviors, ...); world/ (setting tables as data) and campaigns/ (CR-005)
  schemas/ JSON schemas for the data
art/       Bestiary art: creatures/<creature id>.svg (anatomy, cave painting, glyph panels; transparent) and backgrounds/. Generated: edit scripts/art/creatures.js, run `npm run build:art`. See art/README.md
maps/      Alpine world maps (alpine maps.html: regional hex map, cross-section, Riverfeld village)
src/
  tools/   Standalone HTML tools. Latest simulator: sim4v0.57.html. GM tool: gmv0.08.html. Both built from the engine; no network needed. Older versions and retired pages are in src/tools/archive (moved there by build:index, build:gm and build:sim; only the latest of each tool stays in src/tools)
engine/    Rules engine: engine.js (plain JS, Node and browser), load-rules.js (reads app/data/rules/*.yaml), sim.template.html (simulator source), gm.template.html (GM tool source)
tests/     Engine tests (node:test). Run `npm test`.
.github/workflows/
scripts/   check-data.js: schema validation + TL drift check. build-sim.js / build-gm.js: build a new simulator / GM tool version. build-index.js: writes src/index.html. Run `npm run check` (Node; ajv and js-yaml are dev dependencies).
Turn-Based RPG Mechanics Design.docx   Original v0.3.1 core design (historical)
content-log.md   Content and art changes, one line each (newest first)
proposals.md     Change requests (CR-nnn) from content and art; the rules side sets the status
```

Key rules files in `rules/`: `rpg v0.4 core.md` (core rules; was rpg v0.3.3.md, renamed Dec 2026), `rpg v0.4 beastiary.md` (filename spelling is intentional, do not rename), `encounters`, `adventuring`, `equipment`, `crafting`, `npcs`, `training adventure`, and `rpg v0.4 threat level.md` (TL plan), and `rpg v0.4 alpine world.md` (the setting: Copper Age Alps, about 3300 BCE, the Iceman's world; seasons, altitude bands, hazards, settlements, personas, encounter tables).

## Core mechanic

- Roll d100. Roll <= skill is a success. Margin = |skill - roll|.
- Success tier by margin: 0-9 Basic, 10-29 +1, 30-49 +2, 50+ +3. Failure tiers use the same bands.
- Opposition: only the attacker rolls. The defender's skill gives Resistance: 0-24 = 0, 25-49 = 1, 50-74 = 2, 75+ = 3. Resistance lowers the attacker's success tier by that many steps; below Basic is a miss.
- Damage = weapon damage + tier bonus (0/+1/+2/+3) - armor (minimum 0). Health 20 for a person. 0 HP = Incapacitated.
- Creature stats in YAML and the bestiary already include their stat traits (Giant, Keen Tracker, Powerful, Reach Predator, Swift, Thick Hide, Tough). The engine must NOT apply those bonuses again.

## Combat rules used by the simulator (keep simulator and rules in sync)

- Initiative: each combatant rolls d100 once per encounter, lowest acts first, order fixed for the whole fight, random tie-break.
- Each unit attacks a random living enemy. Units at 0 HP lose their turns.
- 500-round cap. If both sides still stand at the cap, it is a draw (simulator since v0.56; the calculator scores a draw as 0.5).
- No movement, range, strategy or creature behavior in the simulator: a toe-to-toe slugfest only. That is deliberate.

## Threat Level (TL) - the important formula

Baseline person = HP 20, Strike 20, Dodge 20, Damage 6, Armor 1 = **TL 10**. Whole numbers only.

```
Offense    = max(Strike - 10, 0) * max(Damage - 2, 0)
Durability = HP * DodgeMultiplier * (9 + Armor) / 10
DodgeMultiplier: Dodge 0-24 x1, 25-49 x1.5, 50-74 x4, 75+ x8
Unit TL    = round( sqrt(Offense * Durability / 8) )
Side TL    = sum of unit TLs
```

Use the attack skill actually used (Strike or Throw) as Strike.

Difficulty = Enemy TL / Party TL: <=75% Easy, 75-90% Easy to Fair, 90-110% Fair, 110-150% Dangerous, 150%+ Deadly. Simulated party win chances: about 93%+, 76%, 46%, 24% to 10%, under 2%.

"Cannot hit": an attacker needs Strike above 10 / 30 / 50 to ever hurt a unit with Dodge 25-49 / 50-74 / 75+. If a party cannot hurt a creature, it is Deadly regardless of TL. Baseline humans cannot hurt Snake, Wild Cat, Cave Lion, Saber-Toothed Cat or Dire Wolf Alpha. Without strategy that is accepted.

The formula is a quick estimate (about 7% mean error against measured values; worst about 18%). The authoritative value is the simulator's "Humans for 50/50" calculator: baseline humans needed to win 50% (interpolated), TL = humans x 10. When a creature or character is created or changed, run the calculator and prefer the measured TL if it differs from the formula.

Current TLs (Native creatures marked N, others are Exotic): Snake 17 N, Wolf 19 N, Komodo Dragon 28, Moa 30, Boar 32 N, Alligator 35, Bear 36 N, Wild Cat 36 N, Giant Hyena 38, Cave Bear 54, Terror Bird 60, Cave Lion 61, Giant Crocodile 63, Terror Moa 64, Mammoth 67, Dire Wolf Alpha 70, Saber-Toothed Cat 73, Short-Faced Bear 78. New native fauna: Chamois 11, Ibex 16, Lynx 18, Red Deer 23, Aurochs 29 (TL measured with the calculator). Exotic, brought in: Horse 27 (measured).

Measured person-equivalents (5,000 sims): Wolf 1.96, Komodo 2.49, Moa 3.04, Bear 3.13, Alligator 3.31, Boar 3.41, Giant Hyena 3.91, Cave Bear 5.49, Terror Bird 6.27, Mammoth 6.33, Terror Moa 6.75, Giant Crocodile 7.11, Short-Faced Bear 9.51.

Where TL appears (keep all in sync): the bestiary (each creature card and the list, generated from the YAML), encounters, adventuring, training adventure, the `tl:` field in each `app/data/creatures/*.yaml`, and `rpg v0.4 threat level.md`. Changing a creature stat means recomputing TL and putting it in the YAML, then `npm run build:bestiary` (the card and the list follow).

## Rules engine (engine/)

One implementation of the mechanic, shared by the simulator, `npm run check` and the tests. Plain JavaScript, no build tools. The engine holds no game numbers: it reads them from `app/data/rules/` (resolution, resistance, combat, recovery, advancement, encumbrance, harvesting, threat_level), `app/data/crafting/recipes.yaml`, `hazards/hazards.yaml`, `traits/traits.yaml` and `behaviors/behaviors.yaml`. `PrimitiveEngine.create(rules)` gives: resolve/check (roll, margin, tier, difficulty, tier modifiers capped at +-2, Resistance), attack, expectedDamage, canHurt, healthState/scaledHealth, healthEffects, applyDamage, naturalRecovery, firstAid/resolveFirstAid, practiceRequired, awardPractice, recordFailure, raiseSkills, endOfSession, slotsCarried, loadState, movementFor, recipeUnits, canCraft, craft/resolveCraft, repairNeeds, harvestCreature/resolveHarvest, isSpoiled, hazard, hazardDifficulty, hazardCheck/resolveHazard, travelDifficulty/encounterFor/encounterTable/isEncounter (a world from app/data/world is passed in), competenceSkills (NPC competence tiers), activeTraits, attackTraitModifiers, traitResistance, detectionDifficulty, venomCheck/resolveVenom, behavior, chooseTarget, shouldRetreat, threatLevel, sideThreatLevel, difficulty (TL bands), guideWinChance. Pass an rng (Math.random or `PrimitiveEngine.seededRng(seed)`).

Tier modifiers and Resistance move only successful rolls along the success ladder; a failed roll keeps its failure tier (Ben confirmed).

Recovery: a patient is { health, maxHealth?, dead?, firstAidDay? }; functions return a new patient. First Aid is once per day per patient (a failed attempt uses the day), defaults to Normal, works on the Incapacitated; Natural Recovery does not. Damage at 0 Health kills.

Advancement: a character is { skills, practice?, practiceEncounter?, failedThisSession? }. 1 Practice per meaningful use (GM decides), max 1 per skill per encounter. At session end: Learning From Failure rolls, then raises; a raise spends next-level Practice and keeps the leftover (Ben decided; written into the core rules).

Encumbrance: `loadRules.loadCatalog()` maps item id -> item; every item has slots (the schema requires it). Health and load Movement penalties add up, never below 0. `app/data/equipment/packages.yaml` holds the starting packages; `npm run check` checks their slot totals.

Crafting: recipe `results` in recipes.yaml are structured (completed, materialsLost all/half/none, timeFactor, materialsRecovered, extraPractice). Major Failure loses half of all units together, rounded down, at least 1, crafter's choice; Good, Great and Exceptional Success take half the time; repairs need half of each kind, rounded up. Copper (Ben decided): a copper weapon has the same numbers as its stone version (Copper Axe = Stone Axe); a damaged copper item only needs a Minor Repair, a destroyed one is recast from its pieces as a Major Repair with no materials; no copper recipes (metalworkers only). The GM applies it with repairNeeds(recipe, "minor"/"major"); no engine change. Harvesting (`rules/harvesting.yaml`): failure yields nothing; Good/Great/Exceptional add +1 to 1/2/3 different resources (harvester's choice); a Hunting Kit adds +1 Tier to a success. Raw Hide harvested on day 1 is spoiled on day 4 (spoiled when today - harvestDay >= spoilsAfterDays).

Covered so far: core resolution, combat, health states, recovery, advancement, encumbrance, crafting, harvesting, hazards, traits, behavior, TL. The engine now covers every rules area; the simulator still uses only combat (no traits or behavior, on purpose).

Hazards: Minor = Difficult; Major = Extreme, -1 Tier; Severe = Extreme, -2 Tiers. An aid that suits the hazard (log, rope, raft) lowers the difficulty one step on any hazard; the tier penalty stays. The hazard's tier penalty adds to other tier modifiers (capped at +-2) and, like them, only moves successes. Consequences come from the failure tiers (GM's call). hazards.yaml holds the encounters.md hazards plus the alpine world table (Fire, smoke and embers is Difficult).

Health states scale to max Health: use Health x 20 / max Health, rounded up, on the 20-point table (a 50-Health Bear at 12 is Critical); people with 20 Health are unchanged. Pass maxHealth to healthState, healthEffects and movementFor.

Traits and behavior: the caller passes situation flags named like the trait's `when` (attacksBeforeDetected, movedAtLeast2HexesBeforeAttack, firstEngagedInCombat, adjacentToAnotherPackHunter, within3HexesOfTwoOtherHerdAnimals); stat traits are never applied. Trait tier modifiers add up (Ambusher + Charger = +2), capped at +-2. `attack()` takes `resistanceModifier` (Pack Hunter). Venom: one roll per encounter however many bites; Critical Failure = lose 4, Incapacitated if already Critical; an Incapacitated victim does not roll, the venom kills (Ben decided). Behavior words: wounded = Wounded state or worse, healthy = Healthy state, injured = below max Health (all scaled). chooseTarget ranks by the template's targetPriority then closest; Scavengers attack only wounded/incapacitated/isolated; Pack Hunters keep the pack's target. shouldRetreat checks retreatWhen; a Protector never retreats while what it protects is threatened.

`npm test` must pass after any engine or rules YAML change. The tests check the engine against simulator v0.56 roll by roll.

## Simulator (src/tools/sim4v0.57.html)

Single self-contained HTML file (js-yaml embedded). Open it in a browser. Features: two sides, per-unit and per-side TL, live TL comparison and guide win chance, Monte Carlo runs, histogram, CSV export, "Add from YAML" (loads files from app/data/creatures), and "Humans for 50/50" calculator. Since v0.57 the simulator is built: edit `engine/sim.template.html` (UI) or `engine/engine.js` (mechanic), then `npm run build:sim -- N.NN` writes `src/tools/sim4vN.NN.html` with the engine and rules inlined (title and h1 get the version). It refuses to overwrite an existing version. Never edit a built or old version in place.

YAML import maps: name, health (number or {max,current}/{value}), skills.strike, skills.dodge, damage (default 6), armor (number or {value}); type Creature if `behavior` is present.

## GM tool (src/tools/gmv0.08.html)

A single HTML file for running a session at the table, built like the simulator: edit `engine/gm.template.html`, then `npm run build:gm -- N.NN` writes `src/tools/gmvN.NN.html` with the engine, rules and game data (creatures, equipment catalog, packages, NPC templates, skills) inlined. It refuses to overwrite a version. `tests/gm-tool.test.js` checks the build and that its scripts parse.

Tabs: Party (character builder with affinities +10/+5/+0 and 15 points, starting packages, NPCs from templates, equipment, slots, Movement, TL), Checks & Hazards, Combat (encounter TL and difficulty band, cannot-hurt warning, initiative, attacks with trait situation flags, behavior target and retreat hints, Venom at the end), Healing (First Aid, full rest, day counter), Crafting & Harvest (party stores, raw Hide spoilage, craft, repair, harvest defeated creatures), Session (Practice table, end of session), Log. Every roll box takes a table roll or rolls d100 when blank. Practice is limited per skill per scene (the scene name is the engine's encounter id). Failures are noted automatically for Learning From Failure. State lives in the browser (localStorage) and can be saved to or loaded from a JSON file.

Campaign tab (CR-005 part 2, v0.05): start a campaign from app/data/campaigns (sets day, season, band) or just a world. Each day keeps season, band, a free weather-front note, harsh and cold flags. Travel shows the Move difficulty (band x season table; a harsh condition one step harder; Cold: the harder of cold and travel; passes closed). Next day carries the day forward, applies planned season changes and planned events from the campaign `days`, and rolls an encounter (optional). An encounter shows its TL against the party; herd animals with others (pack Horses led by Raiders) are not fighters, a herd alone counts only if cornered. Buttons send creatures and NPCs to Combat, hazards, flood-day crossings and checks to the Checks tab. Older save files load (camp and days default).

Threads and signs (CR-005 part 3, v0.06): starting a campaign copies its threads and signs into the save (S.camp.threads, S.camp.signs), so status, clocks and sign reads are saved; a running campaign from an older save gets them on load. Thread cards: status, clock with - and +, hook, the step reached and the next one, steps, people, places, signs. Session tab, Thread clocks: unresolved threads listed, ignored/discovered/engaged ticked (unseen unticked: the GM ticks one that moves on unseen), one button advances the ticked clocks a step and logs the steps reached; a clock stops at its max. Folk signs: Show marks a sign shown (logs what the folk say); Read the sign is an ordinary check (world sign skills, GM difficulty, default Normal, with Practice): success reveals the real cause, failure keeps the folk belief; the real cause is behind a GM click.

People, places and campaign files (CR-005 part 4, v0.07): starting a campaign also copies its NPCs and locations into the save (S.camp.npcs, S.camp.locations) and sets the party location (S.camp.at) from start.location. People: each NPC with role, competence, TL, status, where they are, motivations, ties, threads, notes, the secret folded under "GM: secret"; Join party, Enemy in Combat (at the NPC's competence). New NPC form with the npcs.md d10 motivation and d8 relationship rolls (app/data/generators/npc.yaml, checked against npcs.md by `npm run check`). Places: band, kind, visited, people, threads, signs; Party here sets the location and band and marks it visited. Campaign files: load a campaign YAML (js-yaml is inlined; basic checks only, `npm run check` is the full one; kept in S.loadedCampaigns and the save) and download the running campaign as campaign YAML (today becomes start; sign shown/read stay in the save). Party tab Add NPC takes a competence tier.

Planned days and thread clocks (CR-008, v0.08): a planned day that names a thread shows, in the Planned table from its day on, Mark discovered (unseen -> discovered) and Advance clock (one step); nothing changes unless the GM presses one, and each planned entry can advance its clock only once (S.camp.plannedDone). The Next day log line names the thread and its clock. Starting a campaign marks the start location visited.

NPC competence (Ben decided, written into npcs.md): a role template at a tier shifts its listed skills together so the best equals the tier's value (Novice 25, Trained 40, Veteran 55, Expert 70, Master 85); the gaps stay; "all other skills" stay. An Expert Warrior is Strike 70, Dodge 65, Move 60, Intimidate 55. The Specialist template has no listed skills, so a tier does not change it.

Choices made in the tool (not rules): creature TL in encounters uses the measured `tl:` from the YAML; a character's TL uses max Health and the best weapon carried (Ben decided); a character's Armor is the best armor item carried; the Specialist template becomes one NPC role per profession (that equipment, skills at `skillStructure.other`; the GM sets the primary, secondary and supporting skills; Ben confirmed).

## Data notes

- Every creature is `origin: native` (lives in the Alps in the setting) or `origin: exotic` (Ice Age or distant animals: legends, or brought in from outside, like the raiders' pack Horse). Creature YAML fields: id, name, size, tl, origin, behavior {id,type}, traits[], health, armor, movement, damage, reach, skills{strike,dodge,...}, harvest{...}. A missing dodge means 0.
- `traits.yaml` (16 traits) and `behaviors.yaml` (7 templates) are filled from the bestiary; stat traits are marked `kind: stat` (already in creature stats, never apply again). `npm run check` keeps them in step with the bestiary cards.
- All data files are filled (Dec 2026). `rules/resolution.yaml` holds the success/failure tiers, difficulty and tier modifiers. Rules YAML keeps the rules wording where a value is GM judgment. `npm run check` validates every file and its cross-references (items, resources, skills, creatures, hazards, encounter TL sums and ratings, rules table bands).
- World and campaigns (CR-005 part 1): `app/data/world/alpine.yaml` holds the alpine world tables as data (bands, seasons, travel by band x season, encounter tables by band and season, folk signs). The markdown in `source` is the source of truth: `npm run check` (scripts/world-check.js, reading tables with scripts/world-md.js) compares every cell, checks that each "Name (N)" in a cell is listed as creatures or npcs with that count, that a stated "(Skill, Difficulty, -N Tier)" matches the hazard or check, and that every id exists. Change the markdown first, then the YAML. Cell structure: creatures, npcs (role from npc_templates), hazard (met now), crossing (every river crossing today uses it: flood day), check (a plain check, e.g. winter storm from the Cold rule); none of these = no encounter. `app/data/campaigns/<id>.yaml` (campaign.schema.json): start, days, threads with clocks, NPCs from templates, locations, signs; all ids cross-checked. tests/world-campaign.test.js holds a sample campaign.
- Schemas (JSON Schema 2020-12) were fixed Dec 2026. Each `$id` is its path under `app/schemas/` (e.g. `actors/creature.schema.json`), so a relative `$ref` like `../core/behavior.schema.json` resolves. The creature schema is strict (`additionalProperties: false`, `tl` integer required, skill names limited to the 14 skills): add any new creature field to the schema. `skill.schema.json` covers both definitions and character values (`value` optional). All filled data (creatures, weapons, armor, toolkits, skills) validates with Ajv.
- Bestiary cards are generated (Dec 2026): the creature list and every card in `rules/rpg v0.4 beastiary.md` (between the BESTIARY START and END markers) and `src/bestiary.html` (the site page, cards with art) come from `app/data/creatures/*.yaml` (stats, `attack`, `notes`) and `art/creatures/<id>.svg` by `npm run build:bestiary`. Change a creature in its YAML, then run it; `npm run check` fails if either output is stale. Cards are in TL order and list only the skills a creature has. The rest of the bestiary (framework, traits, behavior, harvesting) is still written by hand.
- Art: one SVG per creature, named by the creature id (snake_case). `npm run check` fails if a creature has no art or an SVG is out of date with scripts/art. A new creature needs a drawing in scripts/art/creatures.js. No provenance stamps or other metadata in the SVGs: they must equal the build output.
- `src/index.html` is the site front page (Azure Static Web Apps deploys `./src` on every push to main, so a push publishes the tools). It is generated: `npm run build:index` links the latest GM tool and simulator and lists older versions; build:gm and build:sim rerun it, and a test fails if it is stale. Never edit it by hand. `.gitignore` ignores `node_modules/`.

## Open items

1. (Done) River crossings: calm or shallow = Minor Hazard (Difficult -20); swollen or fast = Major Hazard (Extreme -40, -1 tier). A crossing aid (log, rope, raft) lowers difficulty one step. The training adventure river is Difficult, or Normal with an aid.
2. (Done in v0.56) The simulator counts stalemates (500-round cap) as draws.
3. Rules engine: started (core, combat, health states, recovery, advancement, encumbrance, crafting, harvesting, hazards, traits, behavior, TL; simulator v0.57 uses it). All rules areas are covered.
4. (Done) `npm run check` (scripts/check-data.js) validates all data against the schemas and checks TL drift.
5. (Done) Slots: rate size and weight 0-4, the item uses the larger; tiny items come in 1-slot bundles (Dart Bundle, Rock Pouch); worn armor counts. See equipment.md "How Many Slots".
6. (Done) Hides: 1 harvested Hide = one deer-sized raw hide (2 slots, spoils after 3 days unless preserved). Prepare Hide (Craft, Normal, one day, Crafting Kit) makes 1 Prepared Hide (1 slot). Recipes count Prepared Hides: small items 1, Hide Armor 3, Thick 5, Reinforced 7; armor also needs 1 Plant Fiber for lacing. Repairs needing "half the materials" round up. "Hide Bundle" is gone.
7. (Done) Chasm is a Major Hazard (Jump), Tracking Through Storms a Minor Hazard (Track); both are in hazards.yaml.

## Two editors: rules and content

Two Claude sessions work in this repo. The **rules session** owns game rules and design. The **content session** writes setting, creatures, adventures and maps. Rules settled by the rules session win; the content session may not be current on them.

Rules for the content session:

1. Re-read a file from disk right before you edit it, and make small targeted edits. Never save a whole file from an earlier copy: that silently reverts other work (this has happened to CLAUDE.md and the bestiary).
2. Do not change game mechanics: core rules, difficulties, tiers, hazards, TL formula, crafting, slots, `app/data/rules/`, `app/schemas/`, `scripts/`, `engine/`, `tests/`, the simulator. Write a change request in `proposals.md` at the root instead (next CR number, date, what and why, Status Open); the rules side sets Accepted or Rejected. No Proposals sections in other files. This includes art: a new or changed drawing in `scripts/art/` is a CR, and the rules side makes the change (Ben decided: the rules side is the gatekeeper).
3. In CLAUDE.md, only add lines (e.g. a new file in Layout or the TL list). Do not rewrite or remove existing lines.
4. Log every create, update and delete in `content-log.md` (newest first): date, C/U/D, file, one-line summary, and "RULES?" if it touches or relies on a rule. For a change request, one line pointing to it ("CR-002 in proposals.md").
5. Run `npm run check` before you finish. A new data field needs a schema change: ask the rules session (log it as RULES?).
6. Commit only your own files, with messages starting `content:`.

## Working rules for Claude in this repo

- Rules markdown is the design source of truth; YAML and code must match it. If they disagree, say so and ask rather than guessing.
- Keep the math simple and explainable at the table. Ben dislikes decimals in TL and calculations that need a calculator; whole numbers only.
- Do not add strategy, movement or range to the simulator unless asked.
- Preserve existing file names. Make small, targeted edits.
- Text files are UTF-8 without a BOM (Ben decided; `.editorconfig` says so and `npm run check` fails on a BOM, non-UTF-8 bytes or mixed line endings). Line endings: keep each file's own. Some older Windows files are CRLF (most rules markdown except the core rules, threat level and alpine world, plus readme.md and some schemas); everything else, and every new file, is LF. Check a file before editing it (count `\r\n` with Node) and write back the same endings. In Windows PowerShell 5.1, `Set-Content` writes ANSI and `Out-File`/`-Encoding utf8` add a BOM: write files with the editor tools or Node, or `[IO.File]::WriteAllText(path, text)` (UTF-8, no BOM).
- Verify numeric changes by running code (a quick script or the simulator), not by estimation.
- After changing data, schemas, creature stats or any TL, run `npm run check` (first time: `npm install`). It must end with "All OK". After changing the engine or rules YAML, also run `npm test`.
- Prefer creating new versioned files for tools over overwriting; this is a git repo, so commit changes with clear messages.
- Keep the existing plain style in the rules text.

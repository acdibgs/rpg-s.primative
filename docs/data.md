# Data, checks and history

Details for work on `app/data`, `app/schemas`, `art/` and `scripts/check-data.js`. CLAUDE.md has the summary.

## Data

- Every creature is `origin: native` (lives in the Alps in the setting) or `origin: exotic` (Ice Age or distant animals: legends, or brought in from outside, like the raiders' pack Horse). Creature YAML fields: id, name, size, tl, origin, behavior {id,type}, traits[], health, armor, movement, waterMovement?, damage, reach, skills{strike,dodge,...}, harvest{...}, attack, notes. A missing dodge means 0.
- `traits.yaml` (16 traits) and `behaviors.yaml` (7 templates) are filled from the bestiary; stat traits are marked `kind: stat` (already in creature stats, never apply again). `npm run check` keeps them in step with the bestiary.
- All data files are filled (Dec 2026). `rules/resolution.yaml` holds the success/failure tiers, difficulty and tier modifiers. Rules YAML keeps the rules wording where a value is GM judgment. `npm run check` validates every file and its cross-references (items, resources, skills, creatures, hazards, encounter TL sums and ratings, rules table bands).
- World and campaigns (CR-005): `app/data/world/alpine.yaml` holds the alpine world tables as data (bands, seasons, travel by band x season, encounter tables by band and season, folk signs). The markdown in `source` is the source of truth: `npm run check` (scripts/world-check.js, reading tables with scripts/world-md.js) compares every cell, checks that each "Name (N)" in a cell is listed as creatures or npcs with that count, that a stated "(Skill, Difficulty, -N Tier)" matches the hazard or check, and that every id exists. Change the markdown first, then the YAML. Cell structure: creatures, npcs (role from npc_templates), hazard (met now), crossing (every river crossing today uses it: flood day), check (a plain check, e.g. winter storm from the Cold rule); none of these = no encounter. `app/data/campaigns/<id>.yaml` (campaign.schema.json): start, days, threads with clocks, NPCs from templates, locations, signs; all ids cross-checked; a Specialist needs a profession; `encounterGates` name an NPC group that appears in the world encounter tables, a thread, a minClock between 1 and its max, and campaign signs (CR-011). tests/world-campaign.test.js holds a sample campaign.
- Adventure scenes (CR-012): optional `location`, a location id of the campaign that runs the adventure. `npm run check` verifies it in every campaign whose thread names the adventure (and in a thread's own scenes). The Lost Hunter: settlement, wet_woods, river, rocky_rise (the wolf and recovery).
- Adventure scenes: optional `losesTime: true` marks a scene whose failure can cost time; the GM tool's Lose time button advances the clock of the thread that runs the adventure. The Lost Hunter: scenes 1 to 3 (the clock is time lost before dark).
- NPC generators: `app/data/generators/npc.yaml` (d8 relationship, d10 motivation) must match the tables in npcs.md (`npm run check`).
- Schemas (JSON Schema 2020-12) were fixed Dec 2026. Each `$id` is its path under `app/schemas/` (e.g. `actors/creature.schema.json`), so a relative `$ref` like `../core/behavior.schema.json` resolves. The creature schema is strict (`additionalProperties: false`, `tl`, `attack` and `notes` required, skill names limited to the 14 skills): add any new creature field to the schema. `skill.schema.json` covers both definitions and character values (`value` optional).

## Generated files

- Bestiary cards (Dec 2026): the creature list and every card in `rules/rpg v0.4 beastiary.md` (between the BESTIARY START and END markers) and `src/bestiary.html` (the site page, cards with art) come from `app/data/creatures/*.yaml` (stats, `attack`, `notes`) and `art/creatures/<id>.svg` by `npm run build:bestiary`. Change a creature in its YAML, then run it; `npm run check` fails if either output is stale. Cards are in TL order and list only the skills a creature has. The rest of the bestiary (framework, traits, behavior, harvesting) is written by hand.
- Art: one SVG per creature, named by the creature id (snake_case). `npm run check` fails if a creature has no art or an SVG is out of date with scripts/art (`npm run build:art`). A new creature needs a drawing in scripts/art/creatures.js, added at the end of the file (definition order sets the noise seeds of the others). No provenance stamps or other metadata in the SVGs: they must equal the build output.
- Text files: `npm run check` (scripts/text-check.js) fails on a BOM, non-UTF-8 bytes or mixed line endings in any file git tracks or would add.

## Threat Level numbers

Current TLs are the `tl:` fields in `app/data/creatures/*.yaml`, listed in the generated bestiary list. Native: Chamois 11, Ibex 16, Snake 17, Lynx 18, Wolf 19, Red Deer 23, Aurochs 29, Boar 32, Bear 36, Wild Cat 36. Exotic: Horse 27, Komodo Dragon 28, Moa 30, Alligator 35, Giant Hyena 38, Cave Bear 54, Terror Bird 60, Cave Lion 61, Giant Crocodile 63, Terror Moa 64, Mammoth 67, Dire Wolf Alpha 70, Saber-Toothed Cat 73, Short-Faced Bear 78.

Measured person-equivalents (5,000 sims): Wolf 1.96, Komodo 2.49, Moa 3.04, Bear 3.13, Alligator 3.31, Boar 3.41, Giant Hyena 3.91, Cave Bear 5.49, Terror Bird 6.27, Mammoth 6.33, Terror Moa 6.75, Giant Crocodile 7.11, Short-Faced Bear 9.51.

## Settled items (history)

1. River crossings: calm or shallow = Minor Hazard (Difficult -20); swollen or fast = Major Hazard (Extreme -40, -1 tier). A crossing aid (log, rope, raft) lowers difficulty one step. The training adventure river is Difficult, or Normal with an aid.
2. The simulator counts stalemates (500-round cap) as draws (v0.56).
3. The rules engine covers every rules area; simulator v0.57 and the GM tool use it.
4. `npm run check` validates all data against the schemas and checks TL drift.
5. Slots: rate size and weight 0-4, the item uses the larger; tiny items come in 1-slot bundles (Dart Bundle, Rock Pouch); worn armor counts. See equipment.md "How Many Slots".
6. Hides: 1 harvested Hide = one deer-sized raw hide (2 slots, spoils after 3 days unless preserved). Prepare Hide (Craft, Normal, one day, Crafting Kit) makes 1 Prepared Hide (1 slot). Recipes count Prepared Hides: small items 1, Hide Armor 3, Thick 5, Reinforced 7; armor also needs 1 Plant Fiber for lacing. Repairs needing "half the materials" round up. "Hide Bundle" is gone.
7. Chasm is a Major Hazard (Jump), Tracking Through Storms a Minor Hazard (Track); both are in hazards.yaml.
8. Core rules renamed `rpg v0.3.3.md` -> `rpg v0.4 core.md` (Dec 2026), with settled rules folded in.

# CLAUDE.md - Primitive RPG (rpg-s)

A simple tabletop-style RPG ("Primitive RPG"): skill-based, d100, primitive-era setting. The goal is to automate as much of it as possible: rules documents, structured data (YAML), a rules engine, a combat simulator and a GM tool.

Owner: Ben. Windows. Project root is the folder holding this file.

Details live in `docs/`; read the one for the area you work in:
- `docs/engine.md`: the engine API and the rules decisions built into it (recovery, advancement, crafting, copper, harvesting, hazards, health scaling, traits, venom, behavior, NPC competence).
- `docs/tools.md`: building the simulator and GM tool, versions and the archive, the site, every GM tool feature and the choices made in the tool.
- `docs/data.md`: data fields, the world and campaign checks, schemas, generated files (bestiary, art), TL numbers, settled items.

## Layout

```
rules/     Human-readable rules (markdown). Source of truth for design.
app/
  data/    YAML game data (creatures, skills, equipment, rules, traits, behaviors, npc_templates, generators, world, campaigns, ...)
  schemas/ JSON schemas for the data
art/       Bestiary art: creatures/<creature id>.svg and backgrounds/. Generated: edit scripts/art/creatures.js, run `npm run build:art`. See art/README.md
maps/      Alpine world maps (alpine maps.html: regional hex map, cross-section, Riverfeld village)
src/       The site (Azure deploys ./src on every push to main): index.html and bestiary.html (generated), tools/ (only the latest of each tool: the simulator sim4v<version>.html and the GM tool gmv<version>.html; the home page links them), tools/archive/ (older versions)
engine/    Rules engine: engine.js (plain JS, Node and browser), load-rules.js, sim.template.html and gm.template.html (tool sources)
           map-view.js (map drawing shared by the GM tool and src/players.html), players.template.html (the online players' map page)
api/       Azure Static Web Apps function for the online players' map (Route 2): src/share.js (tokens, tested), src/functions/mapNegotiate.js
           From GM (CR-017 part 4): src/inbox.js (the rules, tested), src/functions/fromGm.js (Azure Table Storage, setting STORAGE_CONNECTION_STRING)
tests/     Tests (node:test). Run `npm test`.
scripts/   check-data.js (`npm run check`), build-sim.js, build-gm.js, build-index.js, build-bestiary.js, world-check.js, text-check.js, art/
docs/      Details for each area (see above)
video/     Tutorial video: video/tutorial (scenes.js, build.js, README.md); output in video/tutorial/build/, not in git
           GM Guide video: video/gm (capture.js screenshots the latest GM tool, scenes.js; built by video/tutorial/build.js --video gm; README.md)
           Player's Page video: video/players (capture.js screenshots src/players.html with the GM tool's own data; --video players; README.md)
.github/workflows/
Turn-Based RPG Mechanics Design.docx   Original v0.3.1 core design (historical)
content-log.md   Content and art changes, one line each (newest first)
proposals.md     Change requests (CR-nnn) from content and art; the rules side sets the status
```

Key rules files in `rules/`: `rpg v0.4 core.md` (core rules; was rpg v0.3.3.md, renamed Dec 2026), `rpg v0.4 beastiary.md` (filename spelling is intentional, do not rename; the creature list and cards are generated), `encounters`, `adventuring`, `equipment`, `crafting`, `npcs`, `training adventure`, `rpg v0.4 threat level.md` (TL plan), and `rpg v0.4 alpine world.md` (the setting: Copper Age Alps, about 3300 BCE, the Iceman's world; seasons, altitude bands, hazards, settlements, personas, encounter tables).

## Core mechanic

- Roll d100. Roll <= skill is a success. Margin = |skill - roll|.
- Success tier by margin: 0-9 Basic, 10-29 +1, 30-49 +2, 50+ +3. Failure tiers use the same bands.
- Opposition: only the attacker rolls. The defender's skill gives Resistance: 0-24 = 0, 25-49 = 1, 50-74 = 2, 75+ = 3. Resistance lowers the attacker's success tier by that many steps; below Basic is a miss. Tier modifiers and Resistance move only successes; a failed roll keeps its failure tier.
- Damage = weapon damage + tier bonus (0/+1/+2/+3) - armor (minimum 0). Health 20 for a person. 0 HP = Incapacitated; further damage kills.
- Creature stats in YAML and the bestiary already include their stat traits (Giant, Keen Tracker, Powerful, Reach Predator, Swift, Thick Hide, Tough). The engine must NOT apply those bonuses again.

## Combat rules used by the simulator (keep simulator and rules in sync)

- Initiative: each combatant rolls d100 once per encounter, lowest acts first, order fixed for the whole fight, random tie-break.
- Each unit attacks a random living enemy. Units at 0 HP lose their turns.
- 500-round cap. If both sides still stand at the cap, it is a draw (the calculator scores a draw as 0.5).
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

The formula is a quick estimate (about 7% mean error against measured values; worst about 18%). The authoritative value is the simulator's "Humans for 50/50" calculator: baseline humans needed to win 50% (interpolated), TL = humans x 10. When a creature or character is created or changed, run the calculator and prefer the measured TL if it differs from the formula. (The GM tool gives NPCs and characters the formula; creatures their measured `tl:`.)

Current TLs are the `tl:` fields in `app/data/creatures/*.yaml` (the list is in docs/data.md and in the generated bestiary list). Where TL appears (keep all in sync): the YAML (then `npm run build:bestiary` updates the bestiary card and list), encounters, adventuring, training adventure, and `rpg v0.4 threat level.md`.

## Engine, tools and checks (summary; details in docs/)

- `engine/engine.js` is the one implementation of the mechanic. It holds no game numbers: it reads them from `app/data/rules/` and the other rules YAML. The simulator and GM tool are built from templates with the engine inlined: edit `engine/sim.template.html` or `engine/gm.template.html`, then `npm run build:sim -- N.NN` or `npm run build:gm -- N.NN` (a new version each time; old ones go to `src/tools/archive`). Never edit a built or old version.
- `npm run check` validates every data file against its schema and all cross-references, compares the world YAML and NPC generators with the rules markdown, checks that the bestiary, bestiary page and art are up to date, and checks text encoding. It must end with "All OK".
- `npm test` must pass after any engine, rules YAML or tool change. After a GM tool change also run `npm run test:ui` (browser scenarios in tests/ui/, needs Edge or Chrome) and add a scenario for the new feature.
- GitHub runs `npm run check` and `npm test` on every push to main; if either fails, the site is not deployed.
- Generated files, never edited by hand: `src/index.html`, `src/bestiary.html`, `src/players.html` (from engine/players.template.html: `npm run build:players`, also run by build:gm), the bestiary list and cards (between the markers), `art/creatures/*.svg`, `src/tools/*.html`.
- Also generated: `src/art/creatures/*.svg` (copies of art/creatures for the site, written by `npm run build:bestiary`).
- Also generated: `src/rules.html` (all the rules on one page, linked from the home page): `npm run build:rules` after any rules markdown edit, or `npm run check` fails.
- Also generated by `npm run build:rules`: `src/lost-hunter.html` (the sample adventure on its own page). The rules page leaves out the adventure and the creature cards (those are `src/bestiary.html`).
- Data: every creature is `origin: native` or `exotic`; the creature schema is strict (add any new field to the schema). Rules markdown first, then the YAML.

## Two editors: rules and content

Two Claude sessions work in this repo. The **rules session** owns game rules and design. The **content session** writes setting, creatures, adventures and maps. Rules settled by the rules session win; the content session may not be current on them.

Rules for the content session:

1. Re-read a file from disk right before you edit it, and make small targeted edits. Never save a whole file from an earlier copy: that silently reverts other work (this has happened to CLAUDE.md and the bestiary).
2. Do not change game mechanics: core rules, difficulties, tiers, hazards, TL formula, crafting, slots, `app/data/rules/`, `app/schemas/`, `scripts/`, `engine/`, `tests/`, the simulator. Write a change request in `proposals.md` at the root instead (next CR number, date, what and why, Status Open); the rules side sets Accepted or Rejected. No Proposals sections in other files. This includes art: a new or changed drawing in `scripts/art/` is a CR, and the rules side makes the change (Ben decided: the rules side is the gatekeeper).
3. In CLAUDE.md and docs/, only add lines (e.g. a new file in Layout). Do not rewrite or remove existing lines.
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

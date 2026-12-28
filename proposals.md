# Proposals (change requests)

Every change request from the content and art side goes here, and nowhere else: not in project files, not in Proposals sections of rules files. The rules side decides and fills in Status and Decision.

Newest first. Copy this template for a new request, using the next CR number:

```
## CR-000: Short title

- Date: YYYY-MM-DD
- From: content | art
- Status: Open | Accepted | Rejected
- Asked: what should change
- Why: the reason
- Touches: files or rules areas affected
- Decision: (rules side) one line, with the date
```

The content log points here with one line, e.g. "CR-002 in proposals.md".

---

## CR-033: Paste a character's code into the combat simulator

- Date: 2026-12-28
- From: content (asked by Ben)
- Status: Accepted
- Asked: the simulator takes the code that the character page makes (CR-032), so nobody has to type a character's numbers in by hand.
  1. On each side, next to "Add from YAML": "Add from a character code", with a box to paste into and a button. It also reads the page's saved character file.
  2. Several codes in one paste, for example a whole party copied from a chat, add one member each. A code that cannot be read is named, and the others are still added.
  3. The member gets the character's name, Health, Dodge, best armor, and one weapon: its damage, with the skill that weapon uses (Strike, Throw or Shoot) entered as Strike.
  4. The weapon is the one that gives the character their TL, so the TL matches the one on the character page. If several give the same TL, take the one with the highest skill, then the highest damage. The member shows the weapon's name, and a menu offers the character's other weapons and Unarmed.
  5. A gun ticks "Firearms" and sets the member's Gun to repeating or single shot.
  6. The message under the side says what was added, with the setting and the weapon. If the character breaks the creation rules, it says how, and adds them anyway: the simulator is for trying things out.
  7. After that it is a normal member. Every number can be changed by hand.
- Not in this request: kits, healing, spare weapons used in the same fight, load, horses, range or strategy. The simulator stays a toe-to-toe fight. The code's format does not change, and the simulator does not make codes.
- For the rules side: the code holds the player's choices, not the results. The simulator holds no setting today, so it needs each setting's skills and gear, as the character page has them (`bundles()` in `scripts/build-create.js`). Like the GM tool, it then needs a new version when those change. A code from a setting it does not know is refused with a clear message.
- Why: a player or GM can see at once how a new party does against a fight. It also makes it easy to test quick starts. For The West 1884 that took a separate script, which showed that a new Drover, Deputy, Scout and Doctor beat two hired guns only about 13% of the time.
- Rules: none new. The reading, the creation check and the TL are already in `engine/character-code.js` and `engine/engine.js`.
- Touches: `engine/sim.template.html`, `scripts/build-sim.js`, perhaps `engine/engine.js` (to say which weapon gives the TL), tests, `docs/tools.md`, the simulator's text on the home page, the next simulator version.
- Decision: 2026-12-28, Accepted (Ben), with three clarifications from the rules side: the weapon menu lists each weapon with each skill it uses (a spear thrown or in the hand); the reader takes several codes in one text, the format is unchanged; gear a built simulator does not know is named and left out, and a new version is built when a setting's skills or gear change. Built 2026-12-28: simulator v0.62, engine 0.17.0. Added: the untouched sample unit on a side is removed when a unit is added from a code or a YAML file. The 13% above is not that party of four, which wins 3.3% (100,000 fights in the simulator's own code); all six types together win 13.3%.

---

## CR-032: Character creator for players

- Date: 2026-12-28
- From: rules
- Status: Accepted
- Asked: a page on the site where a player makes a character without the GM, and hands it to the GM tool.
  1. One page, `src/create.html`, linked from the home page. It works on a phone, and offline once saved.
  2. Steps: choose the setting, name the character, assign affinities, spend skill points, choose a starting package or gear, review.
  3. It follows the rules as you go: points left, Slots used, Armor, Health, and what being overloaded does. It says what is wrong and does not let you finish until it is fixed. Gear is a starting package or free choice, and the GM has the last word on it.
  4. Quick start: a few ready-made spreads (hunter, scout, healer and talker) that fill in the skills and gear and can then be changed. Or Custom, where the player sets the affinities and everything else by hand (Ben, 2026-12-28).
  - Added 2026-12-28 (content's request): `create.html?setting=<id>` opens the page on that setting; each setting keeps its own draft. The quick_starts format is unchanged.
  5. It offers only what the chosen setting has: its skills, packages and gear. Ride and Shoot appear only with their modules.
  6. The result: a character file to save, a short code to paste to the GM, and a sheet to print.
  7. GM tool: "Add a character from a file or code", next to the party. It checks the character again and shows any problem. The GM can accept it anyway.
- Not in this request: accounts, characters stored online, advancement after play, portraits, making NPCs or creatures.
- Why: today the GM enters every character. Adventures such as Lamed Cattle ask players to bring their own, and new players need help doing that by the rules.
- Rules: none new. The page reads the numbers from the rules data. If a creation rule is only in the markdown, it goes into the YAML first.
- Decided by Ben: players see their own TL, and the four quick starts above.
- Touches: a new template in `engine/`, a build script, `engine/gm.template.html`, `core/schemas/actors/character.schema.json` if the file needs it, `scripts/build-index.js`, tests, `docs/tools.md`, `docs/build.md`, the next GM tool version.
- Decision: 2026-12-28, Accepted (Ben), with the affinities step, no limit for one skill and free choice of gear. Built 2026-12-28 by the rules side: src/create.html, engine 0.16.0, GM tool v0.42. For the West: its own `characters/quick_starts.yaml` (docs/data.md), and build:create on the branch.

---

## CR-031: Credits and AI use, stated on every setting and adventure

- Date: 2026-12-28
- From: rules
- Status: Accepted
- Asked: one agreed place to say who made a setting or an adventure, and where AI was used. The continuity check (CR-028) asks for it, and today there is nowhere to put it.
  1. A `credits` text in each `setting.yaml` and each `adventure.yaml`: one to three plain sentences on who made the text and the art, and what AI did. For example (Ben settles the wording):

     ```yaml
     credits: Published by RollDamage. Text written with Claude (AI). Art generated with Claude (AI).
     ```

  2. An optional `sources` list in the same files, for a historical setting or adventure: one line for each book, article or site.
  3. On the site: an adventure's page ends with its own credits and sources. The setting's other pages (home, rules, How to Play, bestiary) end with the setting's credits, and its sources are on the rules page.
  4. In the book: the setting's credits go on the copyright page, with the author and copyright lines from `book.yaml`. Its sources go there too.
  5. In the GM tool: the adventure's credits are shown with the adventure.
  6. The check: `credits` is required in both files, so nothing reaches `main` without it. This request also adds it to what is there already: Primitive and The Lost Hunter.
- What is invented does not go in these fields: players read the page, and it could give the story away. It stays in the pull request.
- Not in this request: credits for single creatures, items or drawings; the videos; a license for the game; the adventure Ben writes himself (CR-024), which is outside this repo.
- For Ben to decide: the exact sentence for Primitive and The Lost Hunter, and whether his own name is in it. This repo and the site are public.
- Order: before Lamed Cattle (pull request 1) and The West 1884 merge. The schemas are strict, so a branch can add `credits` only after merging a `main` that has this. From then on the check fails on a branch until it does.
- Why: readers should know how the game was made, and Ben will not hide the use of AI (CR-024). One field, shown by the builds, saves deciding it again for every adventure.
- Rules: none.
- Touches: `core/schemas/settings/setting.schema.json`, `core/schemas/adventures/adventure.schema.json`, `setting.yaml` and The Lost Hunter's `adventure.yaml`, `scripts/build-rules.js`, `scripts/build-index.js`, `scripts/build-bestiary.js`, `scripts/build-book.js`, `engine/gm.template.html`, tests, `docs/data.md`, `docs/build.md`, the pull request template, the next GM tool version.
- Decision: 2026-12-28, Accepted (Ben), with the example's wording for Primitive and The Lost Hunter, without his name. Built 2026-12-28 by the rules side: scripts/credits.js, GM tool v0.41. For the branches: merge `main`, add `credits` (and `sources`), then run build:rules, build:index and build:bestiary.

---

## CR-030: People in an encounter file, not only creatures

- Date: 2026-12-27
- From: content
- Status: Accepted
- Asked: let `opposition` in an encounter (`encounters.yaml` of an adventure, and the shared file) list people as well as creatures. The GM tool can already put hostile NPCs in a fight by hand; this lets an adventure prepare them.
  1. An entry has either `creature` (as today) or `npc`, never both. `npc` is an NPC role id, and `name` is what the table calls them:

     ```yaml
     opposition:
     - npc: warrior
       name: Hired gun
       count: 2
       skills: { shoot: 35, dodge: 25 }
       equipment: [revolver]
     - creature: wolf
       count: 1
     ```

  2. Optional fields, with the meanings they have already: `profession` (required for a Specialist, as in campaigns), `competence` (a competence tier), `skills` (replaces those skills of the role; the others stay) and `equipment` (replaces what the role carries).
  3. TL: a person's TL is the formula the GM tool uses for NPCs. The encounter's `tl` stays the sum over the opposition, and `npm run check` works it out for people too.
  4. The check: the role, profession, tier, skills and items must exist in the setting. An entry with both `creature` and `npc`, or neither, fails.
  5. GM tool: an encounter sent to Combat brings its people along as hostile NPCs, numbered like creatures. A ready-made map's `start` hexes (CR-020) count them in the order listed. Today the tool passes over an entry that is not a creature without a word; it should say so if it cannot place one.
- Keep as it is: encounters with only creatures, which need no edits.
- Not in this request: new NPC roles, friendly NPCs in a fight, NPC behavior.
- Why: in The West 1884 nearly every fight is with people. "Fever on Sand Creek" has two hired guns that cannot be written as data today. Primitive gains too: raiders can be in an adventure's own fights, not only in the world tables.
- Rules: none. NPCs already use the same rules as characters.
- Order: can be built before CR-026. The example above needs CR-026 for Shoot and the revolver; Primitive's raiders with clubs can test it sooner.
- Touches: `core/schemas/encounters/encounter.schema.json`, `scripts/check-data.js`, `engine/gm.template.html`, `scripts/build-rules.js` if a page's cover art comes from a fight with no creature, tests, `docs/data.md`, `docs/tools.md`, the next GM tool version.
- Decision: 2026-12-27, Accepted (Ben). Status recorded by content at Ben's word; built 2026-12-27 by the rules side (engine 0.14.0, GM tool v0.39), after CR-026, so the example above works as written. A Specialist needs a profession that the setting gives gear for (equipmentByProfession).

---

## CR-029: Move the dev folder out of OneDrive

- Date: 2026-12-27
- From: content
- Status: Accepted
- Asked: move the rules side's working folder from `C:\Users\benst\OneDrive\Documents\dev\rpg-s` to `C:\_dev\rpg-s`, as Ben did for the creative clone (`C:\_creative\rpg-s.primative`). Do it between tasks, before CR-025 starts.
  1. Commit and push everything first. `git status` must be clean and level with `origin/main`, with no stashes and no branches that exist only here.
  2. Make a fresh clone at `C:\_dev\rpg-s`, not a copy of the old folder. Then `npm ci`, `npm run check` ("All OK"), `npm test` and `npm run test:ui`.
  3. Files that are not in git do not come with a clone. Copy `video/*/build/` (about 850 MB) if the finished videos and narration should not be rebuilt. `book/build/` can be copied or rebuilt.
  4. The secrets script stays where it is, in the OneDrive `dev` folder. CLAUDE.md says it is "in the folder above the repo", which stops being true, so that line should name the folder. Check that it still loads with a read-only call, and never print a value.
  5. Point everything that opens the old path at the new one: the Claude app's folder for the dev session, editor workspaces, and shortcuts.
  6. Rename the old folder to `rpg-s-old`, so nothing keeps using it by mistake. Ben deletes it after a week without trouble.
- What changes for backup: OneDrive no longer keeps a copy, so GitHub is the only backup. Push at the end of every working session. Keep finished videos and book files that matter in OneDrive, as copies.
- Why: OneDrive can lock or duplicate git's own files while it syncs. CR-025 moves most of the files in the repo at once, which is when that is most likely to go wrong.
- Rules: none.
- Touches: Ben's computer, one line in CLAUDE.md. Nothing in the repo uses the old path.
- Decision: 2026-12-27, Accepted (Ben asked for it). The path `C:\_dev\rpg-s` is a suggestion. Status recorded by content at Ben's word; the rules side does it with Ben.

---

## CR-028: Settings and adventures in progress live on branches

- Date: 2026-12-27
- From: content
- Status: Accepted
- Asked: `main` holds only finished work. A setting or an adventure in progress gets its own branch, and merging it is the continuity check. This is Ben's idea (2026-12-27); the details below are for him to accept.
  1. Branch names: `setting/<setting id>` and `adventure/<setting id>-<adventure id>`, for example `setting/the_west_1884`. An adventure for a setting that is itself still on a branch starts from that setting's branch and merges into it first.
  2. What stays on `main`: rules, rule modules, engine, tools, the site, and `proposals.md`. A setting branch adds or changes only its own `settings/<id>/` folder (and its lines in `content-log.md`). If it needs a rule, that is a CR and goes to `main` first. This keeps merges free of conflicts.
  3. Keep up: merge `main` into the branch at least weekly while someone works on it, and always before review, so the rules never drift far from the setting.
  4. The creative side (content and art) works in its own clone of the same GitHub repository, not in the rules side's `rpg-s` folder (Ben, 2026-12-27). It switches branches there freely. The two sides meet only on GitHub: pull before starting, push when done. A local clone goes outside OneDrive, which can lock or duplicate git's own files while it syncs. The `rpg-s` folder stays on `main` for the rules side.
  5. Merging goes through a pull request. It already runs `npm run check` and `npm test`, and Azure puts up a preview site for it.
  6. The continuity check. Every line is ticked in the pull request before Ben merges:
     - The checks and tests pass, and the published settings come out unchanged.
     - Names, places, dates and distances agree with the setting's world file and its earlier adventures.
     - Nothing contradicts the outcome of a published campaign or adventure.
     - It uses only the core, the setting's modules, and its own or borrowed items.
     - Threat Levels are measured in the simulator, not only estimated.
     - It has been played at least once, and what went wrong is fixed.
     - For a historical setting: sources are listed, invented parts are marked, and the people it portrays have been treated with care.
     - Art and text are credited, with AI use stated.
     - Ben has read it from start to finish.
- Changes CR-025: part 6 no longer needs `draft` settings on `main`, since work in progress is not there. Everything on `main` must pass the check. Drop the `status` line from `setting.yaml`.
- Order: the first branch, `setting/the_west_1884`, starts after CR-025 has moved Primitive into the new layout. Before that, its files would have no place to go.
- Why: a half-finished setting can't break the live site, and the merge gives one clear moment to ask whether a new story fits what is already told.
- Rules: none.
- Touches: how we work, `docs/build.md`, CLAUDE.md (Two editors), a pull request template with the list in part 6.
- Decision: 2026-12-27, Accepted (Ben), with a separate clone for the creative side (part 4). Status recorded by content at Ben's word; built 2026-12-28 by the rules side: `.github/pull_request_template.md` (the list in part 6), docs/build.md ("Work in progress: branches") and CLAUDE.md (Two editors). Added while building: pull requests into a `setting/` branch are checked too, without a preview site; the GM tool is not built on a branch, the rules side builds it after the merge; an adventure's branch may also change the campaign file that lists it. `setting.yaml` never got a `status` line, so there was none to drop.

---

## CR-027: Rule module: mounts (riding)

- Date: 2026-12-27
- From: content
- Status: Accepted
- Asked: a small rule module for riding (needs CR-025). The West 1884 lists it; the Italian Wars and others can later. Primitive does not: its horses stay pack animals that are led, as in CR-001. Ben asked for riding on 2026-12-27; the details below are for him to accept.
  1. A new physical skill, Ride. Starting skill points stay the same.
  2. No roll for ordinary riding: a trained, saddled horse at a walk, trot or canter on open ground.
  3. Roll Ride when it matters: jumping a fence or gully, galloping at night or over bad ground, turning a stampede, staying on when the horse is hurt or panics. Difficulty comes from the ground, as in the core. Riding without a saddle or on a half-broken horse is one step harder. Only the most severe difficulty applies, as always.
  4. Movement: a mounted character moves with the horse's Movement (6 for a horse: 6 hexes on normal ground, 4 on difficult, 2 on extreme) and still has an Action. Mounting or dismounting uses the Movement of that turn.
  5. Attacks from the saddle use the normal attack skill. If the horse moved this turn, a ranged attack is Difficult.
  6. An attacker chooses the horse or the rider. The rider uses their own Dodge, and the horse uses its own numbers. When the horse is hurt, the rider makes a Ride roll to stay on. When the horse goes down, the rider always comes off, and the roll is only to land well.
  7. Falling off: the rider lands beside the horse. A failed roll also does damage by its Failure Tier: Minor 0, Failure 2, Major 4, Critical 6. Armor does not help.
  8. Carrying: a saddled horse carries its rider and 10 Slots in saddlebags. The rider's own load still counts against the rider. Without a rider it carries 20 Slots.
- Not in this request: horse training, breeds, feed, chases, wagons (a later request if a setting needs them), mounted charges and lances (the Italian Wars will want them).
- Why: the West does not work on foot, and the core has no riding skill.
- Rules: yes. New skill and the rules above. Core rules unchanged. The numbers for falling and carrying are first guesses to test at the table.
- Touches: the new module (rules text and data), skills, engine (movement when mounted), GM tool and map (a rider and horse sharing a token), players' page (Ride on the sheet), tests. The Horse has data already (`horse.yaml`: Movement 6, Health 35); each setting writes its own notes for it.
- Decision: 2026-12-27, Accepted (Ben); the falling and carrying numbers may change after testing. Status recorded by content at Ben's word; built 2026-12-27 by the rules side: modules/mounts, engine 0.15.0, GM tool v0.40. For the West: add `mounts` to its modules and its own horse.yaml with `rideable: true` (docs/data.md). Settled while building: no saddle and half-broken together are still one step; an Incapacitated rider slides off without a roll or more damage; a horse ridden without a saddle carries no bags. Chance to fall when the horse is hurt on open ground, and the average damage of the roll:

  | Ride | Saddled | Without a saddle |
  | --- | --- | --- |
  | 10 | 90%, 3.7 | 100%, 4.8 |
  | 20 | 80%, 3.1 | 100%, 4.3 |
  | 30 | 70%, 2.5 | 90%, 3.7 |
  | 45 | 55%, 1.6 | 75%, 2.8 |
  | 55 | 45%, 1.0 | 65%, 2.2 |

  Open for Ben, after a table test: a rider with Ride 30 falls off at 7 hits of 10 on the horse.

---

## CR-026: Rule module: firearms

- Date: 2026-12-27
- From: content
- Status: Accepted
- Asked: the first new rule module (needs CR-025). It adds guns for any setting that lists `firearms`: The West 1884 first, later the Italian Wars and a space setting. A setting without the module never shows it. The module holds the rules; the guns themselves belong to each setting.
  1. A new physical skill, Shoot, used for all firearms. Bows, slings and thrown weapons stay on Throw. Weapons get a third action, `shoot`. Starting skill points stay the same.
  2. Everything else is the core attack: roll under the skill, the target's Dodge gives Resistance, damage is weapon damage plus the tier bonus minus armor, and the range bands are the core ones. TL uses Shoot in place of Strike when that is the skill used.
  3. Ammunition stays untracked, as in the core. Two weapon tags make reloading matter without counting bullets:
     - Repeating (revolver, lever-action rifle): a failed attack with a margin of 50 or more also means the gun is empty. Reloading takes an Action.
     - Single-shot (musket, derringer): empty after every shot. Reloading takes an Action. A slow gun, such as a matchlock, takes a full-round action.
  4. Cover uses the core Difficulty Modifiers: partly behind something solid is Difficult, mostly hidden is Extreme. No new numbers.
  5. Starting numbers for the West, to be tested before they are final (a bow is damage 5, range 10; a club is damage 6):

     | Gun | Damage | Range | Slots | Tag |
     | --- | --- | --- | --- | --- |
     | Revolver | 10 | 8 | 1 | Repeating |
     | Lever-action rifle | 10 | 20 | 2 | Repeating |
     | Shotgun | 12 | 4 | 2 | Repeating (two barrels, treated the same) |
     | Derringer | 8 | 3 | 1 | Single-shot |

- Not in this request: automatic fire, explosives, quick-draw duels, gun damage and upkeep.
- Why: The West 1884 needs guns, and Throw is the wrong word for a revolver. The rest reuses the core, so a player who knows one setting already knows this one.
- Rules: yes. New skill, new weapon action, two weapon tags. Core rules unchanged.
- Tried so far: a rough duel outside the engine (two equal people, 20 Health, no armor, standing in the open, 40,000 fights each; not the simulator). Average rounds until one is down:

  | Skill / Dodge | Club (6) | Revolver at damage 7 | Revolver at damage 10 |
  | --- | --- | --- | --- |
  | 20 / 20 | 12.8 | 13.8 | 8.4 |
  | 45 / 30 | 7.8 | 6.7 | 4.2 |
  | 60 / 40 | 5.0 | 4.7 | 3.0 |

  At damage 7 a gun is hardly better than a club, so the table above starts at 10: two solid hits put an average person down. With the margin of 50, a revolver runs empty on 31% of shots at skill 20, 6% at 45 and never at 60, so practice shows.
- Still to test: the same in the simulator, win chances against the TL estimate, and fights against creatures.
- Touches: the new module (rules text and data), weapon schema, skills, engine (attack skill by action, the empty state), simulator, GM tool and players' page (Shoot on the sheet, "Reload"), tests.
- Decision: 2026-12-27, Accepted (Ben): the Shoot skill, and two solid hits putting an average person down as the starting point; the gun numbers may still change after testing. Status recorded by content at Ben's word; the rules side does the work, after CR-025. Built 2026-12-27 by the rules side: modules/firearms, engine 0.13.0, GM tool v0.38, simulator v0.61. For the West: add `firearms` to its modules and its guns to weapons.yaml (fields in docs/data.md). Tested in the simulator, no armor, formula TL / measured TL:

  | Shoot / Dodge | Club (6) | Revolver (10) | Shotgun (12) | Derringer (8) |
  | --- | --- | --- | --- | --- |
  | 20 / 20 | 9 / 9 | 13 / 10 | 15 / 13 | 8 / 7 |
  | 35 / 25 | 18 / 20 | 26 / 25 | 29 / 28 | 16 / 16 |
  | 45 / 30 | 22 / 24 | 31 / 32 | 34 / 34 | 19 / 19 |
  | 60 / 40 | 26 / 28 | 37 / 39 | 41 / 40 | 23 / 23 |

  The derringer's formula has half the Offense (new, in the module: a single-shot gun fires every second turn). Against creatures (two people at 35 / 25), clubs to revolvers: Boar 59% to 81%, Bear 49% to 81%, Cave Bear 0% to 14%, Mammoth 0% to 6%. Two people with guns against a big creature do worse than the TL guide says (Cave Bear: guide 41%). Open for Ben: against people without armor a shotgun (12) is no better than a revolver (10), both need two hits, and it is bigger and shorter; with armor 1 it wins 68% of duels.

---

## CR-025: Settings and rule modules: one repo, many settings

- Date: 2026-12-27
- From: content
- Status: Accepted
- Asked: keep one repo, and separate what belongs to the game from what belongs to a setting. Ben agreed the direction on 2026-12-27.
  1. Three layers:
     - Core: always on. Resolution, combat, health, movement, encumbrance, skills, traits, behaviors, TL, NPC roles, schemas.
     - Modules: optional rules, each named for what it is and never for the setting that needed it first. To begin with, `wilderness` (travel, weather, hazards, harvesting) and `crafting` (the procedure and results). `firearms` follows in CR-026. A module adds to the core and never changes it. It may need another module; keep that rare.
     - Settings: the world, creatures, equipment, recipes, people, art, maps, adventures, campaigns and book settings. Text, data and art only, never code.
  2. Folders (names are the rules side's choice):

     ```
     core/                  rules, data, schemas
     modules/<module>/      module.yaml, rules text, data
     settings/primitive/    setting.yaml, rules text, data, art, maps, adventures, book.yaml
     engine/ scripts/ api/ tests/ src/ video/   shared, as now
     ```

     `setting.yaml` names the setting, its status (`draft` or `published`) and its modules, for example `modules: [wilderness, crafting]`.
  3. Equipment, item by item:
     - Common gear lives in the core and every setting has it: unarmed, improvised weapon, rock, rope, torch bundle, bedroll, tent, carry sack.
     - Tool kits keep one rule everywhere (slots and effect) in the core, or in the module they serve. Each setting may give its own name and contents: a Medical Kit holds herbs and splints in Primitive, and carbolic and bandages in the West.
     - Everything else belongs to a setting: flint knife, copper axe, hide armor, raw materials, prices or trade goods, and the starting packages.
     - An item that needs a module says so (`module: firearms`). A setting without that module cannot use the item, and the check fails if it tries.
     - A setting may borrow a single item or creature from another by name (`primitive/spear`, `primitive/wolf`). It gets that one thing and nothing else.
  4. The tools follow the campaign's setting: the GM tool, the players' page and the simulator offer only the core, that setting's modules and its own or borrowed things. Skills added by a module show on the sheet only when the module is on. Saves without a setting are Primitive, and must keep loading.
  5. The site and the book are built per setting: the core, its modules, then its own chapters. A Primitive reader never sees a gun rule.
  6. The check: the core names no module or setting; a module names no setting; a setting uses only what it can see. Each setting is checked by itself. A failure in a `draft` setting is reported but does not stop the site, and drafts are not published.
- Order of work:
  1. Move Primitive into the new layout and change nothing else. Proof: the site pages, the tools and the book text come out the same as before, and all tests pass.
  2. Split the core text and the equipment (part 3). The core rules' weapon and armor tables become examples, and Primitive's tables move to its own chapter.
  3. Setting filter in the tools, site and book.
- Keep as they are: ids of creatures, items and skills (saves use them), the storage key `primitive-rpg-gm-v1`, the site address, `art/logos/` (shared), `proposals.md` and `content-log.md` (one of each for everything).
- Not in the repo: settings and adventures by other people, and Ben's adventure in CR-024. The same folder layout should later work as a file the GM tool can load, as its own request.
- Why: Primitive's creatures, gear and recipes sit beside the core numbers today. The next setting, The West 1884, would have to go in the middle of them. The move is cheapest while there is one setting.
- Rules: no change to how anything plays.
- Touches: `app/`, `rules/`, `art/`, `maps/`, `book/`, `scripts/`, `engine/load-rules.js`, the tool templates, `tests/`, `docs/`, CLAUDE.md.
- Decision: 2026-12-27, Accepted (Ben). Status recorded by content at Ben's word; not built yet, the rules side does the work, in the order given. Part 1 (the move into core/, modules/ and settings/primitive/) built 2026-12-27 by the rules side; part 2 (core text and equipment split, module tags on items, borrowing) built 2026-12-27; part 3 (the tools, site, book and check follow the setting; GM tool v0.37, simulator v0.60) built 2026-12-27. All parts are done. The `status` line in setting.yaml is left out (CR-028).

---

## CR-024: A short adventure written by Ben, for DriveThruRPG

- Date: 2026-12-27
- From: content
- Status: Accepted
- Who: Ben, personally. No Claude session (content, art or rules) writes, edits, rewrites or suggests any of its text or story.
- Asked: one short adventure for Primitive, conceived and written by Ben from start to finish, to list on DriveThruRPG.
  1. Before starting: Ben reads the store's Product Standards Guidelines (https://help.drivethrupartners.com/hc/en-us/articles/12780748778135-Product-Standards-Guidelines). If he wants Claude to check the rules in it, he asks their support first whether that is allowed. Until they say yes, no checking.
  2. Writing: Ben's own idea and words, in a document outside this repo, so no session changes it by accident. Keep the dated drafts, as proof of who wrote it.
  3. No text copied from this repo: the rules, bestiary and other adventures were written with Claude's help. Name creatures, skills and rules, give the numbers needed to play, and send readers to the free rules on the site. Ben asks the store's support whether that link and those numbers are fine.
  4. Title in the agreed form: "<Title>, an RPG-Simple adventure for Primitive".
  5. Art: optional. If it uses art or a logo from this repo, tag the product "Contains AI-Generated Content". The store allows tagged AI art inside an adventure.
  6. The store description is Ben's own words too.
  7. Listing: free or pay what you want, with a link to the site.
- Later, as its own request: a version for the GM tool. That is a separate file made after the text is final, and is not part of what the store gets.
- Why: DriveThruRPG refuses any product that includes AI-generated text, and Ben will not hide the use of AI. An adventure he writes himself is an honest way to reach its shoppers.
- Rules: none.
- Touches: nothing in this repo.
- Decision: 2026-12-27, Accepted (Ben). Ben does this himself; there is nothing for the rules side to build.

---

## CR-023: New RollDamage logo: the ten-sided die with an ibex

- Date: 2026-12-27
- From: art
- Status: Accepted
- Asked: replace the rolldamage logo (the red die on a burst) with the new set. Ben saw the set on 2026-12-26 and likes it.
  1. The logo: a true ten-sided die with an ibex on the copper front face, forest green and deep blue side faces, and "RollDamage" beside it. No tagline, no "LLC". It keeps the file names `rolldamage.svg` and `rolldamage-light.svg`, so every page that uses them still finds them.
  2. New files in `art/logos/`: `rolldamage-icon.svg` and `rolldamage-icon-light.svg` (the die alone), `rolldamage-icon-small.svg` (a bigger ibex on a plain copper die, for 32 pixels and under), and one-color versions of the logo and the icon, each in dark and light ink.
  3. The drawings are path data in a new file, `scripts/art/rolldamage.js`, and `make-logos.js` writes the SVGs from it. The words are outlines, so they look the same on every computer and at a print shop. The letters come from Vollkorn Black (SIL Open Font License).
  4. The name is written "RollDamage" in the logo and its title, as in CR-022.
  5. Site (rules side): use `rolldamage-icon-small.svg` as the browser tab icon. The pages have none today.
- Keep as it is: the RPG-Simple logo.
- Why: the old logo has no small version. The new set works from a browser tab to a book cover, in one color and on dark backgrounds, and the ibex belongs to the Copper Age Alps.
- Rules: none.
- Touches: art side: `scripts/art/rolldamage.js` (new), `scripts/art/make-logos.js`, `art/logos/`, `art/README.md`. Rules side: `tests/rules-page.test.js` (it lists the exact logo files and looks for the label "rolldamage"), the label in `scripts/cover.js`, a rebuild of the pages and book with the logo built in (`npm run build:rules`, `build:bestiary`, `build:book`), and the tab icon in the page templates. The two sides need to land together, or the tests and check fail in between.
- Decision: 2026-12-27, Accepted (Ben). Status recorded by content at Ben's word; Built 2026-12-27 by art, both halves (Ben approved, this once): the logos, the label in `scripts/cover.js`, the logo test, and the four pages rebuilt. Left for the rules side: rebuild the book (`npm run build:book`) and add the browser tab icon (part 5). Update 2026-12-27 (rules side): both done. Every generated site page has the small die as its tab icon (scripts/favicon.js; the tools get it in CR-022 part 2), and the book is rebuilt with the new logo.

---

## CR-022: Names: RPG-Simple is the game, Primitive is its first setting, RollDamage is the publisher

- Date: 2026-12-26
- From: content
- Status: Accepted
- Asked: use one set of names wherever people see them. Ben agreed the names on 2026-12-26:

  | What | Name |
  | --- | --- |
  | Publisher and brand | RollDamage |
  | Rules, engine and tools | RPG-Simple |
  | The first setting (the Copper Age Alps) | Primitive |
  | Ben's own adventures | "The Lost Hunter, an RPG-Simple adventure for Primitive" |
  | Other people's adventures | their own title, with "Compatible with RPG-Simple" |

  1. Rules text. Where "Primitive RPG" means the system, it becomes "RPG-Simple": core.md (the title and the Introduction), adventuring, crafting, encounters and the training adventure. The core rules keep a line saying that the examples use the Primitive setting.
  2. Tools. The titles and headings of the GM tool, the simulator and the players' page say "RPG-Simple". The GM tool shows the setting of the running campaign.
  3. Site. The home page heading is "RPG-Simple", with Primitive named as the setting. The rules, How to Play, adventure and bestiary pages follow. The bestiary is "Primitive: Bestiary", because its creatures belong to the setting.
  4. Book. Title "RPG-Simple", subtitle "Rules, Bestiary and The Lost Hunter for the Primitive setting", and matching output file names.
  5. In code: `PrimitiveEngine` gets a neutral name. The rules side may do this later, since nobody sees it.
- Keep as they are: the browser storage key `primitive-rpg-gm-v1` (changing it would hide every saved game), older save files (they must keep loading), the archived tools, the rules file names, the repo name and the site address.
- Later, each as its own request: the videos (the name is spoken in the narration, so they need a rebuild), the "Compatible with RPG-Simple" badge (art), the copyright and license lines (they wait for the LLC and the license text), and splitting the core rules from the setting.
- Why: more settings will come (The West 1884, the Italian Wars and others), and they need one system name that isn't tied to the Stone and Copper Age. The logos already say RPG-Simple and rolldamage, while the text still says Primitive RPG.
- Rules: none. Only names change.
- Touches: `rules/` (five files), `engine/gm.template.html`, `engine/sim.template.html`, `engine/players.template.html`, `engine/engine.js`, `scripts/build-index.js`, `scripts/build-rules.js`, `scripts/build-bestiary.js`, `scripts/build-book.js`, `scripts/art/build-svg.js` (the description line in each creature SVG, then `npm run build:art`), `book/book.yaml`, `tests/`, `docs/`, CLAUDE.md, the next GM tool and simulator versions.
- Decision: 2026-12-26, Accepted (Ben). Status recorded by content at Ben's word; not built yet, the rules side does the work. Update 2026-12-27 (rules side): parts 1, 3 and 4 done, with CR-023 part 5 and the book rebuild: the five rules files (the core rules say the examples use Primitive), the home, rules, How to Play, adventure and bestiary pages ("Primitive: Bestiary"), the book (title RPG-Simple, the subtitle as asked, files rpg-simple-v0.4-*), and the creature SVG description line. Update 2026-12-27 (rules side): parts 2 and 5 done in GM tool v0.36 and simulator v0.59: titles and headings say RPG-Simple, the players' page too, and all three have the tab icon. The GM tool shows the running campaign's setting by its heading, from a new optional world field `setting` (`Primitive` in alpine.yaml). Save files without a campaign and the simulator's CSV use rpg-simple in their names; the storage key and the kept-file store keep their old names. The engine's global is now `RpgSimpleEngine` (engine 0.12.0). CR-022 is complete, apart from the later requests it lists (videos, badge, copyright lines, splitting the core rules from the setting).

---

## CR-021: Keep the campaign in a file on the GM's computer (option), and safer loading

- Date: 2026-12-26
- From: content
- Status: Accepted
- Asked: an option for the GM tool to save the campaign state to a local file and import it again. The basics exist: "Save to file" downloads the whole game as JSON and "Load file" replaces the game with one. This request builds on those two buttons. The browser save stays the default, and nothing changes for a GM who does not turn the option on.
  1. Option "Keep a file on this computer". The GM picks a file once, and the tool then writes the game to it as it changes (a short delay after the last change is fine), as well as to the browser. The bar shows the file name and when it was last written, with "Stop" to turn it off. After a reload the browser may ask the GM to allow the file again: show "Reconnect <file>" rather than stopping without a word. In a browser that cannot write to a chosen file, hide the option and keep "Save to file".
  2. Safer import. Before "Load file" replaces a game in progress, show what is in the file (campaign, day, party names, when it was saved) and what it will replace, with "Load", "Save the current game first" and "Cancel". Today it replaces the game at once, with no undo. A file that is not a save, or is damaged, changes nothing and says why. If the option in part 1 is on, a loaded game must not overwrite the old game's file: stop writing and ask for a file.
  3. Say when saving fails. `save()` ignores errors today, so a full or blocked browser store loses changes without a word. Show a warning that stays until a save works, with "Save to file" beside it.
  4. In the file: a save format number, the GM tool version, the date saved, and the campaign's id and title. Suggested file name: `<campaign id>-day<N>.json`. Files without these fields must keep loading.
  5. The online link. The save holds the GM's secret for the online map (`S.share`), so anyone given the file can act as the GM of that room. Say so by the button, and offer "Leave out the online links" for a copy meant for someone else.
- Why: Ben wants GMs to be able to hold their own campaign on their own computer. It protects against cleared browser data, moves a game between computers, and adds no server storage or hosting cost.
- Rules: none.
- Touches: `engine/gm.template.html` (`save`, `exportState`, `importState`, the top bar), `tests/gm-tool.test.js`, a UI scenario in `tests/ui/`, `docs/tools.md`, the next GM tool version.
- Not asked: saving to a server or an account, and several campaigns side by side in one browser (with this, each campaign can have its own file).
- Decision: 2026-12-26, Accepted (Ben), all five parts. Status recorded by content at Ben's word; not built yet, the rules side does the work. Update 2026-12-26 (rules side): Ben chose the plan: two GM tool versions, parts 2 to 5 first. Parts 2 to 5 done in GM tool v0.34: the `_save` block (format 1, tool version, date, campaign id and title) and the file name `<campaign id>-day<N>.json`; Load file checks the file and, over a game in progress, shows file and game side by side with Load, Save the current game first, and Cancel (a fresh game loads at once); a failed browser save shows a warning until one works; with online links, Save to file offers the whole game or a copy without online links. Update 2026-12-27 (rules side): part 1 done in GM tool v0.35: Keep a file on this computer (Edge and Chrome; hidden elsewhere), written 2 seconds after the last change, the bar shows the file, when it was written, and Stop; after a reload it carries on or shows Reconnect <file>; each game has an id, and Load file and Reset stop the writing and offer a file for the new game. CR-021 is complete.

---

## CR-020: Adventure folders, endings that change threads, ready-made battle maps, a shared "How to Play"

- Date: 2026-12-26
- From: content
- Status: Accepted
- Asked: four format changes, found by drafting a second adventure, "Lamed Cattle at the Ford" (id `lamed_cattle`). It plays out The Crossing's `ford_wolves` thread. They can land one at a time; part 1 first.
  1. Adventure folders. An adventure is a folder named by its id: `app/data/adventures/<id>/adventure.yaml` (today's schema), with optional `encounters.yaml` (its own fights, today's encounter schema, a list under `encounters:`), `handout.md` (part 4) and `maps/<map id>.yaml` (part 3). `npm run check` and the GM tool build read the folders; the folder name must equal the adventure id; encounter ids stay unique across all files. Today both skip a folder without an error, so please also fail on a folder with no `adventure.yaml`. The Lost Hunter moves to `lost_hunter/adventure.yaml`, and its wolf fight moves out of `sample_encounters.yaml` into its folder. Drawings made for one adventure go in `art/adventures/<id>/` (each still its own art CR); creature art stays shared.
  2. Endings that change threads. An optional `effects` field on the adventure, keyed like `conclusion`:

     ```yaml
     effects:
       success: [{ thread: ford_wolves, status: resolved }]
       partial: [{ thread: ford_wolves, status: engaged }]
       failure: [{ thread: ford_wolves, status: engaged, clock: 1 }, { thread: penance, clock: 1 }]
     ```

     `clock` is steps to add (never past the clock's max). Every key must also be in `conclusion`, and every thread must exist in each campaign whose thread runs the adventure. The GM tool shows the effects next to each End button and applies them when the GM presses it, logging each one. Today every ending sets the thread to resolved, even a failure; an ending with no `effects` keeps doing that, so The Lost Hunter does not change.
  3. Ready-made battle maps. A map file for the Combat tab's encounter map, and a "Load map" button on a scene that names one (new optional scene field `map: ford`). Suggested format, with hexes named as on the tool's map and terrain names the tool already uses; hexes not listed are normal:

     ```yaml
     id: ford
     title: Stone Ford at night
     cols: 12
     rows: 10
     terrain:
       difficult: [A1, B1, C1]
       shallow: [I5, J5, K5]
       deep: [J1, K1]
     features:
     - { at: [E3], text: Upper fire }
     start:
       party: [E5, F5, E6, F6]
       lamed_cattle_night: [B3, B7]
     ```

     `start` gives places for the party and, by encounter id, for the enemies. `features` are labels only (a fire, cattle), with no rules effect; leave them out of the first version if they cost much. The check: hexes are inside the map, no hex has two terrains, no two starts share a hex.
  4. One shared "How to Play". Move the rules part of The Lost Hunter's handout ("How to Play" and "Fights, Injury and Healing", with the weapon and kit notes) to one shared page that every adventure uses. An adventure's `handout.md` then holds only its own situation, goal, people and characters. The site page and printout of an adventure show its handout and the shared page together, so The Lost Hunter's players still get everything in one place. Where the shared text lives is the rules side's choice.
- Why: Ben wants to add adventures, and ignored or half-solved side quests should come back into the story. A campaign thread can already run an adventure, but a second one would put its fights in the sample file, repeat the rules in its handout, and have its thread closed even when the party fails.
- Rules: none new. Part 4 moves rules text without changing it.
- Touches: `app/schemas/adventures/` (`effects`, `map`, a map schema), `app/data/adventures/`, `app/data/encounters/sample_encounters.yaml`, `scripts/check-data.js`, `scripts/world-check.js`, `scripts/build-gm.js`, `scripts/build-rules.js`, `engine/gm.template.html`, `rules/rpg v0.4 training adventure.md`, `book/book.yaml` (its Lost Hunter chapter), tests, docs, the next GM tool version.
- Not asked: the adventure itself. Its draft is outside the repo. Ben approved the story on 2026-12-26; content adds it once part 1 is in. The draft's adventure and encounter files pass today's schemas and the campaign cross-check.
- Decision: 2026-12-26, Accepted (Ben), all four parts. Status recorded by content at Ben's word; not built yet, the rules side does the work. Update 2026-12-26 (rules side): parts 1 and 2 done in GM tool v0.32. Adventures are folders (scripts/adventures.js, used by npm run check, the GM tool build and the tests); The Lost Hunter is in `lost_hunter/` with its wolf fight in `lost_hunter/encounters.yaml`; the check fails on a top-level file, a folder without adventure.yaml, a wrong id, any other file in a folder, and an encounter id used twice. `effects` is in the adventure schema as asked, checked against `conclusion` and against the threads of every campaign that runs the adventure. The GM tool shows each ending's effects by its End button, applies and logs them, skips (and logs) a thread the loaded campaign lacks, and Clear the ending leaves statuses and clocks as they are. Content can add lamed_cattle now. Update 2026-12-26 (rules side): part 3 done in GM tool v0.33. Map files as asked (`maps/<id>.yaml`, app/schemas/adventures/map.schema.json; columns A to Z, up to 30 rows; the five terrain names), with `features` included: labels on the GM's map, the players' map (revealed hexes only), the map key and replays. Scene field `map`. npm run check also refuses a start on impassable ground and a start key that is not party or an encounter id. Load map works outside a fight: size, terrain, features, and the party on its start hexes in party order; the enemies of the encounter sent to Combat go to their start hexes when the fight starts. Next: part 4 (Ben chose, 2026-12-26: a full weapon and kit table on the shared page; a site page for each adventure with a handout; How to Play also on its own page, linked from the home page). Update 2026-12-26 (rules side): part 4 done. `rules/rpg v0.4 how to play.md` is the shared page: the handout's How to Play and Fights, Injury and Healing text unchanged, plus a table of every weapon and every kit from the equipment data (a test keeps them in step). It is its own page, src/how-to-play.html, linked from the home page. The Lost Hunter's situation and characters moved to `app/data/adventures/lost_hunter/handout.md` (a test checks its characters against adventure.yaml), and the training adventure file now starts at the GM Quick Reference; src/lost-hunter.html is the handout, How to Play, then the adventure. Any other adventure with a handout.md gets src/adventure-<id>.html (handout, then How to Play; cover art from its fights) and a home page card from npm run build:rules and build:index, with no code change. The book opens with How to Play, and its Lost Hunter chapter is the handout plus the adventure. CR-020 is complete.

---

## CR-019: RPG-Simple logo: subtitle order, and "Simple" upright

- Date: 2026-12-26
- From: art
- Status: Accepted
- Asked: in `scripts/art/make-logos.js`, the RPG-Simple logo: the subtitle "ONE ROLL · SKILLS · NOTHING ELSE" becomes "SKILLS · ONE ROLL · NOTHING ELSE", and the word "Simple" is set upright instead of italic. Both inks (`rpg-simple.svg` and `rpg-simple-light.svg`). Then `npm run build:art`.
- Why: Ben asked for the wording; italic lettering does not convey "simple".
- Rules: none.
- Touches: `scripts/art/make-logos.js`, `art/logos/rpg-simple.svg`, `art/logos/rpg-simple-light.svg`. The site pages with the cover (`src/rules.html`, `src/lost-hunter.html`, `src/bestiary.html`) have the logo built in and need `npm run build:rules` and `npm run build:bestiary`.
- Decision: Accepted 2026-12-26 (Ben asked for it directly).

---

## CR-018: Tutorial video: ask to move from your own link

- Date: 2026-12-22
- From: content
- Status: Accepted
- Asked: in `video/tutorial/scenes.js`, scene "Fights: turns and moving", change the two texts that tell players to click the shared map:
  1. Last narration line (picture 07-06): "If the GM shares the online map, click a hex on your turn to ask to move there." becomes "If the GM shares an online map, open your own link. On your turn, tap a green hex to ask to move there."
  2. Caption on the picture: "Online map: click a hex on your turn" becomes "Your own link: tap a green hex on your turn".
  Then rerun `node video/tutorial/build.js --toonbee` and rebuild the full video and part 5 ("Noticing, turns and moving"), which use the same line.
- Why: since GM tool v0.30 (CR-017) the shared map link is view only; move requests come only from a player's own link. The training adventure and the printable handout already say so.
- Rules: none.
- Touches: `video/tutorial/scenes.js` and the files built from it.
- Decision: Accepted 2026-12-22 (Ben). Both texts changed; toonbee set and videos rebuilt.

---

## CR-017: Player page: character and kit, own map, and content from the GM

- Date: 2026-12-22
- From: content
- Status: Accepted
- Asked: a page for each player, on phone and computer, with three tabs. Ben approved the design (22 Dec 2026). Clickable mockup: https://claude.ai/artifact/F7ne8vscwZXgt1zLRFPCVc (private to Ben; everything needed is written below). Suggested order: parts 1 to 3 first, then part 4.
  1. A link for each player. Today everyone opens the same `/players.html?room=<code>` and gets the same data, so the page cannot know whose character it shows or keep anything private. The GM tool gives each party member their own link, with Copy and New link. A player's link receives only that character's sheet, the players' map and what the GM sent to the party or to that player, and can change only that character. The shared map link keeps working.
     On every tab the page shows the character's name, current Health and health state, Movement (after health and load), Armor and Slots used.
  2. Character tab.
     - Kit: each item with its slots and what it does; a slot bar with the load state (Unburdened, Loaded, Encumbered, Overloaded) and its effect.
     - Give (to a party member), Drop and Pick up (search the equipment and resources lists), with Undo. These apply straight away, without the GM's OK, and each is logged in the GM tool ("Nara gives the Rope to Karr"). The GM can still change any kit. Slots, Movement and Armor follow at once from the engine.
     - Skills: all 14 in their three groups, with the value and Practice toward the next point (Practice / next level). Read only: Health, skills and Practice change only in the GM tool.
     - My notes: free text, saved with the character.
  3. Map tab: the players' map as it is (revealed hexes, tokens, green area, "What happened"), plus:
     - "Your turn, round N" when it is this player's turn, and the turn order. An enemy the players cannot see stays unnamed.
     - Asking for a move takes two steps: tap a green hex, then "Ask the GM: move to E2". Only the player whose turn it is can ask. The GM's answer works as today.
     - For an enemy on a revealed hex: its distance in hexes, and for each weapon the character carries (and Unarmed) the skill, the damage and the number to roll ("Roll 25 or under"), with the range difficulty applied (Normal, Difficult, Extreme, too far) and reach for Strike. It never shows the enemy's skills, Resistance, Armor or Health.
  4. From GM tab: what the GM has sent, newest first, each marked Party or Only you, with a New mark and a filter (All, Party, Only me).
     - The GM tool gets a way to send an item (title, text, optional creature picture from `art/`) to the party or to one player, and to take it back. What the Players' view (CR-007) already allows (met NPCs, visited places, discovered threads' hooks) can be offered as ready-made items, under the same limits: no secrets, GM notes, unseen threads, clocks or real causes not found.
     - A player can share an "Only you" item with the party.
     - Players can read it between sessions. That needs storage on the server: the game is saved only in the GM's browser today, so a page opened while the GM tool is closed has nothing to show. How to store it, and what it costs, is for the rules side and Ben to decide.
- Why: Ben wants players to manage their own character and kit, see the map themselves in an encounter and look back at what the GM gave them. It takes that bookkeeping off the GM and keeps the numbers in one place.
- Rules: none new. Uses Encumbrance, Health States, Range, Reach, Skill Advancement and Per Turn in core.md, and the equipment data. Kit changes in a fight are not limited by the page: core.md gives no action cost for them, so that stays the GM's call.
- Decision: 2026-12-22, Ben: parts 1 to 3 accepted, built in GM tool v0.30. Each party member gets their own link; the server derives each player's group from the GM secret, so a page gets only its own character and can change only it. The shared map link is now view only (move requests come only from the player whose turn it is). Kit changes go through the GM tool, so they need it open. Part 4 (From GM tab, readable between sessions) is held back: it needs storage on the server, which is Ben's decision on cost; it stays here until then. Update 2026-12-26, Ben: part 4 accepted with Azure Table Storage (a few cents a month at most), items kept until the GM takes them back or clears them (nothing expires). Built in GM tool v0.31: the From GM panel under the share links (to the party or one character, ready-made items from the Players' view under its limits, a creature picture, Take back, Clear all) and the From GM tab on a player's own link (New mark, All / Party / Only me, Share with the party), read from the server so it works with the GM tool closed. Server: /api/from-gm with a roster per room, so only current player links read; items are addressed to a character, so a new player link keeps them; a new room link moves them. Pictures: src/art/creatures, copied by npm run build:bestiary. Ben sets up the Storage account and the STORAGE_CONNECTION_STRING setting (docs/tools.md, From GM); until then the panel and the tab say From GM is not set up.
- Touches: `engine/players.template.html` (or a new page beside it), `engine/map-view.js`, `engine/gm.template.html`, `api/` (a link for each player; storage for part 4), the saved character (notes), tests, `docs/tools.md`, the next GM tool version. Art: none needed; it uses existing drawings.

---

## CR-016: Combat log on the players' map, and an encounter replay

- Date: 2026-12-22
- From: content
- Status: Accepted
- Asked: from Ben's third playtest (GM tool v0.27, a bear fight on the river map; no technical issues). Parts 1 and 2 are Ben's; part 3 is something content found in his save.
  1. Players' map (window and online page): show a short combat log of what the players could see. Each move ("scouty moves to D4") and each attack: attacker, target, weapon or attack (e.g. Bow, Claws), the attacker's roll and result tier, and damage dealt. No skill values, Resistance, health totals or hidden enemies (an unseen attacker stays "something"). Newest first, last 10 or so lines. The attack line names a creature's attack ("with Claws") but not a character's weapon, only the skill (Throw 55), so the weapon has to be added.
  2. Encounter replay: a small page (or a GM tool panel) that loads a saved game or exported JSON and steps through one combat round by round on the hex map: the terrain, the token placements and moves from the map log lines, and each attack line, with Back, Next and Play. The save already holds most of it: the map terrain, the placements ("Map: Bear placed at L1") and every move and attack in order. Gaps seen in the log: map lines carry no round number, taking a token off the map is not logged, and the terrain and hidden hexes are saved only as they are at the time of the save. Add to the log what the replay needs; older saves can replay as far as their lines allow.
  3. Bug: more than one attack in a turn. In the save, round 4 has two "Bear attacks warry with Claws" lines (rolls 60 and 74) on one turn; no other round has more than one. `doAttack` in `engine/gm.template.html` does not check whether the attacker has already attacked this turn or whether it is its turn. Refuse a second attack in a turn, or offer "Attack anyway" (logged) like Move anyway. A second move in the same turn is not refused either.
- Why: players on the online page see tokens move but not why something happened, and Ben wants to review and show past fights.
- Rules: none new (one Movement and one Action per turn is in core.md, Per Turn).
- Touches: `engine/players.template.html`, `engine/map-view.js`, `engine/gm.template.html`, possibly a new replay page, tests, the next GM tool version.

- Decision: 2026-12-22, Accepted (Ben). Part 3: an attack by a unit whose turn it is not, or a second attack in its turn, is refused with "Attack anyway" (logged; for a Ready action or a ruling); a second move in a turn is refused with "Move anyway". Part 1: the players' map (window and online page) shows the last 10 lines of what the players could see, newest first; attack lines now name a character's weapon. Part 2: the replay is a GM tool panel that replays fights recorded from GM tool v0.29 on (a record kept as the fight happens, not read back from log text), so fights from earlier saves cannot be replayed. Applied: parts 1 and 3 in GM tool v0.28; part 2 in v0.29 (Replays panel on the Combat tab). Taking a token off the map is now logged.
---

## CR-015: Online map line in the players' handout; weapon skill hint in the NPC skill picker

- Date: 2026-12-22
- From: content
- Status: Accepted
- Asked: two small follow-ups from Ben's playtests.
  1. Players' handout (players' part of `rules/rpg v0.4 training adventure.md`, "Fights, Injury and Healing" > Turn order): after "On your turn you get one move and one action." add "If the GM shares an online map, click a hex on your turn to ask to move there." Content has already added it to the printable handout.
  2. Specialist skill picker (Add NPC and Add hostile NPC, v0.23+): in the second playtest log, a Scout with a bow was given Survival as primary and Strike as secondary, so its Throw stayed at 15 and it missed every shot after round 1. Suggest the skill that matches the NPC's best weapon (Throw for a bow or thrown spear, Strike for a club or staff), or warn when that skill is left at 15 ("Bow carried, Throw 15").
- Why: players on the online page need to know they can ask for moves; and a Specialist should not go into a fight unable to use the weapon it carries.
- Rules: none.
- Touches: `rules/rpg v0.4 training adventure.md` (players' part, one line), `engine/gm.template.html`, `tests/gm-tool.test.js`, the next GM tool version.

- Decision: 2026-12-22, Accepted (Ben); part 2 as a warning, not a choice made for the GM. Applied by the rules side: the handout line is in the players' part of the training adventure (CRLF kept). GM tool v0.27: the Specialist picker (Add NPC and Add hostile NPC) warns while picking when none of the profession's weapon skills is picked ("Carries Bow (Throw): Throw is not picked, so it attacks at 15."); adding stays allowed. The same warning shows on the party card and in the encounter builder's Threat panel (party members and hostile Specialists).
---

## CR-014: Playtest fixes: Nara's Throw, and moves past a token's Movement

- Date: 2026-12-21
- From: content
- Status: Accepted
- Asked: two decisions Ben made after the first Lost Hunter playtest (20 Dec).
  1. Nara the Scout: Throw 15 → 25. She has only a bow, and at 15 she was ineffective at range. Change it in `app/data/adventures/lost_hunter.yaml` (characters) and in the players' part of `rules/rpg v0.4 training adventure.md` (her skill list and the characters table). Content has already updated the printable handout.
  2. Encounter map: a move beyond a token's green Movement area is blocked by default; the GM can still make it with a "Move anyway" action (logged), for a dash or a ruling.
- Why: the playtest showed the Scout had no useful attack, and the map let tokens move further than the rules allow without anyone noticing.
- Rules: none new (Movement and terrain as in core.md; Nara's skills are adventure data).
- Touches: `app/data/adventures/lost_hunter.yaml`, `rules/rpg v0.4 training adventure.md`, `engine/gm.template.html`, `tests/gm-tool.test.js` and the UI scenarios, the next GM tool version.

- Decision: 2026-12-21, Accepted (Ben), with one choice: the Movement limit applies only in a running combat (outside combat there are no turns, so tokens move freely). Applied by the rules side: Nara's Throw 25 in lost_hunter.yaml and the characters table of the training adventure (CRLF kept); GM tool v0.21 refuses a combat move outside the green area and offers "Move anyway" (logged).
---

## CR-013: Fuller players' handout in the training adventure

- Date: 2026-12-21
- From: content
- Status: Accepted
- Asked: replace the players' part of `rules/rpg v0.4 training adventure.md` (everything before "# The Lost Hunter - GM Quick Reference") with the handout below (Ben chose this over a separate file). It keeps the situation, goal, roll and tier tables, and characters, and adds what a first-time player needs at the table that the current part leaves out: difficulty, surroundings (tier modifiers), aids, noticing (Observation), weapon damage, kit effects, turn order, attacks against resistance, damage minus armor, health states, First Aid and rest. All of it is taken from core.md, encounters.md and the equipment data; no new rules. Content made it as a printable doc for the Lost Hunter playtest.
- Why: the playtest players need one sheet that covers everything the five scenes ask of them, and one source in the repo keeps it from drifting.
- Rules: none new. If any line misstates a rule, the rules side's wording wins.
- Touches: `rules/rpg v0.4 training adventure.md` (players' part only); possibly `app/data/adventures/lost_hunter.yaml` if anything there is checked against that part.
- Decision: 2026-12-21, Accepted with two additions (Ben). Every rule line checked against core.md and the equipment data. Added so a success that drops below Basic is not missed: Surroundings "A Basic success pushed lower becomes a failure." Attacking "; below Basic, it's a miss." Applied by the rules side: the players' part of rules/rpg v0.4 training adventure.md is replaced (CRLF kept). Update 2026-12-21: done.

Proposed text:

````markdown
# The Lost Hunter (players)

## The Situation

A young hunter named Tarr left the settlement yesterday and never returned. His mother fears he may be injured, lost, or trapped somewhere near the river. You have been asked to find him and bring him home before darkness arrives.

**Your goal:** find Tarr and bring him home. Work together. There is usually more than one solution.

## How to Play

Tell the GM what you want to do. When the outcome is uncertain, the GM names a skill and you roll.

1. Roll d100.
2. Equal to or under your skill is a success; over it is a failure.
3. The margin (how far under or over) sets how well or how badly it went.

Example: Track 35. A roll of 22 succeeds by 13, a Good Success. A roll of 61 fails by 26, a Failure.

| Margin | Success | Failure |
| --- | --- | --- |
| 0–9 | Basic | Minor |
| 10–29 | Good | Failure |
| 30–49 | Great | Major |
| 50+ | Exceptional | Critical |

**Difficulty.** The GM may make a roll Easy (+20 to your skill), Difficult (−20) or Extreme (−40). Only the hardest one counts.

**Surroundings.** Good conditions can raise a success by a tier, and bad ones can lower it. A failure stays a failure.

**Tools and aids.** The right kit or a clever aid helps. A log, rope or raft makes a river one step easier.

**Noticing.** There's no perception roll. You notice what any sensible person would. You roll only to read or understand what you find, such as tracks (Track), weather (Survival) or an injury (First Aid).

**More than one way.** Running, hiding, talking, tracking and scaring something off are often safer than a fight.

## Characters

Each player takes one character. Every character has Health 20. A skill not listed is 0.

| Character | Armor | Skills | Gear |
| --- | --- | --- | --- |
| Karr the Hunter | 1 | Track 30, Survival 25, Throw 25, Sneak 20, Strike 15, Dodge 15 | Spear, Hunting Kit, Survival Kit, Hide Armor |
| Nara the Scout | 1 | Move 25, Climb 25, Jump 20, Sneak 20, Track 15, Throw 15 | Bow, Tracking Kit, Survival Kit, Hide Armor |
| Dren the Warrior | 2 | Strike 30, Dodge 25, Move 25, Intimidate 20, Survival 15 | Club, Spear, Thick Hide Armor |
| Sela the Healer | 1 | First Aid 30, Survival 25, Persuade 20, Craft 20, Move 15 | Staff, Medical Kit, Survival Kit, Hide Armor |

| Weapon | Damage | Use |
| --- | --- | --- |
| Club | 6 | Strike (melee) |
| Spear | 5 | Strike, with reach, or Throw (range 5) |
| Bow | 5 | Throw (range 10) |
| Staff | 4 | Strike, with reach |

- **Hunting Kit:** +1 tier when harvesting animals.
- **Survival Kit:** makes one Survival penalty one step easier.
- **Tracking Kit:** ignore one bad condition that affects Track.
- **Medical Kit:** +1 tier on a successful First Aid roll.

## Fights, Injury and Healing

**Turn order.** At the start of a fight, everyone rolls d100. The lowest roll goes first, and the order stays fixed. On your turn you get one move and one action.

**Attacking.** Roll Strike up close or Throw at range. Only you roll. A skilled defender lowers your result by a tier or more.

**Damage.** Weapon damage, plus 1 for a Good, 2 for a Great or 3 for an Exceptional success. Subtract the target's Armor (never below 0).

| Health | State | Effect |
| --- | --- | --- |
| 16–20 | Healthy | none |
| 11–15 | Hurt | none |
| 6–10 | Wounded | lose 1 Movement |
| 1–5 | Critical | each turn, a move or an action, not both |
| 0 | Incapacitated | can't act; any more damage kills |

**First Aid.** Once a day per patient, roll First Aid. A success heals 1 (Basic), 2 (Good), 3 (Great) or 4 (Exceptional). A failure uses up that day's try. Someone at 0 needs a successful First Aid before rest can help.

**Rest.** A full rest heals 5.
````

---

## CR-012: Adventure scenes at the table (Lost Hunter dry run)

- Date: 2026-12-21
- From: content
- Status: Accepted
- Asked: from a dry run of "Training: The Lost Hunter" in GM tool v0.13, played as a new GM with the pre-generated characters. No errors; these would make it easier to run:
  1. Practice: scene buttons don't start a new tool scene, so from Scene 2 on checks say "no Practice: already earned in Track this scene". A scene's buttons (or a "Start this scene" button) could start that scene.
  2. Who: the first scene check defaults to "(no one: type the skill value)", later ones to the last character used. Default to the party member with the best value in that skill.
  3. Scene 4: Strike and Throw are plain Normal checks that ignore the wolf's Dodge 40. Point attack skills at Combat (Send to Combat) rather than a bare check.
  4. Scene 3: "Move (Difficult)" sits beside the hazard button, which has the aid box. One route (the hazard, with aid) would be clearer.
  5. Harvest line: name its skills (Track or Survival, from `harvest.skills`). Show the conclusion and follow-up hooks somewhere for the GM (e.g. after the last scene).
  6. Location: scene buttons don't move the party, so the players' view keeps "The party is at The settlement". Scenes could carry a location (wet_woods, river, rocky_rise) with a Party here button.
  7. Adventure data wording (rules side's files): Scene 1 note "The GM quick reference gives Easy or Normal difficulty" reads as a source note; suggest "Easy or Normal: the GM's choice." training adventure.md disagrees with itself: Scene 1 success "Find the trail quickly" vs "Learn Tarr's route", failure "Search starts late" vs "Lose time"; Scene 2 Great "Determine injury location" vs "Learn what injured him". Please pick one wording each (content suggests the Quick Reference's "Lose time" for Scene 1 failure, so it matches the clock).
  Content has already removed the thread from day 1 in lost_hunter.yaml (it starts discovered) and reworded the darkness step.
- Why: the training adventure is a new GM's first session; the tool should lead them through it without knowing the tool's scene and Who conventions.
- Rules: none.
- Touches: `engine/gm.template.html`, `tests/gm-tool.test.js`, possibly `app/data/adventures/lost_hunter.yaml`, its schema and `rules/rpg v0.4 training adventure.md`, the next GM tool version.
- Decision: 2026-12-21, Accepted (Ben). GM tool v0.14. (1) and (6): each scene gets a "Start this scene" button that starts a new tool scene named after it (so Practice can be earned again) and, if the scene has a location the campaign holds, moves the party there; the current scene is marked. New optional adventure scene field `location` (a campaign location id); npm run check verifies it exists in every campaign whose thread uses the adventure; the tool ignores a location the campaign lacks. Lost Hunter: discovery settlement, following_the_trail wet_woods, river_crossing river, the_wolf and recovery rocky_rise. (2) A check sent from a scene picks the living party member with the best value in that skill; the Checks tab default is unchanged. (3) A scene with an encounter shows no Strike or Throw check buttons: attacks go through its Combat button; other skills stay checks. (4) A scene with a hazard drops the plain buttons for the hazard's suggested skills; the hazard button (with aid) is the way across. (5) The harvest line names its skills; the conclusion and follow-up hooks show after the last scene. (7) The Quick Reference wording wins: Scene 1 success "Learn Tarr's route", failure "Lose time"; Scene 2 Great "Learn what injured him"; Scene 1 note "Easy or Normal: the GM's choice." Changed in the rules markdown and the adventure YAML. Update 2026-12-21: done in GM tool v0.14.

---

## CR-011: Raids wait for the Riders arc in a campaign

- Date: 2026-12-20
- From: content
- Status: Accepted
- Asked: in the v0.10 dry run, the Valley encounter roll put Raiders (2) in front of the party on day 3, before The Crossing's planned rumors of raiders (day 7, Riders step 1). Ben finds that too early. The world table is right for the alpine world in general, so content asks for a campaign-level gate rather than a table change:
  1. An optional campaign field that ties an encounter result to a thread clock, e.g. `encounterGates: [{ result: raid, thread: riders, minClock: 1, otherwise: sign }]`.
  2. While the thread's clock is below `minClock`, Next day does not put that result into combat. It shows one of the thread's signs that hasn't been shown yet (for riders: unshod_hoofprints, grass_knots, hill_lights), logged as "Signs instead of a raid", with Show and Read the sign as usual. If none are left, it reads as no encounter.
  3. Once the clock reaches `minClock`, the result works as today.
  The Raid rows today: only in the Valley table, roll 91-100, Spring and Summer: "Raid: Raiders (2) leading pack Horses (2)" (Autumn and Winter at 91-100 are Wolf pack (3)). Slope, Pasture and Rock and Ice have no Raid row; Rock and Ice 96-100 has "Unshod hoofprints and a lost pack Horse (1)" in Spring and Summer, which is not a raid. Content will add the gate for riders (minClock 1) to the_crossing.yaml once the field exists.
  Alternative if the rules side prefers no new field: in a running campaign, a Raid result before any thread naming raiders is discovered is read as a riders sign, as above.
- Why: the arc's first contact should be rumor and signs, then burned hamlets, then raiders, so a raid roll doesn't skip the Riders clock. The rolled raid becomes a clue, so the roll still counts.
- Rules: none (the world tables are unchanged; this is campaign pacing in the tool).
- Touches: `app/schemas/campaigns/campaign.schema.json` (if the field is chosen), `scripts/world-check.js` (check `result`, `thread` and `minClock`), `engine/gm.template.html`, `tests/gm-tool.test.js`, the next GM tool version.
- Decision: 2026-12-20, Accepted with changes (Ben). New optional campaign field `encounterGates`, matched on the NPC group as the world table writes it (encounter results have no id): `encounterGates: [{ npcs: Raiders, thread: riders, minClock: 1, signs: [unshod_hoofprints, grass_knots, hill_lights] }]`. While the thread's clock is below minClock, a rolled result that contains that NPC group is not sent to combat: the tool shows one of the gate's signs not yet shown (logged "Signs instead of a raid"; Show and Read the sign as usual); with none left, no encounter. `signs` is optional (default: the thread's signs not yet shown); content lists them so vanished_people, which belongs after the hamlets burn, is left out. No `otherwise` field: the sign fallback is the only behavior. Once the clock reaches minClock the result works as today. npm run check verifies that some world table result has that NPC group, that the thread exists, that minClock is between 1 and the clock's max, and that each listed sign exists in the campaign. Not chosen: the alternative without a field (the tool would have to guess which thread is about raiders from its words). Rules side adds the schema field, the check and the tool (GM tool v0.12, with CR-010); then content adds the gate to the_crossing.yaml. Update 2026-12-20: done in GM tool v0.12.

---

## CR-010: Day 1 planned line has no thread note

- Date: 2026-12-20
- From: content
- Status: Accepted
- Asked: from a dry run of The Crossing in GM tool v0.10 (days 1 to 12). The "Planned for day 1" log line that Start writes has no "[thread …: status, clock …]" note, although day 1 names the penance thread. Lines written by Next day (days 2 to 12) all have it. Likely cause: `startCampaign()` writes the line before the campaign's threads are copied into the save, so `plannedThreadNote` finds no thread. The day 1 buttons in the planned table work, so this is cosmetic.
- Why: the log should read the same on every planned day.
- Rules: none.
- Touches: `engine/gm.template.html`, `tests/gm-tool.test.js`, the next GM tool version.
- Decision: 2026-12-20, Accepted (Ben). Start copies the campaign's threads into the save before it writes the day 1 planned line, so the line gets its thread note like every other day. GM tool v0.12. Update 2026-12-20: done in v0.12.

---

## CR-009: Calendar threads and the end-of-session advance

- Date: 2026-12-20
- From: content
- Status: Accepted
- Asked: from a dry run of The Crossing in GM tool v0.08 (days 1 to 7, buttons pressed as planned). Some threads are paced by the campaign's planned days (in The Crossing: crossing and riders). Once discovered, they are pre-ticked at end of session, so one advance after day 7 logged The Crossing 2/5 "Herds gather on the valley winter grounds" (planned for day 11) and The Riders 2/5 "Far hamlet burned, folk missing" (planned for day 12). When the GM then presses Advance clock on day 11 or 12, those threads run a further step ahead of the calendar.
  Content's preferred fix: an optional thread field `calendar: true`. A calendar thread moves by its planned days' Advance clock (and the card's + and −), and is listed but not pre-ticked at end of session. Other threads work as today.
  Lighter alternative: no new field; the Session tab notes beside a thread that has planned days still ahead ("planned on day N; untick to keep to the calendar").
  Content will set the field on crossing and riders in the_crossing.yaml once it exists.
- Why: the planned days and the end-of-session advance both move the same clocks, so the arcs run ahead of their own timeline unless the GM knows to untick them.
- Rules: none (clocks are GM bookkeeping).
- Touches: `app/schemas/campaigns/campaign.schema.json` (if the field is chosen), `engine/gm.template.html`, `tests/gm-tool.test.js`, a new GM tool version.
- Decision: 2026-12-20, Accepted, the lighter way (Ben). No new field. In the Session tab's Thread clocks list, a thread with a planned day still ahead (after today) starts unticked and shows "planned on day N: left unticked to keep to the calendar; tick it to advance anyway". Other threads are ticked as before. Its clock moves by the planned days' Advance clock and the card's + and -. GM tool v0.10. Content does not need to change the_crossing.yaml. Update 2026-12-20: done in GM tool v0.10.

---

## CR-008: Planned days and thread clocks in the Campaign tab

- Date: 2026-12-20
- From: content
- Status: Accepted
- Asked: from a dry run of The Crossing in GM tool v0.07 (days 1 to 7).
  1. When Next day logs a planned day that names a `thread`, offer two buttons on that log entry: "Mark discovered" (an unseen thread becomes discovered) and "Advance clock" (one step, logs the step text). Nothing changes unless the GM presses one. Today all 9 threads stayed unseen through day 7, none were pre-ticked at end of session, and several planned days repeat a clock step word for word, so a step can be counted twice.
  2. Optional: Start marks the start location visited. Content has set home_village to visited in the_crossing.yaml meanwhile.
  3. Raiders (2) show as TL 24 each, 48 together, in the Campaign tab; the CR-005 decision records a measured TL 52. Please make the note and the tool agree.
  4. Optional: the downloaded campaign YAML keeps days before the new start day. Harmless; drop them or leave as is.
- Why: so the default timeline in `days` and the thread clocks move together, and the GM can just play.
- Rules: none.
- Touches: `engine/gm.template.html`, `tests/gm-tool.test.js`, a new GM tool version; possibly the CR-005 note.
- Decision: 2026-12-20, Accepted (Ben). (1) Yes: when Next day logs a planned day that names a thread, it shows Mark discovered (unseen becomes discovered) and Advance clock (one step, logs the step text); nothing changes unless the GM presses one. (2) Yes: Start marks the start location visited. (3) Both numbers are right: the GM tool gives NPCs the TL formula (Ben decided earlier; the party TL is a formula too), a Warrior is TL 24, so Raiders (2) are 48; 52 is the measured 50/50 value. Both are Dangerous against a party of 4 (TL 40). The tool stays on the formula; the CR-005 note now says 48 by the formula, 52 measured. (4) Leave as is: earlier days stay in the downloaded YAML as the campaign's history. Rules side builds (1) and (2) in GM tool v0.08. Update 2026-12-20: done in GM tool v0.08 (buttons in the Campaign tab, Planned table; the Next day log line names the thread and its clock).

---

## CR-007: NPC secret field, hidden from a players' view

- Date: 2026-12-20
- From: content
- Status: Accepted
- Asked: add an optional `secret` text field to NPCs in app/schemas/campaigns/campaign.schema.json: what the NPC hides, which only the GM should see. When the Campaign tab (CR-005 parts 2 to 4) shows NPCs, show the secret to the GM, and leave it out of any view or export meant for players.
- Why: every NPC in the_crossing.yaml carries a "Secret: …" in its notes today (Ushan sells captives, Ilka is relieved the wedding was cursed, Bram found hoofprints and kept quiet). Mixed into notes, a secret can't be hidden while the rest of the NPC is shown. A field of its own lets the tool hide it. The idea came from the rules side's note on CR-006.
- Touches: app/schemas/campaigns/campaign.schema.json, the `sample` in tests/world-campaign.test.js, the Campaign tab. Once accepted, content moves each "Secret: …" in app/data/campaigns/the_crossing.yaml out of notes into `secret`.
- Decision: 2026-12-20, Accepted (Ben). Optional NPC `secret` text in campaign.schema.json and the test sample. The GM tool has no players view or players export: it is one GM screen, and its JSON export is the GM's save file, which keeps secrets. So the Campaign tab hides each secret until the GM clicks to show it; any players view or handout built later must leave secrets out. Update 2026-12-20: the players' view exists in GM tool v0.11 (Campaign files panel); it leaves out secrets, notes, clocks, planned days and real causes not yet found.

## CR-006: NPC status and thread hook in the campaign format

- Date: 2026-12-20
- From: content
- Status: Accepted
- Asked: add two optional fields to app/schemas/campaigns/campaign.schema.json. (1) On an NPC, `status`: one of unmet, met, ally, enemy, missing, dead. (2) On a thread, `hook`: text, how the players first run into the thread. When part 2 or 3 of CR-005 builds the Campaign tab, show and edit both: NPC status beside each NPC, the hook on each thread card.
- Why: Ben's campaign sheet tracks both, and the_crossing.yaml has to keep them in free-text notes today, where the GM tool cannot show or change them. NPC status changes in play (a missing herd-boy found, a trader revealed as an enemy), so the GM needs it as data, like a thread's status. The hook is the first thing a GM looks for when bringing a thread into play.
- Touches: app/schemas/campaigns/campaign.schema.json, the `sample` in tests/world-campaign.test.js, the Campaign tab (CR-005 parts 2 and 3). Once accepted, content moves the status and hook text in app/data/campaigns/the_crossing.yaml out of notes and into the new fields.
- Decision: 2026-12-20, Accepted with a change (Ben). Thread `hook` as asked. NPC `status` is one of unmet, met, missing, dead: where the NPC stands in the story. Ally and enemy are attitudes, not story states (an NPC can be met and an enemy), so they stay relationships: {type: ally or enemy, target: party}. Both fields added to campaign.schema.json and the test sample; the Campaign tab will show and edit them (CR-005 parts 2 and 3).

## CR-005: Campaign tools in the GM tool

- Date: 2026-12-19
- From: content
- Status: Accepted
- Asked: support running a campaign at the table, in four parts. They can land one at a time.
  1. Campaign data. A YAML format and schema for a campaign (`app/data/campaigns/<id>.yaml`): days, threads with clocks, folk signs, NPCs and locations. Also a world file (`app/data/world/alpine.yaml`) with the alpine world tables as data: encounter tables by band and season, travel difficulty by band and season, and the Folk Beliefs signs. The markdown stays the source of truth; `npm run check` checks the YAML against it and checks every creature id and hazard in the tables.
  2. Calendar and travel. A Campaign tab with one day counter (shared with the Healing tab's day). Each day records the party's band, the season and the weather front. A "Next day" button advances the day, rolls the encounter table for the party's band and season, shows the travel difficulty and hazards that apply, and sends a creature result to the Combat tab with its TL.
  3. Threads and signs. Threads with a clock (now / max), their steps, a status (Unseen, Discovered, Engaged, Ignored, Resolved) and what each ties to. At end of session the tool lists the threads the players ignored or left half done, so the GM can advance each clock a step, and writes that to the Log. Folk signs: the GM marks a sign as shown, and a "Read the sign" button runs a Track or Survival check with the engine. Success reveals the real cause; failure keeps the folk belief. This uses the Observation rule as written.
  4. People and places. NPCs from the existing NPC templates, plus motivation and relationships (the npcs.md d10 and d8 generators). Locations with band, threads and a visited flag. All of it saves in the GM tool's JSON file and loads from a campaign YAML.
- Why: Ben's goal is for the GM to just play. Today the campaign calendar, thread clocks, NPCs and locations for "The Crossing and the Riders" live in a spreadsheet outside the repo, and the alpine world tables are rolled by hand from markdown. Tracking what happens to threads the players ignore is the core of the adventure design ("failure changes the situation", adventuring), and the GM tool already has a day counter, checks and a log to build on.
- Rules: none new. Clocks are GM bookkeeping, weather and travel use the alpine world seasons, cold and hazards, and reading a sign is an ordinary check. If the rules side wants thread clocks written up as an optional GM technique in adventuring.md, content can draft that text.
- Touches: `app/schemas/` (campaign and world schemas), `app/data/campaigns/`, `app/data/world/`, `scripts/check-data.js`, `scripts/build-gm.js` (inline the new data), `engine/gm.template.html`, `tests/gm-tool.test.js`, a new GM tool version. Once part 1 lands, content will write `app/data/campaigns/the_crossing.yaml` from the campaign sheet as the first example.
- Decision: 2026-12-19, Accepted in principle, in stages, with conditions (Ben). Before part 1: (a) content fixes the alpine world encounter tables so a tool can roll them: a table or explicit result for every band and season (Valley has no spring or winter table), a plain winter storm rule ("add 20 to storm results" is unclear, and Valley and Slope have no storm row), proposed group sizes for packs and herds, and no GM choices hidden in a row ("Wolf pack (autumn), or a raid", "Ibex or Chamois"); (b) the rules side writes one band x season travel difficulty table (Movement and Seasons disagree today) and approves the group sizes with measured TL. Weather front: a free-text note per day only; there is no weather system and none is added (storms come from the encounter roll). Thread clocks: GM bookkeeping; content may draft an optional clocks technique for adventuring.md as a new CR. Then parts 1 to 4 in order; parts 2 to 4 each a new GM tool version, and older save files must still load. Update 2026-12-19: (b) travel table done (alpine world, section 2 Travel; Ben approved winter Slope Difficult, storms one step harder in every band, and the harder of Cold and travel). Update 2026-12-20: (a) encounter tables accepted (content commit 8f8586b) with these changes (Ben, TL measured with the 50/50 calculator, party of 4 baseline = TL 40): Wolf pack (2) in spring and summer (TL 38, Fair), Wolf pack (3) in autumn and winter (TL 57, Dangerous); Raiders (2) (Warrior template, TL 48 by the formula, 52 measured, Dangerous; 3 would be TL 76 measured, Deadly; corrected by CR-008). Herds and pack Horses stay as proposed (they flee or are led; TL counts only if cornered). The spring flood is the Valley encounter roll, not the whole season (travel text changed to match). Winter storm stays a plain Survival check at Extreme with no tier penalty (Cold rule), not a hazard. Content applies the sizes and removes the "pending" note; then part 1 can start. Update 2026-12-20: part 1 done (rules side): app/schemas/world/world.schema.json, app/schemas/campaigns/campaign.schema.json, app/data/world/alpine.yaml, checks in npm run check (scripts/world-check.js), tests with a sample campaign. Content can now write app/data/campaigns/the_crossing.yaml. Next: part 2 (Campaign tab, calendar and travel). Update 2026-12-20: part 2 done in GM tool v0.05 (Campaign tab: start a campaign, day record with season, band and weather front, travel difficulty with harsh and cold conditions, Next day with planned events and an encounter roll, send to Combat or Checks). Engine 0.8.0: travelDifficulty, encounterFor. World data gained travel.harshSteps and travel.cold (checked against the rules text). Next: part 3 (threads with clocks, status and hook; folk signs). Update 2026-12-20: part 3 done in GM tool v0.06 (thread cards with status, clock, hook and steps; end-of-session clock advance in the Session tab; folk signs with Show and Read the sign). Next: part 4 (NPCs with status, relationships and secrets; locations; campaign load and save). Update 2026-12-20: part 4 done in GM tool v0.07 (People: NPC cards with status, location, motivations, ties, secret behind a GM click, Join party, Enemy in Combat; new NPCs with the d10 motivation and d8 relationship rolls; Places with Party here and visited; load a campaign YAML file and download the running campaign as YAML). Ben decided NPC competence: a tier shifts the role template's listed skills so the best equals the tier (npcs.md, Competence Tiers). Generators are data in app/data/generators/npc.yaml, checked against npcs.md. CR-005 is complete.

## CR-004: Horse drawing

- Date: 2026-12-16
- From: art
- Status: Accepted
- Asked: add a `horse` drawing to scripts/art/creatures.js (all three style-guide levels), then `npm run build:art`, once CR-001 adds the creature. Level 1, anatomy: a wild horse of the period (Przewalski's or tarpan type), standing or walking in side view: stocky body, large head, short upright mane with no forelock, dun coat with dark dorsal stripe, dark lower legs with faint leg barring. Level 2, cave painting: Lascaux "Chinese horses" and the Chauvet horse panel as references; charcoal contour on the head and mane, ochre body mass, belly left open, extra legs or a doubled head line for motion. Level 3, glyph: side silhouette with the upright mane and arched neck as the identifying marks; test at 32px so it does not read as a deer or aurochs (no antlers, no horns, long tail).
- Why: the Horse is the raiders' pack animal in the campaign, a creature of myth made real (CR-001). `npm run check` fails for a creature with no art, so the drawing has to land with or right after CR-001. Horses are among the most painted animals in Paleolithic caves, which suits the style guide.
- Touches: scripts/art/creatures.js, art/creatures/horse.svg (built). Depends on CR-001.
- Decision: 2026-12-16, Accepted. Drawing added at the end of scripts/art/creatures.js (adding it earlier would change the other SVGs' noise seeds) and built. All three levels; reads as a horse at 32px. Coat colour cannot be shown: each level has one fixed palette, and the open belly is not supported by the builder.

## CR-003: Flint Dagger

- Date: 2026-12-14
- From: content
- Status: Accepted
- Asked: add a Flint Dagger weapon, Damage 4, common, short reach.
- Why: typical weapon of the Copper Age Alps (alpine world, Equipment of the Age).
- Touches: equipment rules, weapons YAML, slots; recompute TL for characters carrying it.
- Decision: 2026-12-16, Accepted as Flint Knife (the name the alpine world already uses): Damage 4, reach 1, Strike, 1 slot. Recipe: Wood, Stone Materials, Crafting Kit, Easy, Simple.

## CR-002: Copper Axe

- Date: 2026-12-14
- From: content
- Status: Accepted
- Asked: add a Copper Axe weapon, Damage 7, a rare status item that raises TL when carried.
- Why: status item of headmen and elders in the setting; the persona Ardin carries one.
- Touches: equipment rules, weapons YAML, slots; recompute TL for characters carrying it.
- Decision: 2026-12-16, Accepted with changes (Ben): copper is no sharper or deadlier than stone, so the Copper Axe has the numbers of a new Stone Axe: Damage 6, reach 1, Strike, 2 slots (Stone Axe recipe: Wood, Stone Materials, Plant Fiber, Crafting Kit, Normal, Standard). No player recipe: metalworkers only, by trade or found. Copper rule in crafting Repair: a damaged copper item only ever needs a Minor Repair; a destroyed one can be recast from its pieces (Major Repair, no materials). "Raises TL" dropped: the damage alone sets TL.

## CR-001: Horse

- Date: 2026-12-16
- From: content
- Status: Accepted
- Asked: add a Horse creature, Exotic, Herd Animal and Swift, pack animal only, no riding rules (Ben decision). Suggested card: Health 35, Strike 35, Dodge 30, Damage 6, Armor 1, about TL 26 by formula.
- Why: the campaign's raiders lead pack horses over the pass. The horse is Exotic, unknown in the Alps, a creature of myth made real that feeds the Knockers superstition. The GM needs a card for horses that bolt, are stolen, kick when cornered or are harvested.
- Touches: bestiary card and list, app/data/creatures/horse.yaml, TL lists; measure TL with the calculator. The drawing is CR-004.
- Decision: 2026-12-16, Accepted with additions: Movement 6 (Swift included), Harvest Meat 4, Hide 2, Bones 2, measured TL 27 (formula 26). Exotic widened to include animals brought in from outside (bestiary Origin, CLAUDE.md).

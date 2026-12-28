# RPG-Simple Core System

## Core Rules v0.4

**Status:** Playtest Edition. Consolidates v0.3.1 to v0.3.3 and the rules settled since.

**Setting:** Primitive era. The campaign setting is the Copper Age Alps, about 3300 BCE (rpg v0.4 alpine world.md).

**Purpose:** The core mechanic. The v0.4 companion rules (listed under Companion Rules) build on it.

**Data:** The numbers here are also in core/data/rules (resolution, resistance, combat, recovery, advancement, encumbrance), read by the rules engine and the tools. This file is the source of truth: change it first, then the data.

---

# Table of Contents

1. Introduction
2. Design Principles
3. Character Creation
4. Affinities
5. Skills
6. Observation
7. Core Resolution System
8. Success and Failure Tiers
9. Combat
10. Opposition Mechanics
11. Armor
12. Health and Recovery
13. Incapacitation and Death
14. Skill Advancement
15. Environmental Effects
16. Initiative and Action Economy
17. Movement and Terrain
18. Encumbrance
19. Equipment Philosophy
20. Weapons
21. Reach
22. Range
23. Ammunition
24. Character Sheet
25. Creature Design
26. Companion Rules
27. Playtest Guidance
28. Version History

---

# Introduction

RPG-Simple is a skill\-based percentile roleplaying game designed around a single core mechanic.

The examples in these rules use Primitive, the first setting for RPG-Simple: the Copper Age Alps, about 3300 BCE.

Characters are defined almost entirely by their skills. There are no classes, levels, or traditional attributes.

Everything from combat to climbing to persuasion follows the same fundamental resolution engine.

The system is intended to produce:

- Fast turn resolution
- Simple character sheets
- Meaningful specialization
- Easy computer implementation
- Emergent complexity

---

# Design Principles

1. Skills are the primary representation of capability.
2. Skill value equals chance of success.
3. All actions use the same core mechanic.
4. Equipment modifies outcomes rather than skill values.
5. Complexity should emerge from interactions, not additional subsystems.
6. Characters improve through use and experience.
7. Rules should be easy to automate digitally.
8. Rules should remain easy to run at the table.

---

# Character Creation

Characters are created in five steps.

```PlainText
1. Assign Affinities
2. Apply Affinities to Skills
3. Distribute Starting Skill Points
4. Select Starting Equipment
5. Begin Play
```

Starting equipment comes from the starting packages in the equipment rules.

---

# Affinities

Affinities represent natural aptitude before training and experience.

Affinities only affect character creation.

After character creation, they have no mechanical effect.

---

## Affinity Categories

```PlainText
Physical
Mental
Social
```

---

## Assign Affinities

Assign:

```PlainText
One Affinity +10
One Affinity +5
One Affinity +0
```

Example:

```PlainText
Physical +10
Mental +5
Social +0
```

---

# Skills

## Physical Skills

```PlainText
Move
Jump
Climb
Sneak
Strike
Throw
Dodge
```

---

## Mental Skills

```PlainText
Track
Survival
Craft
First Aid
```

---

## Social Skills

```PlainText
Persuade
Intimidate
Deceive
```

---

## Applying Affinities

Add the affinity bonus to every skill within that category.

Example:

```PlainText
Physical +10
Mental +5
Social +0
```

Results:

```PlainText
Move        10
Jump        10
Climb       10
Sneak       10
Strike      10
Throw       10
Dodge       10

Track        5
Survival     5
Craft        5
First Aid    5

Persuade     0
Intimidate   0
Deceive      0
```

---

## Starting Skill Points

Each character receives:

```PlainText
15 Skill Points
```

Players distribute these among any skills.

Each point increases a skill by 1.

---

# Observation

There is no Perception skill.

Characters automatically notice anything a reasonable person would observe.

Skill rolls are required only when attempting to interpret, analyze, identify, or understand information.

Examples:

| Situation | Skill |
| --- | --- |
| Tracks | Track |
| Weather signs | Survival |
| Tool quality | Craft |
| Injuries | First Aid |
| Social motives | Social Skills |

---

## Design Principle

Observation is contextual.

Characters notice and understand what their expertise enables them to recognize.

---

# Core Resolution System

Every action uses the same process.

```PlainText
1. Select Skill
2. Roll d100
3. Determine Success or Failure
4. Calculate Margin
5. Determine Tier
6. Apply Outcome
```

---

## Success

```PlainText
Roll ≤ Skill
```

---

## Failure

```PlainText
Roll > Skill
```

---

## Success Margin

```PlainText
Skill - Roll
```

---

## Failure Margin

```PlainText
Roll - Skill
```

---

# Success Tiers

| Margin | Result |
| --- | --- |
| 0–9 | Basic Success |
| 10–29 | Good Success |
| 30–49 | Great Success |
| 50\+ | Exceptional Success |

---

# Failure Tiers

| Margin | Result |
| --- | --- |
| 0–9 | Minor Failure |
| 10–29 | Failure |
| 30–49 | Major Failure |
| 50\+ | Critical Failure |

---

# Combat

Combat uses the same resolution system as all other actions.

There is no separate combat subsystem.

---

## Attacking

Use:

```PlainText
Strike
```

for melee attacks.

Use:

```PlainText
Throw
```

for ranged attacks.

---

## Damage

```PlainText
Damage =
Weapon Damage
+ Success Tier Bonus
```

---

## Success Tier Bonus

| Tier | Bonus |
| --- | --- |
| Basic | \+0 |
| Good | \+1 |
| Great | \+2 |
| Exceptional | \+3 |

---

# Opposition Mechanics

Only the acting character rolls.

The defending character contributes resistance.

---

## Resistance Tiers

| Skill Value | Resistance |
| --- | --- |
| 0\-24 | 0 |
| 25\-49 | 1 |
| 50\-74 | 2 |
| 75\+ | 3 |

---

## Success Ladder

```PlainText
Exceptional
Great
Good
Basic
Failure
```

Each Resistance Tier moves the result down one step.

---

## Example

```PlainText
Great Success
vs Resistance 1

Final Result:
Good Success
```

---

# Armor

Armor reduces incoming damage.

Armor does not affect:

- Strike
- Throw
- Dodge
- Initiative
- Success Tiers

---

## Armor Kits

Armor is represented by a single Armor Kit.

The game does not track individual armor locations.

---

## Damage Reduction

```PlainText
Final Damage =
Damage - Armor
```

Minimum damage:

```PlainText
0
```

---

## Armor Examples

| Armor Kit | Armor |
| --- | --- |
| None | 0 |
| Hide | 1 |
| Thick Hide | 2 |
| Reinforced Hide | 3 |

---

# Health and Recovery

All characters possess:

```PlainText
Health = 20
```

---

## Health States

| Health | State |
| --- | --- |
| 16–20 | Healthy |
| 11–15 | Hurt |
| 6–10 | Wounded |
| 1–5 | Critical |
| 0 | Incapacitated |

The table is for 20 Health. With more or less Health (Tough, Giant, most creatures), scale it: multiply current Health by 20, divide by maximum Health, and round up. Example: a Bear with 50 Health at 12 counts as 5 (12 x 20 / 50 = 4.8): Critical.

---

## Healthy

No effect.

---

## Hurt

No effect.

---

## Wounded

```PlainText
Lose 1 Movement
```

---

## Critical

Choose one each turn:

```PlainText
One Action
or
One Movement
```

---

# Recovery

## Natural Recovery

```PlainText
+5 Health
```

after a full rest.

---

## First Aid

Roll First Aid at Normal difficulty unless the GM sets another. A Medical Kit adds +1 Tier to a success.

Once per day for each patient. A failed attempt uses that patient's First Aid for the day.

| Result | Healing |
| --- | --- |
| Basic | \+1 |
| Good | \+2 |
| Great | \+3 |
| Exceptional | \+4 |

Natural Recovery and First Aid stack.

---

# Incapacitation and Death

At:

```PlainText
0 Health
```

the character becomes Incapacitated.

---

## Incapacitated

The character cannot:

```PlainText
Move
Act
Defend
Perform Skill Checks
```

---

## Death

Any further damage causes death.

---

## Recovery from Incapacitation

Natural Recovery cannot restore Health.

A successful First Aid attempt is required first.

---

# Skill Advancement

Skills improve through Practice.

There are no character levels.

---

## Skill Cap

```PlainText
100
```

---

## Practice

Gain:

```PlainText
1 Practice Point
```

when a skill is used meaningfully in an encounter, scene, or challenge.

Maximum:

```PlainText
1 Practice Point
per skill
per encounter
```

---

## No Practice Awarded For

```PlainText
Repetitive Actions
Trivial Actions
Risk-Free Actions
```

---

## Learning From Failure

At the end of each session:

For every skill that experienced at least one failure:

```PlainText
Roll the Skill
```

If:

```PlainText
Roll ≤ Skill
```

Gain:

```PlainText
+1 Practice Point
```

---

## Advancement

```PlainText
Practice Required =
Next Skill Level
```

Examples:

```PlainText
10 → 11 requires 11 Practice
24 → 25 requires 25 Practice
75 → 76 requires 76 Practice
```

Skills rise at the end of the session, after Learning From Failure.

Raising a skill spends the Practice it requires. Leftover Practice is kept toward the next level.

Example: Track 24 with 27 Practice rises to 25 and keeps 2 Practice.

---

# Environmental Effects

Environmental effects influence actions through:

- Difficulty Modifiers
- Tier Modifiers

---

## Difficulty Modifiers

| Difficulty | Modifier |
| --- | --- |
| Easy | \+20 |
| Normal | \+0 |
| Difficult | \-20 |
| Extreme | \-40 |

Only the most severe difficulty applies.

Difficulty modifiers do not stack.

Hazards (river crossings, rockfall, storms and the like) use these difficulties and tier modifiers. They are listed in the encounters rules.

---

## Tier Modifiers

| Environment | Modifier |
| --- | --- |
| Advantageous | \+1 Tier |
| Neutral | \+0 |
| Adverse | \-1 Tier |

Maximum adjustment:

```PlainText
+2 Tiers
-2 Tiers
```

Tier modifiers apply only to successful rolls. A failed roll keeps its Failure Tier. A success pushed below Basic Success becomes a failure.

---

# Initiative and Action Economy

At encounter start:

```PlainText
Roll d100
```

Lowest acts first.

Break ties at random (the tied characters roll again).

The order remains fixed for the whole encounter.

---

## Per Turn

```PlainText
1 Movement
1 Action
```

---

## Full\-Round Actions

Consume both.

Examples:

```PlainText
Extended Climb
Complex Crafting
Medical Procedures
```

---

## Delay

A character may move later in the initiative order.

The new position becomes permanent.

---

## Ready Action

Choose:

```PlainText
Trigger
+
Action
```

The action occurs when the trigger condition occurs.

---

# Movement and Terrain

The game uses:

```PlainText
Hexes
```

---

## Movement

All characters have:

```PlainText
Movement = 3
```

Creatures have their own Movement (bestiary). Health and load can lower it (see Health States and Encumbrance).

---

## Terrain

### Normal

```PlainText
3 Hexes
```

### Difficult

```PlainText
2 Hexes
```

### Extreme

```PlainText
1 Hex
```

### Impassable

Requires an appropriate skill.

Examples:

```PlainText
Climb
Jump
```

Only the most severe terrain applies: a move that enters any difficult hex counts as difficult for the whole move, and one that enters any extreme hex as extreme.

### Other Movement

The hexes above are for Movement 3. For any other Movement, count it in blocks of 3. Each full block moves 3 hexes on normal ground, 2 on difficult and 1 on extreme. Movement left over (1 or 2) moves that many hexes on normal ground and 1 hex on difficult or extreme ground.

| Movement | Normal | Difficult | Extreme |
| --- | --- | --- | --- |
| 1 | 1 | 1 | 1 |
| 2 | 2 | 1 | 1 |
| 3 | 3 | 2 | 1 |
| 4 | 4 | 3 | 2 |
| 5 | 5 | 3 | 2 |
| 6 | 6 | 4 | 2 |
| 7 | 7 | 5 | 3 |
| 8 | 8 | 5 | 3 |

Example: a Wolf (Movement 4) crosses 3 hexes of scree (difficult) or 2 of deep snow (extreme). A Wounded character (Movement 2) moves 1 hex on either.

### Water

Water is shallow (calm, up to the waist) or deep (over the head, or fast).

| Water | Walkers | Aquatic creatures |
| --- | --- | --- |
| Shallow | Difficult ground | Normal ground |
| Deep | Extreme ground, and a River Crossing Move roll when entering it (encounters rules) | Normal ground |

An Aquatic creature uses its water Movement (bestiary) when its whole move is in water, and its Movement otherwise.

Example: an Alligator (Movement 2, water Movement 4) swims 4 hexes along a river, or crawls 2 hexes up the bank. A character wades 2 hexes through a shallow ford, or makes the River Crossing roll and moves 1 hex into deep water.

---

# Encumbrance

Items occupy Slots. Rate an item's size and weight from 0 to 4; it uses the larger. Tiny items come in bundles of a handful that use 1 Slot. Worn armor counts. The ratings and every item's Slots are in the equipment rules (How Many Slots).

---

## Capacity

```PlainText
10 Slots
```

without penalty.

---

## States

| Slots | State |
| --- | --- |
| 0–5 | Unburdened |
| 6–10 | Loaded |
| 11–15 | Encumbered |
| 16\+ | Overloaded |

---

## Effects

### Encumbered

```PlainText
Lose 1 Movement
```

### Overloaded

Choose one each turn:

```PlainText
One Action
or
One Movement
```

Movement penalties from encumbrance and health add up. Example: a Wounded, Encumbered character loses 2 Movement. Movement never drops below 0.

---

# Equipment Philosophy

Skills determine capability.

Equipment determines effectiveness.

---

# Weapons

| Weapon | Damage | Reach | Range | Actions |
| --- | --- | --- | --- | --- |
| Unarmed | 1 | 1 | \- | Strike |
| Improvised Weapon | 2 | 1 | \- | Strike |
| Rock (Thrown) | 3 | \- | 3 | Throw |
| Dart | 2 | \- | 4 | Throw |
| Flint Knife | 4 | 1 | \- | Strike |
| Staff | 4 | 2 | \- | Strike |
| Sling | 4 | \- | 8 | Throw |
| Spear | 5 | 2 | 5 | Strike, Throw |
| Bow | 5 | \- | 10 | Throw |
| Club | 6 | 1 | \- | Strike |
| Stone Axe | 6 | 1 | \- | Strike |
| Copper Axe | 6 | 1 | \- | Strike |

Copper is no sharper or deadlier than stone, so a copper weapon has the same numbers as its stone version. Copper holds its edge longer and can be mended or recast (see Repair in the crafting rules). Its real worth is status and trade.

---

# Reach

## Reach 1

Adjacent Hex only.

Examples:

```PlainText
Club
Stone Axe
Copper Axe
Flint Knife
Improvised Weapon
Unarmed
```

---

## Reach 2

Up to two hexes away.

Examples:

```PlainText
Staff
Spear
Pole
```

---

# Range

## Within Range

```PlainText
Normal
```

---

## Range \+1 to Range ×2

```PlainText
Difficult (-20)
```

---

## Range ×2 \+1 to Range ×3

```PlainText
Extreme (-40)
```

---

## Beyond Range ×3

Impossible.

---

# Ammunition

The game does not normally track ammunition.

Assume sufficient:

```PlainText
Arrows
Rocks
Darts
Sling Stones
```

unless scarcity is a deliberate scenario element.

---

# Character Sheet

```PlainText
Name:

Concept:

Health: 20
Current Health:

PHYSICAL
Move
Jump
Climb
Sneak
Strike
Throw
Dodge

MENTAL
Track
Survival
Craft
First Aid

SOCIAL
Persuade
Intimidate
Deceive

Armor Kit:
Armor:

Slots Used:

Equipment:

Practice Tracking:
(one field for each skill)

Notes:
```

---

# Creature Design

Creatures use the same rules as characters.

The full creature rules (card format, traits, behavior templates, harvesting, Threat Level) are in the bestiary. A creature's stats already include its stat traits (Giant, Keen Tracker, Powerful, Reach Predator, Swift, Thick Hide, Tough); never apply them again.

---

## Creature Template

```PlainText
Name

Health
Armor
Movement

Skills

Attack
Damage
Reach
Range

Traits
```
---

# Companion Rules

These v0.4 files build on the core rules:

| File | Covers |
| --- | --- |
| rpg v0.4 equipment.md | Items, Slots, armor, kits, starting packages |
| rpg v0.4 crafting.md | Recipes, crafting results, repair, copper |
| rpg v0.4 encounters.md | Encounter design, difficulty, creature behavior, hazards, river crossings |
| rpg v0.4 adventuring.md | Building adventures: generation formula, adventure sheet |
| rpg v0.4 npcs.md | NPC templates, competence tiers, generators |
| rpg v0.4 beastiary.md | Creatures, traits, behavior, harvesting |
| rpg v0.4 threat level.md | Threat Level (TL) and encounter difficulty |
| rpg v0.4 alpine world.md | The setting: seasons, bands, travel, encounter tables, folk signs |
| rpg v0.4 training adventure.md | A first adventure |

---

# Playtest Guidance

Validate:

- Combat pacing
- Damage values
- Armor values
- Opposition effectiveness
- Initiative flow
- Health recovery
- Advancement speed
- Character differentiation
- Creature balance
- Weapon balance

---

# Version History

## v0.1

Initial core mechanics.

## v0.2

Combat, recovery, advancement, movement, terrain.

## v0.3

Character creation, affinities, observation, weapons, creatures.

## v0.3.1

First Canonical Edition. Intended as the master reference for future v0.4 development.

## v0.3.2 and v0.3.3

Health states scale to maximum Health. Tier modifiers move only successful rolls. First Aid once per day per patient. Raising a skill keeps leftover Practice. Health and load Movement penalties add up. Stone Axe, Copper Axe and Flint Knife.

## v0.4

Core rules renamed to v0.4 to match the companion rules, with a list of them. Initiative ties broken at random. First Aid at Normal difficulty by default; Medical Kit noted. Critical and Overloaded choose each turn. Slot ratings summarized. Pointers to hazards, creature Movement and stat traits.


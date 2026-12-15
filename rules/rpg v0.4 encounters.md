# Encounter Design

## Encounter Philosophy

An encounter is any meaningful challenge that tests character capability and creates consequences.

Encounters are not defined by combat. Hunting a mammoth, crossing a flood-swollen river, surviving a blizzard, negotiating with a rival tribe, or escaping a cave collapse are all encounters. The defining feature is not violence, but meaningful decisions made under uncertain conditions.

Primitive RPG avoids encounter-specific subsystems whenever possible. Encounters should emerge naturally from the interaction of creatures, skills, environmental effects, equipment, and player choices. Existing mechanics should solve most situations without introducing additional rules.

The foundation remains:

**Skill → Roll → Margin → Tier → Outcome**

---

## Threat Level (TL)

TL represents a creature's overall combat danger in a toe-to-toe fight.

TL is a guideline rather than a guarantee. Terrain, preparation, equipment, surprise, and tactics frequently influence difficulty as much as raw statistics.

### TL Formula

```text
Offense    = (Strike - 10) x (Damage - 2)          (neither part below 0)

Durability = HP x Dodge Multiplier x (9 + Armor) / 10

TL         = square root of (Offense x Durability / 8), rounded to a whole number
```

| Dodge | Dodge Multiplier |
| --- | --- |
| 0-24 | x1 |
| 25-49 | x1.5 |
| 50-74 | x4 |
| 75+ | x8 |

The baseline person (HP 20, Strike 20, Dodge 20, Damage 6, Armor 1) is **TL 10**. Use the attack skill the unit will actually use (Strike or Throw) as Strike. A unit's TL is a whole number; a side's TL is the sum of its units. Full details are in "rpg v0.4 threat level".

#### Example

Bear (HP 35, Strike 55, Dodge 20, Damage 8, Armor 2):

- Offense = 45 x 6 = 270
- Durability = 35 x 1 x 11 / 10 = 38.5

**TL 36**

---

## Character TL

The same formula is used for player characters.

#### Example

Hunter (HP 20, Strike 25, Dodge 15, Spear Damage 5, Hide Armor 1):

- Offense = 15 x 3 = 45
- Durability = 20 x 1 x 10 / 10 = 20

**TL 11**

Party TL equals the combined TL of all participating characters.

This allows Game Masters to evaluate characters and creatures using the same framework.

---

## Encounter Difficulty

Compare Encounter TL to Party TL (Enemy TL / Party TL).

| Enemy TL / Party TL | Difficulty |
| --- | --- |
| 75% or less | Easy |
| 75% - 90% | Easy to Fair |
| 90% - 110% | Fair |
| 110% - 150% | Dangerous |
| 150% or more | Deadly |

These categories are guidelines.

A Dangerous encounter fought from a strong defensive position may become manageable. An Easy encounter fought while wounded, surprised, or trapped may become deadly.

---

## Solo Encounters

Solo encounters feature a single significant threat.

Examples:

- Bear
- Cave Bear
- Mammoth
- Giant Crocodile
- Terror Bird

A solo creature should remain dangerous because of its existing statistics, traits, behavior, and environment rather than special boss mechanics.

Solo encounters often emphasize:

- Resource management
- Positioning
- Terrain
- Endurance
- Risk assessment

A mammoth may be easier to kill than it is to locate. A cave bear may be more dangerous because of where it lives than because of its statistics.

### Solo Encounter Guidelines

| Enemy TL / Party TL | Difficulty |
| --- | --- |
| 75% or less | Easy |
| 75% - 90% | Easy to Fair |
| 90% - 110% | Fair |
| 110% - 150% | Dangerous |
| 150% or more | Deadly |

A creature that the party cannot hurt (its Dodge is too high for their Strike: they need Strike above 10 against Dodge 25-49, above 30 against Dodge 50-74, above 50 against Dodge 75+) is Deadly whatever its TL says.

---

## Group Encounters

Group encounters feature multiple opponents acting together.

Examples:

- A wolf pack
- Several territorial boars
- Rival hunters
- Predators competing over prey
- Defenders guarding a settlement

Calculate total Encounter TL by adding the TL of all opponents.

#### Example

- Wolf (19)
- Wolf (19)
- Wolf (19)

Encounter TL = **57**

Group encounters are often more dangerous than their Threat totals suggest because multiple opponents can:

- Control more space
- Focus attacks
- Surround targets
- Restrict movement
- Exploit mistakes

Behavior frequently matters more than raw statistics.

---

## Creature Behavior

Behavior determines how creatures pursue goals, choose targets, retreat, and survive.

Two creatures with identical statistics may create dramatically different encounters because of behavioral differences.

### Predator

Predators prioritize:

1. Isolated targets
2. Wounded targets
3. Closest targets

Predators usually retreat at Critical Health.

### Apex Predator

Apex predators prioritize:

1. The largest threat
2. The closest target

They rarely retreat.

### Pack Hunter

Pack Hunters:

- Remain near allies
- Focus attacks on a single target
- Exploit isolated prey

Pack Hunters become increasingly dangerous as their numbers increase.

### Territorial

Territorial creatures fight aggressively within their home range but frequently stop pursuit once intruders withdraw.

### Herd Animal

Herd animals generally avoid combat.

Stampedes, panic, and flight are often more important than their attacks.

---

## Environmental Hazards

Environmental hazards use the existing Difficulty and Tier systems.

A hazard should rarely require a separate subsystem. Most situations can be handled through normal skill checks and consequences.

### Minor Hazards

Examples:

- Dense brush
- Light rain
- Smoke
- Mud
- Calm or shallow river crossings
- Tracking through storms

Effect:

- Difficult (-20)

### Major Hazards

Examples:

- Swollen or fast river crossings
- Blizzards
- Cliffs
- Chasms
- Swamps

Effects:

- Extreme (-40)
- Adverse Environment (-1 Tier)

### Severe Hazards

Examples:

- Wildfires
- Avalanches
- Flash floods
- Cave collapses

Effects:

- Extreme (-40)
- Adverse Environment (-2 Tiers)

Additional consequences should result from Failure Tiers rather than separate mechanics.

### Aids

An aid that suits the hazard (a log or raft for a river, a rope for a cliff or chasm) lowers the difficulty by one step: Extreme to Difficult, Difficult to Normal. The tier penalty stays.

---

## Resolving Hazards

Hazards are resolved using ordinary skill checks.

| Hazard | Typical Skill |
| --- | --- |
| River Crossing | Move |
| Cliff Face | Climb |
| Chasm | Jump |
| Blizzard | Survival |
| Cave Collapse | Move or Climb |
| Tracking Through Storms | Track |
| Escaping Wildfire | Survival or Move |

Apply normal Success and Failure Tiers.

#### Example: River Crossing

A calm or shallow river is a Minor Hazard (Difficult -20). A swollen or fast river is a Major Hazard (Extreme -40, -1 Tier).

A crossing aid (a log, rope or raft) lowers the difficulty by one step (see Aids above):

- Extreme -> Difficult
- Difficult -> Normal

Without an aid, most characters will not make it across.

**Basic Success**
Cross safely.

**Good Success**
Cross quickly or identify a safer route.

**Great Success**
Cross and assist another character.

**Exceptional Success**
Cross and assist multiple companions.

Failure may result in delays, injuries, lost equipment, separation, or other consequences appropriate to the situation.

---

## Multi-Stage Encounters

The most memorable encounters contain several connected challenges.

Rather than presenting a single roll or combat, major encounters should test different skills and decisions over multiple stages.

A common structure is:

1. Discovery
2. Approach
3. Obstacle
4. Climax
5. Resolution

This structure works equally well for exploration, hunting, combat, and social adventures.

---

## Adventure Construction

Most adventures consist of three to five meaningful encounters.

Each encounter should create decisions, consume resources, reveal information, or change the situation.

### Discovery

The characters identify a problem or opportunity.

Common skills:

- Track
- Survival
- Social Skills

### Obstacle

Something blocks progress.

Examples:

- Rivers
- Cliffs
- Dangerous weather
- Rival groups

### Pressure

Resources become strained.

Examples:

- Injury
- Darkness
- Hunger
- Time limits

### Climax

The most significant challenge of the adventure.

Examples:

- Mammoth hunt
- Cave bear confrontation
- Settlement defense
- Dangerous crossing

### Resolution

Consequences occur.

Examples:

- Resource harvesting
- Recovery
- Negotiation
- Returning home

---

## Worked Example: Wolf Pack

#### Party

Four Hunters

Party TL: 44 (four Hunters at TL 11)

#### Opposition

- Wolf (19)
- Wolf (19)
- Wolf (19)

Encounter TL: 57 (ratio 130%: Dangerous)

#### Terrain

Dense forest.

Movement is restricted and visibility is limited.

#### Behavior

The pack remains together and concentrates attacks on isolated characters.

#### Difficulty

Dangerous.

The wolves are not individually powerful, but coordinated attacks and superior positioning can rapidly overwhelm careless hunters.

---

## Worked Example: Mammoth Hunt

### Stage One: Locate the Herd

Track is used to find signs of mammoth activity.

Failure delays the hunt.

### Stage Two: Approach

Sneak is used to close distance without alarming the herd.

Failure alerts the mammoths.

### Stage Three: Cross Dangerous Terrain

A frozen river blocks progress.

Characters rely on Move and Survival to continue safely.

### Stage Four: Combat

The hunters confront a Mammoth.

TL 67.

### Stage Five: Harvest

The hunters recover resources using Track or Survival.

A Hunting Kit grants +1 Tier when harvesting.

The encounter becomes an entire adventure rather than a single combat.

---

## Encounter-Building Worksheet

### Step 1: Determine Purpose

**Encounter Type**

- Combat
- Survival
- Exploration
- Social
- Hunt
- Mixed

**Primary Objective**

____________________________________

**Failure Consequence**

____________________________________

**Success Reward**

____________________________________


---

### Step 2: Calculate Party TL

**Party TL**

____________________________________

---

### Step 3: Build Opposition

| Creature | Quantity | TL | Total |
| --- | --- | --- | --- |
| | | | |
| | | | |
| | | | |

**Encounter TL**

____________________________________

---

### Step 4: Add Terrain

**Terrain**

____________________________________

**Movement**

- Normal
- Difficult
- Extreme
- Impassable

---

### Step 5: Add Environmental Effects

**Difficulty**

- Easy (+20)
- Normal
- Difficult (-20)
- Extreme (-40)

**Environment**

- Advantageous (+1 Tier)
- Neutral
- Adverse (-1 Tier)
- Severe (-2 Tiers)

---

### Step 6: Select Key Skills

Primary Skills:

____________________________________

____________________________________

____________________________________

---

### Step 7: Determine Behavior

**Behavior Template**

____________________________________

**Important Traits**

____________________________________

____________________________________

---

### Step 8: Define Outcomes

How can the characters:

- Succeed?
- Fail?
- Retreat?
- Gain advantage?
- Circumvent the challenge?

____________________________________

____________________________________

---

## Design Principle

Encounter design should expand adventure possibilities without introducing new subsystems.

Whenever possible, encounters should be built from existing creatures, skills, environmental effects, terrain, equipment, traits, and behaviors. The purpose of encounter design is to organize challenges, not replace the core engine.

The foundation remains:

**Skill → Roll → Margin → Tier → Outcome**
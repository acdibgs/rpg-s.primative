# Creature Framework

Creatures use the same rules as characters whenever possible.

A creature is defined by:

- Size
- Health
- Armor
- Movement
- Skills
- Attack
- Damage
- Reach
- Traits
- Behavior
- Harvest Resources

The core process remains unchanged:

**Skill → Roll → Margin → Tier → Outcome**

---

## Creature Card Format

All creatures use the following format. The cards in a setting's bestiary are generated from its creature data (one YAML file per creature, including the attack and the notes): change a creature there, then run npm run build:bestiary. A card lists only the skills the creature has; a creature without Dodge has Dodge 0.

```text
## Creature Name

TL: X
Origin: Native | Exotic
Size: Small | Medium | Large | Huge
Behavior: Behavior Template

Traits
- Trait
- Trait

Stats

Health:
Armor:
Movement:
Damage:
Reach:

Skills

Strike:
Dodge:
Track:
Sneak:
Survival:

Attack

Attack Description

Harvest

Meat:
Hide:
Bones:
Special:

Notes

Brief creature description.
```

---

## Resistance

Creatures use the standard Resistance system.

Resistance is derived from the creature's most appropriate defensive skill and is not recorded separately.

| Skill Value | Resistance |
|------------|------------|
| 0-24 | 0 |
| 25-49 | 1 |
| 50-74 | 2 |
| 75+ | 3 |

Examples:

| Skill | Resistance |
|---------|------------|
| Dodge 40 | 1 |
| Dodge 60 | 2 |
| Strike 55 | 2 |
| Survival 80 | 3 |

---

## Threat Level (TL)

TL represents a creature's overall combat danger.

### Formula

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

### Example

```text
Bear (HP 35, Strike 55, Dodge 20, Damage 8, Armor 2)

Offense    = (55 - 10) x (8 - 2)        = 270
Durability = 35 x 1 x (9 + 2) / 10      = 38.5
TL         = square root of (270 x 38.5 / 8) = 36
```

### Encounter Guidelines

Compare Enemy TL to Party TL.

| Enemy TL / Party TL | Difficulty |
| --- | --- |
| 75% or less | Easy |
| 75% - 90% | Easy to Fair |
| 90% - 110% | Fair |
| 110% - 150% | Dangerous |
| 150% or more | Deadly |

A creature that the party cannot hurt (its Dodge is too high for their Strike: they need Strike above 10 against Dodge 25-49, above 30 against Dodge 50-74, above 50 against Dodge 75+) is Deadly whatever its TL says.

---

## Origin

Each creature is marked **Native** or **Exotic**.

- **Native** creatures live in the setting's world.
- **Exotic** creatures do not. Use them only for legends, far-off lands, or as animals brought in from outside.

---

## Creature Traits

Traits modify existing mechanics rather than creating new subsystems.

Tier modifiers from traits add up (Ambusher and Charger together give +2 Tiers), within the usual limit of +2 or -2.

### Ambusher

If the creature attacks before being detected:

- +1 Tier on the attack

---

### Aquatic

The creature ignores penalties while operating in water.

---

### Camouflaged

Attempts to detect, identify, track, or notice the creature are Difficult.

---

### Charger

If the creature moved at least 2 hexes before attacking:

- +1 Tier on that attack

---

### Climber

The creature treats vertical surfaces as Difficult terrain rather than Impassable terrain.

---

### Fearsome

When first engaged in combat:

- Opponents suffer -1 Tier on their next hostile action against the creature.

---

### Giant

- Health +20
- Movement -1

---

### Herd Animal

While within 3 hexes of at least two other Herd Animals:

- +1 Resistance against Intimidation

---

### Keen Tracker

- Track +20

---

### Pack Hunter

While adjacent to another Pack Hunter:

- +1 Resistance

---

### Powerful

- Damage +2

---

### Reach Predator

- Reach +1

---

### Swift

- Movement +1

---

### Thick Hide

- Armor +1

---

### Tough

- Health +10

---

### Venomous

Successful attacks inflict Venom.

At the end of the encounter the victim rolls Survival or First Aid.

Apply the normal Failure Tier.

| Failure Tier | Effect |
|-------------|---------|
| Minor Failure | Lose 1 Health |
| Failure | Lose 2 Health |
| Major Failure | Lose 4 Health |
| Critical Failure | Lose 4 Health; become Incapacitated if currently Critical |

A successful roll negates all effects.

An Incapacitated victim does not roll: the venom kills them.

Venom is one condition: the victim rolls once at the end of the encounter, however many times they were bitten.

---

## Behavior Templates

Behavior templates guide creature tactics.

Health words use the Health States (scaled to the creature's maximum Health): a **wounded** target is Wounded, Critical or Incapacitated; a **healthy** target is Healthy; **injured** means below maximum Health.

### Predator

Target Priority:

1. Isolated target
2. Wounded target
3. Closest target

Retreat at Critical Health.

---

### Apex Predator

Target Priority:

1. Largest threat
2. Closest target

Never retreats unless alone and Critical.

---

### Pack Hunter

Remain adjacent whenever possible.

Focus attacks on a single target.

Retreat when over half the pack is incapacitated.

---

### Herd Animal

Avoid combat whenever possible.

Flee if:

- Leader dies
- Half the herd is injured
- Fire is present

---

### Territorial

Fight aggressively while inside territory.

Will not pursue once intruders leave the territory.

---

### Scavenger

Avoid healthy targets.

Attack only:

- Wounded prey
- Incapacitated prey
- Isolated prey

---

### Protector

Defends:

- Young
- Mate
- Nest
- Lair

Will not retreat while what it protects remains threatened.

---

## Harvesting

A creature's harvest is what it gives when it is taken: its card lists the normal yield. The roll is in the harvesting rules, for settings that use them.

---

## Design Principle

The Creature Framework should expand creature variety without introducing new subsystems.

Whenever possible, creatures should use existing rules from the core engine.

The foundation remains:

**Skill → Roll → Margin → Tier → Outcome**

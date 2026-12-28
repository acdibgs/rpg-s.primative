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

All creatures use the following format. The cards in the Bestiary below are generated from the creature data (settings/primitive/data/creatures, one YAML file per creature, including the attack and the notes): change a creature there, then run npm run build:bestiary. A card lists only the skills the creature has; a creature without Dodge has Dodge 0.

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

- **Native** creatures live in the Alpine world of the Copper Age setting (see "rpg v0.4 alpine world").
- **Exotic** creatures do not (they are Ice Age, tropical or distant animals). Use them only for legends, far-off lands, or settings outside the Alps, or as animals brought in from outside (the Horse, led over the passes by raiders).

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

Harvesting uses:

**Track or Survival → Roll → Margin → Tier → Outcome**

A Hunting Kit grants +1 Tier when harvesting.

### Harvest Results

| Result | Outcome |
|----------|---------|
| Failure | No useful resources recovered |
| Basic Success | Normal yield |
| Good Success | Increase one harvested resource by 1 |
| Great Success | Increase up to two harvested resources by 1 each |
| Exceptional Success | Increase up to three harvested resources by 1 each |

---

### Resource Types

#### Meat

Food, preservation, trade goods.

#### Hide

Armor, leatherworking, shelter materials. One Hide is a deer-sized raw hide. It must be prepared before crafting and spoils after 3 days (see Crafting).

#### Bones

Tools, weapons, needles, decoration.

#### Feathers

Insulation, decoration, fletching.

#### Venom

Medicine, poison, trade.

#### Horns

Crafting and trade materials.

#### Tusks

Crafting and trade materials.

#### Antlers

Crafting and trade materials.

#### Fangs

Crafting and trade materials.

---

## Design Principle

The Creature Framework should expand creature variety without introducing new subsystems.

Whenever possible, creatures should use existing rules from the core engine.

The foundation remains:

**Skill → Roll → Margin → Tier → Outcome**

# Bestiary

<!-- BESTIARY START: generated from settings/primitive/data/creatures by npm run build:bestiary. Edit the YAML, not these cards. -->

*Creatures by TL*

```
Chamois             11   Native
Ibex                16   Native
Snake               17   Native
Lynx                18   Native
Wolf                19   Native
Red Deer            23   Native
Horse               27   Exotic
Komodo Dragon       28   Exotic
Aurochs             29   Native
Moa                 30   Exotic
Boar                32   Native
Alligator           35   Exotic
Bear                36   Native
Wild Cat            36   Native
Giant Hyena         38   Exotic
Cave Bear           54   Exotic
Terror Bird         60   Exotic
Cave Lion           61   Exotic
Giant Crocodile     63   Exotic
Terror Moa          64   Exotic
Mammoth             67   Exotic
Dire Wolf Alpha     70   Exotic
Saber-Toothed Cat   73   Exotic
Short-Faced Bear    78   Exotic
```

## Chamois

TL: 11
Origin: Native
Size: Small
Behavior: Herd Animal

Traits
- Herd Animal
- Climber
- Swift

Stats

Health: 14
Armor: 0
Movement: 5
Damage: 3
Reach: 1

Skills

Strike: 30
Dodge: 45

Attack

Hooked Horns

Harvest

Meat: 1
Hide: 1
Horns: 1

Notes

Agile mountain antelope. Flees first and fights only when trapped.

---

## Ibex

TL: 16
Origin: Native
Size: Medium
Behavior: Herd Animal

Traits
- Herd Animal
- Climber

Stats

Health: 22
Armor: 0
Movement: 4
Damage: 4
Reach: 1

Skills

Strike: 35
Dodge: 40

Attack

Horns

Harvest

Meat: 2
Hide: 1
Horns: 1
Bones: 1

Notes

Wild mountain goat of the high rock. Defends itself with horns when cornered.

---

## Snake

TL: 17
Origin: Native
Size: Small
Behavior: Predator

Traits
- Venomous
- Ambusher

Stats

Health: 8
Armor: 0
Movement: 3
Damage: 4
Reach: 1

Skills

Strike: 50
Dodge: 50
Sneak: 60

Attack

Bite

Harvest

Meat: 1
Hide: 1
Venom: 1

Notes

Small predator that relies on stealth and venom.

---

## Lynx

TL: 18
Origin: Native
Size: Medium
Behavior: Predator

Traits
- Ambusher

Stats

Health: 15
Armor: 0
Movement: 5
Damage: 4
Reach: 1

Skills

Strike: 55
Dodge: 45
Track: 50
Sneak: 65

Attack

Claws and Bite

Harvest

Meat: 1
Hide: 1

Notes

Solitary forest cat. Hunts from cover and avoids people unless hungry.

---

## Wolf

TL: 19
Origin: Native
Size: Medium
Behavior: Pack Hunter

Traits
- Pack Hunter
- Keen Tracker

Stats

Health: 18
Armor: 0
Movement: 4
Damage: 5
Reach: 1

Skills

Strike: 50
Dodge: 40
Track: 60

Attack

Bite

Harvest

Meat: 1
Hide: 1
Bones: 1

Notes

Dangerous in groups.

---

## Red Deer

TL: 23
Origin: Native
Size: Large
Behavior: Herd Animal

Traits
- Herd Animal

Stats

Health: 30
Armor: 0
Movement: 5
Damage: 5
Reach: 1

Skills

Strike: 40
Dodge: 35

Attack

Antlers

Harvest

Meat: 3
Hide: 2
Antlers: 1
Bones: 1

Notes

Forest and meadow deer. Stags are dangerous in autumn.

---

## Horse

TL: 27
Origin: Exotic
Size: Large
Behavior: Herd Animal

Traits
- Swift
- Herd Animal

Stats

Health: 35
Armor: 1
Movement: 6
Damage: 6
Reach: 1

Skills

Strike: 35
Dodge: 30

Attack

Kick and Bite

Harvest

Meat: 4
Hide: 2
Bones: 2

Notes

Not from the Alps. Raiders lead pack horses over the passes; to the valley folk it is a creature of legend. Pack animal only (no riding rules). Bolts from danger and kicks when cornered.

---

## Komodo Dragon

TL: 28
Origin: Exotic
Size: Large
Behavior: Predator

Traits
- Venomous

Stats

Health: 28
Armor: 1
Movement: 3
Damage: 7
Reach: 1

Skills

Strike: 55

Attack

Bite

Harvest

Meat: 2
Hide: 2
Venom: 1

Notes

Aggressive predator with a dangerous venomous bite.

---

## Aurochs

TL: 29
Origin: Native
Size: Large
Behavior: Territorial

Traits
- Charger
- Powerful

Stats

Health: 45
Armor: 1
Movement: 3
Damage: 9
Reach: 1

Skills

Strike: 45
Dodge: 15

Attack

Horns

Harvest

Meat: 5
Hide: 3
Horns: 1
Bones: 2

Notes

Wild ancestor of cattle. Aggressive when threatened and hard to stop once it charges.

---

## Moa

TL: 30
Origin: Exotic
Size: Large
Behavior: Herd Animal

Traits
- Swift
- Herd Animal

Stats

Health: 30
Armor: 0
Movement: 5
Damage: 7
Reach: 2

Skills

Strike: 45
Dodge: 40
Survival: 40

Attack

Kick

Harvest

Meat: 4
Bones: 1
Feathers: 2

Notes

Large flightless bird. Usually flees danger but can deliver powerful kicks.

---

## Boar

TL: 32
Origin: Native
Size: Medium
Behavior: Territorial

Traits
- Charger

Stats

Health: 25
Armor: 1
Movement: 3
Damage: 7
Reach: 1

Skills

Strike: 55
Dodge: 30

Attack

Tusks

Harvest

Meat: 2
Hide: 1
Tusks: 1

Notes

Aggressive when threatened.

---

## Alligator

TL: 35
Origin: Exotic
Size: Large
Behavior: Predator

Traits
- Aquatic
- Ambusher
- Thick Hide

Stats

Health: 30
Armor: 3
Movement: 2 (Land)
Movement: 4 (Water)
Damage: 8
Reach: 1

Skills

Strike: 55
Sneak: 50

Attack

Bite

Harvest

Meat: 3
Hide: 3
Bones: 1

Notes

Deadly near water and often attacks from concealment.

---

## Bear

TL: 36
Origin: Native
Size: Large
Behavior: Territorial

Traits
- Powerful

Stats

Health: 35
Armor: 2
Movement: 3
Damage: 8
Reach: 1

Skills

Strike: 55
Dodge: 20
Track: 35
Survival: 60

Attack

Claws

Harvest

Meat: 3
Hide: 2
Bones: 1

Notes

Large omnivore that dominates local territory.

---

## Wild Cat

TL: 36
Origin: Native
Size: Medium
Behavior: Predator

Traits
- Ambusher
- Swift

Stats

Health: 18
Armor: 0
Movement: 4
Damage: 6
Reach: 1

Skills

Strike: 50
Dodge: 60
Sneak: 70

Attack

Claws

Harvest

Meat: 1
Hide: 1
Bones: 1

Notes

Fast solitary hunter.

---

## Giant Hyena

TL: 38
Origin: Exotic
Size: Large
Behavior: Scavenger

Traits
- Powerful
- Keen Tracker

Stats

Health: 30
Armor: 1
Movement: 3
Damage: 7
Reach: 1

Skills

Strike: 60
Dodge: 40
Track: 70

Attack

Bite

Harvest

Meat: 3
Hide: 2
Bones: 1

Notes

Often follows larger predators, but a hungry giant hyena is dangerous in its own right.

---

## Cave Bear

TL: 54
Origin: Exotic
Size: Huge
Behavior: Apex Predator

Traits
- Tough
- Powerful

Stats

Health: 45
Armor: 3
Movement: 3
Damage: 10
Reach: 1

Skills

Strike: 65
Dodge: 20
Track: 40
Survival: 60

Attack

Claws

Harvest

Meat: 4
Hide: 3
Bones: 2

Notes

Massive prehistoric bear adapted to harsh environments. Highly territorial and rarely retreats once engaged. A single Cave Bear can threaten an entire hunting party.

---

## Terror Bird

TL: 60
Origin: Exotic
Size: Huge
Behavior: Predator

Traits
- Fearsome
- Reach Predator
- Powerful

Stats

Health: 40
Armor: 1
Movement: 5
Damage: 10
Reach: 2

Skills

Strike: 70
Dodge: 40

Attack

Beak and Talons

Harvest

Meat: 5
Bones: 2
Feathers: 3

Notes

A giant predatory flightless bird. Faster and more aggressive than a Terror Moa.

---

## Cave Lion

TL: 61
Origin: Exotic
Size: Large
Behavior: Predator

Traits
- Ambusher
- Swift

Stats

Health: 30
Armor: 1
Movement: 5
Damage: 7
Reach: 1

Skills

Strike: 60
Dodge: 60
Sneak: 70

Attack

Claws

Harvest

Meat: 3
Hide: 2
Bones: 1

Notes

Fast and aggressive predator capable of bringing down very large prey.

---

## Giant Crocodile

TL: 63
Origin: Exotic
Size: Huge
Behavior: Predator

Traits
- Aquatic
- Ambusher
- Thick Hide

Stats

Health: 50
Armor: 4
Movement: 2 (Land)
Movement: 5 (Water)
Damage: 11
Reach: 2

Skills

Strike: 65
Sneak: 60

Attack

Crushing Bite

Harvest

Meat: 5
Hide: 4
Bones: 2

Notes

Massive river predator capable of dragging even mammoths' calves into the water.

---

## Terror Moa

TL: 64
Origin: Exotic
Size: Huge
Behavior: Territorial

Traits
- Giant
- Charger
- Fearsome

Stats

Health: 50
Armor: 1
Movement: 5
Damage: 10
Reach: 2

Skills

Strike: 65
Dodge: 40

Attack

Crushing Kick

Harvest

Meat: 6
Bones: 2
Feathers: 4

Notes

Rare giant moa. Aggressive, territorial, and capable of killing experienced hunters.

---

## Mammoth

TL: 67
Origin: Exotic
Size: Huge
Behavior: Herd Animal

Traits
- Giant
- Herd Animal

Stats

Health: 60
Armor: 3
Movement: 2
Damage: 12
Reach: 2

Skills

Strike: 60

Attack

Tusks

Harvest

Meat: 10
Hide: 5
Bones: 5
Tusks: 2

Notes

Enormous herd animal and major source of food and materials.

---

## Dire Wolf Alpha

TL: 70
Origin: Exotic
Size: Large
Behavior: Pack Hunter

Traits
- Pack Hunter
- Fearsome
- Keen Tracker

Stats

Health: 30
Armor: 1
Movement: 4
Damage: 8
Reach: 1

Skills

Strike: 65
Dodge: 50
Track: 80

Attack

Bite

Harvest

Meat: 3
Hide: 2
Bones: 1

Notes

Leader of a dire wolf pack. More dangerous than an individual wolf because it coordinates the hunt.

---

## Saber-Toothed Cat

TL: 73
Origin: Exotic
Size: Large
Behavior: Predator

Traits
- Ambusher
- Fearsome

Stats

Health: 32
Armor: 1
Movement: 4
Damage: 8
Reach: 1

Skills

Strike: 65
Dodge: 60
Track: 50
Sneak: 70

Attack

Fangs

Harvest

Meat: 3
Hide: 2
Bones: 1
Fangs: 2

Notes

Powerful ambush predator that specializes in killing large prey with a single devastating strike.

---

## Short-Faced Bear

TL: 78
Origin: Exotic
Size: Huge
Behavior: Apex Predator

Traits
- Tough
- Fearsome
- Powerful

Stats

Health: 50
Armor: 3
Movement: 4
Damage: 11
Reach: 1

Skills

Strike: 70
Dodge: 30
Track: 50
Survival: 70

Attack

Claws

Harvest

Meat: 5
Hide: 4
Bones: 2

Notes

One of the most terrifying land predators of the age. Hunters rarely challenge one intentionally.

---

<!-- BESTIARY END -->

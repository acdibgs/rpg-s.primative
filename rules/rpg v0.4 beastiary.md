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

All creatures use the following format.

```text
## Creature Name

Threat: X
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

## Threat Rating

Threat represents a creature's overall combat danger.

### Formula

```text
Threat = (Health ÷ 10) + Armor + Damage + Dodge Resistance + Attack Resistance
```

Round Health down before calculating.

Dodge Resistance uses Dodge. Attack Resistance uses the higher of Strike or Throw. A missing skill counts as 0.

### Example

```text
Bear

Health 35  = 3
Armor 2    = 2
Damage 8   = 8
Dodge 20   = 0
Strike 55  = 2

Threat = 15
```

### Encounter Guidelines

| Threat Difference | Difficulty |
|------------------|------------|
| -5 or less | Easy |
| Equal | Fair |
| +5 | Dangerous |
| +10 or more | Deadly |

---

## Creature Traits

Traits modify existing mechanics rather than creating new subsystems.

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
| Critical Failure | Become Incapacitated if currently Critical |

A successful roll negates all effects.

---

## Behavior Templates

Behavior templates guide creature tactics.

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

Armor, leatherworking, shelter materials.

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

---

## Design Principle

The Creature Framework should expand creature variety without introducing new subsystems.

Whenever possible, creatures should use existing rules from the core engine.

The foundation remains:

**Skill → Roll → Margin → Tier → Outcome**

# Bestiary

*Creatures by Threat*

```
Snake             8
Wolf              9
Wild Cat          11
Moa               12
Komodo Dragon     12
Boar              13
Giant Hyena       14
Cave Lion         15
Bear              15
Saber Cat         16
Dire Wolf Alpha   16
Alligator         16
Terror Bird       18
Terror Moa        19
Cave Bear         19
Short-Faced Bear  22
Giant Crocodile   22
Mammoth           23
```

## Snake

Threat: 8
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
Track: —
Sneak: 60
Survival: —

Attack

Bite

Harvest

Meat: 1
Hide: 1
Venom: 1

Notes

Small predator that relies on stealth and venom.

---

## Wild Cat

Threat: 11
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
Track: —
Sneak: 70
Survival: —

Attack

Claws

Harvest

Meat: 1
Hide: 1
Bones: 1

Notes

Fast solitary hunter.

---

## Wolf

Threat: 9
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
Sneak: —
Survival: —

Attack

Bite

Harvest

Meat: 1
Hide: 1
Bones: 1

Notes

Dangerous in groups.

---

## Boar

Threat: 13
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
Track: —
Sneak: —
Survival: —

Attack

Tusks

Harvest

Meat: 2
Hide: 1
Tusks: 1

Notes

Aggressive when threatened.

---

## Bear

Threat: 15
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

## Cave Bear

Threat: 19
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

## Alligator

Threat: 16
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

## Komodo Dragon

Threat: 12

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

## Mammoth

Threat: 23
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

## Moa

Threat: 12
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

## Terror Moa

Threat: 19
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

## Saber-Toothed Cat

Threat: 16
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
Sneak: 70
Track: 50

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

## Dire Wolf Alpha

Threat: 16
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

## Cave Lion

Threat: 15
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

## Giant Hyena

Threat: 14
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

## Terror Bird

Threat: 18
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

## Short-Faced Bear

Threat: 22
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

## Giant Crocodile

Threat: 22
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
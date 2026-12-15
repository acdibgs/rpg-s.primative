# Threat Level (TL)

Status: Recommended plan. Replaces the Threat formula in the v0.4 bestiary, encounters and adventuring files.

Baseline person: HP 20, Strike 20, Dodge 20, Damage 6, Armor 1. The baseline person is **TL 10**.

---

## Purpose

Threat Level estimates how strong a unit or a side is in a toe-to-toe fight, so a GM can judge whether an encounter is Easy, Fair, Dangerous or Deadly.

It assumes no strategy, movement, range or creature behavior. It reflects the combat rules as they stand in the v0.52 simulator: initiative rolled once, random targets, resistance reducing success tiers, armor reducing damage.

Strength is **Offense x Durability**. A unit that hits twice as hard and lasts twice as long is four times as strong as an equal unit, not twice. The formula below keeps that structure and still lets TL be added up across a side.

---

## Formula

```text
Offense    = (Strike - 10) x (Damage - 2)          (neither part below 0)

Durability = HP x Dodge Multiplier x (9 + Armor) / 10

Unit TL    = square root of (Offense x Durability / 8), rounded to a whole number

Side TL    = sum of its unit TLs
```

### Dodge Multiplier

| Dodge | Multiplier |
|---|---|
| 0-24 | x1 |
| 25-49 | x1.5 |
| 50-74 | x4 |
| 75+ | x8 |

### Notes

- For a creature or character that attacks with Throw, use the attack skill that will actually be used as Strike.
- Use current Health when evaluating a wounded unit.
- Round only the unit TL. Add the rounded values for the side.

---

## Worked Examples

```text
Baseline person
Offense    = (20 - 10) x (6 - 2)        = 40
Durability = 20 x 1 x (9 + 1) / 10      = 20
TL         = square root of (40 x 20 / 8) = 10

Wolf (HP 18, Strike 50, Dodge 40, Damage 5, Armor 0)
Offense    = (50 - 10) x (5 - 2)        = 120
Durability = 18 x 1.5 x (9 + 0) / 10    = 24.3
TL         = square root of (120 x 24.3 / 8) = 19
```

---

## Reading the Result

Compare Enemy TL to Party TL. No exponent is needed.

| Enemy TL / Party TL | Difficulty | How often the party actually wins |
|---|---|---|
| 75% or less | Easy | about 93% or more |
| 75% - 90% | Easy to Fair | about 76% |
| 90% - 110% | Fair | about 46% |
| 110% - 125% | Dangerous | about 24% |
| 125% - 150% | Dangerous | about 10% |
| 150% or more | Deadly | under 2% |

Example: 4 baseline people (TL 40) against 3 wolves (TL 57) is a ratio of 143%. The party wins about 1 fight in 10.

These percentages come from simulated fights of 1 to 5 units per side. Treat them as guidelines. Equal TL does not guarantee an even fight.

---

## Person-Equivalents

TL / 10 estimates how many baseline people are needed to beat a creature about half the time.

Test: for each creature, teams of 1, 2, 3 ... baseline people were simulated 5,000 times per team size. The team size where the win rate crosses 50% was interpolated.

| Creature | Baseline people for 50/50 | TL / 10 | Difference |
|---|---|---|---|
| Wolf | 1.96 | 1.9 | -3% |
| Komodo Dragon | 2.49 | 2.8 | +13% |
| Moa | 3.04 | 3.0 | -2% |
| Bear | 3.13 | 3.6 | +15% |
| Alligator | 3.31 | 3.5 | +5% |
| Boar | 3.41 | 3.3 | -5% |
| Giant Hyena | 3.91 | 3.8 | -4% |
| Cave Bear | 5.49 | 5.5 | -1% |
| Terror Bird | 6.27 | 6.0 | -4% |
| Mammoth | 6.33 | 6.7 | +6% |
| Terror Moa | 6.75 | 6.4 | -5% |
| Giant Crocodile | 7.11 | 6.3 | -11% |
| Short-Faced Bear | 9.51 | 7.8 | -18% |

Average difference 7%, worst 18%.

### Cannot Hit

Baseline people cannot hurt Snake, Wild Cat, Cave Lion, Saber Cat or Dire Wolf Alpha. No number of them wins. Their Dodge needs a success margin of 30, and Strike 20 cannot produce it.

TL does not capture this. Before relying on TL, check whether the attackers can hit at all:

| Defender's Dodge | Attacker needs Strike above |
|---|---|
| 25-49 | 10 |
| 50-74 | 30 |
| 75+ | 50 |

If a side's units cannot reach that Strike, treat the matchup as one-sided regardless of TL.

---

## Bestiary Values

| Creature | Old TL | New TL |
|---|---|---|
| Snake | 8 | 17 |
| Wolf | 9 | 19 |
| Moa | 12 | 30 |
| Boar | 13 | 32 |
| Komodo Dragon | 12 | 28 |
| Alligator | 16 | 35 |
| Bear | 15 | 36 |
| Wild Cat | 11 | 36 |
| Giant Hyena | 14 | 38 |
| Cave Bear | 19 | 54 |
| Terror Bird | 18 | 60 |
| Cave Lion | 15 | 61 |
| Giant Crocodile | 22 | 63 |
| Terror Moa | 19 | 64 |
| Mammoth | 23 | 67 |
| Dire Wolf Alpha | 16 | 70 |
| Saber-Toothed Cat | 16 | 73 |
| Short-Faced Bear | 22 | 78 |

---

## Why the Old Formula Was Replaced

The old formula was Health / 10 + Armor + Damage + Dodge Resistance + Attack Resistance.

- It added where combat multiplies. Offense and durability compound.
- It counted Armor and Dodge as flat points. Dodge can cut incoming hits to almost nothing.
- Strike counted for at most 3 points, though it sets how often a unit hits.
- In a test with three wolves on one side, sides that were truly even ranged from 1.6 to 1.9 times the wolves' old TL. With the new formula they ranged from 0.88 to 0.95.

Accuracy over 20,000 simulated matchups, measured by how often the formula named the right winner:

| Formula | Random matchups | Parties vs. creatures |
|---|---|---|
| Old TL | 89% | 69% |
| New TL | 96% | 97% |

The Dodge Multiplier is the largest single improvement. Armor adds only a little.

---

## Limits

- Fitted to the current combat rules. If initiative, targeting, resistance, damage or armor rules change, refit the constants (the -10, -2, the Dodge multipliers, and the divisor of 8) with the simulator.
- Ignores movement, range, terrain, behavior and tactics.
- Short-Faced Bear is the weakest fit (TL/10 is 18% below the simulated value). Bear and Komodo Dragon are over by 13-15%.
- The Cannot Hit check above is separate from TL.

---

## Re-checking the Formula

1. Run the combat simulator for each creature against 1, 2, 3 ... baseline people, with enough simulations (5,000 or more) per size.
2. Interpolate where the win rate crosses 50%.
3. Compare with TL / 10.

A large or growing gap means the constants need refitting.

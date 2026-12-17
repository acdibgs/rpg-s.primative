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

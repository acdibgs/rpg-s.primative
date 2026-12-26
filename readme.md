primitive-rpg/

├─ schemas/
│
│  ├─ core/
│  │  ├─ action.schema.json
│  │  ├─ roll.schema.json
│  │  ├─ tier.schema.json
│  │  ├─ outcome.schema.json
│  │  ├─ effect.schema.json
│  │  ├─ rule.schema.json
│  │  ├─ condition.schema.json
│  │  └─ behavior.schema.json
│  │
│  ├─ actors/
│  │  ├─ character.schema.json
│  │  ├─ npc.schema.json
│  │  └─ creature.schema.json
│  │
│  ├─ equipment/
│  │  ├─ item.schema.json
│  │  ├─ weapon.schema.json
│  │  ├─ armor.schema.json
│  │  ├─ toolkit.schema.json
│  │  └─ resource.schema.json
│  │
│  ├─ crafting/
│  │  ├─ recipe.schema.json
│  │  └─ project.schema.json
│  │
│  ├─ encounters/
│  │  ├─ encounter.schema.json
│  │  ├─ hazard.schema.json
│  │  └─ environment.schema.json
│  │
│  └─ adventures/
│     ├─ adventure.schema.json
│     └─ scene.schema.json
│
├─ data/
│
│  ├─ skills/
│  │  └─ skills.yaml
│  │
│  ├─ traits/
│  │  └─ traits.yaml
│  │
│  ├─ behaviors/
│  │  └─ behaviors.yaml
│  │
│  ├─ rules/
│  │  ├─ combat.yaml
│  │  ├─ resistance.yaml
│  │  ├─ recovery.yaml
│  │  ├─ advancement.yaml
│  │  ├─ encumbrance.yaml
│  │  ├─ movement.yaml
│  │  └─ environment.yaml
│  │
│  ├─ equipment/
│  │  ├─ weapons.yaml
│  │  ├─ armor.yaml
│  │  ├─ toolkits.yaml
│  │  ├─ utilities.yaml
│  │  └─ resources.yaml
│  │
│  ├─ creatures/
│  │  ├─ wolf.yaml
│  │  ├─ bear.yaml
│  │  ├─ boar.yaml
│  │  └─ mammoth.yaml
│  │
│  ├─ npc_templates/
│  │  ├─ commoner.yaml
│  │  ├─ hunter.yaml
│  │  ├─ warrior.yaml
│  │  ├─ leader.yaml
│  │  ├─ merchant.yaml
│  │  └─ specialist.yaml
│  │
│  ├─ crafting/
│  │  └─ recipes.yaml
│  │
│  ├─ hazards/
│  │  └─ hazards.yaml
│  │
│  ├─ encounters/
│  │  └─ sample_encounters.yaml
│  │
│  └─ adventures/          (one folder per adventure, CR-020)
│     └─ lost_hunter/
│        ├─ adventure.yaml
│        ├─ encounters.yaml
│        └─ handout.md      (the players' handout; page src/lost-hunter.html)
│
├─ engine/
│  ├─ resolver/
│  ├─ generators/
│  ├─ simulator/
│  └─ validators/
│
└─ tests/
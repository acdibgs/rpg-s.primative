// Node only: read the rules YAML (core/data/rules and the setting's modules, see layout.js) into the rules object the engine needs.
//   const engine = require("./engine").create(require("./load-rules")());
const layout = require("./layout");

const RULE_FILES = {
  resolution: "rules/resolution.yaml",
  resistance: "rules/resistance.yaml",
  combat: "rules/combat.yaml",
  recovery: "rules/recovery.yaml",
  creation: "rules/creation.yaml",
  advancement: "rules/advancement.yaml",
  encumbrance: "rules/encumbrance.yaml",
  harvesting: "rules/harvesting.yaml",
  crafting: "crafting/recipes.yaml",
  hazards: "hazards/hazards.yaml",
  traits: "traits/traits.yaml",
  behaviors: "behaviors/behaviors.yaml",
  threatLevel: "rules/threat_level.yaml",
  firearms: "rules/firearms.yaml",
  mounts: "rules/mounts.yaml"
};

// These belong to a rule module: a setting without it (or the core alone) has no such rules.
const MODULE_OF = { harvesting: "wilderness", hazards: "wilderness", crafting: "crafting", firearms: "firearms", mounts: "mounts" };

function loadRules(L = layout) {
  const rules = {};
  for (const [key, file] of Object.entries(RULE_FILES)) {
    if (!MODULE_OF[key] || L.setting.modules.includes(MODULE_OF[key])) rules[key] = L.readYaml(file);
  }
  return rules;
}

// Equipment catalog: item id -> item (weapons, armor, toolkits, utilities,
// resources), for slotsCarried().
const CATALOG_FILES = {
  "weapons.yaml": "weapons", "armor.yaml": "armor", "toolkits.yaml": "toolkits",
  "utilities.yaml": "utilities", "resources.yaml": "resources"
};

function loadCatalog(L = layout) {
  const catalog = {};
  for (const [file, key] of Object.entries(CATALOG_FILES)) {
    if (!L.has("equipment/" + file)) continue;   // e.g. a setting without armor
    for (const item of L.readYaml("equipment/" + file)[key]) {
      if (catalog[item.id]) throw new Error("Duplicate item id " + item.id);
      catalog[item.id] = item;
    }
  }
  return catalog;
}

module.exports = loadRules;
module.exports.RULE_FILES = RULE_FILES;
module.exports.MODULE_OF = MODULE_OF;
module.exports.loadCatalog = loadCatalog;

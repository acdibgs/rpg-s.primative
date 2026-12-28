// Node only: read the rules YAML (core/data/rules and the setting's modules, see layout.js) into the rules object the engine needs.
//   const engine = require("./engine").create(require("./load-rules")());
const layout = require("./layout");

const RULE_FILES = {
  resolution: "rules/resolution.yaml",
  resistance: "rules/resistance.yaml",
  combat: "rules/combat.yaml",
  recovery: "rules/recovery.yaml",
  advancement: "rules/advancement.yaml",
  encumbrance: "rules/encumbrance.yaml",
  harvesting: "rules/harvesting.yaml",
  crafting: "crafting/recipes.yaml",
  hazards: "hazards/hazards.yaml",
  traits: "traits/traits.yaml",
  behaviors: "behaviors/behaviors.yaml",
  threatLevel: "rules/threat_level.yaml"
};

function loadRules(L = layout) {
  const rules = {};
  for (const [key, file] of Object.entries(RULE_FILES)) {
    rules[key] = L.readYaml(file);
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
    for (const item of L.readYaml("equipment/" + file)[key]) {
      if (catalog[item.id]) throw new Error("Duplicate item id " + item.id);
      catalog[item.id] = item;
    }
  }
  return catalog;
}

module.exports = loadRules;
module.exports.RULE_FILES = RULE_FILES;
module.exports.loadCatalog = loadCatalog;

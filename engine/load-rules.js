// Node only: read app/data/rules/*.yaml into the rules object the engine needs.
//   const engine = require("./engine").create(require("./load-rules")());
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const RULE_FILES = {
  resolution: "resolution.yaml",
  resistance: "resistance.yaml",
  combat: "combat.yaml",
  recovery: "recovery.yaml",
  advancement: "advancement.yaml",
  encumbrance: "encumbrance.yaml",
  harvesting: "harvesting.yaml",
  crafting: "../crafting/recipes.yaml",
  hazards: "../hazards/hazards.yaml",
  traits: "../traits/traits.yaml",
  behaviors: "../behaviors/behaviors.yaml",
  threatLevel: "threat_level.yaml"
};

function loadRules(rulesDir = path.join(__dirname, "..", "app", "data", "rules")) {
  const rules = {};
  for (const [key, file] of Object.entries(RULE_FILES)) {
    rules[key] = yaml.load(fs.readFileSync(path.join(rulesDir, file), "utf8"));
  }
  return rules;
}

// Equipment catalog: item id -> item (weapons, armor, toolkits, utilities,
// resources), for slotsCarried().
const CATALOG_FILES = {
  "weapons.yaml": "weapons", "armor.yaml": "armor", "toolkits.yaml": "toolkits",
  "utilities.yaml": "utilities", "resources.yaml": "resources"
};

function loadCatalog(equipmentDir = path.join(__dirname, "..", "app", "data", "equipment")) {
  const catalog = {};
  for (const [file, key] of Object.entries(CATALOG_FILES)) {
    for (const item of yaml.load(fs.readFileSync(path.join(equipmentDir, file), "utf8"))[key]) {
      if (catalog[item.id]) throw new Error("Duplicate item id " + item.id);
      catalog[item.id] = item;
    }
  }
  return catalog;
}

module.exports = loadRules;
module.exports.RULE_FILES = RULE_FILES;
module.exports.loadCatalog = loadCatalog;

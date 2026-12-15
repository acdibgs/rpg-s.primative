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
  threatLevel: "threat_level.yaml"
};

function loadRules(rulesDir = path.join(__dirname, "..", "app", "data", "rules")) {
  const rules = {};
  for (const [key, file] of Object.entries(RULE_FILES)) {
    rules[key] = yaml.load(fs.readFileSync(path.join(rulesDir, file), "utf8"));
  }
  return rules;
}

module.exports = loadRules;
module.exports.RULE_FILES = RULE_FILES;

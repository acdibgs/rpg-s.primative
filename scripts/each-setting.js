// Runs a script once for every setting (each folder in settings/, CR-025), the default first:
//   node scripts/each-setting.js scripts/check-data.js [arguments]
// The script finds its setting in RPG_SETTING (engine/layout.js). Set RPG_SETTING yourself to run only that one.
"use strict";
const { spawnSync } = require("child_process");
const { settingIds } = require("../engine/layout");

const ids = process.env.RPG_SETTING ? [process.env.RPG_SETTING] : settingIds();
let failed = [];
for (const id of ids) {
  if (ids.length > 1) console.log(`\n=== Setting: ${id} ===`);
  const r = spawnSync(process.execPath, process.argv.slice(2), { stdio: "inherit", env: { ...process.env, RPG_SETTING: id } });
  if (r.status !== 0) failed.push(id);
}
if (failed.length && ids.length > 1) console.log("\nFailed for: " + failed.join(", "));
process.exitCode = failed.length ? 1 : 0;

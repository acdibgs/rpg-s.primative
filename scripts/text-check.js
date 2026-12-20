// Text files in the repo are UTF-8 without a BOM, and each file keeps one
// kind of line ending (LF for new files; older Windows files stay CRLF).
// Used by npm run check. Lists problems; returns [] when all is well.
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const BINARY = /\.(png|jpe?g|gif|ico|webp|docx|xlsx|pdf|zip)$/i;

/** Problems with one file's bytes: BOM, not UTF-8, mixed line endings. */
function textProblems(buf) {
  const out = [];
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) out.push("starts with a BOM (save as UTF-8 without BOM)");
  try { new TextDecoder("utf-8", { fatal: true }).decode(buf); }
  catch (e) { out.push("is not UTF-8 (save it as UTF-8)"); }
  const s = buf.toString("utf8");
  const crlf = (s.match(/\r\n/g) || []).length, lf = (s.match(/\n/g) || []).length - crlf;
  if (crlf && lf) out.push(`mixes line endings (${crlf} CRLF, ${lf} LF)`);
  return out;
}

/** Every text file git tracks or would add (ignored files are skipped). */
function checkTextFiles(root) {
  const list = execSync("git ls-files --cached --others --exclude-standard", { cwd: root, encoding: "utf8" })
    .split("\n").filter(f => f && !BINARY.test(f) && fs.existsSync(path.join(root, f)));
  const problems = [];
  for (const f of list) for (const p of textProblems(fs.readFileSync(path.join(root, f)))) problems.push(`${f} ${p}`);
  return { files: list.length, problems };
}

module.exports = { textProblems, checkTextFiles };

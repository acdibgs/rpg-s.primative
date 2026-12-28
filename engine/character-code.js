/*
 * A player's character as a file or a short code (CR-032). Shared by the character page (engine/create.template.html,
 * which writes it) and the GM tool (which reads it); works in Node and in a browser (window.CharacterCode).
 *
 * It holds the choices, not the results: { format, version, setting, name, concept, affinities, points, items }.
 * The reader works out skills, Slots and TL from its own rules, and checks the choices with engine.creationProblems().
 *   code: RPGS1.<base64url of the JSON>.<checksum>   (the checksum finds a code that was cut off or mistyped)
 * What it reads comes from someone else: read() keeps only known fields of the right type and a sane length. The
 * texts are plain text, so escape them for HTML.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CharacterCode = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const FORMAT = "rpg-simple-character", VERSION = 1, MAX = 20000;
  const ID = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;

  const text = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, n) : "");
  const isObject = v => !!v && typeof v === "object" && !Array.isArray(v);
  const numbers = v => Object.fromEntries(Object.entries(isObject(v) ? v : {}).filter(([k, n]) => ID.test(k) && Number.isFinite(n)).slice(0, 100));

  /** The character of any object: known fields only. */
  function clean(o) {
    const items = new Map();
    for (const it of (Array.isArray(o.items) ? o.items : []).slice(0, 100)) {
      if (isObject(it) && ID.test(it.id) && Number.isInteger(it.qty) && it.qty > 0 && it.qty < 100) items.set(it.id, Math.min(99, (items.get(it.id) || 0) + it.qty));
    }
    return { format: FORMAT, version: VERSION, setting: ID.test(o.setting) ? o.setting : "", name: text(o.name, 60), concept: text(o.concept, 200),
      affinities: numbers(o.affinities), points: numbers(o.points), items: [...items].map(([id, qty]) => ({ id, qty })) };
  }

  /** 7 characters over the code's body (FNV-1a). */
  function checksum(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(36).padStart(7, "0");
  }

  const fileText = ch => JSON.stringify(clean(ch), null, 2) + "\n";
  function code(ch) {
    const c = clean(ch);
    const bytes = new TextEncoder().encode(JSON.stringify([c.setting, c.name, c.concept, c.affinities, c.points, c.items.map(i => [i.id, i.qty])]));
    const body = btoa(Array.from(bytes, b => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return `RPGS${VERSION}.${body}.${checksum(body)}`;
  }

  /** A file's text or a pasted code: { ok: true, character } or { ok: false, why }. */
  function read(input) {
    const no = why => ({ ok: false, why });
    const s = String(input == null ? "" : input).replace(/^\ufeff/, "").trim();
    if (!s) return no("There is nothing to read.");
    if (s.length > MAX) return no("This is too long to be a character.");
    if (s[0] === "{") {
      let o;
      try { o = JSON.parse(s); } catch (e) { return no("The file is damaged: it cannot be read."); }
      if (o.format !== FORMAT) return no("This is not a character file from the character page.");
      if (o.version > VERSION) return no("This character was made by a newer page. Use a newer GM tool.");
      return { ok: true, character: clean(o) };
    }
    const m = /RPGS(\d+)\.([A-Za-z0-9_-]+)\.([a-z0-9]{7})/.exec(s.replace(/\s+/g, ""));   // chat programs break long lines
    if (!m) return no(/RPGS\d/.test(s) ? "The code is not complete: copy all of it, from RPGS to the end." : "This is not a character code. It starts with RPGS1.");
    if (Number(m[1]) > VERSION) return no("This character was made by a newer page. Use a newer GM tool.");
    if (checksum(m[2]) !== m[3]) return no("The code is damaged or not complete: copy it again.");
    try {
      const bytes = Uint8Array.from(atob(m[2].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
      const [setting, name, concept, affinities, points, items] = JSON.parse(new TextDecoder().decode(bytes));
      return { ok: true, character: clean({ setting, name, concept, affinities, points, items: (items || []).map(([id, qty]) => ({ id, qty })) }) };
    } catch (e) { return no("The code is damaged: copy it again."); }
  }

  /**
   * Every character in a text, e.g. a chat with a code from each player, or one file's text:
   * [{ ok: true, character } or { ok: false, why }], in order. A bad code does not stop the others.
   */
  function readAll(input) {
    const s = String(input == null ? "" : input).slice(0, 50 * MAX);
    const codes = /^\s*\ufeff?\s*\{/.test(s) ? [] : s.replace(/\s+/g, "").split(/(?=RPGS\d+\.)/).filter(x => /^RPGS\d+\./.test(x));
    return codes.length ? codes.map(read) : [read(s)];
  }

  return { FORMAT, VERSION, clean, code, fileText, read, readAll };
});

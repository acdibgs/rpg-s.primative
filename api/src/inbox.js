// "From GM" (CR-017 part 4): what the GM sends to the players' pages, kept on the server so players
// can read it between sessions. Pure functions over a small store interface, so tests can run them
// with a store in memory (tests/inbox.test.js); src/functions/fromGm.js gives them Azure Table Storage.
//
// One partition per room (the room code from api/src/share.js). Rows:
//   "roster"  { players: JSON { <player group>: { id, name } } }  the player links the GM tool last synced.
//   "i<id>"   { title, text, art, to, at, sharedBy }  an item. to: "party" or a character id.
// Items are addressed to a character, not to a link, so a player's new link still sees them. Only the
// GM (who has the secret) writes the roster and sends, takes back or clears items. A player's link
// (room + group) reads only if the group is on the roster, sees the party's items and their own, and
// may share one of their own with the party. Items are kept until the GM takes them back or clears them
// (Ben decided, 2026-12-26); a new room link moves them to the new room ("adopt").
"use strict";
const { roomFor, playerGroup } = require("./share");

const LIMITS = { items: 200, title: 120, text: 4000, players: 12, name: 60 };
const SECRET = /^[0-9a-f]{32}$/;
const ROOM = /^m[0-9a-f]{16}$/;
const ME = /^p[0-9a-f]{16}$/;
const KEY = /^[0-9a-f]{16}$/;
const CHAR = /^[A-Za-z0-9_-]{1,40}$/;
const ART = /^[a-z_]{1,40}$/;
const ID = /^[0-9a-z]{6,24}$/;

const fail = (status, error) => Object.assign(new Error(error), { status });
const str = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";

/** A new item id: the time in base 36, padded so ids sort by age, and 4 random hex. */
function newId(now, rand = Math.random) {
  return now.toString(36).padStart(9, "0") + Math.floor(rand() * 0x10000).toString(16).padStart(4, "0");
}

async function readRoster(store, room) {
  const row = await store.get(room, "roster");
  try { return row && row.players ? JSON.parse(row.players) : {}; } catch (e) { return {}; }
}
async function readItems(store, room) {
  return (await store.list(room)).filter(e => e.rowKey.startsWith("i")).map(e => ({
    id: e.rowKey.slice(1), title: e.title || "", text: e.text || "", art: e.art || "", to: e.to || "party", at: Number(e.at) || 0, sharedBy: e.sharedBy || ""
  })).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
}
const row = it => ({ title: it.title, text: it.text, art: it.art, to: it.to, at: it.at, sharedBy: it.sharedBy });

/** The roster from the GM's list [{ key, id, name }]: { <group>: { id, name } }. */
function rosterFor(secret, players) {
  if (!Array.isArray(players) || players.length > LIMITS.players) throw fail(400, `players must be a list of up to ${LIMITS.players}`);
  const out = {};
  for (const p of players) {
    if (!p || !KEY.test(p.key || "") || !CHAR.test(p.id || "")) throw fail(400, "each player needs a key (16 hex) and a character id");
    out[playerGroup(secret, p.key)] = { id: p.id, name: str(p.name, LIMITS.name) || p.id };
  }
  return out;
}

/** An item from the GM, checked. to: "party" or a character id on the roster. */
function itemFrom(body, roster) {
  const it = body && body.item;
  if (!it || typeof it !== "object") throw fail(400, "send an item");
  const title = str(it.title, LIMITS.title), text = str(it.text, LIMITS.text), art = str(it.art, 40);
  if (!title) throw fail(400, "an item needs a title");
  if (art && !ART.test(art)) throw fail(400, "art must be a creature id");
  const to = it.to === "party" ? "party" : str(it.to, 40);
  if (to !== "party" && !Object.values(roster).some(p => p.id === to)) throw fail(400, "send to the party or to a party member");
  return { title, text, art, to, sharedBy: "" };
}

async function gmOp(body, store, now) {
  if (!SECRET.test(body.gm)) throw fail(400, "gm must be 32 hex characters");
  const room = roomFor(body.gm);
  const op = body.op || "list";
  if (op === "sync") {
    const roster = rosterFor(body.gm, body.players || []);
    await store.put(room, "roster", { players: JSON.stringify(roster) });
    return { room, items: await readItems(store, room) };
  }
  if (op === "adopt") {   // a new room link: move the old room's items here, then empty the old room
    if (!SECRET.test(body.old || "")) throw fail(400, "old must be the previous secret");
    const from = roomFor(body.old);
    if (from === room) return { room, moved: 0, items: await readItems(store, room) };
    const old = await readItems(store, from);
    for (const it of old) await store.put(room, "i" + it.id, row(it));
    for (const e of await store.list(from)) await store.del(from, e.rowKey);
    return { room, moved: old.length, items: await readItems(store, room) };
  }
  if (op === "list") return { room, items: await readItems(store, room) };
  if (op === "send") {
    const item = itemFrom(body, await readRoster(store, room));
    const items = await readItems(store, room);
    if (items.length >= LIMITS.items) throw fail(400, `at most ${LIMITS.items} items: take some back or clear them first`);
    const id = newId(now);
    const saved = { ...item, at: now };
    await store.put(room, "i" + id, saved);
    return { room, item: { id, ...saved } };
  }
  if (op === "remove") {
    if (!ID.test(body.id || "")) throw fail(400, "id not recognised");
    await store.del(room, "i" + body.id);
    return { room, removed: body.id };
  }
  if (op === "clear") {
    const items = await readItems(store, room);
    for (const it of items) await store.del(room, "i" + it.id);
    return { room, removed: items.length };
  }
  throw fail(400, "op must be sync, adopt, list, send, remove or clear");
}

/** What a player's page may see of an item: no other player's character, only "party" or "me". */
const forPlayer = it => ({ id: it.id, title: it.title, text: it.text, art: it.art, at: it.at, to: it.to === "party" ? "party" : "me", sharedBy: it.sharedBy });

async function playerOp(body, store) {
  if (!ROOM.test(body.room)) throw fail(400, "room code not recognised");
  if (!ME.test(body.me || "")) throw fail(400, "this needs a player's own link");
  const roster = await readRoster(store, body.room), who = roster[body.me];
  if (!who) throw fail(403, "This link is no longer in use. Ask your GM for your link.");
  const mine = it => it.to === "party" || it.to === who.id;
  const op = body.op || "list";
  if (op === "list") return { name: who.name, items: (await readItems(store, body.room)).filter(mine).map(it => forPlayer(it)) };
  if (op === "share") {
    if (!ID.test(body.id || "")) throw fail(400, "id not recognised");
    const it = (await readItems(store, body.room)).find(x => x.id === body.id);
    if (!it || it.to !== who.id) throw fail(404, "Only an item sent to you alone can be shared.");
    const shared = { ...it, to: "party", sharedBy: who.name };
    await store.put(body.room, "i" + it.id, row(shared));
    return { item: forPlayer(shared) };
  }
  throw fail(400, "op must be list or share");
}

/**
 * One request: { gm: secret, op, ... } from the GM tool or { room, me, op, ... } from a player's page.
 * Returns the answer, or throws an Error with .status (400 bad request, 403 link not in use, 404).
 * store: { get(room, rowKey), list(room) -> [{ rowKey, ... }], put(room, rowKey, props), del(room, rowKey) }, all async.
 */
async function handle(body, store, now = Date.now()) {
  if (!body || typeof body !== "object") throw fail(400, "send JSON");
  if (typeof body.gm === "string") return gmOp(body, store, now);
  if (typeof body.room === "string") return playerOp(body, store);
  throw fail(400, "send { gm } or { room, me }");
}

/** A store in memory, for tests and for trying the API locally. */
function memoryStore() {
  const rooms = new Map();
  const part = room => { if (!rooms.has(room)) rooms.set(room, new Map()); return rooms.get(room); };
  return {
    rooms,
    async get(room, rowKey) { const e = part(room).get(rowKey); return e ? { rowKey, ...e } : null; },
    async list(room) { return [...part(room)].map(([rowKey, e]) => ({ rowKey, ...e })); },
    async put(room, rowKey, props) { part(room).set(rowKey, { ...props }); },
    async del(room, rowKey) { part(room).delete(rowKey); }
  };
}

module.exports = { LIMITS, handle, memoryStore, newId, rosterFor };

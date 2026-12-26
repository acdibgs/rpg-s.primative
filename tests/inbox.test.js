// "From GM" (CR-017 part 4): api/src/inbox.js, the rules for what the GM sends to the players'
// pages and who may read it, run against a store in memory.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const share = require("../api/src/share");
const { handle, memoryStore, LIMITS, newId } = require("../api/src/inbox");

const SECRET = "0123456789abcdef0123456789abcdef", OTHER = "fedcba9876543210fedcba9876543210";
const ROOM = share.roomFor(SECRET);
const KEYS = { nara: "00112233aabbccdd", brak: "1122334455667788" };
const G = { nara: share.playerGroup(SECRET, KEYS.nara), brak: share.playerGroup(SECRET, KEYS.brak) };
const players = [{ key: KEYS.nara, id: "p2", name: "Nara" }, { key: KEYS.brak, id: "p1", name: "Brak" }];

const status = async (p, code) => { await assert.rejects(p, e => e.status === code || assert.fail(`status ${e.status}: ${e.message}`)); };
async function setUp() {
  const store = memoryStore();
  await handle({ gm: SECRET, op: "sync", players }, store);
  return store;
}
const send = (store, item, now = 1000) => handle({ gm: SECRET, op: "send", item }, store, now);
const list = (store, who) => handle({ room: ROOM, me: G[who], op: "list" }, store);

test("the GM's sync keeps a roster of player links: group to character id and name", async () => {
  const store = await setUp();
  const roster = JSON.parse((await store.get(ROOM, "roster")).players);
  assert.deepEqual(roster, { [G.nara]: { id: "p2", name: "Nara" }, [G.brak]: { id: "p1", name: "Brak" } });
  await status(handle({ gm: SECRET, op: "sync", players: [{ key: "bad", id: "p1" }] }, store), 400);
  await status(handle({ gm: "short", op: "sync", players }, store), 400);
});

test("a player sees the party's items and their own, newest first; never another player's", async () => {
  const store = await setUp();
  await send(store, { title: "The ford", text: "Waist deep in summer.", to: "party" }, 1000);
  await send(store, { title: "A dream", text: "You saw a white wolf.", to: "p2", art: "wolf" }, 2000);
  await send(store, { title: "Brak's debt", text: "You owe the smith.", to: "p1" }, 3000);
  const nara = await list(store, "nara");
  assert.equal(nara.name, "Nara");
  assert.deepEqual(nara.items.map(i => [i.title, i.to]), [["A dream", "me"], ["The ford", "party"]]);
  assert.equal(nara.items[0].art, "wolf");
  assert.ok(!JSON.stringify(nara).includes("p1") && !JSON.stringify(nara).includes("smith"), "nothing of Brak's");
  assert.deepEqual((await list(store, "brak")).items.map(i => i.title), ["Brak's debt", "The ford"]);
  const gm = await handle({ gm: SECRET, op: "list" }, store);
  assert.deepEqual(gm.items.map(i => i.to), ["p1", "p2", "party"], "the GM sees everything, with the character");
});

test("only a link on the roster may read; a room code alone or an old link may not", async () => {
  const store = await setUp();
  await status(handle({ room: ROOM, op: "list" }, store), 400);
  await status(handle({ room: ROOM, me: "p0000000000000000", op: "list" }, store), 403);
  await handle({ gm: SECRET, op: "sync", players: [players[1]] }, store);   // Nara left the party
  await status(list(store, "nara"), 403);
  await status(handle({ room: "nonsense", me: G.brak }, store), 400);
});

test("a player's new link still sees what was sent to their character", async () => {
  const store = await setUp();
  await send(store, { title: "Only you", text: "", to: "p2" });
  const newKey = "99aa99aa99aa99aa", newGroup = share.playerGroup(SECRET, newKey);
  await handle({ gm: SECRET, op: "sync", players: [{ key: newKey, id: "p2", name: "Nara" }, players[1]] }, store);
  assert.deepEqual((await handle({ room: ROOM, me: newGroup }, store)).items.map(i => i.title), ["Only you"]);
  await status(list(store, "nara"), 403);
});

test("items are checked: a title, short text, a creature id for art, and someone in the party", async () => {
  const store = await setUp();
  await status(send(store, { title: " ", to: "party" }), 400);
  await status(send(store, { title: "X", to: "p9" }), 400);
  await status(send(store, { title: "X", to: "party", art: "../evil" }), 400);
  const r = await send(store, { title: "T".repeat(500), text: "x".repeat(9000), to: "party" });
  assert.equal(r.item.title.length, LIMITS.title);
  assert.equal(r.item.text.length, LIMITS.text);
  assert.equal(r.item.at, 1000);
});

test("the GM takes an item back, or clears them all; nothing goes away by itself", async () => {
  const store = await setUp();
  const a = (await send(store, { title: "A", to: "party" }, 1000)).item;
  await send(store, { title: "B", to: "p2" }, 2000);
  await handle({ gm: SECRET, op: "remove", id: a.id }, store);
  assert.deepEqual((await list(store, "nara")).items.map(i => i.title), ["B"]);
  assert.equal((await handle({ gm: SECRET, op: "clear" }, store)).removed, 1);
  assert.deepEqual((await list(store, "nara")).items, []);
  assert.ok(await store.get(ROOM, "roster"), "clearing keeps the roster");
  await status(handle({ room: ROOM, me: G.nara, op: "remove", id: a.id }, store), 400);   // players cannot take back
});

test("a player may share an item sent to them alone with the party, and nothing else", async () => {
  const store = await setUp();
  const mine = (await send(store, { title: "A dream", to: "p2" })).item;
  const brak = (await send(store, { title: "Brak's", to: "p1" })).item;
  const party = (await send(store, { title: "Party", to: "party" })).item;
  const r = await handle({ room: ROOM, me: G.nara, op: "share", id: mine.id }, store);
  assert.equal(r.item.to, "party");
  assert.equal(r.item.sharedBy, "Nara");
  assert.ok((await list(store, "brak")).items.some(i => i.title === "A dream" && i.sharedBy === "Nara"), "Brak now sees it");
  await status(handle({ room: ROOM, me: G.nara, op: "share", id: brak.id }, store), 404);
  await status(handle({ room: ROOM, me: G.nara, op: "share", id: party.id }, store), 404);
});

test("a new room link adopts the old room's items, and the old room is emptied", async () => {
  const store = await setUp();
  await send(store, { title: "Kept", to: "party" });
  const r = await handle({ gm: OTHER, op: "adopt", old: SECRET }, store);
  assert.equal(r.moved, 1);
  assert.deepEqual(r.items.map(i => i.title), ["Kept"]);
  assert.deepEqual(await store.list(ROOM), [], "the old room is empty, roster too");
  await status(handle({ gm: OTHER, op: "adopt", old: "nope" }, store), 400);
});

test("at most 200 items a room; ids sort by age", async () => {
  const store = await setUp();
  for (let i = 0; i < LIMITS.items; i++) await store.put(ROOM, "i" + newId(i + 1), { title: "x", text: "", art: "", to: "party", at: i + 1, sharedBy: "" });
  await status(send(store, { title: "One more", to: "party" }), 400);
  assert.ok(newId(36 ** 7) > newId(5), "a later id sorts after an earlier one");
});

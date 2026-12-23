// The online players' map (GM tool Route 2): tokens from api/src/share.js, the
// shared map drawing (engine/map-view.js) and the generated players' page.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const share = require("../api/src/share");
const MapView = require("../engine/map-view");
const { renderPlayers, playersFile } = require("../scripts/build-gm");

const SECRET = "0123456789abcdef0123456789abcdef";
const ROOM = "m3eb1bd439947eb76";   // the GM tool's shareRoomFor(SECRET) gives the same (tests/ui/gm-scenarios.js)
const CS = "Endpoint=https://example.webpubsub.azure.com;AccessKey=dGVzdGtleQ==;Version=1.0;";

const claims = url => {
  const token = decodeURIComponent(new URL(url).searchParams.get("access_token"));
  const [h, b, sig] = token.split(".");
  const want = crypto.createHmac("sha256", "dGVzdGtleQ==").update(`${h}.${b}`).digest("base64url");
  assert.equal(sig, want, "signed with the AccessKey (HS256)");
  return JSON.parse(Buffer.from(b, "base64url").toString());
};

test("the room code is the first 16 hex of the secret's SHA-256", () => {
  assert.equal(share.roomFor(SECRET), ROOM);
  assert.throws(() => share.roomFor("short"));
});

test("the GM may send to the room and hear hello; nothing else", () => {
  const now = Date.UTC(2026, 11, 21, 20);
  const n = share.negotiate({ gm: SECRET }, CS, now);
  assert.equal(n.role, "gm");
  assert.equal(n.room, ROOM);
  assert.equal(n.send, ROOM);
  assert.equal(n.listen, ROOM + "-hello");
  assert.ok(n.url.startsWith("wss://example.webpubsub.azure.com/client/hubs/map?access_token="));
  const c = claims(n.url);
  assert.equal(c.aud, "https://example.webpubsub.azure.com/client/hubs/map");
  assert.deepEqual(c.role, [`webpubsub.joinLeaveGroup.${ROOM}-hello`, `webpubsub.sendToGroup.${ROOM}`]);
  assert.equal(c.exp - c.iat, 12 * 3600, "a token lasts one session (12 hours)");
});

test("a player may only hear the room and say hello", () => {
  const n = share.negotiate({ room: ROOM }, CS);
  assert.equal(n.role, "player");
  assert.equal(n.listen, ROOM);
  assert.equal(n.send, ROOM + "-hello");
  assert.deepEqual(claims(n.url).role, [`webpubsub.joinLeaveGroup.${ROOM}`, `webpubsub.sendToGroup.${ROOM}-hello`]);
});

test("player links (CR-017): the GM may send to each player's group; a player hears the room and their own group", () => {
  const KEY = "00112233aabbccdd", group = share.playerGroup(SECRET, KEY);
  assert.equal(group, "p" + crypto.createHash("sha256").update(SECRET + ":" + KEY).digest("hex").slice(0, 16));
  const gm = share.negotiate({ gm: SECRET, players: [KEY] }, CS);
  assert.deepEqual(gm.players, { [KEY]: group });
  assert.deepEqual(claims(gm.url).role, [`webpubsub.joinLeaveGroup.${ROOM}-hello`, `webpubsub.sendToGroup.${ROOM}`, `webpubsub.sendToGroup.${group}`]);
  const p = share.negotiate({ room: ROOM, me: group }, CS), c = claims(p.url);
  assert.equal(p.me, group);
  assert.deepEqual(c.role, [`webpubsub.joinLeaveGroup.${ROOM}`, `webpubsub.joinLeaveGroup.${group}`, `webpubsub.sendToGroup.${ROOM}-hello`]);
  assert.equal(c.sub, group, "the group is the user id, so the GM tool knows who sent a message");
  assert.equal(claims(share.negotiate({ room: ROOM }, CS).url).sub, undefined, "the shared link has no user id");
  for (const body of [{ gm: SECRET, players: ["xyz"] }, { gm: SECRET, players: "k" }, { gm: SECRET, players: Array(13).fill(KEY) }, { room: ROOM, me: "pXYZ" }, { room: ROOM, me: ROOM }]) {
    assert.throws(() => share.negotiate(body, CS), e => e.status === 400, JSON.stringify(body));
  }
});

test("bad requests are refused with 400", () => {
  for (const body of [null, {}, { gm: "abc" }, { room: "nope" }, { room: ROOM.toUpperCase() }, { gm: 5 }]) {
    assert.throws(() => share.negotiate(body, CS), e => e.status === 400, JSON.stringify(body));
  }
  assert.throws(() => share.negotiate({ room: ROOM }, "Endpoint=https://x"), /AccessKey/);
});

test("a connection string with a Port keeps it", () => {
  assert.deepEqual(share.parseConnection("Endpoint=http://localhost;Port=8080;AccessKey=k;Version=1.0;"), { endpoint: "http://localhost:8080", key: "k" });
});

test("a packed map carries only what the players' map shows, and unpacks to the same", () => {
  const st = { cols: 3, rows: 2, title: "Fight, round 2",
    hexes: [0, 1].flatMap(r => [0, 1, 2].map(c => ({ c, r, terrain: c === 1 && r === 0 ? "deep" : c === 2 ? "fog" : "normal" }))),
    tokens: [{ c: 0, r: 1, label: "W1", name: "Wolf 1", side: "enemy", down: false, dead: false, health: 12, secret: "x" }] };
  const p = MapView.pack(st);
  assert.deepEqual(Object.keys(p.t).sort(), ["1,0", "2,0", "2,1"], "normal hexes are left out");
  assert.ok(!/health|secret/.test(JSON.stringify(p)), "only position, label, name, side and down/dead go out");
  const back = MapView.unpack(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(back.hexes, st.hexes);
  assert.deepEqual(back.tokens, [{ c: 0, r: 1, label: "W1", name: "Wolf 1", side: "enemy", down: false, dead: false }]);
  assert.equal(MapView.unpack({ v: 2 }), null);
  assert.equal(MapView.unpack({ v: 1, cols: 1000, rows: 2, tokens: [] }), null);
  assert.equal(MapView.unpack({ v: 1, cols: 2, rows: 2, t: { "0,0": "lava" }, tokens: [] }).hexes[0].terrain, "normal", "unknown ground draws as normal");
  assert.ok(MapView.svg(back).startsWith("<svg") && !MapView.svg(back).includes("onclick"));
});

test("turn, green area and the players' request travel in the packed map", () => {
  const st = { cols: 3, rows: 2, title: "", hexes: [0, 1].flatMap(r => [0, 1, 2].map(c => ({ c, r, terrain: "normal" }))), tokens: [],
    turn: { name: "Karr the Hunter", side: "party" }, area: [[1, 0], [2, 1]], want: { c: 2, r: 1 } };
  const back = MapView.unpack(JSON.parse(JSON.stringify(MapView.pack(st))));
  assert.deepEqual([back.turn, back.area, back.want], [st.turn, st.area, st.want]);
  assert.equal(MapView.turnText(back), "Karr the Hunter's turn");
  assert.equal(MapView.turnText({ turn: { name: "", side: "enemy" } }), "The enemies' turn", "an enemy the players cannot see is not named");
  assert.equal(MapView.turnText({ turn: null }), "");
  const junk = MapView.unpack({ v: 1, cols: 3, rows: 2, tokens: [], turn: "x", area: [[9, 9], "a", [0, 0]], want: { c: 7, r: 0 } });
  assert.deepEqual([junk.turn, junk.area, junk.want], [null, [[0, 0]], null], "off-map hexes and junk are dropped");
  assert.ok(MapView.svg(back).includes(MapView.AREA_FILL) && MapView.svg(back).includes(MapView.WANT_FILL), "the area and the request are drawn");
});

test("the players' combat log travels in the packed map: 10 lines at most, escaped when drawn", () => {
  const st = { cols: 1, rows: 1, title: "", hexes: [{ c: 0, r: 0, terrain: "normal" }], tokens: [], log: Array.from({ length: 14 }, (_, i) => "R1: line " + i) };
  const back = MapView.unpack(JSON.parse(JSON.stringify(MapView.pack(st))));
  assert.equal(back.log.length, 10);
  assert.equal(back.log[0], "R1: line 0");
  assert.equal(MapView.unpack({ v: 1, cols: 1, rows: 1, tokens: [], log: ["x".repeat(500)] }).log[0].length, 200);
  assert.equal(MapView.logHtml({ log: ["<i>a</i>"] }), "<li>&lt;i&gt;a&lt;/i&gt;</li>");
});

test("src/players.html is up to date (npm run build:players)", () => {
  assert.equal(fs.readFileSync(playersFile, "utf8"), renderPlayers());
});

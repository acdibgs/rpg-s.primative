// The online players' map (GM tool Route 2): who may send and who may only receive.
// Pure functions, no Azure SDK, so tests can run them (tests/share.test.js).
//
// The GM tool holds a secret (32 hex). The room code players get is derived from it,
// so the server keeps no state: whoever has the secret can send the map to the room;
// whoever has only the room code can receive it, and may say "hello" (ask for the map)
// on a second group that only the GM listens to.
//
// Player links (CR-017): the GM tool also makes a key (16 hex) for each party member. The
// player's group is derived from the GM secret and that key, so only the GM can send to it;
// the player's link carries the group name ("me"). A player's token joins the room and their
// own group, and has the group name as its user id: Web PubSub stamps it on every message the
// player sends (fromUserId), so the GM tool knows whose page a request came from.
"use strict";
const crypto = require("crypto");

const HUB = "map";
const TOKEN_HOURS = 12;   // one session
const SECRET = /^[0-9a-f]{32}$/;
const ROOM = /^m[0-9a-f]{16}$/;
const KEY = /^[0-9a-f]{16}$/;
const ME = /^p[0-9a-f]{16}$/;
const MAX_PLAYERS = 12;

/** The room code for a GM secret: "m" and 16 hex of its SHA-256. */
function roomFor(secret) {
  if (!SECRET.test(secret || "")) throw new Error("bad secret");
  return "m" + crypto.createHash("sha256").update(secret).digest("hex").slice(0, 16);
}
const helloGroup = room => room + "-hello";
/** A player's own group for a GM secret and that player's key: "p" and 16 hex of SHA-256(secret:key). */
function playerGroup(secret, key) {
  if (!SECRET.test(secret || "") || !KEY.test(key || "")) throw new Error("bad secret or key");
  return "p" + crypto.createHash("sha256").update(secret + ":" + key).digest("hex").slice(0, 16);
}

/** Endpoint and AccessKey from a Web PubSub connection string. */
function parseConnection(cs) {
  const parts = Object.fromEntries(String(cs || "").split(";").filter(Boolean).map(p => {
    const i = p.indexOf("=");
    return [p.slice(0, i).trim().toLowerCase(), p.slice(i + 1).trim()];
  }));
  if (!parts.endpoint || !parts.accesskey) throw new Error("connection string needs Endpoint and AccessKey");
  let endpoint = parts.endpoint.replace(/\/+$/, "");
  if (parts.port) endpoint = endpoint.replace(/^(https?:\/\/[^/:]+)(:\d+)?/, `$1:${parts.port}`);
  return { endpoint, key: parts.accesskey };
}

const b64url = buf => Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
/** An HS256 JSON Web Token. */
function jwt(payload, key) {
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" })), body = b64url(JSON.stringify(payload));
  return `${head}.${body}.${b64url(crypto.createHmac("sha256", key).update(`${head}.${body}`).digest())}`;
}

/**
 * The client URL for a request body { gm: secret, players: [key, ...] } or { room: code, me: group }.
 * GM: may join the hello group and send to the room and to each player's group (players: the keys).
 * Player: may join the room (and their own group, with me) and send to the hello group; with me,
 * the token's user id is that group. Returns { url, room, role, listen, send, players | me } or
 * throws an Error with .status 400.
 */
function negotiate(body, connectionString, now = Date.now()) {
  const bad = msg => Object.assign(new Error(msg), { status: 400 });
  let role, room, players = {}, me = "";
  if (body && typeof body.gm === "string") {
    if (!SECRET.test(body.gm)) throw bad("gm must be 32 hex characters");
    role = "gm"; room = roomFor(body.gm);
    const keys = body.players === undefined ? [] : body.players;
    if (!Array.isArray(keys) || keys.length > MAX_PLAYERS || !keys.every(k => KEY.test(k))) throw bad(`players must be up to ${MAX_PLAYERS} keys of 16 hex`);
    for (const k of keys) players[k] = playerGroup(body.gm, k);
  } else if (body && typeof body.room === "string") {
    if (!ROOM.test(body.room)) throw bad("room code not recognised");
    role = "player"; room = body.room;
    if (body.me !== undefined && !ME.test(body.me)) throw bad("player link not recognised");
    me = body.me || "";
  } else throw bad("send { gm } or { room }");
  const { endpoint, key } = parseConnection(connectionString);
  const hello = helloGroup(room);
  const roles = role === "gm"
    ? [`webpubsub.joinLeaveGroup.${hello}`, `webpubsub.sendToGroup.${room}`, ...Object.values(players).map(g => `webpubsub.sendToGroup.${g}`)]
    : [`webpubsub.joinLeaveGroup.${room}`, ...(me ? [`webpubsub.joinLeaveGroup.${me}`] : []), `webpubsub.sendToGroup.${hello}`];
  const iat = Math.floor(now / 1000);
  const claims = { aud: `${endpoint}/client/hubs/${HUB}`, iat, exp: iat + TOKEN_HOURS * 3600, role: roles };
  if (me) claims.sub = me;
  const token = jwt(claims, key);
  const url = `${endpoint.replace(/^http/, "ws")}/client/hubs/${HUB}?access_token=${encodeURIComponent(token)}`;
  const out = { url, room, role, listen: role === "gm" ? hello : room, send: role === "gm" ? room : hello };
  if (role === "gm") out.players = players; else if (me) out.me = me;
  return out;
}

module.exports = { HUB, roomFor, helloGroup, playerGroup, parseConnection, jwt, negotiate };

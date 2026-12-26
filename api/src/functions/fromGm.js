// POST /api/from-gm  { gm: secret, op, ... } or { room, me, op, ... }  ->  see api/src/inbox.js
// "From GM" (CR-017 part 4): what the GM sends to the players' pages, kept in Azure Table Storage
// (table "fromgm", one partition per room) until the GM takes it back or clears it.
// Needs the app setting STORAGE_CONNECTION_STRING (an Azure Storage account). See docs/tools.md (From GM).
"use strict";
const { app } = require("@azure/functions");
const { TableClient, odata } = require("@azure/data-tables");
const { handle } = require("../inbox");

const TABLE = "fromgm";
let client = null, ready = null;

/** The api/src/inbox.js store interface over one Azure table. */
function tableStore(cs) {
  if (!client) {
    client = TableClient.fromConnectionString(cs, TABLE, { allowInsecureConnection: /TableEndpoint=http:/i.test(cs) });   // http only for Azurite, the local emulator
    ready = client.createTable().catch(e => { if (e.statusCode !== 409) { client = null; throw e; } });
  }
  const plain = e => { const { partitionKey, rowKey, etag, timestamp, ...rest } = e; return { rowKey, ...rest }; };
  const notFound = e => { if (e.statusCode === 404) return null; throw e; };
  return {
    async get(room, rowKey) { await ready; return client.getEntity(room, rowKey).then(plain, notFound); },
    async list(room) {
      await ready;
      const out = [];
      for await (const e of client.listEntities({ queryOptions: { filter: odata`PartitionKey eq ${room}` } })) out.push(plain(e));
      return out;
    },
    async put(room, rowKey, props) { await ready; await client.upsertEntity({ partitionKey: room, rowKey, ...props }, "Replace"); },
    async del(room, rowKey) { await ready; await client.deleteEntity(room, rowKey).catch(notFound); }
  };
}

app.http("fromGm", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "from-gm",
  handler: async request => {
    const cs = process.env.STORAGE_CONNECTION_STRING;
    if (!cs) return { status: 503, jsonBody: { error: "From GM is not set up on this site (STORAGE_CONNECTION_STRING is missing)." } };
    let body;
    try { body = await request.json(); } catch (e) { return { status: 400, jsonBody: { error: "send JSON" } }; }
    try {
      return { status: 200, jsonBody: await handle(body, tableStore(cs)), headers: { "Cache-Control": "no-store" } };
    } catch (e) {
      return { status: e.status || 500, jsonBody: { error: e.status ? e.message : "the store could not be reached" } };
    }
  }
});

module.exports = { tableStore };   // for trying it against Azurite

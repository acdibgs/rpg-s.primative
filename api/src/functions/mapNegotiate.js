// POST /api/map-negotiate  { gm: secret, players } or { room: code, me }  ->  { url, room, role, listen, send, players | me }
// Azure Static Web Apps managed function. Needs the app setting WEBPUBSUB_CONNECTION_STRING
// (an Azure Web PubSub resource, Free tier). See docs/tools.md (Online players' map).
"use strict";
const { app } = require("@azure/functions");
const { negotiate } = require("../share");

app.http("mapNegotiate", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "map-negotiate",
  handler: async request => {
    const cs = process.env.WEBPUBSUB_CONNECTION_STRING;
    if (!cs) return { status: 503, jsonBody: { error: "The online map is not set up on this site (WEBPUBSUB_CONNECTION_STRING is missing)." } };
    let body;
    try { body = await request.json(); } catch (e) { return { status: 400, jsonBody: { error: "send JSON" } }; }
    try {
      return { status: 200, jsonBody: negotiate(body, cs), headers: { "Cache-Control": "no-store" } };
    } catch (e) {
      return { status: e.status || 500, jsonBody: { error: e.status ? e.message : "could not make a token" } };
    }
  }
});

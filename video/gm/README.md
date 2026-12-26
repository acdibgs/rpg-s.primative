# GM Guide: video for Game Masters

A narrated video in 10 parts of about a minute each, for the person who runs the game: the GM's job, then the GM tool tab by tab (the tool and saving, the party, checks and hazards, building an encounter, running a fight, the encounter map, playing online with From GM, healing, harvest and crafting, campaigns and the end of a session).

It uses screenshots of the real GM tool, so it stays true to the latest version: after a GM tool change, capture again and rebuild.

- `capture.js`: opens the latest `src/tools/gmv*.html` (and `src/index.html`, `src/players.html`) in headless Edge or Chrome, plays a Lost Hunter session step by step, and saves each panel to `build/shots/` with the boxes the video highlights (`shots.json`). Online sharing and From GM are shown with a stand-in for the server, so nothing is sent anywhere.
- `scenes.js`: the narration (one subtitle per line), the drawing for each scene, and the parts (one scene each).
- Recording, narration and the player are shared with the tutorial: `video/tutorial/build.js --video gm` and `video/tutorial/player.html?v=gm`.

```
node video/gm/capture.js                              # screenshots: build/shots/*.png and shots.json
node video/tutorial/build.js --video gm --stills      # one PNG per scene in build/stills (--part 3 for one part, and its length)
node video/tutorial/build.js --video gm --parts       # the 10 parts with their .vtt: build/parts/primitive-rpg-gm-NN-*.mp4
node video/tutorial/build.js --video gm               # the whole video in one file: build/primitive-rpg-gm-guide.mp4
node video/tutorial/build.js --video gm --toonbee     # pictures and narration lines for another editor
```

Output is in `video/gm/build/` (not in git). Keep each part under 60 seconds: `--stills --part N` prints its length.

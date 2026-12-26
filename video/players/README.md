# The Player's Page: video for players

A narrated video in 6 parts of under a minute each, for players using their own link on the site (src/players.html): the link and its tabs, the Character tab, kit and notes, their turn on the map with move requests, attacks and "What happened", and the From GM tab.

It uses screenshots of the real page, filled with what the real GM tool sends: after a change to the players' page or to what the GM tool sends it, capture again and rebuild.

- `capture.js`: serves src/ on a local port, plays a Lost Hunter fight in the latest GM tool (`src/tools/gmv*.html`), takes Nara's data from the tool's own `playerState()` and `playersMapState()` (after a real Give from her kit), and shows it in the players' page, at about phone width. The From GM list comes from a stand-in for the server, so nothing is sent anywhere. Writes `build/shots/` and `shots.json` (the boxes the video highlights).
- `scenes.js`: the narration (one subtitle per line), the drawing for each scene, and the parts (one scene each).
- Recording, narration, the player and the screenshot helpers are shared with the tutorial: `video/tutorial/build.js --video players`, `video/tutorial/player.html?v=players`, and `video/tutorial/shots.js`.

```
node video/players/capture.js                              # screenshots: build/shots/*.png and shots.json
node video/tutorial/build.js --video players --stills      # one PNG per scene in build/stills (--part 3 for one part, and its length)
node video/tutorial/build.js --video players --parts       # the 6 parts with their .vtt: build/parts/primitive-rpg-players-NN-*.mp4
node video/tutorial/build.js --video players               # the whole video in one file
```

Output is in `video/players/build/` (not in git). Keep each part under 60 seconds: `--stills --part N` prints its length.

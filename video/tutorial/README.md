# How to Play: tutorial video

Published: https://youtu.be/qwLwUYCsxTg

A narrated video (about 10 minutes) that teaches the v0.4 rules to new players: the d100 roll, margins and tiers, difficulty and surroundings, noticing, turns and moving, attacking and Resistance, damage, health, healing, practice, gear and slots, and The Lost Hunter.

- `scenes.js`: the narration (one subtitle per line) and the drawing for each scene. Edit this to change the video.
- `player.html`: draws the scenes on a canvas, plays them with sound, and records them.
- `tts.ps1`: narration with Windows speech (System.Speech).
- `build.js`: builds everything into `build/` (not in git).

```
node video/tutorial/build.js            # narration + MP4: build/rpg-simple-how-to-play.mp4
node video/tutorial/build.js --parts    # the 10 short videos (about a minute each) with their .vtt: build/parts/
node video/tutorial/build.js --stills   # one PNG per scene in build/stills, to check the pictures (--part 3 for one part)
node video/tutorial/build.js --toonbee  # one PNG per narration line, its words in a .txt, and script.md/script.csv in build/toonbee
node video/tutorial/build.js --assets   # narration only; then open player.html to watch it in a browser
```

Options: `--voice "Microsoft Zira Desktop"`, `--rate 0` (-10 to 10), `--bitrate 2500000`.
Needs Windows (for the speech) and Edge or Chrome. Recording runs in real time.
For another video editor with its own voices (such as Toonbee): `--toonbee` makes clean pictures without captions (add `--subtitles` to keep them). Each picture is the frame as its line ends; voice its .txt and hold the picture for as long as the line takes.
Parts are listed in `PARTS` at the end of `scenes.js` (whole scenes only). Each part after the first opens with a spoken title card and shows "Part N of 10" in the corner. `--parts 3,7` records only those. Open `player.html?part=3` to watch one in a browser.
Narration clips are cached by text, so only changed lines are spoken again.
The same script builds other videos: `--video gm` builds video/gm (the GM Guide; see video/gm/README.md) from its own scenes.js into video/gm/build/, and `player.html?v=gm` plays it. `--video players` builds video/players (the Player's Page). Videos made from screenshots of the site have a capture.js that uses `shots.js` here; build.js loads their `build/shots/` itself.

When the rules change, update the numbers and wording in `scenes.js` to match `core/rules/rpg v0.4 core.md` and the training adventure, then rebuild.

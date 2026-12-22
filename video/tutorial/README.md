# How to Play: tutorial video

A narrated video (about 10 minutes) that teaches the v0.4 rules to new players: the d100 roll, margins and tiers, difficulty and surroundings, noticing, turns and moving, attacking and Resistance, damage, health, healing, practice, gear and slots, and The Lost Hunter.

- `scenes.js`: the narration (one subtitle per line) and the drawing for each scene. Edit this to change the video.
- `player.html`: draws the scenes on a canvas, plays them with sound, and records them.
- `tts.ps1`: narration with Windows speech (System.Speech).
- `build.js`: builds everything into `build/` (not in git).

```
node video/tutorial/build.js            # narration + MP4: build/primitive-rpg-how-to-play.mp4
node video/tutorial/build.js --stills   # one PNG per scene in build/stills, to check the pictures
node video/tutorial/build.js --assets   # narration only; then open player.html to watch it in a browser
```

Options: `--voice "Microsoft Zira Desktop"`, `--rate 0` (-10 to 10), `--bitrate 2500000`.
Needs Windows (for the speech) and Edge or Chrome. Recording runs in real time.
Narration clips are cached by text, so only changed lines are spoken again.

When the rules change, update the numbers and wording in `scenes.js` to match `rules/rpg v0.4 core.md` and the training adventure, then rebuild.

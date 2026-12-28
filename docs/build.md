# Building the content

How every generated file is made: the site pages, the art, the tools, the book and the videos. What to run after an edit, what each build needs, and where its output goes.

Never edit a generated file by hand: edit its source and run its build. `npm run check` fails when a generated file in git no longer matches its source.

## What you need

| For | Needs |
|---|---|
| Everything | Node (24 is in use) and `npm install` once (also after `package.json` changes) |
| The book, the video screenshots, `npm run test:ui` | Microsoft Edge or Google Chrome (found by itself; or set `UI_BROWSER` to its path) |
| Video narration | Windows with the "Microsoft David Desktop" voice (built in) |
| Recording videos to MP4 | Edge or Chrome (headless, records in real time) |

## After an edit: what to run

| You changed | Run | It rebuilds |
|---|---|---|
| A rules file (`core/rules`, `modules/*/rules`, `settings/primitive/rules`) | `npm run build:rules` | `src/rules.html`, `src/how-to-play.html`, `src/lost-hunter.html`, `src/adventure-<id>.html` |
| A players' handout (`settings/primitive/adventures/<id>/handout.md`) | `npm run build:rules`; for a new handout also `npm run build:index` | `src/lost-hunter.html` (The Lost Hunter) or `src/adventure-<id>.html`, and its card on the home page |
| A creature (`settings/primitive/data/creatures/*.yaml`) | `npm run build:bestiary` | The bestiary cards in `settings/primitive/rules/rpg v0.4 beastiary.md`, `src/bestiary.html`, `src/art/creatures/`, and the rules pages |
| A drawing, background or logo (`scripts/art/`) | `npm run build:art`, then `npm run build:bestiary` | `settings/primitive/art/creatures/`, `settings/primitive/art/backgrounds/`, `art/logos/`; then the site's copies and pages |
| The GM tool (`engine/gm.template.html`, `engine/engine.js`, `engine/map-view.js`, `engine/players.template.html`) or data it inlines | `npm run build:gm -- N.NN` (a new version number) | `src/tools/gmvN.NN.html`, `src/players.html`, `src/index.html`; the old version moves to `src/tools/archive/` |
| The simulator (`engine/sim.template.html`, `engine/engine.js`), or a setting's skills or gear (it reads character codes) | `npm run build:sim -- N.NN` | `src/tools/sim4vN.NN.html`, `src/index.html` |
| An adventure or encounter (`settings/primitive/adventures/<id>/`, `settings/primitive/data/encounters/`) | `npm run check`, then `npm run build:gm -- N.NN` for the GM tool to have it | `src/tools/gmvN.NN.html` (the tool inlines adventures and encounters) |
| Credits or sources (`setting.yaml`, `adventure.yaml`) | `npm run build:rules`, `npm run build:index`, `npm run build:bestiary`; the GM tool has an adventure's credits from its next version | The foot of the site's pages; the book's copyright page has the setting's |
| Skills, gear, starting packages, quick starts, `core/data/rules/`, `engine/engine.js`, `engine/create.template.html` or `engine/character-code.js` | `npm run build:create` (build:gm runs it too) | `src/create.html` (the character page) |
| The home page (`scripts/build-index.js`) | `npm run build:index` | `src/index.html` |
| The players' page only | `npm run build:players` | `src/players.html` (build:gm also does this) |
| Anything you want in the book | `npm run build:book` | `book/build/` (not in git) |
| A video's scenes or the screens it shows | See Videos below | `video/<name>/build/` (not in git) |

Then, every time:

```
npm run check     # must end with "All OK"
npm test          # must pass
npm run test:ui   # after a GM tool change (needs Edge or Chrome); faster in parts at the same time: npm run test:ui -- --part 1/3, 2/3, 3/3
```

GitHub runs `npm run check` and `npm test` on every push to main and deploys `src/` only if both pass.

## Work in progress: branches (CR-028)

`main` holds only finished work, and everything on it passes the check. A setting or an adventure in progress has its own branch.

| Branch | Starts from | Merges into |
|---|---|---|
| `setting/<setting id>` | `main` | `main` |
| `adventure/<setting id>-<adventure id>` | `main` | `main` |
| The same, for a setting still on a branch | `setting/<setting id>` | `setting/<setting id>` |

- **What a branch changes:** its own folder (`settings/<id>/`, or `settings/<id>/adventures/<adventure id>/` and the campaign file that lists the adventure), its lines in `content-log.md`, and the pages its builds write in `src/`. A rule it needs is a CR in `proposals.md`, on `main` first.
- **Where:** the content session works in its own clone, outside OneDrive. The rules session's `rpg-s` folder stays on `main`. The two meet only on GitHub: pull before starting, push when done.
- **Keep up:** merge `main` into the branch at least once a week while someone works on it, and always before review.
- **Conflicts:** in `content-log.md` keep the lines of both sides. In a generated file take either side, then run its build again.
- **The GM tool** is not built on a branch: two branches would make the same version number. The rules session builds the next version after the merge, and only then does the tool have the new setting or adventure.
- **Merging:** open a pull request on GitHub. It starts with the continuity check (`.github/pull_request_template.md`). GitHub runs the check and the tests; into `main`, Azure also puts up a preview site. Ben merges when every line is ticked.
- **Published settings unchanged:** the pull request's Files tab lists nothing in another setting's folder, and no page of another setting in `src/` except the home page.

## The site (src/)

Azure Static Web Apps deploys the `src` folder on every push to main: https://rpgprimitive.rolldamage.com.

| Page | Made by | From |
|---|---|---|
| `src/index.html` (home page) | `npm run build:index` (build:gm and build:sim run it too) | `scripts/build-index.js`; links the newest tools in `src/tools/` |
| `src/rules.html` | `npm run build:rules` | Every rules file except How to Play, the gear page and the training adventure; the creature cards become a link to the bestiary |
| `src/how-to-play.html` | `npm run build:rules` | `core/rules/rpg v0.4 how to play.md` (the players' rules, shared by every adventure), then the setting's gear page (`rpg v0.4 primitive weapons and kits.md`) |
| `src/lost-hunter.html` | `npm run build:rules` | `settings/primitive/adventures/lost_hunter/handout.md`, then How to Play and the gear page, then `settings/primitive/rules/rpg v0.4 training adventure.md` |
| `src/adventure-<id>.html` | `npm run build:rules` | One for each other adventure with a `handout.md`: the handout, then How to Play. A page whose adventure or handout is gone is removed by the build (and fails the check until then) |
| `src/bestiary.html` | `npm run build:bestiary` | `settings/primitive/data/creatures/` and `settings/primitive/art/creatures/` |
| `src/tools/gmv*.html`, `src/tools/sim4v*.html` | `npm run build:gm -- N.NN`, `npm run build:sim -- N.NN` | The templates in `engine/` with the engine and data inlined; one self-contained file each |
| `src/players.html` | `npm run build:players` or build:gm | `engine/players.template.html` |
| `src/create.html` | `npm run build:create` or build:gm | `engine/create.template.html` with the engine and each setting's skills, packages, quick starts and gear; one self-contained file |
| `src/art/creatures/*.svg` | `npm run build:bestiary` | Copies of `settings/primitive/art/creatures/` (the players' page shows them) |

With more than one setting (CR-025 part 3): build:rules, build:bestiary, build:index, build:book and check run once for each folder in `settings/`. Set `RPG_SETTING=<id>` to run only one. Primitive's pages are in `src/`, another setting's in `src/<id>/`. Page texts, covers and the order of the setting's chapters are in `settings/<id>/site.yaml`.

The rules, adventure and bestiary pages open with a cover sheet (`scripts/cover.js`): the logos, the title and a frieze of cave paintings, all inlined so a saved page keeps them.

Tool versions: each build is a new version number; a build refuses to overwrite an existing one, and older versions are never edited.

## Art (art/)

`npm run build:art` runs three generators. Their output is in git, and `npm run check` compares it with the generators.

| Output | Generator |
|---|---|
| `settings/primitive/art/creatures/<id>.svg` (three panels: reconstruction, cave painting, glyph) | `scripts/art/build-svg.js` with the drawings in `scripts/art/creatures.js` |
| `settings/primitive/art/backgrounds/*.svg` | `scripts/art/make-backgrounds.js` |
| `art/logos/` (rolldamage and rpg-simple, each with a `-light` version for dark backgrounds) | `scripts/art/make-logos.js` |

After build:art, run `npm run build:bestiary` so the site's copies and the pages with art match. Details: `art/README.md`.

## The book (book/)

`npm run build:book` makes the RPG-Simple book from the rules markdown (core, modules, setting) and the creature data. Output goes to `book/build/`, which is not in git. It takes under a minute and needs Edge or Chrome.

| File | For |
|---|---|
| `rpg-simple-v0.4-paperback-6x9.pdf` | Printing as a paperback: mirrored margins, chapters on right-hand pages, fonts embedded |
| `rpg-simple-v0.4-ereader.pdf` | E-ink readers and tablets that show PDFs (4.5 x 6 in) |
| `rpg-simple-v0.4.epub` | Kindle (KDP and Send to Kindle take EPUB), Kobo, Apple Books |
| `rpg-simple-v0.4-cover.png` | The ebook cover, 1600 x 2560 |

`npm run build:book -- --only paperback` (or `ereader`, `epub`) makes one of them.

Every form has a title page, contents and an index. The PDFs also have running headers (the chapter on left pages, the section on right pages) and footers (page number, the book's name or the site).

The settings are in `settings/primitive/book.yaml`: title, author, copyright, ISBNs, page sizes and margins, chapter order with each chapter's title and opening picture, sections to leave out, and extra index terms. The index also lists every name in the game data.

The chapters go core, modules, setting (CR-025); How to Play has the setting's gear page with it. Another setting's book is `rpg-simple-<id>-v0.4-*`.

A new rules file is not in the book until it is added to `chapters` in book.yaml; the build says so.

The build checks its own output: page numbers against a second layout, content wider than the page, EPUB files as XML, and every EPUB link. CI does not build the book (it needs a browser). `tests/book.test.js` covers the content, the index and the EPUB pieces.

Before publishing, fill in the author, copyright and ISBNs, and check the EPUB with EPUBCheck (needs Java) or Kindle Previewer. A paperback also needs a cover with spine and back. Details: `book/README.md`.

## Videos (video/)

One script, `video/tutorial/build.js`, builds all three videos. Output goes to `video/<name>/build/`, which is not in git.

| Video | Scenes | Screenshots first |
|---|---|---|
| How to Play (on YouTube) | `video/tutorial/scenes.js` | None (drawn in the page) |
| GM Guide (draft) | `video/gm/scenes.js` | `node video/gm/capture.js` (screenshots of the newest GM tool) |
| Player's Page (draft) | `video/players/scenes.js` | `node video/players/capture.js` (screenshots of `src/players.html`) |

```
node video/gm/capture.js                               # screenshots, only for gm and players
node video/tutorial/build.js --video gm --stills       # one picture per scene to check (--part 3: one part and its length)
node video/tutorial/build.js --video gm --parts        # the short parts with their .vtt captions: build/parts/
node video/tutorial/build.js --video gm                # the whole video in one MP4
node video/tutorial/build.js --video gm --toonbee      # pictures and narration lines for another video editor
```

Leave out `--video` for How to Play, or use `--video players`. To watch one in a browser without recording, open `video/tutorial/player.html?v=gm`.

Keep each part under 60 seconds: `--stills --part N` prints its length.

Re-capture the screenshots after a GM tool or players' page change that shows in a video. Details: the README in each video folder.

## In git or not

| In git (generated, checked by `npm run check` or a test) | Not in git (build output) |
|---|---|
| `src/*.html`, `src/tools/`, `src/art/creatures/` | `book/build/` |
| `settings/primitive/art/creatures/`, `settings/primitive/art/backgrounds/`, `art/logos/` | `video/*/build/` |
| The bestiary cards in `settings/primitive/rules/rpg v0.4 beastiary.md` | `node_modules/` |

## Who runs what

- **Rules session:** owns `scripts/`, `engine/`, `tests/` and the tools. It makes new tool versions and changes the build scripts.
- **Content session:** edits rules text, creature data and maps, and runs the builds that its edits need (`build:rules`, `build:bestiary`), then `npm run check`. It does not edit `scripts/` (a change there is a CR in `proposals.md`).
- **Either session:** can edit `settings/primitive/book.yaml` (titles, credits, chapter order, index terms) and run `build:book` and the video builds; their output stays out of git.

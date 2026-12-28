# Bestiary art

Layout:

    settings/primitive/art/creatures/<creature id>.svg   one file per creature, all three style-guide levels
    scripts/art/creatures.js            silhouette path data (the source of truth for the art)
    scripts/art/build-svg.js            renders creatures.js into the SVGs
    settings/primitive/art/backgrounds/<name>.svg        swappable backgrounds (cave-wall, limestone, ochre-rock, parchment)
    scripts/art/make-backgrounds.js    renders the background samples
    art/logos/<name>.svg              the logos: rolldamage (publisher; also -icon, -icon-small for 32 px and under, and -one-color) and rpg-simple (game system); <name>-light.svg for dark backgrounds
    scripts/art/rolldamage.js          path data for the RollDamage logo
    scripts/art/make-logos.js          renders the logos

- File name = the creature's id in settings/primitive/data/creatures, exactly (snake_case: `cave_bear`, `dire_wolf_alpha`). The keys in creatures.js are the same ids.
- Each SVG has panels with ids `<id>-L1` (anatomy), `<id>-L2` (cave painting), `<id>-L3` (glyph panel) and `<id>-glyph` (glyph alone), so a build step can pull one level out for a card, a map token or the rulebook.
- Creature art has a transparent background. Layer any background underneath (CSS `background-image`, a stacked `<img>`, or `<image>` inside another SVG). Backgrounds stretch to fill any box.
- The bestiary cards are generated from the creature YAML plus these SVGs: `npm run build:bestiary` writes the cards in the bestiary markdown and `src/bestiary.html` (the site page, art inlined).

Rebuild (Node, no dependencies):

    npm run build:art

The SVGs are generated: never edit them by hand, and do not add metadata to them. `npm run check` fails if a creature has no art or an SVG differs from the build output.

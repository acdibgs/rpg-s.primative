# RPG-Simple

A simple tabletop-style RPG: skill-based, d100. Its first setting is Primitive, the Copper Age Alps.

```
core/        The game: rules (markdown), data (YAML), schemas
modules/     Optional rules a setting can use: wilderness, crafting
settings/    One folder per setting: primitive
engine/      The rules engine and the tool templates
scripts/     Builds and checks
src/         The site, deployed on every push to main
api/         The site's functions
tests/       Tests
docs/        How it all works; start with docs/build.md
```

```
npm install
npm run check
npm test
```

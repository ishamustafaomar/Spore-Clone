# Sporelike — from cell to stars

An open-source browser game **inspired by the gameplay of Spore** (Maxis, 2008): guide a
species from a single cell in a tide pool all the way to a spacefaring civilization.

> This is an original fan homage. It contains **no assets from Spore** — all code, art,
> and audio here are original and generated procedurally at runtime. Spore is a trademark
> of Electronic Arts Inc.; this project is not affiliated with or endorsed by EA/Maxis.

## Play

It's a single static page — no build step, no dependencies:

```bash
python3 -m http.server 8000   # or any static server
# open http://localhost:8000
```

## The five stages

| Stage | You... |
|---|---|
| **Cell** | Swim, eat plants or meat, grow through 5 levels, unlock cell parts from meteor shards |
| **Creature** | Design your creature, then befriend species (sing/dance/charm/pose) or hunt them (bite/strike/spit/charge) to grow your brain |
| **Tribal** | Lead a tribe: gather food, equip tools and instruments, ally with or raid 5 rival tribes |
| **Civilization** | Take every city on the planet by military force, religious conversion, or economic buyout |
| **Space** | Fly your saucer between the stars: terraform, colonize, trade spice — and reach the Galactic Core |

Choices carry forward: your diet in the cell stage, your temperament in the creature and
tribal stages, and your conquest style in the civilization stage all grant traits that
shape the stages after them — and decide your species' final archetype.

There is also a sandbox **Creature Creator** with a drag-and-drop part system,
spine sculpting, and paint jobs.

## Controls

- **Mouse** everywhere: the cell swims toward your cursor; click to move/select/order.
- **WASD / arrows** to walk in the creature stage, **wheel** to zoom, **E** to eat.
- Every stage has a **?** button with its full controls.

## Tech

Vanilla JavaScript + Canvas 2D, zero dependencies, zero external assets.
Music and sound effects are synthesized live with the Web Audio API; every creature,
planet, and map is drawn procedurally as vector art. Progress autosaves to
`localStorage`.

```
js/engine.js              game loop, camera, input, particles, canvas UI, saves
js/creature.js            procedural creature DNA model + animated renderer
js/parts.js               part catalog and ability stats
js/editor.js              the Creature Creator
js/stages/*.js            one module per stage
js/main.js                game state, progression + consequence traits, menu
```

## Development

`docs/ARCHITECTURE.md` documents the engine contract every stage codes against.
In the browser console, `game.goto('cell' | 'editor' | 'creature' | 'tribal' | 'civ' | 'space')`
jumps between stages, and pressing `K` in any stage completes it (dev cheat).

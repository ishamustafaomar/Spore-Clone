# Sporelike — Architecture

A zero-dependency HTML5 canvas game. Vanilla JS, classic script tags, one shared global
namespace `S`. No build step, no external assets — all art and audio are procedural.

## File layout & load order (index.html)

```
js/util.js          S.clamp/lerp/dist, S.RNG (seeded), S.noise2/fbm2, color helpers, S.nameGen
js/audio.js         S.audio.sfx(name), S.audio.music(theme), themes: menu|cell|editor|creature|tribal|civ|space
js/engine.js        S.engine — loop, camera, input, particles, immediate-mode UI, saves
js/parts.js         S.cellParts, S.parts, S.partById, S.creatureStats(dna), S.creatureCost(dna)
js/creature.js      S.drawCreature(ctx, dna, opts), S.randomCreature(rng, opts), S.creatureThumb(dna, size)
js/editor.js        S.editorStage — the creature creator
js/stages/cell.js   S.cellStage
js/stages/creature_stage.js  S.creatureStage
js/stages/tribal.js S.tribalStage
js/stages/civ.js    S.civStage
js/stages/space.js  S.spaceStage
js/main.js          S.game — state, progression, menu; registers all stages; boots engine
```

## Stage contract

Each stage is an object registered with `S.engine.register(name, stage)`:

```js
S.tribalStage = {
  enter: function (params) {},   // called on stage entry
  exit:  function () {},         // optional
  update: function (dt) {},      // dt seconds, capped at 0.05
  draw:  function (ctx) {},      // draw world + HUD; ctx is screen-space by default
};
```

World-space drawing: `ctx.save(); S.engine.cam.apply(ctx); ...world...; ctx.restore();`
then draw HUD in screen space.

## Engine API (js/engine.js)

- `S.engine.W / .H` — canvas size (CSS pixels). `S.engine.time`, `.frame`
- `S.engine.cam` — `{x,y,zoom, tx,ty,tzoom, minZoom,maxZoom}`; `.follow(x,y)`, `.set(x,y,zoom)`,
  `.apply(ctx)`, `.toWorld(sx,sy)`, `.toScreen(wx,wy)`; camera eases toward targets each frame.
- `S.engine.input` — `{mx,my (screen), mdown, mclicked, mreleased, mrightDown, mrightClicked, wheel, uiHot}`.
  `uiHot` is true if a UI widget consumed the pointer this frame — check it before handling
  world clicks. One-frame flags are auto-cleared. `S.engine.key('KeyW')`, `S.engine.keyPressed('Space')`.
- `S.engine.mouseWorld()` — mouse in world coords via camera.
- UI (screen space, call every frame from draw):
  - `S.engine.ui.panel(ctx,x,y,w,h,{fill,stroke,r})`
  - `S.engine.ui.button(ctx,x,y,w,h,label,{color,disabled,active,size,r}) -> clicked`
  - `S.engine.ui.iconButton(ctx,x,y,r,drawIconFn,{color,active,disabled}) -> clicked`
  - `S.engine.ui.bar(ctx,x,y,w,h,frac,color,bg,label)`
  - `S.engine.ui.text(ctx,str,x,y,{size,bold,align,color,baseline})`
  - `S.engine.ui.tooltip(ctx,str,x,y)` ; `S.engine.ui.rr(ctx,x,y,w,h,r)` rounded-rect path
- `S.engine.toast(msg, color)` — floating message; `S.engine.shake(mag)`
- Particles (world space; draw via `S.engine.drawParticles(ctx)` inside cam transform,
  update via `S.engine.updateParticles(dt)`):
  - `S.engine.burst(x,y,color,n,speed,size)`
  - `S.engine.particle({x,y,vx,vy,life,size,color,type:'circle'|'ring'|'text'|'star',text,grav,drag})`
- `S.engine.goto(name, params)` — fade out, switch stage, fade in.

## Creature rendering (js/creature.js)

`S.drawCreature(ctx, dna, opts)` — side-view animated vector creature. Feet touch `(x, y)`.
opts: `{x, y, scale, facing: 1|-1, t: seconds, walk: 0..1, phase: walkCycle, mood:
'idle'|'attack'|'sing'|'dance'|'charm'|'dead'|'fly', mouthOpen: 0..1, shadow: bool, alpha, dead}`.
`S.randomCreature(rng, {social:bool, legs:bool})` → new dna. `S.creatureThumb(dna, px)` → cached canvas portrait.
`S.creatureStats(dna)` → `{bite,strike,spit,charge, sing,dance,charm,pose, speed,sneak,glide,jump,health, diet, social, attack}` (levels 0-5).

## Game state & progression (js/main.js)

- `S.game.state` — `{speciesName, planetName, seed, dna, cell, dnaPoints, history, unlocked, done, current}`
- `S.game.traits()` — consequence modifiers from previous-stage behavior:
  `{diet, atkBonus, socBonus, tribalFoodBonus, tribalRaidBonus, civMoneyBonus, civAttackBonus,
    spaceDiscount, spaceWeaponBonus, spaceCharmBonus}`
- `S.game.completeStage(name, {trait})` — call when the stage goal is met. Traits by stage:
  - cell → `'herb'|'carn'|'omni'` ; creature → `'social'|'aggressive'|'mixed'`
  - tribal → `'friendly'|'warlike'|'mixed'` ; civ → `'military'|'religious'|'economic'`
  - space → no trait needed (leads to victory screen)
- `S.game.save()` — persist to localStorage.

## Conventions

- ES5-flavored vanilla JS (`var`, IIFEs, `'use strict'`), no modules, no libraries, no `Date.now()`
  in gameplay (use `S.engine.time` / dt).
- Art style: soft cartoon vector — rounded shapes, vertical gradients, darker outlines
  (`S.shade(color, -0.4)`), chunky silhouettes, saturated palette. Sky/space backgrounds use
  gradients + `S.noise2`/`fbm2` for terrain variation.
- Every stage: call `S.audio.music('<theme>')` in `enter()`, use `S.audio.sfx(...)` for feedback.
- Dev cheat: every playable stage must complete instantly when `S.engine.keyPressed('KeyK')`
  (calls its normal completion path) so the full arc is testable.
- Every playable stage should have a small "?" help button (top-right) toggling a controls panel,
  and an in-stage pause/menu button (top-right) offering "Back to Menu" (`S.engine.goto('menu')`).

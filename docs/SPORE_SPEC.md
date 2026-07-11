# SPORE MECHANICS SPEC

Build-ready mechanics specification for a faithful recreation of Spore (2008, Maxis). Organized by stage in play order: Cell, Creature Creator, Creature, Tribal, Civilization, Space, followed by the cross-stage consequence system. All numbers, part lists, ability levels, and UI facts are as documented for the retail game (primary source: SporeWiki / spore.fandom.com).

---

## 1. CELL STAGE

### 1.1 Overview / Genre
- Top-down arcade "eat-and-grow" microbe game (Maxis: "Top-down arcade"). Explicitly modeled on Pac-Man and the flash games "flow" / "Tasty Planet".
- Shortest stage in Spore: averages ~5–15 minutes (up to ~20 on Hard).
- Player guides a single cell through a 2D "primordial ooze" playfield populated by other cells, plants, meat chunks, bubbles, debris, crystals, currents, and meteor shards.
- Goal: eat enough food to fill the progress bar, grow a brain, and advance to Creature Stage.
- Design purpose (dev-stated): "It basically trains you that the game is about creativity, about making your own stuff and getting used to the controls." Teaches the three core Spore verbs: evolution (editor), eating, interacting with other lifeforms.

### 1.2 Starting Choice / Diet
- Before the stage the player picks the cell's diet: CARNIVORE (starts with the Jaw mouth) or HERBIVORE (starts with the Filter Mouth). The choice is NOT permanent — preference only; mouths can be swapped in the editor at any time.
- Herbivore cells eat small green plant matter (and later seaweed). Carnivores eat meat particles + other cells. OMNIVORE is achievable by equipping both mouth types, OR by acquiring the Proboscis (omnivore mouth) roughly halfway through the stage.
- The final DIET CARD (Herbivore / Omnivore / Carnivore) is determined by the RATIO of plant matter eaten vs. meat eaten over the whole stage — NOT by kills. You can kill many cells and still get the Herbivore card as long as you don't EAT them.
- A vertical diet meter tracks the ratio; any food eaten nudges it toward its trait. Eating a lot of one type but only a little of the other can still lock Carnivore/Herbivore rather than Omnivore.

### 1.3 Progression Bar / Levels
- Progress bar sits at the BOTTOM of the screen. Roughly 10 internal development levels, but only 5 are "denoted" — marked by VERTICAL DIVIDERS on the progress bar.
- Each denoted milestone triggers a GROWTH SPURT (cell gets bigger). A growth spurt happens halfway through a level OR when a new level is reached (i.e., at each 0.5 sub-level: 1/1, 1/2, 2/1, 2/2 ... 5/1, 5/2).
- As the bar fills: the cell grows larger and less transparent. Cells that were once predator-sized relative to you become peer-sized, then prey-sized, then vanish; new larger cells stream in from the background. By Level 4 the player's cell becomes fully OPAQUE.
- Bar FULL: cutscene plays showing the cell developing a small brain → player may advance to Creature Stage, is awarded the diet Trait card, and proceeds to the Early Creature Creator. Creature Stage opens with a cutscene of a flock of the player's species crawling from the sea onto land.

### 1.4 Four Cell Size Classes (relative to player)
- PREY: tiniest; extremely fragile; die in ONE hit; generally no threat. Give 1 meat chunk / eaten whole.
- PEER: roughly the player's size; killable, drop 3 meat chunks; mild threat.
- PREDATOR: larger than the player (but do NOT fill the whole screen). Immune to biting mouths (Jaw) but CAN be killed by Spike, Electric, Poison, and slightly by Proboscis. Can instantly devour any cell smaller than them EXCEPT the player. Mostly drift; other cells swim into their mouths.
- EPIC: largest, hardiest, rarest. Nearly impossible to kill; each has one special weakness (see 1.16). Can trap and eat ANY cell including the player — an epic bite KILLS the player in one hit.

### 1.5 Health & Damage (exact numbers)
- Every cell (including player) has 6 HEALTH POINTS baseline.
- Damage the PLAYER takes, scaled by attacker size: Epic = 100% (instant kill), Predator = 50% (= 3 HP), Peer = 20% (~1.2 HP).
- Damage the PLAYER's parts inflict, by target size (Predator / Peer / Prey):
  - Spike: 8 / 3 / 0 (useless vs prey; strongest vs predators)
  - Jaw: 5 / 3 / 6
  - Poison: 0 / 3 / 6 (does 0 to predators)
  - Electric: 1 / 3 / 6
  - Proboscis: 1 / 3 / 6
  - (Predator/Epic cells effectively have more than 6 HP — hence the >6 numbers needed to whittle them.)
- Poison and Electric do NOTHING to another cell that also has that same part. Spike vs Spike: neither takes damage. Spike vs Jaw: spike wins, jaw deals none.
- Player attack damage per generic hit by difficulty: Easy 3, Medium 3, Hard 2.
- Food HEALS: Easy = 33% of health per food; Medium/Hard = 1 HP per food.

### 1.6 Eating Mechanics (per mouth / food source)
- JAW (carnivore): eats floating meat chunks and can bite living cells. Meat chunks are ONLY edible with a Jaw. Killing a cell by biting/spiking makes it explode into 1–4 meat chunks (typically 3 for a peer). Cells killed by Poison, Electric, or Proboscis do NOT explode — they skid to a halt and flip over; they must then be spiked or bitten to burst into edible chunks. Meat chunk size increases as the player levels up; sometimes a chunk is too big and must be cut down with spikes/jaws first. Meat becomes progressively rarer over the levels.
- FILTER MOUTH (herbivore): eats small green plant matter and can also eat Junior eggs. Cannot eat meat or cells.
- PROBOSCIS (omnivore): drinks/impales LIVING cells and plants and eats eggshells, but CANNOT eat floating meat chunks or dead cells (even burst chunks stay inedible to the proboscis). A same-size (peer) cell can be fed on up to 3 times before it dies. Impales enemies and drinks them alive.
- DNA reward: eating a piece of food has a CHANCE to award 1 DNA point, shown as a green numbered DNA icon floating where the food was. Prey-sized Juniors NEVER grant DNA when eaten (but their eggs do, and any diet can eat the eggs).

### 1.7 DNA Points / Economy (exact)
- ~1 DNA per unit of food consumed. Food-DNA soft cap ~65.
- Canonical DNA cap: once the progress bar is full, food stops granting DNA and the TOTAL DNA caps at 125 points (this total includes DNA already spent on parts). Any excess DNA is deducted when the bar fills so total = 125. Excess DNA is LOST when transitioning to Creature Stage.
- DNA is the currency spent in the Cell Creator on parts (parts cost 5–25 DNA in this stage). Selling/removing a part gives a FULL refund.
- Some pre-made herbivore starter cells have an EXTRA eye you can SELL for +5 DNA at the start (recommended on Hard to avoid hunting for food).
- Every food item both HEALS the cell and adds to DNA, and DNA also counts toward filling the evolution/progress bar.

### 1.8 Unlocking New Parts (meteor bits + harvesting)
- New parts unlock two ways:
  1. Swimming over a METEOR SHARD (meteor fragment/bit) which cracks open on contact — no weapon needed, even a blind weak herbivore can break one — releasing a part card.
  2. KILLING an enemy cell that carries a part you don't have. A GOLDEN SHIELD icon appears next to a cell's name if it has a part you lack. Killing a predator-sized cell with a new part shows an ENLARGED part card.
- Parts become available by level (see 1.17). Scripted first Spike: early in Level 1 (level 1.5) a Chomper kills a Pokey, dropping the first collectible Spike (Easy/Medium only; on Hard you must kill the Pokey yourself).

### 1.9 Part Stacking (unique to Cell Stage)
- Cell Stage is the ONLY stage where parts STACK: adding more of a part increases its effectiveness.
- Exceptions: Eyes do NOT stack (vision doesn't improve), and Cilia's TURN ability does not stack (one Cilia = max turn benefit; its +1 speed still stacks).
- Mouths and Spikes don't directly "upgrade" per copy, but more mouths widen the eating area and more spikes cover more attack/defense angles.
- Max movement speed is 5.

### 1.10 Missions (optional, shown top-left)
- Mission 1 "Eat": Eat 5 pieces of food (available from start; difficulty 1/5; reward: DNA points). First Level-1 objective (5 meat OR 5 plant depending on diet).
- Mission 2 "Collect": Unlock all cell parts (available Level 1.5; difficulty 3/5; reward: up to 6 additional parts). Completing all missions earns the Completist achievement.

### 1.11 Cell Editor Access ("Call Mate")
- Edit any time AFTER collecting your first body part, provided you have enough DNA. Press the "Call Mate" button, then follow the SOUND of another cell of your species; swim into your mate to auto-enter the Cell Creator.
- The mating call also serves as an ESCAPE: predators stop chasing the instant the cutscene plays, and you re-spawn safely in a different location.

### 1.12 Environment Objects
- Small Green Plant Matter: everywhere; eaten by Filter Mouth/Proboscis for DNA + small heal.
- Large Green Plant Flakes: appear Level 2.5, gone by Level 4; a big centerpiece with many small plant bits attached — fast feeding; after a growth spurt they become individually edible as small plant matter.
- Seaweed: appears Level 4, shrinks by Level 5; like plant flakes but with obstacles that hinder carnivore attacks.
- Meat Chunks: from Level 1 on; Jaw-only; from burst cells (1–4 chunks).
- Eggs: from Level 5; hatch into Junior cells; any mouth can eat SMALL eggs; large eggs uneatable but eggshells eatable by Proboscis; a killed Maa always drops eggs.
- Crystals / Debris / Shells: unbreakable floating barriers; can be shoved and used to block predators.
- Bubbles: floating, poppable; large bubbles need a spike.
- Currents: rippled water; swimming WITH a current speeds you up, AGAINST slows you.
- Poison Clouds: emitted by Poison-part cells; continuous damage until you leave — immune if you have Poison.
- Sparks: wide curved arcs around Electric-part cells; daze + damage — immune if you have Electric.
- Meteor Shards: contain new parts; crack open on contact.

### 1.13 Win / Lose Conditions
- WIN: fill the progress bar → grow brain → advance to Creature Stage (Landfall achievement).
- LOSE: cell reaches 0 HP (predator bite, epic instant-kill, sustained poison/spark). On Hard, Goldy can appear as a predator right out of the meteor, making death possible at the very start.
- Advancing gives the diet Trait card (consequence abilities for all 4 later stages — see Section 7).

### 1.14 Difficulty Scaling (exact per tier)
- EASY: Omnivores peaceful; carnivore attacks rare; predators rare; all cells swim SLOWER; Pokey auto-killed by Chomper (Spike unlock scripted); Level-5 eggs hatch slowly; Maa does NOT lay eggs; food heals 33% health; player deals 3 dmg/hit; EPICS ABSENT.
- MEDIUM: Omnivores neutral (retaliate only); carnivore attacks normal pace; predators slightly more common; cells swim normal speed; Pokey auto-killed by Chomper; Level-5 eggs hatch normally; Maa lays eggs; food heals 1 HP; player deals 3 dmg/hit; EPICS make their debut here (early, vs their usual Creature-Stage appearance).
- HARD: Omnivores aggressive; carnivore attacks constant; predators more aggressive AND more common; cells swim normal; Pokey NOT auto-killed (kill it yourself for Spike); Goldies appear at start of Level 1 as PREDATOR size (early-death risk); Level-5 eggs hatch faster; Maa lays eggs more often; food heals 1 HP; player deals only 2 dmg/hit; epics present, more common, more aggressive.

### 1.15 Achievements (Cell Stage)
- Landfall: finish the Cell stage.
- Pacifist: finish without killing another creature (much easier as herbivore).
- Completist: unlock all parts in Cell stage.
- Speedfreak: finish the Cell stage in under 8 minutes.
- Cell Addict: finish the Cell stage 25 times.

### 1.16 Epic Cell Weaknesses (all 6 epics, smallest → largest)
- Stabber: strike its tail with a Spike (Easy). Takes predator-level damage from spikes.
- Ducky: poke out its eyes with a Spike (Easy) — does not kill; flees when both eyes gouged; can be found floating in background.
- Jawhead: push a shell into its mouth (Impossible? — only referenced in game code).
- Puffish: shock it to death with Electric (Hard) — takes same number of zaps as a predator cell.
- Megamouth: lure a (formerly epic-sized) Puffish into being eaten by it (Extremely Hard) — only ex-epic Puffish that become predator-sized trigger this.
- Snorf: impale with Proboscis (Very Hard) — jets away when attacked but turns very slowly; proboscis can even drain its corpse.
- Also: most epics can be chip-damaged by ramming a Spike directly into their mouth — risky.

### 1.17 Cell Parts (exact DNA costs, effects, unlock/availability)
All costs in DNA points; values verified from the Cell Creator part table.

MOUTHS (diet):
- JAW — Carnivore. Cost 15. Available from START (default carnivore mouth). Eats floating meat chunks; damage vs living cells 5 predator / 3 peer / 6 prey. Creature Stage: eats meat; grants Bite Lv1 + Sing Lv1.
- FILTER MOUTH — Herbivore. Cost 15. Available from START (default herbivore mouth). Eats green plants; can also eat Junior eggs. Creature Stage: eats fruit; Bite Lv1 + Sing Lv1.
- PROBOSCIS — Omnivore. Cost 25. Unlocked ~Level 3; harvested from Nosey (or Bloato). Drinks/impales living cells and plants + eats eggshells; CANNOT eat meat chunks or dead cells. Peer cell drinkable up to 3× before death. Creature Stage: eats meat AND fruit; Bite Lv1 + Sing Lv1.

WEAPONS:
- SPIKE — Cost 10. Available Level 1 and up (first one scripted at Level 1.5 via Chomper killing Pokey on Easy/Medium; kill Pokey yourself on Hard). Attack by ramming + break objects + repel attacks. Damage 8 predator / 3 peer / 0 prey. Harvest from: Pokey, Spiked Shyster, Stabber, Stabbella, Jawhead, Needle Buzzy, Squiggly, Puffish, Megamouth. Creature Stage: Charge Lv1.
- POISON — Cost 15. Available Level 2 and up (first meteor mid-Level 2; Level 3 may spawn Poison meteors). Leaves a poisonous trail (more sacs = longer trail); spinning with poison makes a cloud around you; grants immunity to others' poison. Damage 0 predator / 3 peer / 6 prey. Harvest from: Squirty, Puffish. Creature Stage: Spit Lv1.
- ELECTRIC — Cost 25. Available Level 4 and up (not encountered until Level 4). Periodically electrocutes all nearby enemies; RECHARGE 5–10 seconds depending on how many Electric parts you have (more = faster charge). Grants immunity to others' electricity. Damage 1 predator / 3 peer / 6 prey. The ONLY Cell-Stage weapon repurposed for socialization: Creature Stage gives Charm Lv1. Also the weapon that exploits the Puffish epic weakness. Harvest from: Buzzy, Needle Buzzy.

MOVEMENT (max total speed = 5):
- FLAGELLA — Speed +1. Cost 15. Available from START. Smooth continuous movement; cheapest propulsion. Creature Stage: Sneak Lv1.
- CILIA — Speed +1 AND FAST TURNS. Cost 15. Unlocked Level 3 and up. Same base speed as flagella but adds quick turning (turn ability does NOT stack — one is enough); works in short bursts. Harvest from: Punky, Pinky, Stabbella, Bloato. Creature Stage: Jump Lv1.
- JET — Speed +2. Cost 25. Unlocked Level 2 and up. Twice as fast as Flagella/Cilia; propels in SHORT BURSTS (not steady). More DNA-efficient than stacking flagella (2 speed for 25 DNA vs 30). Harvest from: Booster, Nosey, Jetster, Paa, Snorf. Creature Stage: Sprint Lv1.

SIGHT (each costs 5 DNA; available from START; do NOT stack — expand field of vision only):
- BEADY EYE — 5 DNA.
- STALK EYE — 5 DNA.
- BUTTON EYE — 5 DNA.
- LONG EYE — 5 DNA; exists in the editor list but is essentially a hidden/secret part; grants no Creature-stage Sight.
- Without eyes, vision is a small radius (hard to spot predators) but meteors are easier to see against the black. Pre-made herbivore starter cells (dolb, sporoo, loobo) come with an EXTRA eye sellable for +5 DNA.

HIDDEN / CUT PARTS: Some NPC cells display upgraded variants of parts (advanced mouths, modified flagella/cilia/spikes/poison/electric, Long Eye) designed as upgrades (like Creature-stage part tiers) but CUT from the final game. Accessible only via the hidden "Advanced Cell Editor" (launch option `-state:CellEditor`). Not obtainable in normal play.

### 1.18 Cell Creator (editor) Spec
- Accessed only by editing an owned cell in Sporepedia, or during Cell Stage via the "Call Mate" mating mechanic.
- Top-down view. Body is UNSTRETCHABLE and fixed at SIX VERTEBRAE, which MUST stay in one straight line but can be shaped; each vertebra can be fattened/thinned (like the Creature Creator). Parts may only be placed on the SIDES of the body.
- Build Mode + Paint Mode. Paint Mode: 24 styles and 735 colors; styles change/unlock as the player progresses through Cell Stage.
- DNA balance shown at lower-left. Parts refundable at full value. Part availability carries into the Early Creature Creator.
- Glitches/notes: parts can be un-mirrored (press A after visiting another editor on v1.05+); spikes can be nudged to point straight forward around a mouth for an efficient weapon.

### 1.19 Named Cells Per Level (predators/prey)
Sizes ascend: Minno, Goldy, Pokey, Chomper, Shyster, Spiked Shyster, Booster, Grubby, Squirty, Pinky, Punky, Nosey, Stabber, Stabbella, Ducky, Buzzy, Small Junior, Jawhead, Squiggly, Needle Buzzy, Puffish, Large Junior, Jetster, Maa, Paa, Megamouth, Snorf, Bloato.

- LEVEL 1:
  - 1/1: Minno (herbivore, passive), Goldy (carnivore — Hard difficulty only, appears predator-sized on Hard).
  - 1/2: Minno, Goldy, Pokey (carries Spike), Chomper (predator carnivore, speed 3; scripted to kill Pokey → drops first Spike on Easy/Medium).
- LEVEL 2 (large green plants first appear):
  - 2/1: Chomper, Shyster, Spiked Shyster (carries Spike), Booster (carries Jet).
  - 2/2: Booster, Grubby, Squirty (carries Poison, appears mid-level), Epic Stabber.
- LEVEL 3 (Cilia + Proboscis unlock; Poison meteors may spawn):
  - 3/1: Booster, Grubby, Squirty, Pinky (Cilia), Punky (Cilia), Nosey (Proboscis + Jet), Stabber, Epic Ducky.
  - 3/2: Pinky, Punky, Nosey, Stabber, Stabbella (Spike+Cilia), Ducky, Epic Jawhead.
- LEVEL 4 (Electric unlocks; player becomes opaque; seaweed appears):
  - 4/1: Nosey, Stabbella, Ducky, Buzzy (Electric), Jawhead, Squiggly, Epic Puffish.
  - 4/2: Ducky, Buzzy, Jawhead, Squiggly, Needle Buzzy (Electric+Spike), Puffish, Epic Megamouth.
- LEVEL 5 (eggs appear; water turns murky orange; no more background giants — largest is predator-size):
  - 5/1: Jawhead, Squiggly, Puffish, Junior, Jetster (fast Jet), Maa (herbivore, lays eggs, speed 1), Paa (Jet), Megamouth, Epic Snorf.
  - 5/2: Junior (two sizes), Jetster, Maa, Paa, Megamouth, Bloato (Proboscis+Cilia), Snorf. In 5/2 Juniors come in two sizes (small ones only from dead Maas), eggs come in two sizes, and dead predator-sized cells never explode.

KEY NAMED-CELL BEHAVIORS:
- MAA (herbivore, speed 1): appears Level 5 first as predator-size then peer-size; last/largest herbivore NPC; exclusively lays eggs that hatch into Juniors; bursts into eggs when killed; eggs edible by any player diet once you're big enough. Has Filter Mouth, Flagella, Beady + Stalk eyes.
- PAA (Jet): the "father"; Junior offspring resemble a Maa/Paa mix.
- JUNIOR (carnivore, speed 2): hatches from Maa eggs; mouth is half its body size; attacks in SWARMS on Medium/Hard (more cells join as you pass); the only aggressive PREY-sized cell in Level 5/2, deals small damage, and is IMMUNE to Spikes (kill with Poison/Electric). Eating a Junior gives NO DNA (the eggs do). Was "Eggkid" in beta.
- CHOMPER (carnivore, speed 3): Level-1 predator; scripted Pokey-killer that unlocks the first Spike.
- GOLDY: fastest Level-1 cell; on Hard spawns as an early predator that can kill you at the start.
- POKEY: carries the Spike; killed by Chomper in the scripted event (Easy/Medium).

### 1.20 Camera, Visuals, HUD, Audio
CAMERA:
- Fixed TOP-DOWN 2D view, orthographic feel. Camera is centered on the player's cell and ZOOMS OUT progressively at each growth-spurt milestone, so the world appears to shrink around you as you grow. Predator cells are large but never fill the whole screen; only Epic cells dominate it.
- No manual zoom control during gameplay; zoom is scripted to progression. Cell Creator uses a static top-down build view.

ART DIRECTION / VISUAL PROGRESSION:
- Setting: translucent "primordial ooze." Player cell starts small and highly TRANSLUCENT, becomes larger and less transparent as it eats; fully OPAQUE by Level 4 (implying multicellularity); by the brain cutscene it's clearly a complex organism (zooplankton-like).
- Water is BLUE for most of the stage (regardless of the homeworld's actual water color). At Level 5 the water shifts to a murky ORANGE, evoking the shoreline. On some graphics settings water color may vary near stage end.
- Set-dressing: drifting cells, green plant matter/flakes, seaweed, meat chunks, bubbles of varying sizes, crystalline structures, floating debris and shells, egg clusters (Level 5), rippling currents, glowing meteor shards (bright against the dark), greenish poison clouds, blue-white electric spark arcs.
- Cutscenes bookend the stage: opening comet/panspermia cinematic (comet shatters in atmosphere, fragments fall into ocean, camera follows one fragment, it cracks, cell swims out); closing brain-growth cutscene, then Early Creature Creator, then a flock-emerging-onto-land cutscene into Creature Stage.

HUD / UI LAYOUT:
- BOTTOM: horizontal PROGRESS/EVOLUTION BAR spanning the width, subdivided by 5 VERTICAL DIVIDER lines marking growth-spurt milestones.
- Vertical DIET METER tracks the plant-vs-meat ratio, sliding toward the trait card being earned.
- TOP-LEFT: mission/instruction text (optional missions: "Eat 5 pieces of food," "Unlock cell parts").
- HEALTH: 6 HP; damage shown on the cell; food restores health.
- DNA: eating spawns a floating GREEN, NUMBERED DNA icon at the food's location; running DNA total is used in the editor (shown lower-left in the Cell Creator).
- "CALL MATE" button on screen to enter the editor.
- TARGETING: aiming the cursor at another cell reveals its NAME and a HEALTH BAR. GOLDEN SHIELD icon by a cell's name = it carries a part the player hasn't unlocked (signaling a worthwhile kill). Killing a predator with a new part shows an enlarged part card.

AUDIO:
- Ambient, fluid, calm underwater soundscape; light and playful — matching the Pac-Man-like tone.
- AGGRESSION CUE: when a predator decides to attack, the target cell emits a "growling" visual effect (orange lightning-bolt icons) AND tension/percussive music kicks in (analogous to the Creature Stage drum stinger), warning the player.
- Cell vocalizations: cartoonish hit reactions — Chomper makes an "orrrf" when hit; Maa says "Oww" when hurt. Bumping a fellow herbivore makes it mumble and glare.
- MATING: Call Mate emits a mate call; the player follows the AUDIBLE call of a same-species cell (sound-based navigation). The call is also a panic button — predators disengage the instant the mating cutscene starts.
- Eating, popping bubbles, cracking meteor shards, spike rams, electric zaps, and poison clouds each have distinct SFX; electric attacks have a periodic charge-up whine tied to the 5–10 s recharge.

---

## 2. CREATURE CREATOR

### 2.1 Early Creature Creator (Cell → Creature transition)
- Entry from Cell Stage goes through the EARLY CREATURE CREATOR: only the cell parts unlocked during Cell Stage are available, plus 3 basic leg limbs (Brawnysaurus / Phatella / Thundercalf, 50 DNA each, Speed 1, each comes with basic "Pads" feet).
- Legs optional (legless = "slug"; finishing the whole Creature Stage legless grants the hidden "Slugger" achievement).
- An "early creature" is defined as ≤145 DNA spent. Leftover Cell-Stage DNA carries over (Cell Stage caps lifetime DNA at 125; creating a creature from the main menu gives 125 DNA early / 2000 DNA normal creator).
- This is the only moment the diet can be freely switched: keeping both a Filter Mouth (herbivore) and Jaw (carnivore), or a Proboscis, makes the creature an omnivore regardless of trait card.
- After editing, a cinematic shows the species crawling ashore and founding a nest.

Early Creature (cell) parts — only in Early Creature Creator or start of stage:
- Mouths: Filter Mouth 15 [Herbivore, Mating Call, Bite 1, Sing 1], Jaw 15 [Carnivore, same], Proboscis 25 [Omnivore, same].
- Weapons: Spike 10 [Charge 1], Poison 15 [Spit 1].
- Details: Electric 25 [Charm 1], Flagella 15 [Sneak 1], Cilia 15 [Jump 1], Jet 25 [Sprint 1].
- Eyes: Beady Eye 5, Stalk Eye 5, Button Eye 5 [Sight].

### 2.2 Editor Layout
- LEFT: 7 part-category palette tabs, each opening up to 4 columns (tiers) × up to 10 rows of parts (unlocked parts colored, locked ones silhouettes; too-expensive/over-complexity parts tinted red).
- BOTTOM-LEFT: DNA budget counter.
- TOP-RIGHT: creature name + rating. UPPER-RIGHT: complexity meter.
- RIGHT SIDE: live stat panel (icons + numeric levels) listing Health, Speed, Sneak, Jump, Glide, Sprint, Sight, Graspers, Mating Call, Bite, Charge, Strike, Spit, Sing, Dance, Charm, Pose, and Diet; clicking an ability icon previews its animation.
- BOTTOM-RIGHT: undo/redo/exit. Modes: Build / Paint / Test Drive tabs.
- Backdrop: dark laboratory-void with soft spotlight, creature on a circular pedestal.

### 2.3 Spine / Body Sculpting & Part Placement
- The torso is a chain of vertebrae ("metaballs" skinned procedurally). Click-drag a vertebra to bend/reposture the spine; mouse-wheel over a vertebra to fatten/thin the body locally; drag the ball handle at either spine end to lengthen the body and add vertebrae (min 2 segments, each costs 1 complexity). Whole-body scale via handles.
- Parts snap onto the body with automatic mirror symmetry across the sagittal plane; drag to place, mouse-wheel to scale part, Tab while selected shows extra rotation rings; morph handles on each part reshape it (every part has morphs).
- Alt+click-drag duplicates a part; hold A to place asymmetrically (patch 1.05+); Ctrl+F flips an asymmetric part; Ctrl+drag a limb segment (area between joints) to remove/re-add joints (double-jointing saves DNA but changes animation); hold I over a part for its stat card (patch 1.02+); Delete/Backspace removes (full DNA refund); Ctrl+Z/Ctrl+Y undo/redo; B opens Sporepedia.

### 2.4 Stat Rule & Complexity
- STAT RULE (final game): duplicate ability parts DO NOT stack — the creature's ability level = the HIGHEST level granted by any single attached part. (The standalone 2008 Creature Creator demo stacked +1s; retail changed all parts to fixed levels.)
- Limbs themselves grant Graspers/Speed via their hand/foot ends; abilities come from parts. A mouthless creature cannot be saved (mouth mandatory; determines diet: any carni+herbi mix or Proboscis = omnivore).
- COMPLEXITY METER: hard cap ~138 complexity points beyond the 2-point minimal spine (cheat "freedom" lifts it but blocks pollination). Each part type has a complexity cost (spine vertebra 1; mouths 4–11; eyes 2–8; noses/antennae 1; ears 1–6; limb segments 3–4.5; etc.).

### 2.5 Paint Mode & Test Drive
- PAINT MODE: procedural texturing — pick a Base coat, then Coat and Detail overlay layers (each = pattern style + color swatches), or one-click "All-in-one" presets; patterns map to body regions automatically; Shift+click applies a swatch to all regions; Ctrl+click paints a single region/block.
- TEST DRIVE: animated sandbox arena — creature walks/idles under mouse control; buttons trigger emotion/animation previews (incl. each ability), background switcher, "add baby" spawner, screenshot & video capture. Double-tapping arrow keys makes it move faster. Sunny toy arena visual.
- Editor entered mid-stage by mating (free re-edit; only additions cost DNA; removals refund fully). Exiting hatches the new generation as a baby at the nest.

### 2.6 Part Economy Rules
- 7 categories, 228 functional base-game parts arranged as rows (styles/lineages) × 4 tier columns.
- Standard costs by tier: 25 / 75 / 150 / 250 DNA (mouths, hands, feet, weapons, details); all eyes/senses 10 DNA; limbs 50–80 DNA; cell-legacy parts 5–25 DNA.
- Ability level = MAX across parts (no stacking). Unlock via skeleton tier / alpha star rank matching the column. Removing a part refunds 100% of its cost.
- Format below: Name cost [abilities]. Abbreviations: Bite/Chg(Charge)/Str(Strike)/Spit, Sing/Dan(Dance)/Chm(Charm)/Pose, Spd(Speed)/Spr(Sprint)/Snk(Sneak)/Jmp(Jump)/Gld(Glide), HP(Health).

### 2.7 Mouths
All give Mating Call + Bite + diet; Sing unless noted. Availability filtered by cell diet card — carnivore/herbivore/omnivore lines only for matching diet; C&C (Creepy & Cute) pack rows included.
- Reptile (Carni): D'orca 25 [Bite2 Sing1] → Terrorpin 75 [Bite3 Sing1] → CrocKisser 150 [Bite4 Sing2] → Shortensnout 250 [Bite5 Sing3]
- Insect (Carni): Gobsterclaw 25 [Bite2 Sing1] → Handibles 75 [Bite3 Sing1 HP1] → Handtennae 150 [Bite4 Sing1 HP2] → Pincernaut 250 [Bite5 Sing1 HP3]
- Fish (Carni): Manglerfish 25 [Bite2 Sing1] → Slagjawed 75 [Bite3 Chg1 Sing1] → Barracutie 150 [Bite4 Chg2 Sing1] → Carcharebear 250 [Bite5 Chg3 Sing1]
- Bird of Prey/Parrot (Omni): Toucan't 25 [Bite1 Sing1] → Buzzbeak 75 [Bite1 Sing2 HP1] → Buzzmuzzle 150 [Bite2 Sing3 HP2] → Skexybeast 250 [Bite3 Sing4 HP3]
- Primate (Omni): Sauroclod 25 [Bite1 Sing1] → Grinnace 75 [Bite2 Sing2] → Vermillips 150 [Bite3 Sing3] → S'gnarly 250 [Bite4 Sing4]
- Amphibian (Omni): Simperton 25 [Bite1 Sing2] → Rostrum 75 [Bite1 Sing3] → Worrybeak 150 [Bite1 Sing4] → Amphibitude 250 [Bite1 Sing5]
- Worm/Radial (Omni): Leeyotch 25 [Bite2 Sing1] → Gnathognasher 75 [Bite3 Sing1] → Saginaughty 150 [Bite4 Sing1] → Dietrap 250 [Bite5 Sing1]
- Mammalian (Herbi): Mollratt 25 [Bite1 Sing2] → Laardvaark 75 [Bite1 Sing3] → Ruminanteater 150 [Bite2 Sing4] → Whalephant 250 [Bite3 Sing5]
- Swine (Herbi): Swillson 25 [Bite1 Sing2] → Ungulot 75 [Bite1 Chg1 Sing3] → Soundersnout 150 [Bite1 Chg2 Sing4] → Haunchface 250 [Bite1 Chg3 Sing5]
- Song Bird (Herbi): Cantovis 25 [Bite1 Sing2] → Splatypus 75 [Bite1 Sing3 HP1] → Snapgator 150 [Bite1 Sing4 HP2] → Grubblemaw 250 [Bite1 Sing5 HP3]
- (C&C DLC) Creepy Carnivores: Masticator/Chompasaurus/Beefteef/Maccobjaw 25/75/150/250 [Bite2–5, Chg 0/1/1/2, Sing1–2]; Goofy Omnivores: Muzzletuff/Grindah/Gnasha/Tuskaloosa [Bite1–4, Chg 0/1/1/2, Sing1–3]; Cute Herbivores: MumblyJoe/Buttonmaw/Gnawly/Bucky Buckerson [Bite1–3, Sing2–5]. (Bot DLC) Clamps/Cantop 75 [Bite2, NO Sing].

### 2.8 Eyes & Senses
All 10 DNA; eyes give Sight, other senses purely cosmetic.
- Eye rows ×4 tiers: Misc (Optic Orb, Ocubulge, Eyebissed, Scrutineye), Arthropod (LarvEye, Seeodesic, Eyelien, Stemma-addict), Cartoon (Empteyes, Occulus, Wide Eyed, Neo-teeny), Mammalian (Coygamine, Grumpeye, Furtive, Evil Eye), Reptilian (Felizard, Wizened, Saurian, Boneye), Eye Stalks (Stalkgazer, Meanstalk, Periscoptic, Peduncledunk); C&C: Cute (Pinhole, Babybleu, Blinky, Alieyes), Goofy (Dozer, Ladeye, Eyly, Hubba Hubba), Creepy (Necrye, Soulless, Celestial Stare, Wareye); Bot: Binoculeye, Blinkojo.
- No-Sight senses: Noses (Sporacles, Chuffle, Snuffle, Snortle), Antennae (Mantenna, Feelyfrond, Segmentenna, Ant-ler), Mammal Ears (Hearbear, Kitty, Elfinmagick, Gettineerful), Alien Ears (Ehhwot, Overhear, Panhear, Batboy).

### 2.9 Limbs
Arms give Graspers via attached hand; legs give Speed 1; segments re-jointable.
- Thin Arms: Slackwrist 50, Python 50, Doubelbow 65, Wizardsleeve 65. Muscular Arms: Meekling 50, Flextor 50, Burly 50, Bulgo 65. Thick Arms: Deltroid 50, Cutty 50, Skrappy 65, Gunnshow 65.
- Thin Legs: Brawnysaurus 50, Cankle 65, Broncosaurus 65, Steatopiggy 65. Thick Legs: Phatella 50, Stompbottom 65, Callypigeon 65, Yumstick 65. Knee Bent: Thundercalf 50, Ostrichopath 65, Thighstrider 65, Qopazcoatl 65.
- (C&C) ExoArms 1–3 (Arm Plated 65, Spiker 50, Lesser Tubercle 50, Delta Point 50; Sinew Slug, Brawned, Tendonikes 65, Fleshed; Deltoid Tuberosity, Humorous Humerus, Khourtier, Holiarm — 50 unless noted), ExoLegs 1–3 (Locust Legs, Plated Muscle, Spikependage, Armored Bones; Bugleg, Grouchyspike, Centilegs, Layered Limb 80; Thighboned, Grasshopper 65, Femur Friday 65, Proprioceptive Flex — 50 unless noted).
- (Bot) Autojaunts 70 [Sneak2 Chg1 Spd1], Roto-knots 70 [Graspers Strike2], Knee-matics 70 [Sneak2 Chg1 Spd1], Mechstensions 70 [Graspers Strike2].

### 2.10 Hands / Graspers
Grant Graspers unless noted; Pose is a hands-only ability.
- Amphibian: Setaetarsal 25 [Str1 Pose2] → Amphibigrab 75 [Str1 Pose3] → Amphibigrip 150 [Str1 Pose4] → Croak Masseur 250 [Str1 Pose5]
- Primate: Nubknuckle 25 [Str1 Pose1] → Lockpicker 75 [Str1 Pose2] → Opposabubba 150 [Str2 Pose3] → Monstrumtalon 250 [Str3 Pose4]
- Cephalopod: Trapfist 25 [Str1 Pose1] → Succulenders 75 [Str2 Pose2] → Snatchengrabben 150 [Str3 Pose3] → Dexterrorous 250 [Str4 Pose4]
- Bird: Bonestickler 25 [Str1 Pose1] → Torsionwrencher 75 [Str2 Pose2 HP1] → Prongripper 150 [Str3 Pose2 HP2] → Tearerwrist 250 [Str3 Pose3 HP3]
- Mammalian: Phatlanges 25 [Str1 Pose1] → Badgerbear 75 [Str2 Pose1] → Ultrarolfer 150 [Str3 Pose2] → Metacarnal 250 [Str4 Pose3]
- Reptile: Grubbygrabber 25 [Str2] → Velocigrasper 75 [Str3] → Hookencrook 150 [Str4] → Horrorthumbs 250 [Str5]
- Arthropod: Butterbib 25 [Pose1 HP1] → Mitzy 75 [Pose2 HP2] → Classic Minion 150 [Pose3 HP3] → Ectoknight 250 [Pose4 HP4]
- (C&C) Cute: Peppergrabber/Suction Cup/Spongemitt/Suckerpunch [Pose2–5]; Goofy: Mittenfist/Nubby/Pointer/Clownfingers [Str1/1/2/3, Pose1–4, HP1–3]; Creepy: Evildigit/Deathclaw/Fembones/Extractor [Str2–5, HP0/1/1/1]. (Bot) Claspers 25, Sockems 25 [Str2].

### 2.11 Feet
Grant Speed; Dance is a feet-only ability.
- Reptile: Stubbtoe 25 [Spr2 Dan1 Spd2] → Scareclaw 75 [Spr3 Dan2 Spd3] → The Clawman 150 [Spr4 Dan3 Spd4] → Dirtchargers 250 [Spr5 Dan4 Spd5]
- Mammalian: Twopaw 25 [Spr1 Dan2 Spd2] → Threepaw 75 [Spr2 Dan3 Spd3] → Fourpaw 150 [Spr3 Dan4 Spd4] → Morepaw 250 [Spr4 Dan5 Spd5]
- Bird: Webwaddle 25 [Jmp1 Chg1 Spd2] → Backscritcher 75 [Jmp2 Chg2 Spd3] → Elevatorclaws 150 [Jmp3 Chg3 Spd4] → Raptorclaws 250 [Jmp4 Chg4 Spd5]
- Primate: Palmwalker 25 [Snk2 Dan2 Spd1] → Underhanded 75 [Snk3 Dan3 Spd2] → Hombrenid 150 [Snk4 Dan4 Spd3] → Sassyquatch 250 [Snk5 Dan5 Spd4]
- Hooves/Stompers: Clippity 25 [Spr1 Chg2 Spd2] → Cloppity 75 [Spr2 Chg3 Spd3] → Hoppity 150 [Spr3 Chg4 Spd4] → Hippoty 250 [Spr4 Chg5 Spd5]
- Arthropod: Stumplestilt 25 [Jmp1 Dan1 Spd1] → Buckfoot 75 [Jmp2 Dan2 Spd2] → Slasherknight 150 [Jmp3 Dan3 Spd3] → Scarmaker 250 [Jmp4 Dan4 Spd4]
- Invertebrate/Suction: Suctoped 25 [Snk1 Chg1 Dan1 Spd1] → Sugerefoot 75 [Snk2 Chg1 Dan1 Spd2] → Suctopod 150 [Snk3 Chg2 Dan2 Spd3] → Suctofleur 250 [Snk4 Chg3 Dan3 Spd4]
- Amphibian: The Geckonator 25 [Jmp2 Dan1 Spd1] → The Geckoning 75 [Jmp3 Dan2 Spd2] → The Froggening 150 [Jmp4-5 Dan3 Spd3] → The Toadening 250 [Jmp5 Dan4 Spd4]
- (C&C) Cute: Taptoe/Smoosherfoot/Toely/Suckerkick [Snk1–4 Dan2–5 Spd1–4]; Goofy: Footoon/Pawed/Toepick/Fingerpaw [Chg1/1/2/3 Dan1–4 Spd1–4]; Creepy: Skeletoes/Talon Paw/Heeltoe/Starfoot [Snk2–5 Chg1–4 Spd1–4]. (Bot) Crushers 25, Robokicks 25 [Snk2 Chg1 Spd1].

### 2.12 Weapons
Only category granting Spit; also Charge/Strike lines.
- Antlers: Pediculous 25 [Chg2] → Fawninatrix 75 [Chg3] → Ultramegadeer 150 [Chg4] → Elkegent 250 [Chg5]
- Horns: Keratinhorn 25 [Chg1 HP1] → Narwhalicorn 75 [Chg2 HP2] → Cornutopia 150 [Chg3 HP3] → Rammer 250 [Chg4 HP4]
- Spit bulb: Gobstalker 25 [Spit1 HP1] → Phlegmthrower 75 [Spit2 HP2] → Problem-Solvent 150 [Spit3 HP3] → Spraypalm 250 [Spit4 HP4]
- Spitter: Hockitlaucher 25 [Spit2] → Spraybuchet 75 [Spit3] → Ziggurhat 150 [Spit4] → Porcupain 250 [Spit5]
- Club: Maceball 25 [Str1 HP1] → Stessball 75 [Str2 HP2] → The Tauntlet 150 [Str3 HP3] → SlimSlam Kablam 250 [Str4 HP4]
- Cutter: Scimitard 25 [Str2] → Toxic Telson 75 [Str3] → Reapermantis 150 [Str4] → Spurprise! 250 [Str5]

### 2.13 Details
Only category granting Charm; also Health armor, wings, fins.
- Primate Part: Heycorn 25 [Chm2] → Nurple 75 [Chm3] → Jellybutton 150 [Chm4] → Mackne 250 [Chm5]
- Tail Part: Pomp pom 25 [Chm2] → Springle 75 [Chm3] → Wrottontail 150 [Chm4] → Fleurbine 250 [Chm5]
- Crystal: Derma Bark 25 [Chm1 HP1] → Baublewarts 75 [Chm2 HP2] → Jemite 150 [Chm3 HP3] → Stealing Crystals 250 [Chm4 HP4]
- Feather: Featherbluster 25 [Jmp1 Chm1] → Marshcara 75 [Snk1 Chm2] → Peacrock 150 [Spr1 Chm3] → Featherferns 250 [Chm5]
- Plant Part: Grasstachio 25 [Snk1 Chm1] → Coverleaf 75 [Snk2 Chm2] → Branch Deco 150 [Snk3 Chm3] → Florsage 250 [Snk4 Chm4]
- Hair: Whipwhick 25 [Chm2] → Protubers 75 [Chm3] → Hairlagmites 150 [Chm4] → Crestacean 250 [Chm5]
- Plate: Shellshard 25 [HP2] → Osteoflippy 75 [HP3] → Hydroxylappetite 150 [HP4] → Triterraflops 250 [HP5]
- Shell: Bonekneepad 25 [HP2] → Knurl Down 75 [HP3] → Bone Tablets 150 [HP4] → Rockne 250 [HP5]
- Fin: Sporsalfin 25 [Spr1 Chm1] → Icky-osaur 75 [Spr2 Spd1] → Finneas 150 [Jmp1 Spr3] → Pool-Party Foul 250 [Snk1 Spr4]
- Wing: Antisoptera 25 [Jmp1 Gld2] → Fauxry Wings 75 [Jmp1 Gld3] → Megachiraptora 150 [Jmp1 Gld4] → Cassoworry 250 [Jmp1 Gld5]
- (C&C) Cute Sprinter: Flare/Adoravisor/Manestay/Jeweled Rampart [Spr2–5]; Goofy Hair: Whiskertickler/Twiggy/Ponytail/Waddleweather [Chm2–5]; Creepy Mutation: Horrorlump/Deathspikes/Lifesuckers/Fleshscooper [HP2–5]. (Bot) Bot-panel 25, Achtung-lid 25 [HP2].

### 2.14 Ability Roster (max levels)
- Social: Sing 5, Dance 5, Charm 5, Pose 5 (social score total 20).
- Attack: Bite 5, Charge 5, Strike 5, Spit 5 (attack score total 20).
- Movement/utility: Speed 5, Sprint 5, Sneak 5, Jump 5, Glide 5; Health 5.
- Binary: Sight, Graspers, Mating Call.
- Diet card ability: Siren Song / Raging Roar / Summon Flock.

---

## 3. CREATURE STAGE

### 3.1 Overview & Entry
- Third-person 3D action-RPG on a procedurally generated continent. Player controls one creature; species lives at a home nest.
- Objective: earn DNA points by befriending or hunting other species until brain reaches sapience, then advance to Tribal Stage.

### 3.2 DNA Point Economy (currency + progression fuel; excess DNA lost at stage transition)
- Impressing (befriending) or killing an individual creature yields a small DNA reward scaled by the target's combat/social ability scores relative to yours (tougher = more; typical rewards ~10–20 for small/weak creatures up to ~70 for strong species completions; babies give less). A creature's ability score = sum of its 4 social ability levels (social score) and 4 combat ability levels (attack score), each 0–20, shown in Sporepedia/Inspect.
- Extra bonus DNA when a species is fully ALLIED (3 members befriended) or made EXTINCT (kill 3–7 members depending on species level).
- Rogue creature: 100 DNA for befriending OR killing. Epic creature: 100 DNA for killing (plus "Epic Killer" achievement).
- Eating another species' egg: +25 DNA (SporeWiki lists 25–50) and a small evolution-bar bump; instantly turns that species hostile. Egg DNA is NOT reduced after the progress bar is full (classic post-game farming method).
- "Migrate to a new nest" task: +50 DNA (sources list 25–50) per migration; 2 migrations per playthrough.
- Killing the rare hostile wandering pack (3 nestless creatures on the first migration route): 35 DNA and they count as extinct.
- Goals/missions in the upper-left HUD (find food; "befriend N members of species X" / "hunt N members of species Y", usually 3–4; migrate) pay DNA on completion.
- After the progress bar is full, DNA from ordinary socializing/killing/tasks is substantially reduced (rogues, epics, eggs, and 40-HP originally-unfriendly species excepted). No hard DNA cap in this stage (unlike Cell's 125).
- Cheat "addDNA" = +150 DNA per use. In the editor, removing a part refunds 100% of its cost.

### 3.3 Brain Level Progression Bar
- Horizontal evolution/progress bar at bottom of screen fills with earned (not spent) DNA. Milestone marks divide the stage into 4 "mini-stages" (brain levels).
- Reaching each of the 3 interior milestones plays a fanfare, visibly enlarges the creature's brain (and body size cap), increases max health, and grants +1 pack (posse) slot: 0 slots at start → 1 → 2 → 3 max.
- Total to fill the whole bar ≈1000 DNA earned (from creaturegametuning.prop via the modding community; per-milestone split not publicly documented — ~250 per level is a faithful approximation; speedrun rule-of-thumb: about 3 species extinctions + an alpha per brain level).
- When the bar is full, the History/advance button glows; clicking it (at the nest) triggers the sapience cinematic and Tribal Stage transition. Player may keep playing indefinitely first.

### 3.4 Health & Hunger
- Player starts at 10 HP; max-brain creature has base 100 HP, up to 110 with Health-stat parts (Health stat level ≈ +2 HP each, max +10). Surviving an Epic's 100-damage bite requires max brain + ≥1 Health level.
- NPC nest creatures: 6–63 HP by species level (typical: lvl 1 ~6–15, lvl 2 ~15–19, higher ~32–50). Alphas: +25% HP. Babies: 50% of adult HP. Rogues: 250 HP. Half-Epics (extremely rare): 500 HP. Epics: 1,000 HP (3,000 in Civ, up to 4,000 in Space).
- Hunger: orange bar under the green health bar. Drains over time; at empty, health drains until death by starvation (starvation can tick ~40+ damage during a long fight). Eating diet-appropriate food (fruit from trees/bushes for herbivores; meat from corpses for carnivores; both + eggs for omnivores) refills hunger and some health; wrong food type = vomit, no nutrition.
- Health also regenerates when idling at your own nest, an allied species' nest, or an extinct species' nest.
- Death: respawn as a new hatchling at your nest (hunger refilled). Hidden achievement "General Custer": lose 30 posse members.

### 3.5 Relationships (per-species, shown as colored face icons)
- Scale: Hostile (red angry face, cannot socialize) < Annoyed (orange) < Curious/Neutral (yellow) < Befriended member (yellow star on face) < Friendly (blue, species nest heals you; 2 members befriended) < Allied (green, 3 members befriended; can recruit to posse; can no longer attack them).
- "Fear" face: species flees on sight (caused by killing a curious/friendly species member or an annoyed species' alpha). "Lovestruck" (pink hearts): a mate at your own nest.
- Initial attitude by diet: herbivores usually Curious; carnivores Annoyed/Hostile; omnivores random; modified by stats and difficulty — Easy: hostility largely replaced by Annoyed; Medium/Hard: species of level ≥2 are more likely Hostile. Rogues: aggressive to all other creatures but Curious/skittish toward the player (Hard: Annoyed/hostile by default).
- Killing a baby or eating an egg turns the species Hostile permanently. Failing to kill an egg or dying to a species can drop Curious → Hostile/Annoyed.
- NPC species levels (creature "classes" from stat totals): Level 1: ≤1 social and ≤2 combat skills, never hostile (annoyed at worst). Level 2: ≥2 social points; their nests gain eggs and babies. Level 3: ≥7 points in both stats, or ≥5 in one; they patrol in groups and drink at water. Level 4: total stats ≥18 or any single ability score >11.

### 3.6 Social Minigame (Sing / Dance / Charm / Pose, each ability level 0–5 from parts)
- Enter Social Stance (green button), click a non-hostile creature to start. UI: a semicircle gauge split into left (player) and right (NPC) halves, divided into segments, relationship face above.
- Rounds: the NPC performs one of its social abilities (chosen from abilities it actually has, weighted by level); the player must MIRROR the same ability from the 4 social action buttons (keys 1–4). Matching with an equal/higher level fills more of your half; using a different/weaker ability fills less and "disappoints" them. You get 4 attempts; if the NPC finishes filling its half before you fill yours, the attempt fails (no relationship damage; retry allowed).
- Modifiers: NPC calls nearby nest-mates to its side, boosting its side; your posse members standing by DOUBLE your effective power for abilities they also possess; higher ability levels beat lower ones; Alpha targets add +1 segment (one extra turn) to impress; babies have fewer segments (easier, less DNA). Rogues need only ONE successful socialization to become full allies.
- Per-member results: 1st success = befriended member (star); species-wide: 2 members = Friendly, 3 = Allied. Socializing an already-allied creature invites it into your posse (if a slot is free). Cannot re-socialize an already-befriended individual.
- Hostile species can only be socialized under Siren Song.

### 3.7 Combat (Bite / Strike / Spit / Charge, each level 0–5 from parts)
Combat Stance = red button, keys 1–4, click-to-target with red triangle ring; all attacks home.
- BITE (granted by every mouth): damage 1 / 1.5 / 2 / 2.5 / 3 at levels 1–5; 1 s cooldown (best DPS). Bite animation bites N times at level N.
- STRIKE (hands & blade/club weapons): damage 3 / 4.5 / 6 / 8 / 9; 5 s cooldown; melee cone AoE centered on target — primary target takes full damage, others in cone take reduced (1–2 at lvl 5); cone widens with level; secondary victims don't count toward extinction tallies. Animation varies by part location (claw slash / headbutt / tail spin) — cosmetic only.
- SPIT (weapon parts only; the only ranged attack): fires level-count purple homing poison orbs; impact damage 0.5 / 1 / 1.5 / 2 / 2.5 plus poison DoT 1.3 / 1.6 / 2.1 / 2.4 / 3.1 over a fixed 6 seconds; 4 s cooldown; single target. Spitting a CHARGING creature stuns it instead of you being hit; spitting a flying/gliding creature knocks it to the ground and disables its flight ~5–10 s.
- CHARGE (hooves/feet, horn weapons, some mouths): rush attack usable only from range; damage 1 / 1.5 / 2 / 2.5 / 3; always stuns target 3 seconds; cooldown 12 / 11.5 / 10 / 9 / 7 s by level. If two creatures charge each other, the higher Charge level wins the stun.
- SNEAK adds a damage bonus to the first attack from a fully unaware target. NPCs retaliate when attacked; attacking near a nest draws nest-mates. Kills leave an edible corpse (meat).
- Species goes extinct after 3–7 kills (by level); remaining members vanish in sparkles; their nest shows skull-and-crossbones on minimap and becomes a healing spot.

### 3.8 Special Creatures
- ALPHA: nest leader, gold star-in-pentagon by name with star rank 1–5; +25% health; slightly larger; +1 social segment to impress; killing OR befriending an alpha awards a new body part whose tier matches the alpha's star rank; babies follow alphas.
- ROGUE: solitary, no nest, uncommon; 250 HP; spawn rule: species must have all 8 social+combat abilities, each at level ≥3 except Bite and Sing, with both attack and social scores ≥12; 100 DNA to kill or ally; single-social ally; shares relationship with same-species nests if present; ideal super-strong posse member; carried into Tribal as a pet.
- EPIC: ~20× scale (taller than trees), 1,000 HP, hostile, immune to Siren Song/Raging Roar, cannot ever be socialized — but if you ally its normal-sized species, the Epic auto-allies. Kill = 100 DNA + achievement + huge meat pile. Attack set (only what its parts allow): Stomp (instant-kills anything but Epics), Super Stomp (shockwave; 2 shockwaves if 4 feet), Bite (100 damage — the only survivable hit), Bite-and-throw (10 damage + stun), Slash/Punch (graspers), Head Swing/Tail Slam (strike part on head/tail), Fireball (long-range instant kill, used at range if it has Spit), Spit. Epics never detect Sneaking creatures. Epic "nests" are giant dirt pits ringed with tier-4 skeletons. World-gen picks Epic species weighted by diet: carnivores most likely, omnivores rarer, herbivores never. Two Epics that meet fight; one always one-shots the other.
- BABY: half HP, weaker, easier/faster social minigame, less DNA, killing one enrages the species; hatch from eggs at level-2+ nests.
- COCOONS: non-interactive creatures mid-evolution that hatch into upgraded species over time (world keeps evolving in parallel with the player).

### 3.9 Posse / Pack
- Up to 3 members (1 slot per brain milestone). Recruit: socialize with an allied creature or a member of your own species (incl. lovestruck ones — click then press a social key to socialize instead of mating).
- Members follow you, fight for you (their own stats/damage), and double matching social abilities in the minigame. Member portraits stack on screen edge with an X to dismiss. A circular "call pack" button above the stance buttons beckons them (usable while paused to organize retreats).
- Members persist across generations (mating/editor). At Tribal transition, other-species posse members become pets (3 different species in posse = "Village Folks" achievement).

### 3.10 Nests, Mating & Migration
- Home nest: heal, respawn point, mate to enter the Creature Creator (any change = lay egg → hatch as baby of next generation; babies learn new-part abilities from a "teacher" adult).
- Mating Call ability (from any mouth) pings your nest direction, makes a partner respond/swoon, spawns a lovestruck partner if nest is empty; audible to hostiles nearby. Mating cutscene = invulnerability (escape trick).
- NPC nests dot the continent (each species has one; shown on minimap when discovered). Allied and extinct nests heal the player. Nests hold eggs (stealable) and babies at level 2+.
- MIGRATION: at set progression points (2 per game) your species abandons the nest and moves far along a brown dirt trail marked on the minimap; mission "Migrate to a new nest"; route passes predators/epics; the new nest is bigger, usually has an Alpha of your species to recruit, is surrounded by fresh skeletons (part pickups), and completion pays the DNA reward. Old nest keeps one parent member briefly. You can also adopt any nest of your own species by clicking it.

### 3.11 Finding Parts (unlock system)
- All 228 base-game creature parts start locked except cell-stage carryovers. Unlocks come from:
  1. SKELETONS / bone piles scattered worldwide — click to dig (uses hands, else mouth/feet); 4 skeleton sizes correspond to part tiers 1–4 (tier-4 piles cluster in Epic territory, high-level nests, and post-migration nests); loot is weighted toward upgrades of part types currently on your creature; if the tier is exhausted it gives a lower tier; when every part is unlocked skeletons despawn; digging doesn't break Sneak.
  2. ALPHAS — kill or befriend for a part of their star tier (1–5).
  3. Crashed spaceship landmark usually has strong parts nearby.
- Unlocked parts appear as card-flip rewards and are permanently available in the editor.

### 3.12 Consequence Abilities (from Cell-Stage diet card; HUD button, long cooldown)
- Herbivore → SIREN SONG: temporarily enthralls all nearby creatures (blue lights over heads ~1 minute): stops attacks and permits socializing even with Hostile species (doesn't itself raise relationship; no effect on Epics).
- Carnivore → RAGING ROAR: all nearby non-pack, non-Epic, non-Rogue creatures flee in fear (red lights); even lets you eat eggs unnoticed.
- Omnivore → SUMMON FLOCK: summons several random small winged creatures (10–15 HP) that fight/socialize alongside you.
- The stage itself awards a trait card by behavior (history timeline: green=Social, blue=Adaptable, red=Predator, judged by share of DNA from socializing vs. hunting) — see Section 7.

### 3.13 World Events & Hazards
- Meteor shower (mid-stage): falling shadows telegraph impacts; a hit deals 1 damage + brief stun; creatures panic; intense battle-music variant.
- UFO flyby: abducts random creatures, panics wildlife (good cover to attack); clickable to add to Sporepedia.
- Rain/lightning (cosmetic), day/night cycle (cosmetic, nights shorter), geyser vents launch the creature airborne.
- Throwable objects: sticks = annoy only; rocks/shells = brief stun; hands required; can knock fruit from tall trees.
- Swimming past the dark-water line on the minimap = cutscene instant death by Sea Monster.

### 3.14 Movement / Utility Abilities
- SPEED (1–5, feet/legs): base run speed.
- SPRINT (1–5): +43.37% speed burst; duration 10/15/20/25/30 s by level; stamina-bar full recharge 170/130/100/75/60 s; button cooldown 25 s at all levels.
- JUMP (1–5): jump height scales; hold key for higher/longer; occasional cosmetic flip.
- GLIDE (1–5, wings only; all wings include Jump 1): each level = more wing "flaps" for distance/height; air control while falling; 200 m flight = "Flight of the Bumblebee" achievement.
- SNEAK (1–5): translucent camouflage; each level lets you get closer before detection (alert "!" orange → red when they search/approach); broken by attacking/socializing or by proximity discovery; first-strike damage bonus; Epics never detect it.
- SIGHT (binary, eyes): without it the view is heavily vignetted/desaturated.
- GRASPERS (binary, hands): pick up/throw objects, pick tall fruit, dig faster; needed for Tribal tools.
- MATING CALL (binary, all mouths).
- Difficulty (Easy/Medium/Hard) alters starting relationships/aggression (see 3.5).

### 3.15 Stage End
- Fill the bar → "brain grows" → click glowing History button → 2001: A Space Odyssey-style sapience cinematic → Tribal Stage.
- Last chance to edit the body forever (Tribal+ only adds clothes) — game hints to add graspers and keep combat + social abilities since tribe members use them. Posse members of other species → pets.

### 3.16 NPC Unit Roster (world population)
Nest creatures (levels 1–4, 6–63 HP, procedurally pollinated from Sporepedia), Babies (½ HP), Eggs (25 DNA food), Alphas (+25% HP, star 1–5, drop parts), Lovestruck mates, Rogues (250 HP, 100 DNA), Half-Epics (500 HP, extremely rare), Epics (1,000 HP, 100 DNA), Hostile wandering trio (migration event, 35 DNA), Sea Monster (boundary insta-kill), Summon Flock minions (10–15 HP), UFO (event), Teacher creature (post-edit tutorial NPC).

### 3.17 Camera, Visuals, HUD, Audio
CAMERA & PRESENTATION:
- Free-orbit third-person chase camera (mouse orbit, wheel zoom) over rolling procedurally generated terrain; bright saturated Maxis cartoon style — chunky low-poly flora, oversized fruit, cartoony bone piles, pastel skyboxes, visible planet curvature at horizon in far zooms.
- Procedural creature animation (any body plan walks/emotes convincingly — gait derived from leg count; legless creatures slither). Day/night cycle and weather (rain, lightning, sunbeams) purely cosmetic.
- Notable vignettes: hatching-from-egg birth, mating dance + egg-laying cutscene, nest-founding beach cinematic at stage start, migration cutscene when claiming a new nest, dramatic low-angle 2001-esque sapience cinematic (with monolith-style music sting) when advancing to Tribal.

HUD LAYOUT:
- Upper-left: goal/mission cards with progress ticks and an info box for new species encounters.
- Bottom-center console: green SOCIAL stance and red COMBAT stance toggle buttons flanking 4 numbered ability slots (socials or attacks, keys 1–4), a circular "call pack members" button above the stances, plus consequence-ability button (Siren Song/Raging Roar/Summon Flock) and Mating Call and Sprint/Sneak buttons with radial cooldown sweeps.
- Player health = green bar with numeric HP; hunger = orange bar directly beneath it.
- Bottom edge: DNA counter and the segmented evolution/progress bar with brain-milestone icons; History button (timeline + advance-stage) glows at stage completion.
- Bottom-right: circular minimap (nest icons, allied smiley/extinct skull markers, brown migration trail, dark-water danger edge).
- Right side: posse member portraits with health rings and X-to-dismiss.
- Targeted creatures show name, relation face (red/orange/yellow/blue/green, star for befriended, hearts for lovestruck, gold star-in-pentagon = Alpha), and social/attack score bars vs. yours.
- Social minigame: overhead split semicircle gauge filling purple per matched move. Floating "+N DNA" popups on rewards; card-flip "New Part!" reveals on skeleton digs/alpha kills.

MUSIC & SFX:
- Ambient procedural score (Brian Eno collaboration) — sparse generative pads/mallets while exploring, warmer major-key layers near friendly nests, tense percussive battle theme when hostiles aggro, an intensified variant during meteor showers/UFO events; triumphant fanfare on brain-level milestones and species alliance jingles; distinct "new nest claimed" cue.
- Social signatures: SING = musical notes fly from mouth (timbre varies per mouth part); DANCE = rhythmic backing beat + flashes under footsteps; CHARM = chime/"sparkly" shimmer with light-speck particles; POSE = "ta-da/DUH-DUH" fanfare with petal/leaf burst from hands (grander per level, level 5 = jump + petal shower).
- Combat: meaty bite chomps, whoosh-thud strike, boing + impact for charge (3 s stun stars), wet splat + gurgle for spit poison (victim slouches, green tint).
- Mating call is a per-mouth species-specific melodic call answered in the distance; swooning harp for lovestruck. Creature vocalizations (grunts, growls, squeals) synthesized per mouth type; babies squeak high-pitched and make a long wheeze when killed; Epics get earth-shaking footstep booms and roar; abduction UFO hum + panic screams; meteor whistles + cracks; sparkle-vanish sound for species extinction; skull-and-crossbones stinger.
- Relation-face color language (red hostile → green allied) is reused across the whole game and should read at a glance.

---

## 4. TRIBAL STAGE

### 4.1 Genre Shift & Entry
- Fourth playable phase, third stage; genre becomes squad-scale RTS (SporeWiki labels it real-time strategy; play-feel cited as Populous: The Beginning / Age of Mythology).
- Entered when Creature Stage brain level maxes and player clicks the "Tribe" button. Entry cinematic: the future Chieftain discovers fire with a stick (2001: A Space Odyssey homage; same music cue).
- The creature's body is now LOCKED forever (last body edit is immediately before Tribal begins); only clothing (Tribal Outfitter) and paint colors can change from here on.
- Timeline scale: tens–hundreds of thousands of years per tick.

### 4.2 Core Loop
- Manage one tribe (village around a central campfire + main hut). Select members (click / drag-box), right-click to command.
- Two command stances toggle what right-click does: SOCIAL stance (harp icon — socialize, gift, domesticate) and AGGRESSIVE stance (axe icon — attack, steal).
- Win by dealing with all 5 rival tribes (ally or destroy each). Must always keep ≥1 tribe member (regular or Chieftain) alive; if your main hut is destroyed by raiders you lose (reload last save).

### 4.3 Food = Currency (replaces DNA; counter caps ~8,000)
Spent on: new babies (10 food each), tool huts (20 food each; deployed on one of exactly 6 hut pads in the village), gifts to other tribes (10 food per gift), domesticating a wild animal (15 food). Members also EAT from the food stock (each member has a hunger bar; empty hunger = HP drain, sickly look/voice, death; members auto-snack while gathering if hungry).

FOOD SOURCES (availability by diet — herbivore: fruit+seaweed; carnivore: meat+fish+eggs; omnivore: everything):
- Fruit: picked from bushes/small trees, base 5 units per harvest; a Gathering Cane whacks the tree so ALL fruit drops at once (always maximum yield); gathering clothing adds +1 unit per gathering level, max 10 units per harvest.
- Fish/Seaweed: right-click rippling fishing spots on the coast (fish icon on minimap). Bare hands = 1 food per catch; Fishing Spear = 3 per catch (+200%). Fishing spots deplete and regenerate ~10 minutes after exhaustion.
- Meat: butcher creature corpses (hunt wild nests; nests never fully go extinct, repopulate over minutes). Killing an EPIC creature yields 100–300 food. Killing babies/eggs of a species makes that species PERMANENTLY hostile.
- Eggs: steal from wild nests (instant hostility) or collect from pet pen egg bin (see Pets).
- Gifts: allied tribes periodically deliver 10-food gifts (basket left near your pile if nobody accepts it — stealable by animals).
- Stealing: in aggressive stance click an enemy tribe's food pile (bandit-mask cursor); thief carries a swag bag home; witnessed theft = relations drop + attack; the creature-stage Sneak ability raises success odds.
- Looting: after destroying a tribe's main hut, harvest their remaining food pile regardless of diet.

BABIES: click the egg button on the main hut (10 food) → egg rolls out the door and hatches; baby has half HP, cannot be commanded, grows to adult on a visible timer (~30–60 s shown in the member portrait column on the right edge of screen). Wild animals and raiders may target babies.

### 4.4 Chieftain
- Unique leader; 1.5× the HP of a normal member; cannot equip tools; carries a Staff that works simultaneously as gathering cane + fishing spear + club (12 damage vs creatures, 7 vs buildings, knock-down effect).
- Required to conduct music performances and to cast consequence powers; NOT required to attack.
- If killed, respawns at the main hut in ~1 minute. Always left-handed (flavor detail).

### 4.5 Tools & Tool Huts
9 tools in 3 groups (Weapons / Instruments / Food-and-Healing), each bought as a hut for 20 food; only 6 hut pads, so max 6 of 9 tools active (huts can be sold/replaced; selling refunds food). A member equips a tool by being sent to its hut; one tool max per member; any task except playing music/healing can be done with any tool held.

UNLOCK ORDER depends on diet and on HOW MANY tribes you have dealt with (ally or destroy both count):
- Herbivore: start = Flaming Torches + Maracas; 1 tribe = Gathering Canes + Didgeridoos; 2 = Throwing Spears + Wooden Horns; 3 = Fishing Spears + Healing Rods; 4 = Stone Axes.
- Omnivore: start = Throwing Spears + Wooden Horns; 1 = Fishing Spears + Maracas; 2 = Gathering Canes + Healing Rods + Didgeridoos; 3 = Flaming Torches; 4 = Stone Axes.
- Carnivore: start = Stone Axes + Didgeridoos; 1 = Fishing Spears + Wooden Horns; 2 = Throwing Spears; 3 = Flaming Torches + Maracas; 4 = Healing Rods. (Carnivores never get Gathering Canes — 8 tools total for them.)

TOOL SPECS:
- Stone Axe (carnivore default): 9 dmg vs creatures, 5 vs buildings; special button "Axe" = whirlwind attack, 3 dmg to anything adjacent. Best anti-creature melee.
- Throwing Spear (omnivore default): thrown 10 dmg (never misses; trips target), melee strike 5 dmg; special "Spears" = charge attack; ranged — 5 spearmen one-shot any non-epic wild creature (7 on Hard); no damage vs huts/babies when thrown; best vs epics.
- Flaming Torch (herbivore default): 6 dmg vs creatures, 9 vs main huts/tool shacks; special "Torch" = ignite target for +3 dmg and panic (target shrieks, can't fight for a few seconds). The building-buster.
- Gathering Cane (herbivore default; herb/omni only): whack tree → drops ALL fruit at max yield; larger handfuls per trip.
- Fishing Spear (carn/omni default tool family; all diets can unlock): +200% fishing (3 food/catch vs 1); cannot fight (wielder uses natural abilities).
- Healing Rod: heals other members/pets ~1 HP/sec (green aura; wielder is titled "Shaman ___"); in combat smacks for only 3 dmg. Unlockable, never a starting tool.
- Instruments (used only in performances; hotkeys fixed): Wooden Horn = hotkey 1 (omnivore starting instrument); Maraca = hotkey 2 (herbivore start); Didgeridoo = hotkey 3 (carnivore start). Functionally identical besides which request icons they satisfy.
- Chieftain's Staff (unique, not buyable): gathering cane + fishing spear + weapon in one; 12 dmg creatures / 7 buildings, knock-down.

### 4.6 The 5 Rival Tribes
Spawn progressively — first a tribe of 6, then three tribes of 9 (these three spawn when your food stock reaches/passes 70), then a final tribe of 12. Each rival is a different creature species. Dispositions and aggression by difficulty:
- EASY: only 1 sworn enemy (raids with only 3 members); one tribe of 9 + the tribe of 12 merely dislike you (rarely steal); only one tribe attacks you at a time; no naturally hostile carnivorous wild nests; empty rival tribes respawn 1 free member on a very long interval.
- NORMAL: two of the 9-tribes dislike you, the 12-tribe hates you; raids of 4–6 members (final tribe up to 7–8); one attacker at a time; occasional hostile carnivore nest; faster free-member respawn.
- HARD: the 6-tribe and one 9-tribe dislike you and frequently steal food (after a 2nd theft, dislike escalates to hate); the rest HATE you; raids of 5–8 (final tribe up to 10, sometimes including their chieftain); multiple tribes raid simultaneously; carnivorous nests common and can spawn beside you; rivals respawn 2 free members on a short interval.
- AI tribes sleep at night ("Z" over their hut) — night raids leave them panicking briefly.

RELATION FACES (per tribe): red = Enemy (raids you), orange = Dislike (steals food), yellow = Neutral, blue = Friendly (decays back to neutral if ignored; music-earned blue never decays unless you attack/steal), green = Ally (permanent; sends 10-food gifts, aids you in nearby fights).

### 4.7 Befriending (music + gifts)
- GIFTS (10 food): social-stance click their food pile → Chieftain crafts a basket, dances it over with flower-throwing followers; +1 face step toward Neutral; food-pile gifts DECAY (as fast as 2 min on Hard); gifting a tribe MEMBER directly is permanent until attacked. Hostile/disliking tribes must be gifted to Neutral before music works.
- MUSIC PERFORMANCE: equip members with instruments (recommended ≥2, ideally even counts per instrument; ~3 members per instrument is the sweet spot), bring the band + Chieftain, click the rival tribe to "socialize". The Chieftain conducts; audience members pop icon bubbles requesting a specific instrument — Wooden Horn (hotkey 1), Maraca (hotkey 2), Didgeridoo (hotkey 3); they only ever request instruments YOU have unlocked. Player presses the matching button; correct matches fill a social progress bar over 5 requests per performance; band members without instruments act as backup dancers, adding a small constant bonus to the bar; SOCIAL-stat clothing boosts fill speed.
- Performance is scored (rating out of 10) and the tribe's relation improves accordingly — one good performance raises a face step; TWO successful performances = Alliance (green face + totem piece). Fireworks power insta-friends but wears off; music-earned friendship doesn't.

### 4.8 Conquering (raids)
- Aggressive-stance click enemy members/buildings. Destroying the enemy MAIN HUT eliminates the tribe (members left alive run around screaming and die off).
- Enemy hut HP: 400 (level-1 hut), 750 (level-2), 1,000 (level-3).
- Tactics baked into design: destroy their weapon hut to disarm them; steal their food so they can't buy babies; AI never sends its whole population at once; AI tribes with food regrow members even from zero population and their chieftains respawn after a few minutes — only hut destruction is final.
- Unarmed members fight with their creature-stage natural weapons (bite/strike/charge/spit); creature-stage combat stats carry over.

### 4.9 Pets (domestication)
- Social-stance right-click a wild land creature with ≥15 food → member walks over with a bone-shaped treat, leads it to the pen behind the main hut.
- Max 3 pets; further attempts just make the species friendly (free re-domestication later if a slot opens). 3 pets lay one egg platter every ~30 seconds into an egg bin that holds up to 150 food.
- Pets defend the village (rogue-creature pets have 250 HP, worth ~2 tribesmen); pets can't self-heal (need a Healing Rod member). Creatures in your Creature-Stage pack (other species) auto-convert to pets at stage start.
- Never domesticate a red-face species (treat eaten, no friendship). A UFO event occasionally visits and abducts pets (hovers ~1 minute near wherever the Chieftain is; rarely abducts tribesmen).

### 4.10 Wild Animals & Epics
- Scavengers steal unattended food plates and food stock (warning message appears; nearby members auto-retaliate; killed thieves become meat).
- One epic creature roams and is hostile (Traps power one-shots even epics).

### 4.11 Consequence Powers (cast by Chieftain, cooldown-limited)
From CELL diet card:
- Refreshing Storm (herbivore): storm regrows + drops all fruit from nearby trees.
- Flying Fish (omnivore): Chieftain plays a conch, Sea Monster leaps and scatters fish onto the shore; needs large water body.
- Traps (carnivore): place a lure trap; gathered animals are gassed and die INSTANTLY — works on epics; killing a baby this way = permanent species hostility.

From CREATURE behavior card:
- Fireworks (social): target tribe becomes Friendly; on Easy any face→blue; on Medium/Hard red/orange→yellow and yellow→blue; effect decays; no effect on already-blue.
- Beastmaster (adaptable): charms nearby wild animals to follow the Chieftain and fight/socialize for him until he dies; not epics.
- Fire Bombs (predator): Chieftain throws incendiary bombs, 15 AoE damage + knock-out stun to creatures/buildings.

### 4.12 Progression / Totem Pole
Every tribe allied or destroyed:
- Adds one head to the village totem pole (5 total).
- Awards +25 Tribal Outfitter budget (base 100; effective 100 + 25×4 in normal play).
- Unlocks the next tool tier (table in 4.5) and new clothing.
- Upgrades the MAIN HUT (visual level 1→2→3; HP 400→750→1,000; village footprint grows; member cap rises from 6 toward the hard cap of 12 — a village holds 12 members late and ~8 mid-game; babies bought beyond cap are blocked).

STAGE END: 5th totem head placed → "evolve" button; exit cinematic (tribe debates the future; one suggests "pie"). Trait card from the balance of allying vs destroying: all/mostly allied = FRIENDLY (green), mixed = INDUSTRIOUS (blue), all/mostly destroyed = AGGRESSIVE (red). This decides your Civilization starting city type (Friendly→Religious, Industrious→Economic, Aggressive→Military) and your Civ consequence power (Black Cloud / Ad Blitz / Gadget Bomb). Other sapient tribes vanish from the planet in later stages.

### 4.13 Tribal Outfitter Clothing
Stats are levels 1–5 in Social / Combat / Health / Gathering; budget 100 points + 25 per tribe dealt with; applied to ALL members; unlocks gated by tribes dealt with.
- HATS: Dockworka 15pt (Health 3); Body Wok 20pt (Gathering 2, Social 2); Bakerwear 15pt (Gathering 3); Ultra-Fez 15pt (Social 3); Floronet 15pt (Gathering 2, Combat 1); Plundercap 30pt (Combat 2, Health 4); Tierdrop 30pt (Gathering 2, Social 4); El Graucho 30pt (Gathering 4, Social 2); King Bling 30pt (Combat 2, Social 4); Aloe Haira 30pt (Gathering 2, Combat 4).
- MASKS: Apelious 10pt (Combat 1, Social 1); Ayuba 10pt (Combat 2); Khwame 10pt (Social 2); Kofi Kete 30pt (Combat 3, Social 3); Oba Shaka 25pt (Combat 5); Tiki Gamba 25pt (Social 5).
- CHEST: Fanncypack 15pt (Gathering 3); Leaf Camouflage 5pt (Health 1); Thorsbjerg Tunic 5pt (Social 1); Featherkilt 5pt (Combat 1); Charm Plate 25pt (Gathering 5); Singuard 25pt (Health 5); Tunic of Virtue 15pt (Social 3); Philamore Kilt 15pt (Combat 3).
- SHOULDERS: Crown Shoulder 10pt (Social 1, Health 1); Shellshopped 10pt (Combat 1, Health 1); Body Aegis 10pt (Health 2); Metal Pleats 20pt (Social 3, Health 1); Kharmadillo 20pt (Combat 3, Health 1); Warplating 20pt (Health 4).
- SYMBOLS (2pt, cosmetic): Stunrise, Spideycrest, Gleeclipse, Geltbuckle, Spore Gears, Stauros.
- DETAILS (1pt, cosmetic): Stickler, Trophybuck, Mustache, Hearty, Glibia, Prongalong, Bravefeather, Tufted Stalk, Ring, Skull.
- Effects: Gathering level = +1 food per harvest per level (5 base → 10 max). Social level speeds the performance bar; Combat adds damage; Health adds HP.

### 4.14 Camera, Visuals, HUD, Audio (Tribal)
CAMERA: free RTS camera — orbits/zooms around the village region of the continent; day/night cycle; AI tribes sleep at night with "Z" particles over huts. Pause is allowed and orders can be issued while paused.

ART: stone-age dioramas — central campfire (right-clicking it makes selected members dance a salsa to the mariachi song "El Gavilán" — easter egg), main hut whose style depends on diet (herbivore = clay hut with leafy roof; omnivore = wooden hut; carnivore = animal-skin hut on a horned wooden frame; 3 visual levels as it upgrades), 6 tool-hut pads ringing the fire, pet pen with egg bin behind the hut, totem pole gaining a carved head per tribe resolved. Members carry visible tools, food plates, gift baskets, swag bags; speech bubbles with pictograms (galaxy icon, sun, clock, UFO, Will Wright cameo) during idle chatter; mourning animations over corpses; babies do frontflips/play ball. Gifts emit flower particles and jingle music.

HUD: bottom-center console — food counter at left; stance toggle (social harp / aggressive axe); contextual tool special buttons (Axe whirlwind, Spear charge, Torch ignite) and instrument buttons on hotkeys 1 (Horn), 2 (Maraca), 3 (Didgeridoo); Chieftain consequence-power buttons with cooldown sweeps. Right edge: column of member portraits showing HP, hunger, and baby-growth timers. Bottom-right: minimap with fish icons for fishing spots and colored relation-face icons per rival tribe. Hovering the main hut reveals the big blue Tribal Planner button (buy/rotate/sell tool huts; helmet icon opens the Tribe Outfitter with its 100+25/tribe point budget). Progress = totem pole + history timeline button. During performances the requested-instrument icons pop over audience heads and a big social progress bar with a 0–10 style score fills above the band.

AUDIO: percussive tribal-drum adaptive score; performance minigame plays actual horn blats / maraca shakes / didgeridoo drones matched to button presses, with backup-dancer chanting; tribe shouts are procedural gibberish (mouth-dependent); the fire-discovery entry cinematic quotes the 2001 monolith music sting; UFO abduction event has classic saucer hum.

---

## 5. CIVILIZATION STAGE

### 5.1 Genre & Entry
- Planet-scale RTS. Entry cinematic: the tribe founds a city. Player immediately designs a City Hall (building editor), a national outfit, an anthem (procedural music editor), and their first vehicle.
- START STATE: 1 city (specialty from tribal trait), §3,000 Sporebucks, 1 free land vehicle. Sporebucks replace food (cap §999,999 in this stage).
- GOAL: control every city on the home planet.

### 5.2 Map
- The full globe. ~16–18 SPICE GEYSERS scattered on land and sea.
- Nine other tribes civilize into rival nations over the first minutes (there are MORE primitive tribal villages on the map than can civilize — "nine plus you" become cities; leftover tribes can be raided by any nation for a random outcome: loot Sporebucks, receive a free vehicle, or the tribe fights back and damages the vehicle).
- Rival nations each get 2 guaranteed structure types and one of the 3 specialties; military rivals can spawn as small or large cities and are strongest; economic rivals only spawn small.
- Wild epic creatures roam and one-hit vehicles; religious vehicles can temporarily charm an epic (musical notes orbit its head) to fight for you.

### 5.3 Income
- Spice geysers: claim by driving a LAND vehicle (land geysers) or SEA vehicle (ocean geysers) onto them — a spice derrick is planted. Each derrick starts at §1,000/min and its efficiency DECAYS over game time (late-game derricks are worth a fraction). Capturing all geysers on the planet = "Spice Hoarder" achievement.
- Enemy derricks: a military vehicle destroys the derrick then plants your own; an economic vehicle uses "Bribe Workers" (costs money) — both incur "Took over our spice derrick" up to −50 relations. When a nation is destroyed all its derricks revert to unclaimed.
- City production: each Factory–House link = +§400/min, and linking to City Hall doubles a factory (see buildings). Realistic ceilings for a full large city with ≥1 happiness: ~§3,600/min (military layout), §4,000–4,400 (economic), §4,400–4,800 (religious).
- Trade routes: each economic-vehicle delivery pays Sporebucks scaled by that vehicle's Economic Power stat.
- Gifts from allied nations; loot from tribal villages.

### 5.4 City Planner (hover city → blue button)
Tabs = Buildings, Vehicles, Decorations, Anthem, Outfits. One City Hall (center, mandatory, only one). Building pads and their link graph are PRE-DETERMINED per city; connections draw colored lines: cyan = +production, green = +happiness, red = −happiness, white = neutral.

BUILDING EFFECTS:
- City Hall (1 per city, auto-built, player-designed): 3,600 HP (cannot be permanently destroyed in Civ — city falls instead); doubles linked factory production / entertainment happiness; +5 vehicle cap; military cities' halls fire defensive missiles.
- House: +15 population; +3 vehicle cap; doubles a linked Factory's production or a linked Entertainment's happiness; cost ≈§1,600.
- Factory: −1 happiness each; produces §0/min unlinked, §400/min per House link (doubled with City Hall link → 1 factory + 0–4 houses = 0/400/800/1200/1600 per min, +400 with City Hall); −1 more happiness per Entertainment link. Cost §800 (SporeWiki figure; datamined file ratios are House 1600 : Factory 1200 : Entertainment 800 scaled by a per-planet modifier — for a recreation use House ≈§1,600, Factory ≈§1,200, Entertainment ≈§800).
- Entertainment: ≈§800; +1 happiness, +1 more per House/City-Hall link, −1 per Factory link (mutual cancel); the "defense stat" vs religion the way turrets are vs military.
- Turrets: wall-mounted defense, 600 HP each, §2,000 each, slots 5 (small city) to 8 (large city), do not link; auto-fire at enemy vehicles.
- Decorations: §25 each.
- HAPPINESS: net faces shown over city; positive → citizens celebrate (income bonus); too negative → riot/strike (sad orange face signs), production HALVED, and the city becomes far easier to convert religiously.

### 5.5 Vehicles (9 archetypes = Land/Sea/Air × Military/Economic/Religious)
Primary units, built at cities via the Vehicle Creator. Each design allocates three budgets from parts — Health/Power/Speed shown as 0–100% bars — converted to raw stats on save (Spore rounds DOWN):
- LAND: HP = 150 + 6·X% (150–750), Power = 10 + 0.4·X (10–50), Speed = 5 + 0.4·X (5–45).
- SEA: HP = 200 + 8·X (200–1000), Power = 15 + 0.6·X (15–75), Speed = 5 + 0.4·X (5–45).
- AIR: HP = 150 + 6·X (150–750), Power = 10 + 0.4·X (10–50), Speed = 10 + 0.8·X (10–90).
- (Sea = land +33% health / +50% power; air = land +100% speed.)
- REDESIGN at any time: every existing unit instantly morphs to the new design with full stat swap (also resets weapon cooldowns — a known exploit).
- Purchase price ~§500–1,000 per vehicle (starting §3,000 buys "3–4 land vehicles" or "1 sea + 2 land" per period guides; exact per-type price not documented — recommend ~§800 land, ~§1,000 sea, ~§1,600 air with cap enforcement).
- Vehicle CAP = 5 (City Hall) + 3 per House, summed over your cities.
- UNLOCKS: land from the start; sea requires a coastal city (seaport) — spawn/return at docks; AIR unlocks when you acquire your 4th city, can cross anything but cannot claim geysers. Cross-specialty: capturing a city of another specialty and keeping its specialty lets you build that specialty's vehicles there only.
- ATTACK FLAVOR: military land = arcing energy-ball shells; military sea = long-range homing missiles (outrange turrets); military air = strafing laser runs; religious = project giant preaching hologram of your creature (AoE, low damage; specifically shuts down Entertainment buildings and Turrets; defending citizens pelt them with rocks/burning trash for chip damage); economic = unarmed couriers. Land vehicles squash creatures on contact.

VEHICLE EDITOR PART CATALOG (editor budget, not Sporebucks):
- Bodies §100–200 (Health 1–2 or Health 1 + Speed 1); Cockpits §100–200 (Health 1–2 / Health+Speed).
- Propulsion — Land wheels/treads/legs §100–300 (Speed 1–2, some +Health 1); Sea props/sails/oars §100–200 (Speed 1–2, some +Health); Air wings/balloons/jets §100–200 (Speed 1–2, some +Health).
- WEAPONS: Military parts §100/§200/§300/§400 = Military Power 1/2/3/4 (5 families: cannons, bombs, rays, guns, blasters; row 1 land-only, row 2 sea-only, row 3 air-only, rows 4–5 universal).
- Economic parts §100–400 = Economic Power 1–4 (money crates, badges, banners, crests).
- Religious parts §100–400 = Religious Power 1–4 (speakers, phonographs, harps, bells/gongs — e.g. "Goes to 11" is the level-4 speaker).
- Effects (lights etc.) and Details all §25, no stats.
- Combat roles: Military = damage; Religious = conversion AoE, disables Entertainment/Turrets, charms Epics; Economic = trade couriers, income per delivery ∝ Economic Power, can Bribe Workers on enemy derricks.

### 5.6 Capture Styles
Per-city progress bar shown when hovering; bar decays and the city self-heals if pressure stops; multiple nations can race on the same city.
1. MILITARY TAKEOVER: attack the city; destroying its buildings (houses/factories/entertainment/turrets) fills the bar fastest; when full the city surrenders and joins you — but its buildings are (nearly) all rubble; you must rebuild at your cost. More attackers = faster. Relations: "You attacked us" −30 stacking to −90; nukes −90..−100.
2. RELIGIOUS TAKEOVER: send religious vehicles to Convert; hologram preaches; entertainment/turrets get disabled; unhappier cities convert much faster; city joins you INTACT with all buildings. Relations: "Your religion" −20 stacking to −60 (half as bad as military).
3. ECONOMIC TAKEOVER: needs relationship above neutral (≥ +15) → "Propose Trade Route"; a road/sea-lane/air-lane appears and both nations' economic vehicles shuttle goods (you earn per delivery); a buyout bar on the city fills as trade accumulates; when full, "Buy City" opens a BID dialog: §16,000 nearly always succeeds, small cities can go for §8,000; a generous overbid gives "You were generous" up to +50, a lowball gives "You were cheap" up to −50 and can reset the bar. City transfers intact and relations IMPROVE.
- Any captured/bought/converted city pops a dialog: keep its specialty or convert it to yours; your official trait is tracked by dominant capture method on the timeline.

### 5.7 Diplomacy
Contact a nation via its city's Contact button (a window opens with the rival leader as an animated talking head; also auto-opens with events, e.g., when a rival captures its 2nd city).
- Options: Compliment (+10 "Your compliments"); Insult (−10 each, cap −30); Give Gift of Sporebucks (relation + up to +120 "Your gifts"); Propose Trade Route (+up to +50 "Our trade route" while alive); commission them to ATTACK another nation for money ("You assisted us" up to +60; +20 if you'd previously refused them; +10 if you demand payment); demands from them (stop trading with our enemy etc. — Deny = −20 first, −10 subsequent, cap −50 "You denied us"; agreeing to declare war on a 3rd party = −70 "You declared war" with the victim).
- Passive modifiers: "You're a Religious/Economic/Military nation" up to +30 from like-minded nations (on Easy EVERY nation gives this bonus); on Normal/Hard aggressive nations apply the negative version (target military: −10/−20/−30 vs your Economic/Religious/Military; target religious: 0/−10/−20); "You are a threat to us" −40/−60/−80 (by your type Economic/Religious/Military) once you own ≥2 cities and they're not allied; "Your nation is too big" up to −100 (scales with your city count ≥2); "Your borders are too close" up to −100; "You fought our enemy" up to +70; "Used Nuclear Weapons" −90 to −100 with everyone; "You broke a deal" up to −40; "Took over our spice derrick" up to −50.
- RELATIONSHIP METER: −100..+100. Red ≤ −70 = at war (attacks your cities); orange −69..−30 = hostile (demands money, harasses vehicles); yellow −29..+29 = neutral; blue +30..+69 = friendly (accepts trade routes); green ≥ +70 = ALLIED (message "You are now in alliance with [color] Nation"; allies accept attack commissions, gift you money, and can merge). Alliances break if the bar dips below 70.

### 5.8 Consequence Power (one, from Tribal trait; requires 4 cities; ~§16,000 per use)
- Friendly → BLACK CLOUD: rains diseased animals on a target city; shuts down all its Entertainment buildings AND Turrets — softens both religious and military pushes.
- Industrious → AD BLITZ: launches an advertising blimp that instantly FILLS the economic buyout bar of a target city; no relations penalty.
- Aggressive → GADGET BOMB: one-shot mini-nuke: kills epics, wipes buildings/vehicles, can flip a city/geyser instantly, BUT −90 "Used Nuclear Weapons" with ALL nations and leaves irremovable radioactive junk in destroyed building slots for 6–8 in-game hours, persisting into Space Stage.

### 5.9 Superweapon / Game-Ender
Unlocked at 6 cities owned, must match your current specialty; base cost §60,000, decreasing with fewer cities remaining — effectively ≈§12,000 per uncaptured city (e.g. §36,000 with 3 cities left). Cheat "unlocksuperweapons" bypasses.
- Military → ICBM: missiles launch from your city halls, one per remaining city; nuclear-destroys them all; "Conclusion" achievement; wasted if fired while paused.
- Religious → FANATICAL UPRISING: mass conversion; all remaining cities join your religion intact; city specialties don't change.
- Economic → GLOBAL MERGER: ad blimps fly to every remaining city and buy them all instantly; counts as economic takeover.

### 5.10 Stage End
- Own ALL cities on the planet (typically 10 including yours). When you own 9, the last nation usually offers to surrender its final city ("We can see the writing on the wall. I think it's time to fight no more forever.").
- DIPLOMATIC TAKEOVER alternative: once you own ≥4 cities and all remaining nations are your allies (world rid of enemies), each ally in succession asks to MERGE into your nation ("We've won! Let's band together, so the world can live as one.") — a full pacifist win (watch the "too big"/"borders too close" penalties, which can stall the chain).
- On completion, your home city builds the spaceship (cinematic) → Space Stage (you always begin Space with §100,000 regardless of Civ treasury; city layouts/turrets persist to your Space homeworld).
- Trait card: Military/Economic/Religious by dominant takeover method → Space consequence ability (Pirate B Gone / Spice Savant / Green Keeper); the Civ timeline re-centers on the strategy you entered with.
- LOSE: all your cities captured/destroyed → reload last save.
- Achievements: "Fear of Flying" (finish Civ without ever buying an aircraft), "Conclusion" (finish via ICBM).

### 5.11 Difficulty (Civ)
- Easy: every nation grants the +30 "like your type" bonus.
- Normal: two nations on your continent start blue-faced; the yellow-faced one usually has the biggest military; ~4 cities per continent.
- Hard: big penalties for "nation too big"/"borders too close"; only one blue-face neighbor; rivals found cities much faster and escalate aggressively.

### 5.12 Camera, Visuals, HUD, Audio (Civ)
CAMERA: free RTS camera zooming seamlessly from street level out to the full rotating globe (city radial menus appear on hover). Pause allowed; orders can be issued while paused (except ICBM won't fire while paused).

ART: stylized painterly globe; walled ring-cities (medieval-castle silhouette) with player-authored architecture from the Building Creator; giant animated hologram of the player creature preaching during religious conversions while citizens hurl rocks/burning trash; spice geysers = colored gas plumes with derrick rigs when claimed; trade routes render as roads/sea-lanes with vehicles shuttling; ICBM finale shows missiles arcing from your city halls and mushroom clouds turning buildings to waste piles; Gadget Bomb leaves glowing radioactive junk in building slots; destroyed vehicles eject tiny crew ragdolls (drowning in water). Nations are color-coded; zooming shows their citizens as recolored versions of your species.

HUD: bottom bar with Sporebuck counter (§ galaxy-swirl glyph like the Simoleon), selected-unit cards and grouped vehicle icons with HP bars; bottom-right minimap of the globe with city dots + relation faces; per-city hover ring with buttons: City Planner, Contact, Give Gift, Propose Trade Route, Convert, Capture, Buy City; capture/conversion/buyout progress bars float over contested cities; the Communication window is a video-call panel (animated rival leader talking head, itemized relationship meter listing every +/− modifier) that also auto-opens on events; timeline/history button center-bottom shows cities owned out of total.

AUDIO: national ANTHEM editor — each nation has a procedurally composed anthem that plays on contact and on city capture; nation voice sets are gibberish with personality (Military = middle-aged male, American-accented gibberish; Economic = female, British-accented gibberish; Religious nations reference the god "Spode"/"the Source"); placing a Factory triggers citizen jeers, placing Entertainment triggers cheers; ICBM launch plays whistling + a "YEEHAWW" (Dr. Strangelove homage); hovering an unclaimed city can play SimCity 4's "Gritty City" (Maxis easter egg); happy cities emit fireworks/celebration fanfares, unhappy ones chanting strikes with sad-face picket signs.

---

## 6. SPACE STAGE

Fifth and final stage; begins after Civilization Stage and never ends. Reaching the Galactic Core is the de-facto "win."

### 6.1 Core Loop
- Player controls a single UFO/spaceship for the entire stage (all ship geometry is cosmetic; stats come from purchased tools).
- Galaxy contains ~42,000 visitable stars (wiki: 41,560), each system holding up to 8 planets + 3 gas giants.
- Player starts with §100,000 Sporebucks, the homeworld (always T3, always red spice, 10 cities — 9 if the game was started directly in Space), a moon (always T0), a crashed-ship planet in the home system, and a yellow home star.
- Loop: fly planet surface ⇄ orbit ⇄ solar system ⇄ interstellar map; do missions, terraform/colonize, trade spice, fight/ally empires, push toward the Galactic Core through Grox territory.

### 6.2 Controls / Camera
- Continuous zoom is the core navigation verb: mouse wheel zooms planet surface → planetary orbit → solar-system view → interstellar (galactic) view and back.
- On-surface: arrow keys or hold right-mouse to fly, +/− or wheel for altitude, left-click fires selected tool.
- In interstellar view, click a star inside your drive-range circle to jump (ship accelerates to mid-jump then decelerates; max mean speed 5 parsecs/sec over a max-range 20 pc jump ≈ 4 s, top speed 10 pc/s).
- Backspace points an arrow home; "Travel Trail" filter draws your path. Pausing is allowed at all times (used tactically in combat).

### 6.3 Ship Resources
- HEALTH (green bar). Base by difficulty: Easy 1500 / Normal 1000 / Hard 300. Four purchasable upgrades multiply base ×2/×3/×4/×5: Small 3000/2000/600, Medium 4500/3000/900, Large 6000/4000/1200, Extreme 7500/5000/1500. Prime Specimen consequence trait ×1.5 on top (e.g. Extreme: 11250/7500/2250). Repair for a fee at any friendly colony (cheaper with better relations, cheapest at own colonies, FREE at homeworld), or with Repair Packs.
- ENERGY (blue bar). Consumed by interstellar jumps and by most permanent tools (weapons list per-shot energy costs like 0.25–1.5). At 0 energy: tools unusable and ship takes damage while traveling. Recharge: fee at colonies/empires (relation-scaled), free at homeworld, or Energy Packs. Power Monger trait = +50% energy capacity. Energy Storage upgrades: 4 levels.
- CARGO: slots hold creatures, plants, spice crates (max 99 per spice color), rares, tools-as-ammo. Cargo Hold upgrades raise capacity to 15/20/25 slots.

### 6.4 Terraforming & Terrascore (T0–T3)
Every planet has a 2-axis climate state: TEMPERATURE (x-axis) and ATMOSPHERE density (y-axis), drawn as a dot on a bullseye chart with 3 concentric rings. Outside outer ring = T0; each ring crossed toward center raises score: T1 (outer), T2 (middle), T3 (center). Tools push the dot in fixed directions (e.g. Heat Ray → right; Atmosphere Freezer → down-left diagonal); the dot has MOMENTUM — it keeps drifting after you stop firing (velocity shown as up to 3 arrows), making precision the skill element. T-score is determined ONLY by atmosphere+temperature; ecosystem "stabilizes" it.
- T0: uninhabitable; no flora/fauna; extreme visuals (lava/ice/barren) + natural hazards (electric storms, lava fountains). 1 colony max, city hall only under an atmospheric shield dome, no vehicles ⇒ no spice production. Grox live ONLY on T0 (up to 3 full cities).
- T1: ecosystem capacity 1 small + 1 medium + 1 large plant, 2 herbivores, 1 carnivore/omnivore. 1 city, up to 5 buildings, full turrets/vehicles.
- T2: 2 of each plant size, 4 herbivores, 2 predators. 2 cities, 11 buildings total.
- T3: 3 of each plant size, 6 herbivores, 3 predators. 3 cities, 27 buildings total. Homeworlds are special T3s with 4–10 cities (player's: 10).
ECOSYSTEM FILLING: food-web panel shows slots per row; must fill in order — plants unlock herbivore slots, herbivores unlock predator slot. Place species by abducting elsewhere and dropping gently (hold to lower slowly; dropping from height kills). Dropped creatures instantly join the ecosystem; predators dropped next to prey will kill them, so drop herbivores first. Rings show YELLOW if T-score raised without filling slots (unstable). Species Eradicator can vacate slots; empty slots risk ecosystem collapse. Wildlife Sanctuary planets bypass all rules (30 species of any diet, but no colonizing/terraforming; destroying the sanctuary machine mass-extincts overflow species). Player homeworld cannot be terraformed/sculpted (only recolored + Species Eradicator).
USES: terraforming an inhabited empire's planet up gives "Helping our planet" +45 relation (+90 with Ecologists, sometimes +33 Diplomats, cap +100); the Grox invert it (down to −200) since T1+ kills their colonies instantly. De-terraforming is a legal war tactic: as T-score drops, enemy settlements lose buildings and are destroyed until one bare city remains at T0 ("Something has died out" message); it never breaks the Galactic Code but tanks relations with the owner.

### 6.5 Spice Economy (6 colors)
- Value tiers: Red < Yellow < Blue < Green < Pink < Purple.
- Base "buy" price (what empires charge you): Red §3,375; Yellow §4,500; Blue §5,230; Green §10,125; Pink §11,242; Purple §14,625.
- SELL price per unit is randomized per colony: colonies NEVER want their own produced color (pay minimum: roughly base/15 — Normal minimums 225/300/349/675/749/975), two more random colors also pay minimum, the remaining three get a random multiplier ~1×–5× of buy price.
- Max sell (Normal/Hard): Red 13,497; Yellow 17,995; Blue 20,915; Green 40,490; Pink 44,957; Purple 58,485. Easy pays +20%: max Red 16,868; Yellow 22,491; Blue 26,140; Green 50,605; Pink 56,188; Purple 73,096. Prices re-roll on save/load and drift as you visit other empires. Selling 99 of all 6 at max = §24.3M (Easy) / §19.4M (Normal/Hard).
- SPICE COLOR BY STAR + ORBIT TRAIL (orbit trail colored green=temperate, red=hot, blue=cold): Red star/green orbit: 96% Red, 2% Green, 2% Pink. Red star/red-blue orbit: 50% Red, 44% Yellow, 2% Green, 2% Pink, 2% Purple. Yellow star/green: 94% Yellow, 2% Green, 2% Pink, 2% Purple. Yellow star/red-blue: 74% Yellow, 22% Green, 2% Pink, 2% Purple. Blue star/green: 100% Blue. Blue star/red-blue: 20% Blue, 30% Green, 35% Pink, 15% Purple.
- PRODUCTION: each colony city produces spice/hour from its building layout (factory↔house links; ~60–200/hr; proven-optimal layout = 108/hr at max happiness, 162 with Spice Savant). Storage: 5 crates per city (10 with Spice Storage device); T3 planet caps 15 (30 w/ storage); homeworlds 50 (100 w/ storage). Collect by flying to the colony (auto-pickup if no crisis), via trade window (free for own colonies), or abduct the crates. Stealing crates from NPC colonies: negative relation from empires (none from Civ-stage planets, though turrets fire).

### 6.6 Colonies
- Place with Colony Incredi-Pak on any spice-bearing planet (not underwater, not on a spice geyser, not in systems containing tribal+ sentients of another species).
- City editor identical to Civilization Stage: city hall + house/factory/entertainment buildings on slots, adjacency links (factory-house = production, entertainment-house = happiness, factory adjacency = unhappiness), up to 8 turrets.
- Happiness per city: negative ⇒ protests → strike ("Workers overworked!" alert; production stops) → uprising risk; fix with entertainment buildings, Happiness Booster, Loyalty Booster, Pleasing Performance trait.
- Defenses: turrets + one Uber Turret device per planet (~50,000 HP, ~15,000 dmg — effectively auto-wins pirate raids).
- Colony devices (one each per planet): Spice Storage, Bio Protector, Bio Stabilizer, Loyalty Booster, Happiness Booster, Uber Turret.

### 6.7 Missions
Given by homeworld (main line) and any NPC empire ("Show me missions"); rewards = Sporebucks + relation.
- TUTORIAL CHAIN: fly through orbs over 7 cities → scan a missing species (radar-guided glowing trail) → abduct a creature, drop it inside city walls → laser 5 diseased animals → fly to neighbor planet, scan crashed UFO (grants Interstellar Drive 1 + Mini Proton Missile), scan ruined city → colonize a T0 planet with Incredi-Pak (§10,000).
- PROGRESSION: find an alien empire (§50k), sell spice (§5k), terraform a planet to T1 + add factory (§10k; grants free consumable terraforming tools), paint a planet (§10k), find a rare (§5k), sell a rare (§5k), start a trade route (§20k), destroy/capture all cities on a planet (§20k), form an alliance (§10k), expand to 3 systems (§50k, appears at Commodore rank), 7 systems, 2 alliances, and finally "Contact the Grox" (after 7th promotion).
- NPC MISSION TYPES (procedural): eradication (kill exactly the 5 marked infected creatures; killing too many healthy ones = fail), fetch creature/plant/citizen/tribal member/specific spice/artifact (timers 6:00–10:00 once on-planet), multi-planet artifact delivery, scan all lifeforms, balance another planet's ecosystem, destroy all turrets, destroy/capture cities, terraform for them. Grox missions pay DOUBLE (e.g. eradication §150k vs §75k).
- ALERT (emergency) MISSIONS: "Save planet X from ecodisaster!", "Hostile UFOs attacking!", "Pirates plundering!", "Workers overworked!".
- ECO DISASTERS: roughly every 20–30 min a species on a colony/ally planet gets infected; kill 5 glowing-trailed infected within 3:00 or the species goes extinct and infection jumps (next species unmarked); losing a whole food-web row drops the T-score and destroys cities. Bio Protector extends timer to 12:00; Bio Stabilizer lowers targeting odds; failing an ally's disaster = −40/−60 relation.
- PIRATES: raids of 1 mothership (250 HP) + 5 gunships (50 HP each); spice-thief pirates steal 1 crate and flee (abducting the crate aborts the raid); fake artifact-signal ambushes exist; Pirate B Gone trait reduces frequency.

### 6.8 Badges & Promotion (mission/unlock spine)
Badges have 5 levels (harder each level) and award 1–20 Badge Points; badges gate ALL tool purchases. Level-5 requirements:
- Body Guard defend 35 allies · Brain Surgeon uplift 40 species to Tribal · Captain's Badge (one-off tutorial) · Cleaner 70 eradications · Collector 100 artifacts · Colonist 200 colony buildings placed · Conqueror 50 planets conquered · Diplomat 20 alliances · Eco Hero 50 ecodisasters averted · Economist 15 systems purchased · Empire 35 systems owned · Explorer 500 systems explored · Frequent Flyer 1500 interstellar flights · Golden Touch §10M on hand · Gopher 70 delivery missions · Jack Of All Trades 200 tools bought · Merchant §15M traded · Missionista 50 missions · Planet Artiste 250 sculpt/color uses · Sightseer 70 cosmic discoveries · Split Personality change philosophy 1/2/4/5/6 times · Terra-Wrangler raise 40 planets' T-score · Trader 40 trade routes · Traveler contact 100 empires · Warmonger start 15 wars · Wonderland Wanderer 12 storybook planets · Zoologist fill 70 ecosystems.
- Secret one-offs: Dance With The Devil (ally the Grox), Badge Outta Heck (destroy the Grox), Joker (used a cheat; disables achievements).
- PROMOTION TITLES by cumulative badge points: Captain (tutorial) → Commander 5 → Commodore 15 → Admiral 30 → The Celebrated 50 → The Renowned 75 → The Great 105 → The Legendary 140 → All-Powerful 180 → Ultimate Being 225 → Omnipotent 275.

### 6.9 Diplomacy, Relations, Allies
Relationship = signed score with stacking named modifiers (most decay over time; hover shows itemized list). Faces: green ally / blue friendly / white neutral / orange unfriendly (attack if you linger; demand tribute) / red enemy (attack on sight, wage war on colonies).
- First contact options: "I come in peace" (+10 permanent), boastful greeting (+10 temporary), hostile line (−10). Empires have 1–5 star tier (size/power); higher-tier allies lend stronger ships.
- KEY POSITIVE MODIFIERS: You introduced yourself +10 · Gracious Greeting trait +10 · We think alike (same archetype) +10 · We like new acquaintances +30 (Trader/Diplomat-philosophy empires) · Accepted mission +10 · Completed missions up to +100 (Grox +50) · Your gifts up to +50 (Grox +10; money gifts, bigger = more) · Using friendly tools (Happy Ray/Fireworks) up to +50 (Grox +30) · Your embassy up to +50 (Grox +10) · Our trade route up to +30 (+40 for Traders) · Your trading up to +15 (+20 Traders) · Helping our planet (terraform) up to +100 · You uplifted us +50 (permanent) · Generous system purchase up to +50 · Alliance +50.
- KEY NEGATIVES: Abducted citizens to −50 · Destroying buildings/ships to −100 each · Captured our system to −100 (Grox −200) · Causing extinction to −100 · Failed to protect allied ships −30 each (to −100) · Cheap peace offer to −50 · Broke Galactic Code up to −200 · Allied with Grox −200 with EVERY empire in the galaxy (persistent) · Grox innate "We distrust strangers" −70 (regular Warriors −15/−30).
- ALLIANCE: propose at green face (~+70); ally ships can be recruited into your fleet at their colonies and fight alongside you; each ally ship death = −30. Alliance decays if face drops to blue ("losing interest — pay them a visit"), severed at yellow.
- WAR: declared by them at red or by you; buy peace with Sporebucks (resets modifiers; "We were at war" penalty decays); Hard difficulty = more/harsher attacks; Warriors/Zealots demand unreasonable peace payments.
- TRADE ROUTES: need +30 relation; route = their system ↔ your nearest system; visiting your endpoint collects their spice color; fills an ECONOMIC TAKEOVER bar; when full you may buy the whole system — price by best planet: T0 ~§500k, T1 ~§1M, T2 ~§3M, T3 ~§5M, multi-city homeworld §10M+; max 5 routes at once; seller may demand more (small penalty + bar resets). Purchased homeworlds keep up to 10 cities (50–100 spice storage) if you're standing on the planet when buying.

### 6.10 Galactic Code
Tacit WMD treaty; NPCs never break it. Breaking items: Planet Buster (only purchasable one), Fanatical Frenzy, Gravitation Wave. Penalty: up to −200 relation with every empire within 10 parsecs of the blast (stacks to the −200 cap; sparks wars, strains alliances). EXCEPTION: the Grox ADMIRE code-breaking near them — up to +50 (known strategy: pop 5 uncolonized planets near Grox space for +10 each, then ally them). De-terraforming and Static Cling explicitly do NOT break the Code.

### 6.11 Archetypes / Philosophies (10)
Assigned at Space entry from the 4 trait cards earned in Cell/Creature/Tribal/Civ (red=aggressive, blue=industrious/adaptive, green=social). Card-combo → archetype:
- 3–4 red = Warrior; 3–4 blue = Trader; 3–4 green = Shaman; 2R+2B = Scientist; 2G+2R = Zealot; 2B+2G = Diplomat; 1R1G+2B = Bard; 1B1R+2G = Ecologist; 1G1B+2R = Knight; no cards (started at Space) = Wanderer.
- Philosophies: Chance (Bard), Order (Diplomat + Wanderer), Life (Ecologist), Force (Warrior + Knight), Science (Scientist), Harmony (Shaman), Prosperity (Trader), Faith (Zealot).
- NPC empires get random archetypes EXCEPT Knight and Wanderer (player-only). Archetype sets: your superpower (see 6.16), NPC dialogue flavor, which tools each empire sells and at what discount (matching-philosophy empires sell ~50–65% of list price), and relation biases.
- CHANGING: ally a tier-4/5 empire → mission "Teach me your ways" → complete quest → adopt their archetype (lose old superpower; can't become Knight/Wanderer; Split Personality badge).

### 6.12 The Grox
Machine race, primary antagonist; ~2,400 systems in a ~2,000-parsec band around the Galactic Core. Innate −70 relation; attack anyone in their territory unless formally allied; cannot be traded with; cannot be abducted ("too toxic for your Cargo Hold"); survive ONLY on T0 (terraform a Grox world to T1 = colonies instantly destroyed; conversely their conquests de-terraform worlds).
- Unique non-procedural assets: Grox creature (10 exclusive asymmetric parts), buildings (Grox Platz / Sweet Grox / -o-Plexx / Stacks), vehicles: Grox Grumbler (land, 390 HP, power 22, speed 17, hazard-immune, resists player weapons), Oceanic Grox (sea, 443 HP/38/17, lava-immune), Groxoplane (air, 210 HP/18/66), Grox Spaceship (2000 HP offensive / 2400 & 800 defensive / 3600 ally / 400 escort variants; ~150 damage per shot ≈ 150 DPS; ~66% of player speed).
- Allying them (constant gifting/code-breaking) = Dance With The Devil badge + instant −200 with every other empire (war with the galaxy). Destroying all 2,400 systems = Badge Outta Heck. When defeated in a save, they never respawn.

### 6.13 Galactic Core & Steve
Supermassive black hole at exact galaxy center. Approaching it shrinks your jump range progressively (gravitational interference) — recommended Interstellar Drive 3+, Wormhole Key, shields, Repair Mega Packs; Grox ships chase between systems but never catch you if you never stop.
- Entering the Core plays the finale: a tunnel-of-light cutscene with a booming godlike voice congratulating your species' journey, then a meeting with STEVE — a tiny chrome UFO (homage to the SimCity 2000 cover) with a squeaky voice and game-show music, the only English-speaking character. He jokes about joining "the next level of existence" and plugs a time-share on "the third rock from Sol" (Earth easter egg), then awards 42 charges of the STAFF OF LIFE (Hitchhiker's Guide reference) — once per save file, unrepeatable. Exiting restores your travel radius; empire history logs "attained enlightenment."

### 6.14 Black Holes / Wormholes
336 black holes scattered in fixed positions (SporeWiki catalogs them by galactic angle+distance); each links to one partner (pairing randomized per save, persistent once traversed). Traversal requires the Wormhole Key (§3M; Frequent Flyer 3 or Traveler 3); flying near one without the key does nothing. Travel is instant across the galaxy with a portal cutscene. "Visited systems" filter draws known links. Shortly after buying the Key, homeworld gives the "find the Grox" mission pointing toward the core.

### 6.15 Star Map / Galaxy
Spiral galaxy; interstellar view shows stars color-coded (yellow dwarf G, red dwarf M, blue giant O), empire territories as colored bubbles (filled dot = homeworld), your range circle, mission arrows, filters (travel trail, visited, allies/enemies, terrain, spice). SETI (standard equipment): hover a star — inhabited systems emit blue radio-wave rings + garbled chatter. Rare galactic objects earn Sightseer credit: 6 binary types (OO, OM, MM, OG, GG, GM), proto-planetary disks, black holes, the Core; nebulae/supernovae/other galaxies are undiscoverable eye-candy. Easter eggs: Sol system with Earth (find = Manifest Destiny achievement; planet-bust = Oh the Humanity!), storybook planets, crop-circle planets.

### 6.16 Ship Tools Catalog
All prices are list price at the player's own empire (§ = Sporebucks); matching-philosophy NPC empires sell at 50–65%. "Charged" = consumable ammo with count badge; "Permanent" = buy once, uses energy; "Standard Equipment" = passive. Unlocks are badge requirements (either/or unless noted).

WEAPONS — energy-based, upgradable (3 tiers each; DPS / energy-per-use):
- Mini Laser — FREE at start. 40 DPS, 0.25 e/s. | Laser — §500,000, Conqueror 2 or Eco Hero 1. 80 DPS, 0.5. | Mega Laser — §1,500,000, Conqueror 3 or Eco Hero 2. 240 DPS, 0.75. Instant-hit ground-attack beam at cursor; one-shots creatures (eradication workhorse).
- Mini Proton Missile — FREE (tutorial). 30 dmg/shot, 0.5 e. | Proton Missile — §400,000, Body Guard 1 or Conqueror 2. 60 dmg, 1 e. | Mega Proton Missile — §1,200,000, Body Guard 2 or Conqueror 3. 180 dmg, 1.5 e (visually 3 missiles). Homing, 1 shot/s, long range, self-detonates beyond range; anti-ship.
- Mini Auto Blaster — §100,000, Conqueror 1 or Colonist 1. 10 DPS, 0.25 e. | Auto Blaster — §300,000, Conqueror 2. 20 DPS, 0.5. | Mega Auto Blaster — §900,000, Conqueror 3. 60 DPS, 0.75. Toggleable auto-retaliation bolts; the ONLY weapon usable in space/between stars.
- Mini Pulse — §200,000, Colonist 1 or Conqueror 1. 75 dmg, 0.5 e. | Pulse — §400,000, lvl 2. 150 dmg, 1 e. | Mega Pulse — §1,200,000, lvl 3. 450 dmg, 1.5 e. Unguided plasma sphere fired straight ahead; anti-ground.
- Mini Bomb — §400,000, Warmonger 1 or Colonist 2. 300 dmg, 0.5 e. | Justa Bomb — §800,000, Warmonger 2 / Colonist 3. 600 dmg, 1 e. | Mega Bomb — §2,400,000, Warmonger 3 / Colonist 4. 1800 dmg, 1.5 e. Slow lobbed arc, big blast radius (grows per tier); city-killer, useless vs ships.

WEAPONS — charged (ammo):
- Anti-Matter Missile — §250,000 (Warrior §125k), Conqueror 3 AND Colonist 3; sold in bundles of 10. Massive homing AoE (can clear a colony); 5 s cooldown.
- Anti-Matter Bomb — §400,000 (Warrior §200k), Conqueror 4 + Colonist 4. Destroys a whole city footprint, craters terrain; 20 s cooldown.
- Planet Buster — §5,000,000 (Warrior §2.5M), Conqueror 5 + Colonist 5. Permanently destroys planet + moons (swells, crust blows off, lava husk, gone on revisit). Breaks Galactic Code. Cannot target homeworlds/save planets. 20 destroyed = Quietus Star achievement.

DEFENSE / SUPPORT (Weapons tab):
- Shield — §500,000, Colonist 3 + Warmonger 3. Brief invulnerability; auto-off at ~50% of its cooldown; drops on leaving planet; doesn't cover allies.
- Cloaking Device — §250,000, Missionista 3 + Trader 3. Invisible on-planet until you fire or leave orbit.
- AOE Repair — §50,000, Body Guard 3 + Diplomat 4. Full heal for you + all friendly units in range; 30 s cooldown. (Charged)
- Repair Pack §10,000 / Repair Mega Pack §20,000 — Missionista 1/4 or Trader 1/4. Restore 25% / 100% hull. (Charged)
- Energy Pack §10,000 / Energy Mega Pack §20,000 — same unlocks. Restore 25% / 100% energy. (Charged)
- Rally Call — §750,000, Diplomat 3 + Warmonger 3. Doubles your + allies' damage briefly.

SHIP ABILITIES (Standard Equipment):
- Interplanetary Drive — §10,000 tutorial purchase (unlocks solar-system view).
- Interstellar Drive 1 — free (from crashed-ship scan), range 3 parsecs. ID2 — §150,000, Frequent Flyer 2 or Gopher 1, 5 pc. ID3 — §300,000, FF3 or Gopher 2, 8 pc. ID4 — §750,000, FF4 or Gopher 3, 12 pc. ID5 — §2,000,000, FF5 or Gopher 4, 20 pc. Sequential (each requires previous).
- Wormhole Key — §3,000,000, Frequent Flyer 3 or Traveler 3. Enables black-hole traversal.
- Energy Storage: Basic free → Small §150k / Medium §300k / Large §450k / Extreme §600k; Missionista 1–4 or Colonist 1–4, sequential.
- Health: Basic free → Small §150k / Medium §300k / Large §450k / Extreme §600k; Conqueror 1–4 or Colonist 1–4, sequential (HP values in 6.3).
- Cargo Hold: Basic §100k (15 slots, Collector 1 or Merchant 2) / Medium §200k (20, Collector 2 or Merchant 3) / Large §500k (25, Collector 3 or Merchant 4).
- SETI — free, always on (alien-civ detection on star map). Radar — free (yellow signal waves on planets holding rares/tools/mission targets; directional ping on-surface; ~1/3-planet range for rares, short range for wildlife). Abduction Beam — free (tutorial); hold-click to lift creatures/plants/spice/rares into cargo (Spore's "tractor beam" — there is no separate tractor beam tool); release drops (fall damage kills); can't lift Grox. Drop Cargo — free; hold to lower gently.

MAIN TOOLS:
- Scan — free (tutorial): identify any creature/plant/vehicle/building into Sporepedia; fills food-web knowledge.
- Planet Scan — §100,000, Zoologist 5 + Eco Hero 5 (charged): scans ALL species on planet at once.
- Hologram Scout — §200,000, Missionista 5 or Trader 5: beam down a walkable hologram avatar of your creature (limited interaction, can pick up money drops; wildlife reacts by diet).

SOCIALIZATION:
- Fireworks — §24,000 (cheap relation tool, counts as "friendly tools").
- Crop Circles — §80,000, Traveler 1 or Zoologist 1. 9 random patterns; attracts/scares locals; can inflict −20 "Scaring our citizens."
- Happy Ray (Mini §200k / Medium §500k / Super §1.5M) — Diplomat 2/3/4 or Economist 2/3/4, sequential. Rainbow beam + music raises "Using friendly tools" up to +50 (+30 vs Grox); tiers raise gain speed; heaviest energy drain in game.
- Mind Erase — §300,000, Brain Surgeon 1 + Cleaner 1: calms panicked citizens (unlimited range).
- Global Mind Erase — §50,000, Brain Surgeon 3 + Cleaner 3: subdues the whole planet's inhabitants (no retaliation while abducting/stealing).
- Embassy — §500,000, Diplomat 5 + Traveler 4 (charged): building granting up to +50 relation over time (+10 on Grox); stacks with trade route (+30) to hold alliances.
- Monolith — §500,000, Traveler 2 or Zoologist 2 (charged): uplift nearest species → sentience; progresses Tribal → Civ → Space over real time with progress notifications; +50 permanent relation with resulting empire; resulting empire's city count = 1 (T1), 2 (T2), up to 10 (T3); feeds Brain Surgeon badge; core of the "farm purple-spice homeworlds" strategy.
- Species Eradicator — §250,000, Cleaner 3 + Missionista 4 (charged): deletes one wild species planet-wide, opening its food-web slot (only way to re-terraform your homeworld's fauna).
- Supersizer — §400,000, Zoologist 4 + Eco Hero 4 (charged): turns a creature into an epic (reduced-HP epic); siege weapon by proxy (epic wrecks nearby city without blame).
- Creature Tweaker — §500,000, Traveler 2 + Cleaner 3 (charged): opens Creature Creator on a wild creature (parts pool = your species + scanned/abducted parts); saving puts 5 copies in cargo.
- Create Creature — §1,500,000 (some sources §500,000), Traveler 4 + Cleaner 5 (charged): same editor from scratch; 5 copies to cargo.
- Wildlife Sanctuary — §600,000, Eco Hero 3 + Zoologist 3 (charged): converts an uncolonized T1+ planet into a zoo world holding 30 species of any diet (machine has 10,000 HP; destroying it extincts species beyond the T-score's capacity). 15 built = Zoo Keeper achievement.

COLONIZATION:
- Colony Incredi-Pak — §150,000 (Shaman §75k cheapest), available from start (tutorial). Placement cursor shows 2 circles (terrain-flatten radius + min distance from geysers); land only, spice planets only; max 3 colonies/planet (10 on homeworlds).
- Uber Turret — §750,000, Warmonger 3 + Colonist 4: planetary superweapon turret (~50,000 HP, ~15,000 dmg, 30 s build cooldown); own colonies only.
- Spice Storage — §500,000, Trader 2 + Colonist 3: doubles the planet's spice cap (5→10 per city).
- Bio Protector — §300,000, Zoologist 2 + Eco Hero 3: ecodisaster timer 4 min → 12 min on that planet.
- Bio Stabilizer — §300,000, Zoologist 3 + Eco Hero 4: lowers the chance this planet is targeted by ecodisaster.
- Happiness Booster — §300,000, Golden Touch 3 + Merchant 3: raises colony happiness (inflatable-tube-man prop).
- Loyalty Booster — §300,000, Body Guard 3 + Warmonger 2: prevents strikes/uprisings (10,000 HP device).

PLANET ATMOSPHERIC (terraforming) — Permanent/energy-based:
- Heat Ray §450,000 (temp +) — Empire 3 or Terra-Wrangler 3. Refrigeration Ray §450,000 (temp −). Cloud Accumulator §450,000 (atmo +). Cloud Vacuum §450,000 (atmo −).
- Diagonals §600,000 each (higher Empire/Terra-Wrangler tiers): Hot Cloud Seeder (temp+ atmo+), Hot Cloud Vacuum (temp+ atmo−), Cold Cloud Vacuum (temp− atmo−), Air Conditioning (temp− atmo+).

PLANET ATMOSPHERIC — Charged one-shot projectiles (step impulse to the climate dot):
- §150,000 each, Missionista 1 or Empire 1: Atmosphere Generator (atmo+), Drought Generator (atmo−), Ice Storm (temp−), Meteor Shower (temp+); Meteor Storm §150,000 (Zealot-sold temp+ variant).
- §225,000 each: Volcano (temp+ atmo+; also flattens/destroys whatever city it lands on), Asteroid Call Button (temp+ atmo−; impact damage exceeding a Mega Bomb), Atmosphere Freezer (temp− atmo−), Ice Comet (temp− atmo+).
- Staff of Life — unpurchasable; 42 charges from Steve at the Galactic Core; instantly sets planet to T3 with full random ecosystem; 2 min cooldown; doesn't count toward Terra-Wrangler/Zoologist.

PLANET SCULPTING (cosmetic; found on planets via radar, some purchasable from Ecologist/Scientist/Shaman):
- Raise/Lower/Level Terrain: Small §75,000, Medium §100,000, Large §200,000 (9 tools). Terra Hills §150,000, Terra Craters §150,000, Terra Plateaus §300,000, Terra Mesas §300,000, Terra River §300,000, Terra Canyon §300,000, Terra Mountain §600,000, Terra Lava Flow §600,000, Terra Seas §900,000. Feed the Planet Artiste badge.

PLANET COLORING (cosmetic; found on planets only):
- 8 colors × 3 layers (Land / Water / Atmosphere) = 24 tools + Planet Color Reset. (Mission names e.g. "Purple Terra-Coloring," "Deep Blue Sea," "Skies of Red.")

### 6.17 Archetype Superpowers (one per player archetype; free; unremovable)
- Bard — Soothing Song: sets relation with the planet's empire to 0 for 2 min (Grox immune; firing cancels); 10 min cooldown.
- Diplomat — Static Cling: freezes all enemy ships + turrets on the planet ~3 min; does NOT break Code; 23 min cooldown.
- Ecologist — Safari Vacuum: instantly abducts 2 of EVERY species on the planet + scans them; 22 min cooldown.
- Knight — Summon Mini-U: spawns a mini copy of your ship (20% of your max HP) as an ally for 2 min; 2 min cooldown.
- Scientist — Gravitation Wave: wipes every city/tribe/building on the planet (double-helix projectile + white shockwaves); breaks Code (~−30 to −60 nearby); unusable on homeworld systems.
- Shaman — Return Ticket: teleport to home system; 1 min cooldown (shortest).
- Trader — Cash Infusion: instantly fills the economic-takeover bar of the current system (buy immediately); 25 min cooldown.
- Warrior — Raider Rally: opens a pirate portal (250 HP raider + 50 HP escorts; pirate count scales with city count on the planet); 20 min cooldown.
- Zealot — Fanatical Frenzy: converts every city in the system to your empire intact (yellow comet, music-note waves, giant laughing holograms); breaks Code (−100 within 10.5 pc, Grox +50); 30 min cooldown.
- Wanderer — none (Species Shuffler was cut).

### 6.18 NPC Units
- Empire ships: patrol ships (medium, defend planets), fighters (spawn ×5 from cruisers), cruisers (big/slow, planetary assault, lob Pulses, visible traveling in galactic view); all reuse that empire's ship model at different scales; stats scale with empire star-tier 1–5.
- Pirates: unaffiliated; raid mothership 250 HP + five 50 HP gunships; spice thieves steal 1 crate then flee.
- Grox units: Grumbler 390 HP, Oceanic 443, Groxoplane 210, ship 2000–3600 HP / ~150 dmg (see 6.12).
- Colony defense: standard city turrets (Space-stage turrets fire red lasers) + Uber Turret.

### 6.19 Difficulty Summary
- Easy: 1500 base HP, fewer wartime attacks, +20% spice sale prices.
- Normal: 1000 HP.
- Hard: 300 HP, more pirates, more attacks, pricier peace treaties, more ecodisasters, "all-out war" AI.

### 6.20 Death / Failure
- Ship destruction = respawn at nearest own colony (no permadeath); homeworld can never be fully lost (if all 10 cities are destroyed a fresh city-hall colony auto-founds). There is no game-over; the galaxy sandbox continues indefinitely after the Core.

### 6.21 Camera, Visuals, HUD, Audio (Space)
CAMERA & ART:
- Seamless zoom is THE signature shot: planet surface (third-person behind/above the UFO, terrain streams in) → orbital view (whole spherical planet, atmosphere rim-lit) → solar-system view (star + orbit rings; orbit trails tinted green/red/blue = temperate/hot/cold, doubling as spice-probability UI) → interstellar view (flattened spiral-galaxy map with billboard stars, colored empire bubbles, nebulae).
- Bright, saturated, slightly cartoony Maxis look; procedural planets with 8-color palettes for land/sea/air; T0 worlds get hostile skyboxes + hazard vfx (lava fountains, lightning), T3 worlds lush with procedurally scattered flora.
- Signature effects: green abduction-beam cone; rainbow Happy Ray with note particles; terraforming rays (red heat shimmer, blue frost, cloud plumes); Planet Buster (planet swells, crust shatters off molten core); Fanatical Frenzy (comet + spiraling music-note waves + giant laughing creature holograms over converted cities); Gravitation Wave (slow double-helix bolt, atmosphere flash, intersecting white rings); monolith placement cutscene (black slab, awe-struck creatures); wormhole/portal tunnel cutscene; Galactic Core finale tunnel (blue/cyan/purple energy rings — with llama silhouettes near the end as an easter egg) then Steve's tiny chrome dome-UFO bobbing sinusoidally with motion blur. Black holes get gravitational-lensing shader on high settings. T0 colonies sit under glowing hemispherical shield domes.

HUD LAYOUT:
- Bottom-left: ship portrait + green HEALTH bar + blue ENERGY bar, flanked by the TOOLBAR — tabbed tool groups (Socialization / Weapons / Main Tools / Colonization / Atmospheric / Sculpting / Coloring / Cargo & Ship Abilities). Permanent tools as icon buttons; charged tools show a small ammo count in the icon's top-right corner; newly bought tools append chronologically.
- Cargo panel (from toolbar): grid of held creatures/plants/spice crates/rares; click item then click-hold on ground to deploy.
- Top/right: mission log with objective checklist + reward; incoming-transmission alerts ("Save planet X from ecodisaster!").
- Communication screen: full-width video-call panel when hailing an empire — animated alien portrait, relationship face + itemized relation-modifier tooltip, menu tree (Missions / Trade / Diplomacy / Ask for ships / Propose alliance / Buy system...). First-contact gives 3 canned greeting choices (+10 / +10 temp / −10).
- Planet panel: terrascore bullseye chart (temperature × atmosphere axes, 3 rings, drifting dot with up-to-3 velocity arrows) + food-web/ecosystem grid (plant slots small/med/large, herbivore row, carnivore row; filled portraits vs empty silhouettes; yellow ring state for unstabilized).
- Colony editor: identical shell to Civ-stage city planner (building ring around city hall, link lines, happiness/production meters, turret slots).
- Galaxy map: range circle around ship, filter toggles (travel trail, visited systems, allies/enemies, spice colors), SETI radio-ripple decals on inhabited stars, mission target arrows, Backspace home-arrow.
- Progress strip: badge/promotion bar (Cadet→Omnipotent), badge pop-ups with star levels 1–5; "My Collections" screens for tools/badges/rares/galactic objects.

AUDIO:
- Brian Eno-flavored generative ambient score in space; intensity layers shift with combat/war. Every empire's anthem is procedurally generated — EXCEPT the Grox, who have a unique composed anthem heard when hovering their cities.
- Alien speech is procedural gibberish filtered by archetype + mood (neutral/happy/angry/urgent voice sets); the Grox voice is uniquely machine-glitched. Steve is the ONLY English speaker (squeaky voice; preceded by a booming deep-voiced narrator in the core tunnel; cheesy game-show muzak under his scene).
- SETI = static-garbled radio chatter. Radar = rising ping tempo near targets. Tool sfx: Happy Ray plays a jaunty classical pizzicato piece (Delibes' "Sylvia" pizzicato) as diegetic music; Mind Erase plays sped-up fanfare muzak; abduction hum; terraforming rumble; klaxon-ish transmission stingers for alerts; triumphant fanfare for badges/promotions. Ship destruction: muffled boom + respawn whoosh.
- 42 Staff-of-Life charges, "third rock from Sol," and llamas are deliberate tone-setters: the stage plays grand but winks constantly.

---

## 7. CROSS-STAGE CONSEQUENCE SYSTEM

How diet/behavior in each stage grants a trait card and abilities in every subsequent stage. Each completed stage awards exactly ONE trait card, color-coded red (aggressive/predator), blue (adaptable/industrious), or green (social/friendly). Cards are shown on the History timeline and each card grants one consequence ability per subsequent stage, plus the four cards together determine the Space archetype.

### 7.1 How each card is earned
- CELL: diet card by ratio of plant vs. meat EATEN (not kills) — Herbivore (green) / Omnivore (blue) / Carnivore (red). Tracked live on the vertical diet meter.
- CREATURE: behavior card by share of DNA earned from socializing vs. hunting — Social (green) / Adaptable (blue) / Predator (red). Tracked on the history timeline.
- TRIBAL: card by balance of allying vs. destroying the 5 rival tribes — all/mostly allied = Friendly (green); mixed = Industrious (blue); all/mostly destroyed = Aggressive (red). This also decides the Civilization starting city type: Friendly→Religious, Industrious→Economic, Aggressive→Military.
- CIVILIZATION: card by dominant city-capture method — Religious (green) / Economic (blue) / Military (red). The Civ timeline re-centers on the strategy you entered with.

### 7.2 Cell diet card → abilities in later stages
| Card | Creature | Tribal | Civilization | Space |
|---|---|---|---|---|
| HERBIVORE (green) | Siren Song — enthralls all nearby creatures ~1 min (blue lights); permits socializing even with Hostile species; no relationship gain by itself; no effect on Epics | Refreshing Storm — storm regrows and drops all fruit from nearby trees | Healing Aura — repairs all your vehicles & buildings | Social Suave — immediate 20% negotiation discount on all social tools (own empire only) |
| OMNIVORE (blue) | Summon Flock — summons several random small winged creatures (10–15 HP) that fight/socialize alongside you | Flying Fish — Chieftain plays a conch; Sea Monster leaps and scatters fish onto the shore (needs large water body) | Static Bomb — temporarily immobilize vehicles/turrets/buildings | Gentle Generalist — 20% discount on all standard equipment (own empire only) |
| CARNIVORE (red) | Raging Roar — all nearby non-pack, non-Epic, non-Rogue creatures flee in fear (red lights); lets you eat eggs unnoticed | Traps — lure trap that gasses and INSTANTLY kills gathered animals (works on epics; killing a baby = permanent species hostility) | Invulnerability — vehicles impervious for a limited time | Power Monger — in-game text misleading; actually +50% energy-bar capacity |

Additional cell-part carryover: mouths carried into Creature Stage grant Bite Lv1 + Sing Lv1 and set diet; Spike → Charge Lv1; Poison → Spit Lv1; Electric → Charm Lv1 (the only cell weapon repurposed for socialization); Flagella → Sneak Lv1; Cilia → Jump Lv1; Jet → Sprint Lv1; eyes → Sight. Keeping a second mouth type (e.g., proboscis) into Creature Stage lets an "official carnivore/herbivore" still eat the other food type — the extra mouth can be hidden or restyled as horns.

### 7.3 Creature behavior card → abilities in later stages
| Card | Tribal | Civilization | Space |
|---|---|---|---|
| SOCIAL (green) | Fireworks — target tribe becomes Friendly (Easy: any face→blue; Medium/Hard: red/orange→yellow, yellow→blue; decays; no effect on already-blue) | Diplo Dervish | Pleasing Performance — happier colonies, fewer revolts |
| ADAPTABLE (blue) | Beastmaster — charms nearby wild animals (not epics) to follow the Chieftain and fight/socialize for him until he dies | Bribe Bomb | Speed Demon — interstellar flights at 2/3 time |
| PREDATOR (red) | Fire Bombs — Chieftain throws incendiary bombs, 15 AoE damage + knock-out stun to creatures/buildings | Mighty Bomb | Prime Specimen — 1.5× ship HP |

### 7.4 Tribal card → Civ start + abilities in later stages
| Card | Civ starting city | Civilization power (requires 4 cities, ~§16,000/use) | Space |
|---|---|---|---|
| FRIENDLY (green) | Religious | Black Cloud — rains diseased animals on a target city; shuts down all its Entertainment buildings AND Turrets | Gracious Greeting — +10 relation at first contact |
| INDUSTRIOUS (blue) | Economic | Ad Blitz — advertising blimp instantly FILLS the economic buyout bar of a target city; no relations penalty | Colony Craze — 20% discount on colonization tools |
| AGGRESSIVE (red) | Military | Gadget Bomb — one-shot mini-nuke; kills epics, wipes buildings/vehicles, can flip a city/geyser instantly; −90 "Used Nuclear Weapons" with ALL nations; irremovable radioactive junk 6–8 in-game hours (persists into Space) | Arms Dealer — 20% discount on weapons |

### 7.5 Civilization card → Space ability
| Card | Space |
|---|---|
| RELIGIOUS (green) | Green Keeper — fewer ecodisasters |
| ECONOMIC (blue) | Spice Savant — +50% spice output |
| MILITARY (red) | Pirate B Gone — fewer pirate raids |

All Space consequence traits are imported passives; the discount traits apply at own-empire stores only. Full Space passive list: Social Suave, Gentle Generalist, Power Monger (+50% energy), Pleasing Performance, Speed Demon (×2/3 travel time), Prime Specimen (+50% HP), Gracious Greeting (+10), Colony Craze, Arms Dealer, Green Keeper, Spice Savant (+50% spice), Pirate B Gone.

### 7.6 Four cards → Space archetype
Card colors: red = aggressive/predator/military; blue = adaptable/industrious/economic; green = social/friendly/religious.
- 3–4 red = WARRIOR (Force) — superpower Raider Rally; buys Anti-Matter Missile/Bomb and Planet Buster at half price.
- 3–4 blue = TRADER (Prosperity) — Cash Infusion.
- 3–4 green = SHAMAN (Harmony) — Return Ticket; cheapest Colony Incredi-Pak (§75k).
- 2 red + 2 blue = SCIENTIST (Science) — Gravitation Wave (breaks Galactic Code).
- 2 green + 2 red = ZEALOT (Faith) — Fanatical Frenzy (breaks Galactic Code).
- 2 blue + 2 green = DIPLOMAT (Order) — Static Cling (does not break Code).
- 1 red + 1 green + 2 blue = BARD (Chance) — Soothing Song.
- 1 blue + 1 red + 2 green = ECOLOGIST (Life) — Safari Vacuum.
- 1 green + 1 blue + 2 red = KNIGHT (Force) — Summon Mini-U.
- No cards (game started at Space Stage) = WANDERER (Order) — no superpower.
NPC empires get random archetypes EXCEPT Knight and Wanderer (player-only). Archetype also sets NPC dialogue flavor, tool store inventory/discounts (matching-philosophy empires sell at ~50–65% list), and relation biases ("We think alike" +10). The archetype can later be changed via an allied tier-4/5 empire's "Teach me your ways" mission (lose old superpower; can't become Knight/Wanderer; feeds Split Personality badge).

### 7.7 Other cross-stage carryovers (non-card)
- Cell → Creature: unlocked cell parts populate the Early Creature Creator; leftover DNA (max 125 total) carries over; diet is freely switchable only at this transition.
- Creature → Tribal: body is locked forever at Tribal entry; creature-stage combat stats (bite/strike/charge/spit) are the unarmed attacks of tribe members; Sneak raises food-theft success; posse members of other species become pets (3 different species = "Village Folks" achievement).
- Tribal → Civ: tribal trait sets starting city specialty (see 7.4).
- Civ → Space: player always starts Space with §100,000 regardless of Civ treasury; homeworld city layouts/turrets persist; Gadget Bomb radioactive junk persists into Space.
- Skipped stages: starting a new game at a later stage leaves earlier trait-card slots empty (affects archetype math; starting directly at Space = Wanderer, and the homeworld has 9 cities instead of 10).

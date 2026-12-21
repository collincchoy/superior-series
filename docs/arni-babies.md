# Arni vs. Rex: baby dinos (Egg Rescue update)

The design for the 84 rescuable babies: how hatching works, what makes it exciting, who every baby is, and how the art is built.
It belongs to the "Eggs → babies → buddies" part of `arni-2-plan.md`. In the game so far (preview only): the hatch moment, the "Hatch them all!" group photo and babies wandering around the nest (`nest.ts`, `HatchScene.ts`, `systems/BabyNest.ts`), with the save's `hatched` map. Also the Buddy Book, picking a buddy and the six species perks (`buddy.ts`, `BookScene.ts`, `systems/Buddy.ts`). Two calls made while building them: the pterodactyl's catch also saves Arni from lava (the same swoop-and-rescue as a pit), and the raptor's coin magnet is a straight-line pull with no line-of-sight check, so it can pull coins out from behind a wall. Revisit the magnet if a new world adds sealed secret rooms. The raptor and bolt-baby set rewards stand in the World Hub (`decorations.ts`). Milestone 5.5 (the egg rescue rework) added accolade eggs (`accolades.ts`), the hybrid draw (`pinned.ts`), hatching on the end screen (`endHatch.ts`, `VictoryScene.ts`), perks by rarity (`buddy.ts`), trophy medals on the level map, end screen and level start (`trophyRow.ts`, `systems/TrophyMedal.ts`), and the nest keeper with the new intro and walkthrough (`nestKeeper.ts`, `tour.ts`, `systems/TourGuide.ts`). Milestone 7 added the ending (`ending.ts`, `scenes/EndingScene.ts`): the Golden Egg hatches, Rocco joins as the buddy (his record is the save's `roccoHome`, set at the hatch so closing the app never loses him; `hardUnlocked` is set only when the credits finish, and until then the ending replays as an unskippable first viewing; he has his own page in the Buddy Book), and his roar beam works on SPECIAL (`roccoBeam.ts`, `scenes/systems/RoccoBeam.ts`). The beam leaves his mouth straight ahead, so it misses minions flying above his head: jump, or whip them. Not yet: the "Set complete!" moment and its coin prize, the other sets' toys, the NEW badge in the book, goat-mode Rocco, and egg shells in levels.

| File | What it is |
| --- | --- |
| `src/lib/arni/babies.ts` | The roster as typed data (84 babies + Rocco) |
| `src/lib/arni/pinned.ts` | The hybrid draw: `PINNED_RARE` (each level's enemies egg), `pinnedBaby()`, and the random common for goal and clutch eggs |
| `src/test/arni/babies.test.ts` | Counts, unique names, art exists, SVGs are old-Safari safe |
| `src/test/arni/pinned.test.ts` | Every rare and super-rare pinned once, enough commons per area, the fallbacks |
| `scripts/arni/baby-art.ts` | Species bases + swappable parts → SVG |
| `scripts/arni/baby-build.ts` | Pure generation: every sprite and egg as text, plus the roster data for this doc and the Baby Lab |
| `scripts/arni/build-babies.ts` | Writes all of that to disk, and deletes any baby SVG the generator no longer makes |
| `src/test/arni/babies-generated.test.ts` | Fails if a committed SVG, the Lab's data or this doc's roster tables differ from what the generator makes now |
| `public/arni/assets/babies/` | 85 babies, 6 species bases, 6 silhouettes, 19 egg shells (+ top/bottom halves), 2 crack overlays, and Rocco's roar beam frames (`rocco-lights-1..3`, `rocco-roar`, the `rocco-beam` strip) |
| `public/arni/baby-lab.html` | **Baby Lab**: browse, play the hatch and quirks, and review every baby. Unlisted page on the site at `/superior-series/arni/baby-lab.html` (locally `http://localhost:4321/superior-series/arni/baby-lab.html` with `pnpm dev`); also opens straight from disk |

Regenerate everything after changing the roster or the parts: `node scripts/arni/build-babies.ts` (Node 22.18+ runs the TypeScript directly). The SVGs are committed so the game loads plain image files, with no drawing code and no extra build step. If you forget to regenerate, `pnpm test` (and CI) fails and tells you to.

## Already decided (from the plan)

- 7 species, one per area, and each species is a buddy with its own perk, which gets stronger with the baby's rarity (the table in `arni-2-plan.md`, "Buddies and perks"): Jungle **raptor** (coin magnet), Factory **bolt-baby** (egg radar), Peaks **woolly** (blocks 1 hit), Lagoon **plesiosaur** (power-ups last longer), Sky **pterodactyl** (catches one fall), Goat Keep **goat kid** (sure-footed), Starry Encore **parasaur** (gets you back up when a hit takes your last heart).
- 84 eggs: 15 in the Volcanic Jungle (levels 1–5) and 15 in the Banana Factory (levels 6–10), which together are the 30 v1 eggs, then 15 each in Frozen Peaks, Lagoon and Sky, and 9 in Goat Keep.
- Eggs never gate progress. Any hatched baby can be a buddy (decided 2026-12-06; it used to take 3 of a species).

## The collection design

> **Reworked and built 2026-12-08** (Milestone 5.5; the details are in `arni-2-plan.md`, "Eggs → babies → buddies"). Each level awards up to 3 eggs, one per accolade: goal, the clutch (all 3 eggs in one run) and every minion beaten. **Goal and clutch eggs draw a random common**; **each level's enemies egg is pinned** to one rare, and the boss level's to the world's super-rare. Eggs hatch on the end screen (anything skipped waits with the nest keeper). Buddy perks get stronger with rarity. Where the text below says otherwise, the plan wins.

### The draw: random commons, pinned rares (Milestone 5.5)

**Goal and clutch eggs hatch a random common** from that area's commons not hatched yet. **A level's enemies egg is pinned** (`PINNED_RARE` in `pinned.ts`): levels 1–4 of a world hold its 4 rares in roster order, and the boss level holds its super-rare. In Goat Keep, K1 and K2 hold the 2 rares and K3 the super-rare; the throne awards no eggs.

- Every common egg is still a surprise, and the rare ones become something to go after: the enemies egg of every world's boss level is always its super-rare.
- **Finishing an area's eggs always finishes its set.** No duplicates and nothing gets stuck. If a pinned baby already hatched (a random draw in an older preview save), the enemies egg draws from that area's remaining babies of any rarity. If an area runs out of commons, a goal or clutch egg draws from any baby left.
- Kids on different iPads still get the commons in a different order, so they compare: "I got Patch first!"
- Once hatched, a baby is saved for good.

**Save shape** (save v2, preview only):
- `levels[levelId].trophies` holds the accolades earned: `goal`, `eggs` (the clutch) and `foes` (every minion beaten). Each one is an egg.
- `hatched: Record<eggKey, babyId>` where `eggKey` is `"w3-2#goal"`, `"#clutch"` or `"#enemies"`. Accolade eggs without a key here are **waiting at the nest**.
- Older preview saves used `"w3-2#0"`-style keys. They're re-keyed onto that level's earned accolades in the order goal → clutch → enemies, and any old hatch left over still counts, so no baby is lost.
- `buddy: babyId | null`.

### Rarity tiers

| Tier | Per world (Goat Keep) | Total | Feels like |
| --- | --- | --- | --- |
| Common | 10 (6) | 56 | Bright, funny everyday babies, each with its own hat, prop or face |
| Rare | 4 (2) | 22 | A bigger idea: glowing patterns, a pet friend, a pirate, a storm cloud |
| Super-rare | 1 (1) | 6 | Show-stoppers: Prismo, Astro, Lumi, Nessie, Comet, Princess Bleatrice |
| Legendary | 1 overall | 1 | **Rocco**, from the Golden Egg at the ending (not one of the 84) |

### Egg shells

Each area has its own shell (`egg-<area>.svg`, the same 44×52 size and foot anchor as today's `egg.svg`):
Jungle cream with leaves, Factory steel with a hazard band and a lightning bolt, Peaks icy with a snow cap and snowflakes, Lagoon peach with waves, Sky blue with clouds and a sun, Goat Keep oatmeal with curly horns and hoof prints.
**In a level the egg shows the area shell**, so the kids know what kind of baby they're rescuing (and the v1 eggs switch from `egg.svg` to `egg-jungle`/`egg-factory`).

Rare and super-rare versions (`-rare`: a lilac outline, a shimmer band and sparkles; `-super`: a gold outline, a gold zigzag, stars and a soft halo) **only appear during the hatch**, as the rarity tell. Since the baby is drawn when the egg hatches, the egg doesn't "know" its rarity before that.
Every shell also has `-top` and `-bottom` halves with a zigzag edge for the pop, and `egg-crack-1`/`egg-crack-2` overlays work on any shell.

### The hatch moment (about 4 seconds; tap to skip ahead)

Each accolade earned for the first time hatches right on the end screen (Skip leaves the rest waiting at the nest). In the hub, the nest shows a bouncing "3 eggs!" bubble for waiting eggs. Walk up to the nest or the nest keeper (Nana Tess) and press JUMP/↑ to hatch the next one:

1. **Close-up.** The view dims, and the egg sits in a big nest in the middle of the screen.
2. **Wobble, wobble.** Two wobbles, each with a little thump. Tapping the egg makes it wobble right away, so kids can "help".
3. **Rarity tell** (rare and super only). The shell glints and turns into its rare or super version. A rare shell gets a silver glow and a bright 3-note chime. A super shell gets a gold glow, a drumroll and a rising arpeggio, and the background dims a little more. Commons skip this beat, so a glint always means something.
4. **Crack, CRACK.** The small crack, then the big crack round the middle, each with a sharper wobble and a crunch.
5. **Pop!** The top half flies off spinning, a light burst goes off, and confetti in the baby's own colours falls. The baby bounces out with squash and stretch. A super-rare gets twice the confetti and a starburst.
6. **Hello!** A fanfare (longer for rarer babies). Then the baby chirps in its own voice and does its quirk once.
7. **Name card.** Slides in at the top: name, a **NEW!** badge, rarity, species and area, and the one-line personality, plus a counter: "Raptors 7/15". Buttons: **Hi, Pip!** (continue) and, once the species is unlocked, **Make buddy**.
8. If more eggs are waiting: "2 more eggs!" and the next one rolls in.

**Moving in** brings up to 20 waiting eggs (a goal egg for every beaten v1 level, plus a clutch egg where All Eggs was won). The nest keeper's walkthrough hatches the first one in full (Make buddy is required, and quitting before it guides the next egg again), then says "You've got N more eggs!" with a **Hatch them all!** button that plays the rest quickly and ends with a group photo. Outside the walkthrough, a backlog of more than 3 hatches 3 in full before offering Hatch them all!

**Goat Keep gag:** the first goat egg wobbles, cracks… and a goat kid hops out. Arni gets a "?!" bubble. (Goats don't hatch from eggs. These ones do.)

### The Buddy Book (collection page)

Renamed from the Nest Book on 2026-12-10, when it was rebuilt around choosing a buddy (`BookScene.ts`, layout maths in `bookLayout.ts`). An overlay opened from the nest, or from **Buddies** in the World Hub's pause menu:
- **One screen, no nested dialogs.** A tab per area (shown once that world's door has opened, plus Rocco's tab once he is home). Tabs are sized to fit however many there are, with short labels ("Factory", "Goat Keep") and a count each ("11/15").
- **"Your buddy" strip** at the top: portrait, name, power and rarity, so you know what you have before you swap. The total is beside the title: "47/84 babies rescued".
- **Each page leads with its species' power:** an icon, the perk's name, one plain sentence (`perkSummary`), and a chip per rarity with the real numbers from `PERK_TABLE` (`perkLadder`, e.g. "3 tiles · 5 tiles · 7 tiles + amber"). The chips use the rarity colours, so they are the colour legend too.
- **The grid on the left, the chosen baby on the right.** Tap a slot (or ← → ↑ ↓) and the right-hand panel shows it at once: picture, rarity pill, the power at *this* baby's rarity, personality, and **Make buddy** (Enter presses it). Unhatched slots show the species silhouette with a "?" in their rarity's frame, and the panel says which world's trophies can rescue it and what its power would be.
- **Closing:** ✕, Esc, or a tap outside the panel (a press that starts and ends outside, so the tap that opened it never closes it). If the buddy changed, the hub restarts at the nest so the new buddy is there to follow; otherwise the hub just carries on.
- **"?" (Nana Tess):** opens her guide over the book; ✕, Esc or a tap outside closes only the guide.
- Page order is the roster order, which keeps each world's super-rare in the last slot. Taps act on release and every target is at least about 70 game px, so it works on phones and tablets (the canvas scales to fit).

**Rarity colours** (`rarity.ts`, shared by the book, the hatch card and the guide): Common is plain (no highlight), Rare is green (no shine), Super-rare is shiny gold (a shimmer and a twinkle), Legendary (Rocco only) is gold with a rainbow edge.

### Nana Tess explains buddies

She can always be talked to. Her own spot beside the nest says "WHIP to talk" (or "WHIP to hatch!" with eggs waiting: eggs come first); the nest itself opens the Buddy Book (`keeperAction`). Talking to her opens her guide (`buddyGuide` in `nestKeeper.ts`), a page at a time: what a buddy is; every kind of baby has its own power (the open worlds' kinds listed with their powers, the rest kept a mystery); rarer babies do it better (a sample frame per rarity); 3 eggs in every level, one per trophy (reach the goal, all 3 eggs in one run, every baddie); and the Buddy Book. Its last page opens the book once a baby has hatched.

### The hatch card

Always shows the new baby's power at its rarity (not only for the first buddy), the rarity pill in its colour, and a line against your buddy (`compareToBuddy`): "Stronger Coin magnet than Pip!" for a rarer baby of the same kind, or "Kelp, your buddy, has Tough powers instead." for another kind. Otherwise its personality.

### Set complete (per species)

When the last baby of an area hatches, the name card is followed by "**Set complete!**": the whole species lines up for a photo and the page gets a gold border and a stamp. Each set also unlocks one hub decoration (computed from the save, like the other decorations):

| Set | Reward in the hub |
| --- | --- |
| Raptors | A vine swing in the nest that the raptors take turns on |
| Bolt-babies | A little conveyor belt that the bolt-babies ride round and round |
| Woollies | A snow-dino snowman and a snowball pile |
| Plesiosaurs | A splash pool next to the nest |
| Pterodactyls | A cloud mobile and a windsock over the nest |
| Goat kids | A climbing rock with a bell on top |

Plus a small coin prize (say 50, tuned in Milestone 9). Optional: a free species-themed hat for Arni, using the shop hats that are already planned (leaf crown, antenna headband, earmuffs, snorkel, propeller cap, goat horns).

### Buddies are individual babies

- In the nest or the book you pick **one baby** (not just a species) to be your buddy. The perk comes from its species and gets stronger with its rarity; the look, the chirp and the quirk are its own. Picking Patch gives you a pirate plesiosaur who makes power-ups last longer.
- The buddy follows Arni at game size (64×64, below Arni's 96). When Arni stands still for a couple of seconds the buddy plays its quirk, and it chirps in its own voice when its perk fires (a coin pulled in, an egg spotted, a hit blocked, a fall caught).
- Any hatched baby can be the buddy, so the first baby to hatch can be the first buddy (decided 2026-12-06; this used to wait for 3 of a species).
- In goat mode, every baby and buddy becomes a goat kid (`goatified()`), but each one keeps its worn item. The art is built from parts, so a goat-kid version of each baby is just "goat base + the same palette and wear". The generator can make those later.

### Rocco's roar beam (his buddy ability)

Rocco is a buddy too, and his perk is the only one you trigger yourself. The rest are passive.

1. **Press SPECIAL.** With Rocco as the buddy, the SPECIAL button shows a Rocco icon while it's charged. A power-up that uses SPECIAL takes priority: while a timed one is on, or a level-long one (dig, ice breath, jetpack) is held, the beam is blocked. It returns when the timed power-up runs out; a level-long one blocks it for the whole level.
2. **Three tummy lights** come on one at a time (chest, belly, side), each with a rising "ping". Then all three flash together.
3. **He roars:** the jaw opens wide, the brows go down, and he shakes.
4. **The beam:** a wide, bright beam fires straight ahead from his mouth across the screen.

The timings and the light spots are data (`ROCCO_BEAM` in `babies.ts`), so the game and the Baby Lab use the same numbers. The whole sequence is under 3 seconds. Play it in the Baby Lab with **▶ Roar beam** (key B), or open `baby-lab.html#rocco:beam`.

Decided:
- **A cooldown (Milestone 7.6, preview, tuned in Milestone 9).** After a roar he needs about 6 s to recharge (`ROCCO_COOLDOWN_MS`, from the moment the beam ends). The SPECIAL button shows his picture dimmed with the seconds left. Minions the beam beats **count for All baddies**, like any other kill.
- **The beam never hurts Arni.** Rocco follows behind Arni, so the beam often passes right through Arni (`ROCCO_BEAM.hurtsArni` is `false`).

Proposed rules, not decided yet:
- **Enemies can still hurt Arni** while the sequence plays. Otherwise unlimited beams would mean you can never get hurt.
- **The beam defeats every minion in its path** and breaks breakable blocks. On a boss it counts as one hit, the same as a stomp.

### Babies in the hub

Hatched babies wander around the nest, hop and play their quirks. For the old iPads, show at most about 12 at once: the buddy, the newest hatches, and a random rotation of the rest. With the "Hatch them all!" flow and set rewards, the nest gets visibly busier as the kids progress, which is the point.

## The roster

84 babies plus Rocco. The data, and the source for these tables, is `src/lib/arni/babies.ts`. Browse the art and play the hatches in the Baby Lab.

<!-- ROSTER:BEGIN -->
<!-- Generated from src/lib/arni/babies.ts by scripts/arni/build-babies.ts. Edit the roster there. -->

### Volcanic Jungle: Raptors (15)

Buddy perk: Coin magnet: pulls in nearby coins.

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Pip** `pip` | common | Lime green with a sunny belly, orange back spikes and a leaf stuck on its head. | First to hatch and first to say hi. To everyone. Twice. | Waves a tiny arm at anything that moves, coins included. *(wave)* |
| 2 | **Mango** `mango` | common | Orange with golden spots, a feather crest and a pink flower behind its ear. | Sweet, sunny and always smells a little bit like fruit. | Sniffs the air, closes its eyes and sighs happily. *(nod)* |
| 3 | **Zigzag** `zigzag` | common | Teal with a yellow lightning zigzag down its side and spiky yellow crest. | Can't walk in a straight line and won't try. | Follows Arni in a left-right-left zigzag instead of a straight line. *(zigzag)* |
| 4 | **Nibbles** `nibbles` | common | Sandy tan with freckles, one big front tooth and a half-eaten leaf. | Always snacking, never full. | Chomps its leaf, which gets one bite smaller every time. *(chomp)* |
| 5 | **Fern** `fern` | common | Deep green with pale stripes and a fern sprig on its head; eyes always half shut. | Quiet and calm, and loves the shady spots. | Keeps falling asleep mid-hop, then wakes up with a start. *(doze)* |
| 6 | **Bongo** `bongo` | common | Purple with dark patches, an orange mohawk and a leafy headband. | Drums on everything: rocks, logs, Arni's head. | Taps out a beat with its tail, then answers it with its feet. *(drum)* |
| 7 | **Puddle** `puddle` | common | Rain-blue and dappled, holding a leaf umbrella upside down to catch the rain. | Loves puddles. Hates being dry. | Stomps, splashes, then shakes off like a wet puppy. *(shiver)* |
| 8 | **Pebble** `pebble` | common | Mossy grey with speckles, shy eyes and its favourite pebble in hand. | Collects pebbles. Has a favourite. (It's a pebble.) | Shows you its favourite pebble, then hides it behind its back. *(peek)* |
| 9 | **Kiwi** `kiwi` | common | Bright yellow-green with a dark green mohawk and a red sweatband. | Runs everywhere. Even to bed. | Jogs on the spot whenever Arni stands still. *(jog)* |
| 10 | **Coconut** `coconut` | common | Leaf green wearing half a coconut shell as a helmet. | Thinks the coconut helmet makes it brave. It totally does. | Bonks its helmet on things (clonk!), then checks the helmet is OK. *(bonk)* |
| 11 | **Ember** `ember` | rare | Lava red with glowing golden cracks, like a cooling volcano rock. | Born right next to the volcano, and toasty to cuddle. | Hiccups little puffs of smoke (and once, a spark). *(puff)* |
| 12 | **Glowbug** `glowbug` | rare | Dark jungle teal with glowing lime dots and a firefly buzzing over its head. | Best friends with a firefly named Blink. | Blink blinks, Glowbug blinks back. They never get bored of it. *(blink)* |
| 13 | **Rumba** `rumba` | rare | Bubblegum pink with hot pink stripes, a yellow plume and a flower necklace. | Dances when the music plays, and when it doesn't. | Wiggles its hips in time with the level music. *(dance)* |
| 14 | **Vinny** `vinny` | rare | Jungle green with a leafy vine wound round its neck like a scarf, and a cheeky wink. | Swings from vines, lands on its face, takes a bow anyway. | Does a front flip, wobbles, and bows. *(flip)* |
| 15 | **Prismo** `prismo` | super | Sky blue with white star marks, star-shaped pupils and a rainbow feather fan. | A show-off with a heart of gold who shares its shine. | Fans out its rainbow crest like a peacock every time a coin is picked up. *(sparkle)* |

### Banana Factory: Bolt-babies (15)

Buddy perk: Egg radar: points at what you still need in the level: eggs first, then the last banana, then the exit.

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Sprocket** `sprocket` | common | Brushed silver with orange pistons and a little gear on its antenna. | Tinkers with anything it can reach. | Unscrews its own antenna, looks at it, and screws it back on. *(nod)* |
| 2 | **Beep** `beep` | common | Baby blue with a red ball antenna and big green screen eyes. | Only ever says 'beep', but means a lot by it. | Beeps a happy three-note tune whenever Arni finds an egg. *(bounce)* |
| 3 | **Rivet** `rivet` | common | Shiny copper covered in rivets, with a lightning-bolt antenna. | Tough as nails, soft as a sock. | Flexes a tiny arm until a bolt pops off. Pretends that didn't happen. *(pose)* |
| 4 | **Widget** `widget` | common | Safety yellow with black hazard stripes and a little hard hat. | Safety first! And safety second, just to be sure. | Knocks on the ground twice before every step. *(stomp)* |
| 5 | **Dynamo** `dynamo` | common | Battery green with a yellow lightning stripe and a springy antenna. | Fully charged, all the time. | Sneezes sparks: a-a-a-ZAP! *(puff)* |
| 6 | **Clank** `clank` | common | Dented gunmetal grey with a dish antenna and a wrench it never puts down. | Sleepy, clanky and very, very loyal. | Powers down mid-step (eyes go to dots) and reboots with a ding. *(doze)* |
| 7 | **Whirly** `whirly` | common | Lavender with a pink propeller on top. | Wants to fly so badly. Mostly spins. | Spins up its propeller, lifts one pixel off the ground, and plops down. *(float)* |
| 8 | **Nugget** `nugget` | common | Extra small and minty, with a glowing heart light on its chest. | The smallest bolt-baby with the biggest heart. | Its heart light blinks faster when Arni is close. *(bounce)* |
| 9 | **Socket** `socket` | common | Fire-engine red wearing a stripy lost sock as a hat. | Collects lost socks from the factory. Never a matching pair. | Pulls a sock out of nowhere and offers it to you. *(wave)* |
| 10 | **Piston** `piston` | common | Steel blue with dark stripes and steam puffing from the top. | Never walks when it could stomp. | Stomps in rhythm and puffs steam out of its ears. *(stomp)* |
| 11 | **Glitch** `glitch` | rare | Midnight purple with hot pink pixels and one square eye, one round eye. | Its screen-face glitches into silly faces. | Its face flickers through a heart, a star and a question mark, then back. *(glitch)* |
| 12 | **Jukebolt** `jukebolt` | rare | Tangerine with a speaker in its belly, chunky headphones and music notes floating up. | Plays music from the speaker in its belly. | Its belly speaker thumps along to the level music. *(dance)* |
| 13 | **Professor Cog** `professor-cog` | rare | Sage green with round glasses, a red bow tie and a brass gear antenna. | Very small, very smart, very polite. | Pushes up its glasses and goes 'hmm-beep'. *(nod)* |
| 14 | **Shiny** `shiny` | rare | Mirror chrome with sparkles, star eyes and a gold ball antenna. | Polishes itself every five minutes. Squeaky clean. | Huffs on its tummy and polishes it with a tiny arm. *(sparkle)* |
| 15 | **Astro** `astro` | super | Space-suit white with gold stars, a glass bubble helmet and a navy chest panel. | Built for outer space, but likes the hub better. | Fires its rocket boots, hovers, and drifts down like a feather. *(float)* |

### Frozen Peaks: Woollys (15)

Buddy perk: Fluff guard: blocks the first hit in each level.

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Snowball** `snowball` | common | Snow-white wool, a blue-grey face and a blue beanie. | Rolls more than it walks. | Tucks into a ball, rolls a little way, then pops back up. *(roll)* |
| 2 | **Mittens** `mittens` | common | Cream wool, a cocoa-brown face and fluffy red earmuffs. | Always a bit cold, always very cuddly. | Shivers, then fluffs up twice as big. *(shiver)* |
| 3 | **Biscuit** `biscuit` | common | Golden-tan wool with crumb speckles, little horns and a cookie. | Smells like warm cookies. Nobody knows why. | Nibbles its cookie; the crumbs fall into its wool and stay there. *(chomp)* |
| 4 | **Puff** `puff` | common | Cotton-candy pink wool, huge eyes and a pink bow. | So fluffy it bounces off walls. | Sneezes and puffs up into a perfectly round ball. *(puff)* |
| 5 | **Flurry** `flurry` | common | Ice-blue wool with white snowflakes, tongue always out. | Catches snowflakes on its tongue. Counts them. Loses count. | Looks up with its tongue out, waiting for snow. *(nod)* |
| 6 | **Grumble** `grumble` | common | Storm-grey wool, a frowny brow and two little horns. | Grumpy face, softest heart in the mountains. | Huffs and turns away, then sneaks back for a hug. *(puff)* |
| 7 | **Cocoa** `cocoa` | common | Chocolate-brown wool, a creamy face and a steaming mug. | Hot cocoa every day, extra marshmallows. | Sips its cocoa and gets a foam moustache. *(chomp)* |
| 8 | **Yodel** `yodel` | common | Snowy white wool, little horns and a green mountain hat with a red feather. | Sings from every mountaintop. | Throws its head back for a 'yo-de-lay-hee!' *(sing)* |
| 9 | **Snooze** `snooze` | common | Lavender wool and a droopy purple nightcap. | Hibernates. Whenever. Wherever. | Falls asleep standing up and blows a snore bubble. *(doze)* |
| 10 | **Pom-Pom** `pom-pom` | common | Buttercream wool and a stripy red bobble hat. | Bounces like a pom-pom when it's excited, which is always. | Bounces so hard its hat's bobble flops around. *(bounce)* |
| 11 | **Twinkle** `twinkle` | rare | Night-sky navy wool full of yellow stars. | Its wool sparkles like the night sky. | The stars in its fluff twinkle on and off. *(sparkle)* |
| 12 | **Avalanche** `avalanche` | rare | Extra-shaggy white wool, tiny tusks and a very serious face. | Small, but thinks it's an avalanche. | Charges three steps, runs out of puff and sits down. *(charge)* |
| 13 | **Fuzzbert** `fuzzbert` | rare | Tangerine wool, orange snow goggles and a blue racing scarf. | A downhill daredevil who hasn't learned to stop yet. | Slides past Arni on its tummy, can't stop, bumps into him. *(slide)* |
| 14 | **Icebeard** `icebeard` | rare | Frosty white wool, curly horns and a long icicle beard. | Acts like a wise old mountain grandpa. Is three days old. | Strokes its icicle beard and nods slowly at everything. *(nod)* |
| 15 | **Lumi** `lumi` | super | Shimmering white wool rippling with northern lights, star eyes and an ice tiara. | Lights up the whole mountain when it's happy. | Waves of green and purple light wash through its wool. *(sparkle)* |

### Lagoon: Plesiosaurs (15)

Buddy perk: Tough powers: your fire, sword and pound survive hits, and Mega Arni and ice last longer.

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Splash** `splash` | common | Sky blue with a white tummy and a little blue head fin. | Splashes everyone. It means it as a hug. | Slaps the ground with a flipper: splish! *(stomp)* |
| 2 | **Bubbles** `bubbles` | common | Sea-glass aqua with pale spots and a stream of bubbles. | Talks in bubbles. Nobody minds. | Blows a chain of bubbles that pop one by one. *(puff)* |
| 3 | **Shelly** `shelly` | common | Coral pink wearing a scallop shell as a hat. | Collects shells and wears the very best one. | Holds a shell to its ear and listens to the sea. *(nod)* |
| 4 | **Kelp** `kelp` | common | Seaweed green with pale stripes and seaweed draped round its neck. | Slow and mellow. Goes with the flow. | Sways side to side like seaweed in a current. *(sway)* |
| 5 | **Pearl** `pearl` | common | Creamy white with a lilac fin and a pearl necklace; looks at the floor a lot. | Shy and shiny. | Hides its face behind a flipper, then peeks out. *(peek)* |
| 6 | **Squirt** `squirt` | common | Extra small and teal, with a little water fountain on top. | Squirts water when it's surprised. Is surprised a lot. | A tiny fountain spurts out of its head. *(puff)* |
| 7 | **Noodle** `noodle` | common | Sunshine yellow with freckles and an extra-long neck. | Neck too long, curiosity longer. | Stretches its neck way up to peek at things. *(peek)* |
| 8 | **Dipper** `dipper` | common | Deep blue with a yellow snorkel mask. | Always ready for a deep dive. | Puffs out its cheeks and holds its breath for no reason. *(puff)* |
| 9 | **Sandy** `sandy` | common | Sandy beige and dappled, with a red sand bucket. | Builds sandcastles, knocks them down, laughs every time. | Digs a little hole with its flipper and peers into it. *(dig)* |
| 10 | **Ripple** `ripple` | common | Lilac with pale wavy lines and a purple fin. | Its giggles come out in little ripples. | Hums, and rings of ripples spread out around it. *(sing)* |
| 11 | **Patch** `patch` | rare | Lagoon teal in a pirate hat (with a heart, not a skull) and an eyepatch. | A tiny pirate who only ever steals hugs. | Squeaks 'Arrr!' and points a flipper at the horizon. *(point)* |
| 12 | **Glowfin** `glowfin` | rare | Deep-sea navy with glowing cyan dots and a glowing lure on its head. | Lights the way in the dark, deep water. | The lure on its head blinks on and off. *(blink)* |
| 13 | **Coral** `coral` | rare | Peachy orange with pink coral growing on its back and a tiny fish living in it. | Has a tiny fish roommate living in the coral on its back. | The fish peeks out, sees Arni, and ducks back in. *(peek)* |
| 14 | **Tubular** `tubular` | rare | Turquoise with an orange fin, shades and a surfboard. | Surf's up. Always. Even on land. | Rides an invisible wave, flippers out, wobbling. *(sway)* |
| 15 | **Nessie** `nessie` | super | Misty loch green with pale star marks, a long neck, a tartan scarf and a cloud of mist. | Mysterious, misty, and the most famous baby in the Lagoon. | Vanishes in a puff of mist and pops up somewhere else. *(vanish)* |

### Sky: Pterodactyls (15)

Buddy perk: Catch: once per level, saves you from falling out of the world.

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Swoop** `swoop` | common | Sky blue with an orange beak and wings always up, ready for a hug. | Swoops in for hugs from very far away. | Does a loop-the-loop and lands a little dizzy. *(spin)* |
| 2 | **Breezy** `breezy` | common | Mint green with a round crest and a pink scarf that's always flying. | Light as a breeze and twice as chatty. | Its scarf flutters even when there's no wind. *(sway)* |
| 3 | **Gusty** `gusty` | common | Silver grey with flying goggles and a determined face. | Wants to be a stunt flyer when it grows up. | Salutes with a wing, then wobbles. *(wave)* |
| 4 | **Nimbus** `nimbus` | common | Cloud white with a little cloud resting on its head. | Naps on clouds. Sometimes gets mistaken for one. | Dozes off and floats up a little while it sleeps. *(float)* |
| 5 | **Bella** `bella` | common | Extra small and lemon yellow, with a bright orange beak. | Small, loud and very proud. | Peeps at everything: coins, clouds, its own feet. *(hop)* |
| 6 | **Kite** `kite` | common | Kite red with yellow diamonds and a ribbon bow on its tail. | Lives for windy days. | The ribbon on its tail dances in the wind. *(sway)* |
| 7 | **Doodle** `doodle` | common | Purple with white scribbles all over and a pencil under its wing. | Draws pictures in the sky with its contrail. | Draws a little heart in the air with its wingtip. *(sparkle)* |
| 8 | **Sunny** `sunny` | common | Sunset orange with a red beak and cool shades. | Always finds the sunny side. | Spreads its wings and sunbathes, even indoors. *(pose)* |
| 9 | **Hiccup** `hiccup` | common | Candy pink with freckles and a double crest. | Has the hiccups. Has always had the hiccups. | Every hiccup bounces it a little into the air: hic! *(hop)* |
| 10 | **Twirl** `twirl` | common | Turquoise in a rainbow propeller cap. | Spins when it's happy, gets dizzy, stays happy. | Spins until little stars circle its head. *(spin)* |
| 11 | **Captain Cumulus** `captain-cumulus` | rare | Navy blue in a white captain's cap with a gold badge. | Captain of a crew of one, and very proud of the crew. | Points forward heroically and shouts 'Onward!' (it comes out as a squeak). *(point)* |
| 12 | **Stormy** `stormy` | rare | Thundercloud grey with a yellow lightning stripe and its own little rain cloud. | A moody little storm with thunder burps. | Its own tiny rain cloud follows it and drizzles on its head. *(shiver)* |
| 13 | **Dusky** `dusky` | rare | Twilight purple with a pink tummy, tiny stars and a crescent-moon clip. | Comes alive at sunset, yawns at sunrise. | Yawns all day, then sparkles when the hub turns to night. *(doze)* |
| 14 | **Plume** `plume` | rare | Flamingo pink with a feathery purple plume and a fluffy feather boa. | The fanciest flyer in the whole sky. | Fluffs its feather boa and strikes a pose. *(pose)* |
| 15 | **Comet** `comet` | super | Midnight blue covered in stars, with a shooting-star crest and star eyes. | Says it fell from the stars. Might be true. | Leaves a trail of sparkles everywhere it flies. *(sparkle)* |

### Goat Keep: Goat kids (9)

Buddy perk: Sure-footed: a hit doesn't knock you back, and headwinds and screams push you half as hard (rarer goats feel them even less).

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Bleat** `bleat` | common | Snowy white with pink cheeks and two tiny horn nubs; mouth wide open. | Bleats at everything, especially nothing. | Shouts a tiny 'MEH!' and looks very proud of it. *(sing)* |
| 2 | **Clover** `clover` | common | Oatmeal with brown patches and a four-leaf clover in its mouth. | Eats flowers, clovers and, once, a sock. | Chews and chews and chews and chews. *(chomp)* |
| 3 | **Hopscotch** `hopscotch` | common | Chestnut brown with a light dapple and huge excited eyes. | Can't stop boinging. | Boings straight up in the air on stiff little legs. *(bounce)* |
| 4 | **Jingle** `jingle` | common | Silver grey with curly horns and a gold bell on a red collar. | Its bell rings when it giggles, so you always know. | Shakes its head to jingle its bell, then giggles. *(shiver)* |
| 5 | **Butterscotch** `butterscotch` | common | Golden caramel with freckles, sleepy eyes and a daisy crown. | Sweet and dozy. Naps standing up. | Nods off, tips over stiff as a board, wakes up and carries on. *(topple)* |
| 6 | **Pickles** `pickles` | common | White with black patches, a little beard and a green bandana. | Climbs everything, including you. | Hops onto the nearest thing and stands on top, very pleased. *(hop)* |
| 7 | **Bonk** `bonk` | rare | Cocoa brown with curly horns and a plaster on its forehead. | Headbutts with love. Lots of love. | Lowers its head, does a tiny run-up, bonk! Sees stars, very happy. *(bonk)* |
| 8 | **Squeaker** `squeaker` | rare | Extra small and lilac, with huge eyes and a huge open mouth. | Tries to scream like the big goats. Squeaks. | Takes a huuuuge breath and lets out the tiniest squeak. *(puff)* |
| 9 | **Princess Bleatrice** `princess-bleatrice` | super | Cream white with golden curly horns, star eyes, a little crown and a royal purple cape. | The Goat King's littlest kid: royal, regal and ridiculous. | Demands that you bow, then bows back even lower. *(nod)* |

### Starry Encore: Parasaurs (6)

Buddy perk: Encore: when a hit takes your last heart, a trumpet toot gets you back up right where you are.

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Daub** `daub` | common | Sunflower yellow with thick brushy dabs of orange all over, like it rolled through wet paint. | Leaves little yellow footprints. Says they're art. | Dabs a spot of paint on the nearest thing and steps back to admire it. *(point)* |
| 2 | **Swirl** `swirl` | common | Deep blue with pale blue curls painted on its tummy and a crest that curls right round. | Gets dizzy on purpose. Thinks it's the best feeling. | Spins in a slow circle, then wobbles. *(spin)* |
| 3 | **Ochre** `ochre` | common | Warm earthy gold with a crest of green petals and a crown of flowers. | Turns to face the sun wherever it is. Even indoors. | Tilts its head up, closes its eyes and soaks in the warmth. *(sway)* |
| 4 | **Sunpetal** `sunpetal` | common | Bright petal orange with yellow spots, two little trumpets for a crest and a painter's scarf. | Wants to paint your portrait. Only owns yellow. | Holds up a claw like a brush and squints at you. *(pose)* |
| 5 | **Impasto** `impasto` | rare | Painted in thick strokes of blue and gold, with a crest like a paintbrush and a crescent-moon clip. | Very serious about colour. Hums while it works. | Paints a tiny swirl in the air, which floats off like a star. *(sparkle)* |
| 6 | **Starling** `starling` | super | The night sky itself: deep navy with glowing haloed stars, a golden crescent-moon crest and star eyes. | Stepped out of a painting one night and decided to stay. | Its stars twinkle in time to any music it hears. *(float)* |

### The Golden Egg (finale, not one of the 84)

| | Name | Rarity | Look | Personality | Quirk (idle) |
| --- | --- | --- | --- | --- | --- |
| 1 | **Rocco** `rocco` | legendary | A soft, tie-dye blue plush T. rex with a big round head, felt teeth, shiny teal spikes and a few gold stars. | The egg Rex guarded most closely. Squishy, brave, and glad to finally meet everyone. | Hums a lullaby, and every baby in the nest hums along. *(sing)* |

<!-- ROSTER:END -->

## How the art is built

Hand-drawing 85 sprites one by one would take ages and they'd drift apart in style. Instead, each baby is **a species base plus parts**, composed by `scripts/arni/baby-art.ts`:

| Layer | Options |
| --- | --- |
| **Species base** | raptor, bolt-baby, woolly, plesiosaur, pterodactyl, goat kid, parasaur (+ Rocco, a chubby plush T. rex with a big round head, felt teeth and shiny spikes) |
| **Palette** | body, belly (the face/legs for woollies, the muzzle for goats), accent (crest, beak, horns, antenna), glow (bolt-baby screen eyes). Outlines are computed as a dark shade of the body colour, like the existing sprites. |
| **Species feature** | raptor crest (spiky, feather, mohawk, rainbow) · bolt antenna (ball, bolt, spring, propeller, gear, dish) · woolly horns, tusks, shaggy · plesiosaur fin, glowing lure, long neck · pterodactyl crest (long, round, double, plume, star) and wings up · goat horns (nubs, curly, long) and beard · parasaur crest (trumpet, curl, petals, twin, brush, moon) |
| **Pattern** (clipped to the body) | spots, stripes, hazard, dapple, patches, zigzag, stars, belly heart, waves, lava cracks, pixels, rivets, aurora, speckles, glow dots, scribbles, diamonds, snowflakes, speaker |
| **Eyes** | round, big, sleepy, happy, wink, determined, shy, star, glitch. Bolt-babies draw them as glowing shapes on a screen, and goats get goat-shaped pupils. |
| **Mouth** | smile, open, grin, tongue, tooth, smirk, o, flat, bleat (and a beak version for pterodactyls) |
| **Wear** (65 items, each anchored to the head, eyes, neck, chin, hand, above or behind) | hats (beanie, bobble hat, nightcap, hard hat, captain's cap, pirate hat, propeller cap, shell hat, cloud hat…), eyewear (glasses, shades, snow goggles, flying goggles, snorkel, eyepatch), neckwear (lei, scarves, bow tie, pearls, bell, boa, icicle beard…), held props (leaf, pebble, cookie, mug, wrench, bucket, pencil, clover, upside-down leaf umbrella), floating extras (firefly, smoke, steam, notes, bubbles, a fountain, mist, a rain cloud, sparkles) and backs (cape, surfboard, coral with a fish, tail ribbon) |
| **Size** | 1.0, or a little smaller for Nugget, Puff, Squirt, Bella and Squeaker |

**Sprite format.** 64×64, facing right, feet on the bottom edge, so `feet("babies/<id>.svg", 64, 64)` (origin 0.5, 1) works like every other character in `assets.ts`. Eggs stay 44×52 with the same anchor as `egg.svg`. Files are 2–4 KB, using only paths, basic shapes, transforms, one `clipPath` and one gradient (the golden egg). There are no filters, `<style>`, masks or CSS variables, so Safari 12 is fine. A test enforces this.

**Adding or changing a baby:** edit its entry in `babies.ts` (the `art` field), run the generator, check it in the Baby Lab, then run `pnpm test`.
**Swapping in hand-drawn art later:** drop a 64×64 PNG or SVG with the same file name. Nothing else changes.

**Registering (later, not now):** add `"baby-<id>"` keys in `assets.ts`, or, so the 85 sprites don't bloat level loading, load them only in the hub and nest scenes, plus just the buddy's sprite in levels.

## Hatch and baby sounds

Recipes in the `sfx.ts` format (tune by ear):

```ts
eggWobble:  { wave: "triangle", freq: 180, freqEnd: 240, ms: 120, volume: 0.35 },
eggCrack:   { wave: "noise", freq: 0, ms: 70, volume: 0.3, layers: [{ wave: "square", freq: 1800, ms: 40, volume: 0.08, duty: 0.2 }] },
eggCrackBig:{ wave: "noise", freq: 0, ms: 110, volume: 0.35, layers: [{ wave: "square", freq: 1500, freqEnd: 900, ms: 60, volume: 0.1 }] },
eggRare:    { wave: "sine", freq: 1046, ms: 260, volume: 0.3, arp: [0, 7, 12] },
eggSuper:   { wave: "triangle", freq: 784, ms: 700, volume: 0.32, arp: [0, 4, 7, 12, 16, 19], layers: [{ wave: "noise", freq: 0, ms: 600, volume: 0.06, vibrato: { hz: 24, depth: 0.5 } }] },
eggPop:     { wave: "sine", freq: 300, freqEnd: 1200, ms: 180, volume: 0.45, layers: [{ wave: "noise", freq: 0, ms: 120, volume: 0.2 }] },
hatchCommon:{ wave: "triangle", freq: 523, ms: 420, volume: 0.38, arp: [0, 4, 7, 12] },
hatchRare:  { wave: "triangle", freq: 523, ms: 560, volume: 0.4, arp: [0, 4, 7, 12, 16], layers: [{ wave: "sine", freq: 1046, ms: 560, volume: 0.15, arp: [0, 4, 7, 12, 16] }] },
hatchSuper: { wave: "triangle", freq: 523, ms: 900, volume: 0.42, arp: [0, 4, 7, 12, 16, 19, 24, 24], layers: [{ wave: "sine", freq: 262, ms: 900, volume: 0.25, arp: [0, 0, 7, 7, 12, 12, 12, 12] }] },
setComplete:{ wave: "square", freq: 392, ms: 1100, volume: 0.28, duty: 0.25, arp: [0, 4, 7, 12, 7, 12, 16, 19, 24] },
```

**Baby voices:** one chirp recipe per species, pitched by each baby's `voice` (0.7 for old Icebeard up to 1.45 for tiny Squeaker), so every baby sounds a bit different with no extra recipes:
- raptor: two quick rising square chirps ("pip-pip")
- bolt-baby: a two-note square "beep-boop"
- woolly: a low, soft triangle "mrrp" with a slow wobble
- plesiosaur: a bubbly sine glide with fast vibrato
- pterodactyl: a high saw "kree" sliding down
- goat kid: a short saw bleat with a 7 Hz wobble ("meh")
- parasaur: a square trumpet toot, two short and one high ("toot-toot-TOOT")
- Rocco: a gentle triangle arpeggio, like a music box

The Baby Lab plays rough versions of all of these, so you can hear the idea.

## Idle quirks

Each baby's `idle` is one of 31 small animations, built from tweens (hop, squash, tilt, slide, spin, scale, flash) plus an optional particle or emote bubble. The Baby Lab has a CSS version of every one.

| Idle | Tween recipe | Extra |
| --- | --- | --- |
| hop / bounce / jog | jumps of different heights and speeds with squash and stretch | |
| wave, nod, sing, point, pose | tilt or lean and hold | "♪" for sing, "!" for point |
| doze, topple | slow tilt, hold, startled pop back (topple: tip over 90°, hold, spring back) | "z z z" |
| zigzag, slide, charge, roll | moves sideways and back (roll: shrink, spin 360°) | dust puffs |
| chomp, drum, dig, stomp | quick small squashes | crumbs, notes, dust |
| shiver | fast side-to-side jitter | |
| peek, vanish | slides away and back, or fades out and in somewhere else | mist puff for vanish |
| puff | swells up 30%, holds, pops back | "!" |
| spin, flip | full rotations with a dizzy wobble | stars |
| float | rises and drifts down | |
| sparkle, blink, glitch | brightness or tint flashes | sparkle particles, "?!" |
| dance, sway | rocking side to side | |

The quirk text in the roster says what the full version adds (Mango sighs, Clank's eyes go to dots, Stormy's cloud drizzles). Those extras are small overlay sprites or particles, added when the hub gets built.

## Decisions for you

1. ~~**Random draw vs fixed babies.**~~ **Decided 2026-12-08: hybrid.** Commons are a random draw (goal and clutch eggs); rares and super-rares are pinned to each level's enemies egg.
2. **Rocco and the Golden Egg.** Decided: the Golden Egg is the prize for beating Sky Rex, so everyone who finishes the story meets Rocco (a plush T. rex from real life). He's an 85th "legendary" outside the 84, so 100% stays 84. He's also a buddy, with his own ability: the roar beam (see "Rocco's roar beam" above). Use it as often as you like. It never hurts Arni. Still open: whether enemies can hurt Arni mid-beam, and how it hits bosses.
3. **Set rewards:** a decoration plus coins (as proposed), and maybe a free species hat?
4. **The v1 eggs:** switch their sprite to the area shells (`egg-jungle`/`egg-factory`) in levels? I'd say yes, for consistency.
5. **Names and personalities.** Review them in the Baby Lab and export your notes. Names to check in particular: "Princess Bleatrice" (the Goat King's kid, so it tells a little story) and "Nessie" (a nod to the Loch Ness legend, not to any toy line).

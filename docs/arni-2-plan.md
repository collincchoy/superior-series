# Arni vs. Rex: the Egg Rescue update ("Arni 2" release plan)

Plan for the next big Arni vs. Rex release, worked out in an interview on 2026-12-05.
It builds on the v1 design in `arni-design.md`. Milestones 1–7.6 are built (behind the preview flag), including 5.5, the egg rescue rework, 7.5, the audit fixes and power rules, and 7.6, the content rework from the 2026-12-09 audit. Next is Milestone 8 (hard mode). Milestones 4, 5, 5.5, 6, 7, 7.5 and 7.6 still need their check on the real iPad.

## Why

Players finished the 10 v1 levels several times. What they say and what we see:
- Levels feel **repetitive**: every one is a 14-row, left-to-right run that ends in a Rex fight.
- They feel **easy and familiar**, like a classic platformer.
- **Eggs and coins do nothing.** The save only keeps the best count per level.
- They want **goats** (one kid's favorite animal).

## Decisions from the interview

| Topic | Decision |
| --- | --- |
| Top priority | **Fresh levels** (new level shapes, worlds and bosses) |
| Size | **Big**: one release, built in milestones like v1 |
| Shipping | **One big reveal** (built behind a preview flag until then) |
| Players | Mixed: kids of different ages, sometimes together, mostly on their own iPads |
| Difficulty | **A little harder overall**, plus optional hard content (secrets, goat dungeon, hard mode) |
| Level types | **Vertical** climbs and falls, **exploration with keys**, **swim and fly** |
| Bosses | **A new boss for each world**; Rex only at the finale |
| New moves | **Power-ups only** (movement powers last the level), so Arni's base moves stay the same |
| Buttons | **One SPECIAL slot**: FIRE becomes SPECIAL, which does whatever the current power does. Still hidden when no power uses it. |
| New worlds | **Frozen Peaks, Lagoon, Sky**: 3 worlds × 5 levels, plus the secret Goat Keep (no other bonus levels) |
| Story | **Rescue**: Rex stole the dino eggs; each egg is a baby to rescue |
| Level select | **Hub world** you walk around, with doors into the worlds |
| Old levels | Become **Worlds 1–2** (Jungle, Factory). The Arni 2 save is **separate** from the live save; how old progress carries over is **decided at release** |
| Eggs | Hatch in the hub nest, and **a buddy who follows you gives a perk**. They **don't gate** progress: beating a world opens the next door. |
| Coins | Buy **cosmetics and upgrades**; hub decorations **unlock by themselves at milestones** |
| Replay | **Hard mode** second run: the same maps, remixed |
| Goats | Secret **goat dungeon** reached by a hidden exit in Frozen Peaks; beating it unlocks **goat mode** (a skin swap) |
| Versus / co-op / random levels / time trials / per-level challenges | **Not in this release** |

## Story

> After the throne fight, Rex flees the factory, and he hasn't left empty-handed: he stole the whole clutch of dino eggs from the World Hub.
> He hides them across the Frozen Peaks, the Lagoon and the Sky, guarded by his lieutenants. Arni sets out to bring every baby home.

- The eggs in v1 levels count as rescued from the start: "Rex had already started stealing them." *(Superseded 2026-12-08: v1 progress turns into accolade eggs; see "Eggs → babies → buddies".)*
- The **intro** is story cards followed by a **playable walkthrough** in the hub that teaches eggs, hatching and buddies (reworked 2026-12-08; see "The move-in intro" below).
- **Ending**: beat Rex on his airship, the Golden Egg hatches, the hub has a party, the credits roll, and **hard mode unlocks**.
- **Ending, decided 2026-12-09 (Milestone 7):**
  1. Sky Rex is beaten, and the Golden Egg hatches in a scripted hatch.
  2. Rocco becomes a buddy, with his roar beam on SPECIAL.
  3. Title cards for the hub party, then the credits (reworked 2026-12-21, `credits.ts`): "Made by Collin", quality assurance by Makayla, Ella and Madi Maas, each acting out a scene beside her name as pixel art; the bosses, minions and babies in motion; and a small helper at the sides as the only nod to Claude. Then the family finale (`familyPhoto.ts`): a hug, a gold frame, and the pixels turn into a smooth photo, which is a World Hub collectable (`save.familyPhoto`). Skipping (2026-12-21): a tap skips only the hatch animation, to Rocco hatched; taps turn the cards; in the credits, holding fast-forwards at 8× with an old VCR look (`vcr.ts`) and stops when the family finale starts, where it can be held again. The credits can't be skipped outright, so nobody misses the photo. Same on every viewing.
  4. Back in the hub, with confetti and the Sky Rex statue.
  5. The save records `hardUnlocked`. The hard mode door appears, showing "coming soon" until Milestone 8.
  - Statues for Banana Split, Captain Plantain and Sky Rex join the hub decorations in Milestone 7.
  - **Rocco's beam and SPECIAL (decided 2026-12-09):** when a level-long SPECIAL power (jet pack, dig claws, ice breath) holds the button, the power wins and Rocco's beam is off until the next level. A timed SPECIAL (fire roar) also takes priority while it lasts.
- No dialogue system. Speech bubbles stay one line, like Rex's taunts today.

## Structure: World Hub

It's a small walkable level built with the normal `LevelScene` and its physics, so moving around is the same as playing.

**Changed 2026-12-21: everyone starts in the hub.** There is no old level map and no "Move into the World Hub" button with Arni 2 on. The start menu's button goes to the story, then the hub:

- **New player:** a 3-card story (Rex took the eggs), Arni walks to Nana Tess, two pages on buddies and eggs, then the World 1 door. The first level's egg gives the first buddy.
- **Arni 1 player, all 10 beaten:** the "Rex escaped!" story, then the guided hatch of the eggs they earned.
- **Arni 1 player part way:** the new player's story, then the guided hatch.

An All Baddies egg won in Arni 2 is kept on moving in. The paragraph below is the earlier plan.

**Getting there (decided 2026-12-05):** the 10 existing levels stay on today's level map. Once all 10 are beaten (preview on), the level map shows a **"Move into the World Hub"** button (the "Rex escaped!" intro plays here). From then on the hub *is* the start screen, and the old level map is gone; Worlds 1–2 are replayed through their hub doors. The save records that the move happened.

- The preview save is separate and starts fresh, so testing the move means beating the 10 levels in preview. For quick testing, add a preview-only dev shortcut (e.g. `?preview=on&dev=beat10`) that marks the 10 levels beaten in the *preview* save.
- **Dev panel (built 2026-12-08):** the query-param shortcuts were hard to remember and unreachable from the installed app, so a hidden panel covers them all. Hold the game picture's top-left corner for 2.5 s, or press ` (backtick). It jumps to any level or sandbox; does the preview-save shortcuts (beat10, find or forget Goat Keep, beat the Goat King, goat mode on/off, show every decoration, reset the save); and turns the preview on or off. The old `?level=` / `?dev=` / `?preview=` params still work.
- With preview off, nothing changes: the live game never sees the button or the hub.

| Place | What it does |
| --- | --- |
| **World doors** (1–5) | Walk up and press WHIP to open that world's level list (today's `LevelSelectScene`, filtered to one world). A door opens when you beat the previous world's boss. |
| **Goat Keep's door** (3-B) | Hidden until the Keep is found, then it appears, already open, upstairs between the World 3 and World 4 doors. |
| **The nest** | Hatched babies wander around. The **nest keeper** (a new friendly grown-up dino) stands here: she hatches any eggs you skipped on the end screen, lets you pick your **buddy**, and opens the Nest Book. |
| **Shop** | A coin trader (an old Bunchling who switched sides?) sells cosmetics and upgrades. |
| **Trophy hall / decorations** | Things appear on their own at milestones (see below). |
| **Goat statue** | Hidden until the goat dungeon is found. Once goat mode is unlocked, whipping it toggles **goat mode** on and off (before that it hints "Beat the Goat King to wake me!"). |
| **Hard mode door** | Shows up after the ending. |
| **Family photo** | On an easel between the goat statue and the shop once the credits have played to the end. WHIP opens it up close, with "Watch the credits" and Back. |

**Two floors (2026-12-21).** The hub had grown into one 101-tile street that took about 18 seconds to run along, with the start near one end. It is now 56 tiles on two floors, five rows apart, with the start in the middle, and both floors fit on one screen (the hub's camera only moves sideways):
- **Upstairs** (a one-way floor of branches): the world doors, each with **its own boss's trophy just to its right**, Goat Keep's door between 3 and 4, Brent between 4 and 5, and the hard mode door.
- **Downstairs**, left to right: the goat statue, the family photo, Barnaby's shop, **home** (the nest with the raptor swing over it, Nana Tess, the trophy and Best Times boards, the start), the Wish Book on its stand, then the baby rewards, with the golden Arni last. The treehouse is as tall as the gap, so it stands past the end of the upper floor.
- **Getting about:** a mushroom each side of home bounces Arni up through the upper floor. Walking across one does nothing; he has to land on it or jump off it. **A moving platform** in the gap over home (2026-12-25) is the other way up, for players who don't work out the mushrooms: a plain jump gets on, and it stops level with the upper floor. The first-visit arrow points at it, then at the World 1 door. He comes down off either end, or through the gap over home. Babies roam (and sit) downstairs only.

`hubDistricts.test.ts` keeps it that way. This replaces the three districts of 2026-12-10.

**Introductions (2026-12-21).** The hub shows itself off a little at a time (`hubIntros.ts`), because Next Level skips the hub and new things there were easy to miss:
- **After a world's boss,** the next time Arni is home the camera glides to that boss's trophy popping up, then to the next world's door losing its lock ("Banana Factory is open!"). About 4.5 s; a press skips it. Several bosses at once show only the latest, and a door he has already played on through is left out. It waits for the next visit after the ending's party or the goat statue's taunt.
- **Then one introduction per trip home** (he has to go out and play a level before the next): Barnaby calls him to the shop once he can afford something, Barnaby shows the Wish Book once something in it is won, and Nana Tess shows the trophy board when a beaten level is missing a trophy. Each has a bouncing arrow (at the screen's edge if it's out of view) and a line between the floors, and **opens by itself** when he reaches it, that once. Finding one on his own counts too, and so does having bought something from the shop.
- **Best Times isn't introduced,** on purpose: it's a late discovery.
- Bosses beaten before this, or in Arni 1, aren't replayed. Testing: "Replay hub introductions" in the dev panel, or `?dev=intros`.

**WHIP is the "use" button (decided 2026-12-08).** Doors, the nest, the shop, the jukebox and the goat statue all answer to WHIP only. ↑ was dropped because ↑/W also jumps, so hopping about walked Arni through doors by accident.

**No baby gates.** Doors open when you finish the world before, so the younger kids never get stuck hunting eggs.
Babies are for buddies, decorations and 100% completion.

At release, players who have already beaten all 10 levels get the button right away, read from their Arni 1 save (decided 2026-12-12, see "Milestone 9 decisions"). They get a "Rex escaped!" intro the first time.

## The new worlds

The main path in each world is **a little harder** than v1's level 10. Each world adds 1–2 new minion types (reusing the banana ripeness idea), 3–5 new tiles or mechanics, and the power-ups that fit the world. **Level 5 of each world is the world's boss.** Levels 1–4 mostly end at a **goal nest** instead of an arena.

Each world mixes level shapes, so no two levels in a row play alike:

| # | Shape |
| --- | --- |
| 1 | Introductory run (left to right, teaches the world's mechanics) |
| 2 | **Vertical** (a climb or a fall) |
| 3 | **Exploration with keys** (nonlinear, locked doors, backtracking) |
| 4 | A specialty level (water, wind or autoscroll) plus the **secret exit** where the world has one |
| 5 | Boss |

### World 3: Frozen Peaks
- **Mechanics:** slippery **ice** tiles, **icicles** that fall when you walk under them, **snow** blocks that dig claws clear (built in Milestone 3), freezing wind gusts, thin ice that cracks.
- **Power-ups:** **Claws** (wall climb), **Ice breath** (freeze minions into blocks you can stand on, which makes puzzles), **Dig claws**.
- **Levels:** Snowy Foothills · The Big Climb (vertical) · Icicle Caverns (keys) · Avalanche Pass (an avalanche chases you, and the **secret goat trail** is here; the trail is built in Milestone 5) · boss.
- **New minions:** *Frostling* (a frozen Bunchling that slides across ice and can't stop), *Snowpeel* (a Spotter that lobs snowballs which grow as they roll).
- **Boss: Banana Split.** A giant frozen banana that splits into two halves you fight at once, then joins back together, faster. Arena: a frozen lake that cracks.
- **Banana Split's lake, reworked 2026-12-08 after playing it.** The all-thin-ice lake made the fight flat and floorless. The lake is now mostly solid, slippery ice with two 4-tile thin-ice patches over slush, and two one-way ledges (each with a low step) above the banana's head. When Arni stands on a ledge, both halves hop up onto it, one each side of him, and come back down when the banana rejoins. The boss no longer cracks the ice when he crashes or lands. *This replaces "holes stay" below:* thin ice always grows back, after 3 s on a boss's lake and 4 s elsewhere.
- **Decided 2026-12-06 (Milestone 4):** level letters are ice `I`, thin ice `-`, icicle `!`, wind `>` `<` and `'` (up), ice breath amber `i`, Frostling `F`, Snowpeel `W`; Banana Split reuses `K`. Thin ice grows back a few seconds after it breaks, except on the boss's lake, where holes stay. Wind comes in timed gusts with a warning. Ice breath lasts the whole level, like the movement powers; each frozen minion thaws after about 6 s. Icicles grow back. If the avalanche catches Arni he loses a heart and goes back to the last checkpoint. Frostlings are beaten like any minion.

### World 4: Lagoon
- **Mechanics:** **water** areas (swim physics), **tides** that rise and fall on a timer, currents, bouncy jellyfish, sand that dig claws clear, air bubbles (just for show; you can't drown, because the game is forgiving).
- **Power-ups:** **Swim fins** (fast swimming in any direction), **Baby Arni** (tiny Arni in a diaper with a pacifier who fits through mouse holes into egg rooms), **Dig claws**.
- **Swimming without fins:** Arni can always doggy-paddle slowly (JUMP gives a weak stroke). Fins make you fast and agile, so levels never get stuck behind a power-up.
- **Levels:** Banana Beach · Coral Drop (a vertical fall down a reef) · Sunken Ship (keys, flooded rooms) · Tide Pools (the tide decides the route) · boss.
- **New minions:** *Peel Shark* (swims back and forth, then lunges), *Puffnana* (puffs up into spikes when you get close).
- **Boss: Captain Plantain.** A pirate banana on his ship who fires banana cannonballs, while the deck floods phase by phase. In phase 3 (fully underwater, him up in the crow's nest) he also drops slow, sinking **depth bananas** (one heart each). Each one starts at the surface after a short ripple, and only where Arni has time to sidestep, even swimming up at full speed; one he has swum under fizzles out. *Reworked after playtests: one full-width deck with a raised stern (no hold), crates as cover, straight shots or marked high lobs, and misses that stay as duds to whip back. Sky Rex shares the straight shots but not the duds (his dashes and dives open him up already). Rollers, and his shots at the climb, are spiked: spikes can't be whipped, a round ball always can.*
- **Baby Arni's look (2026-12-08):** a big-head chibi with large glossy eyes and head spikes, so he reads as a baby dino rather than a fish in the water, in a puffy diaper brief with tape tabs. Goat mode's kid matches (horns instead of spikes).

### World 5: Sky
- **Mechanics:** **clouds** (one-way platforms, soft to land on), **wind gusts** that push you sideways or up, floating islands that bob, balloon platforms that pop, a falling level, and the airship deck.
- **Power-ups:** **Jet pack** (SPECIAL gives thrust from a fuel gauge), **Wings** (hold JUMP while falling to glide), **Mega Arni** (giant for about 10s and stomps everything, a power-up for fun rather than need).
- **Levels:** Cloud Steps · Skyfall (fall down through clouds while dodging) · Storm Tower (keys, vertical) · The Airship Chase (autoscroll) · **Rex's Airship** (the finale).
- **New minions:** *Bananacopter* (a flying patroller with a propeller), *Balloon Bunch* (minions floating on balloons; pop a balloon and they drop).
- **Final boss: Sky Rex.** He uses moves from all three earlier bosses in new combinations, has more phases, and the Golden Egg is the prize.
- **Decided 2026-12-09 (Milestone 7):**
  - **Clouds** (`+`) are one-way platforms you jump up through, like branches. Landing gives a small squash and a puff, with no bounce. There's no drop-through with ↓.
  - **Bobbing islands** (`Q`) are solid platforms that bob slowly up and down. **Balloon platforms** (`0`) wobble for about 1 s after Arni lands, pop, and grow back after about 4 s, like thin ice.
  - **Mega Arni** (amber `x`): twice the size for 10 s and invincible. Touching a minion beats it, and he smashes breakable blocks, never terrain. Against a boss, a stomp counts as one normal hit, so he can't skip a fight. He's always an optional reward (reachability never needs him), and he shrinks back early where the space is too tight for him.
  - **Bananacopter** (`e`) patrols the air in a wave. Stomp or whip it. **Balloon Bunch** (`9`) is a Bunchling under 1–2 balloons. Whip or roar to pop a balloon; once all are popped it drops and becomes a normal Bunchling. Both count for the All baddies trophy.
  - **The Airship Chase** (w5-4) reuses `chase.ts` with its own look: storm clouds close in from the left (Rex's cannon fire was dropped while building) while Arni chases the airship to the right. Sky has no secret exit.
  - **Sky Rex** borrows from **v1 Rex, Banana Split and Captain Plantain** (not the Goat King, whom many kids won't have met). The fight is on the airship deck, in 3 phases. Each phase adds one borrowed move to Rex's own: a split dash (built as a plain fast dash), then cannonballs you whip back (and rollers you jump), then (since 2026-12-19) a sky duel on the roof: rocket pack, bomb runs, dive bombs, and Arni's own jet pack. He reuses the `K` letter.

## Power-ups (from amber)

The rule: **base moves never change.** Power-ups either add a contextual move with no new button, or use the single **SPECIAL** button (today's FIRE button, renamed, with an icon that matches the power).

| Power-up | Kind | Controls | Where it's used |
| --- | --- | --- | --- |
| Fire roar *(v1)* | SPECIAL | shoot | everywhere |
| Ground pound *(v1)* | contextual | ↓ in mid-air | everywhere |
| Sword *(v1)* | contextual | whip | everywhere |
| **Wings** | contextual | hold JUMP while falling to glide | Sky, Peaks |
| **Claws** | contextual | push into a wall to stick and climb; JUMP kicks off | Peaks, vertical levels |
| **Jet pack** | SPECIAL | hold for thrust; fuel refills on the ground | Sky, vertical levels |
| **Dig claws** | SPECIAL | dig the snow or sand block you're facing or standing on | Peaks, Lagoon |
| **Ice breath** | SPECIAL | freeze a minion into a block for about 6s (a step, or a plug for a hazard) | Peaks |
| **Swim fins** | contextual | fast swimming in water | Lagoon |
| **Baby Arni** | transform | smaller hitbox, floaty jump; a hit turns you back to normal Arni (no damage) | Lagoon, secret rooms |
| **Mega Arni** | transform | huge, invincible, smashes blocks and minions; about 10s | Sky, sometimes as a reward |

Rules:
- **Movement powers (wings, claws, jet pack, dig claws) last until the end of the level** (decided 2026-12-06), and survive running out of hearts. Levels need them to get through and their amber only gives once, so a timer could strand you. v1's three powers stay timed (and are still lost with your last heart).
- **Only one SPECIAL power at a time.** Picking up a new one replaces the old. Contextual powers can stack, as they do in v1. A timed SPECIAL (a fire roar) sits on top of a level-long one, which comes back when it wears off.
- Transform powers end any other transform.
- Every power-up still drifts toward Arni so it's never stranded. Levels place them where they're needed, so **no level requires a power you could have missed** (a test checks this).
- Each new power needs: a pose and sprite for Arni, a HUD badge, a recipe in `sfx.ts`, a short "how to use it" hint the first time you pick it up, and its letter in the level legend.

## Eggs → babies → buddies

**Reworked in an interview on 2026-12-08** (the egg rescue rework, Milestone 5.5). Why: picking up an egg was too easy, so every level fed 3 hatches back to back and each one mattered less. And the mechanic was never really introduced.

### Earning an egg: 3 accolades per level

Each level awards **one hatchable egg per accolade**, at most 3:

| Accolade | How | Notes |
| --- | --- | --- |
| **Goal** | Finish the level its way (exit gate, or beat the boss) | Always the first egg |
| **Clutch** | Find **all 3 eggs in one run** | The 3 eggs in the level are one clutch: "a clutch only hatches when it's together". The HUD shows the clutch count as today, and 3/3 flashes "Clutch complete!". Eggs found on an earlier run don't count. |
| **Enemies** | Defeat **every placed minion in one run** | New. Counts every beatable minion placed in the level map. It doesn't count respawns, summons, icicles, harmless fainting goats, Cutie or the guard. On boss levels it's the boss plus any minions placed in the arena. |

- The **40+ coins trophy is dropped** in Arni 2: coins fill the wallet now, so the enemies accolade takes its slot.
- **No crowded HUD for enemies.** There's no permanent counter. When the number left reaches **10**, "10 left!" flashes. At **3**, "3 left!" flashes. The **last minion standing** gets a "LAST ONE!" marker over its head until it's beaten. (If a level starts with 10 or fewer, the first flash is at 3.) *Corrected 2026-12-09: the build used 3, not 5, and the audit kept it; levels are sized so that at least "3 left!" fires, see Milestone 7.6.*
- Per world: 5 levels × 3 = 15 eggs, as before. Goat Keep: K1–K3 × 3 = 9; the throne (K4) has no eggs. **84 babies** in total, unchanged.
- An accolade is earned once, for good. Replays are for the accolades you're missing.

### Which baby: hybrid draw

The roster already fits exactly: every world has **10 commons + 4 rares + 1 super-rare** (the Keep has 6 + 2 + 1).
- **Goal and clutch eggs** (2 per level, 10 per world) hatch into a **random common** from that world's commons not hatched yet. They're always a surprise.
- **Each level's enemies egg is pinned** to one rare or super-rare. **The boss level's enemies egg is the world's super-rare** (in the Keep, K3's). (The level list showed it as a framed silhouette at first; that was dropped for the trophy medals below, decided 2026-12-08.)
- No duplicates and no luck: earning every accolade in a world completes its set.

### Hatching: tap the trophy, on the end screen

- The end screen shows the 3 trophy medals (below). An earned accolade whose egg hasn't hatched shows the egg on its medal, **wobbling, with "Tap to hatch!" under it**. Tapping the medal plays the full hatch moment for that egg (tap to skip ahead), then the card comes back with the baby popping onto the medal. Enter or Space hatches the next waiting egg, then takes the main button once none are left. Missing medals are greyed out with a hint ("2 of 3 eggs this run", "3 bananas got away").
- **Decided 2026-12-08** (replacing "hatch right away"): the hatch started by itself a second after the card opened, so the card was barely seen and the hatch wasn't the player's choice. Now the card is read first and the player starts the reward. Any of the level's waiting eggs can hatch here, a new one or one left at the nest on an earlier visit.
- **Decided 2026-12-21:** a playtester never noticed the tap and ran on without seeing a baby. Tapping still works, but leaving the card (Next Level, World Hub or Map, not Retry) now hatches all of the level's waiting eggs together in one quick scene (`hatchParty.ts`, at most 4 s), ending on a buddy choice. Enter and Space take the main button. This replaces "Next or Map" and "Enter hatches" in the points above and below.
- **Left without tapping, skipped or interrupted** (Next or Map, Skip, or quitting the game) → the egg waits at the nest. The nest keeper hatches waiting eggs any time, and "Hatch them all!" plus the group photo stays for a backlog of more than 3.

### Showing what's left

- **One look everywhere** (decided 2026-12-08, after the first build): each accolade is a **trophy medal**, a round badge with one icon: **Clear** (the exit gate), **3/3 eggs** (an egg) and **All baddies** (a banana). Earned: a gold ring, full colour and a green check. Missing: a dim ring and a grey icon. Players never see the word "clutch". Code: `trophyRow.ts` and `scenes/systems/TrophyMedal.ts`.
- **Level list** (each door's world list): the 3 medals above every level, so what's left shows at a glance.
- **Level start:** the level's 3 medals with their one- or two-word labels at the top, for a few seconds, until the level has all 3.
- **End screen** and the intro's "Bring them home!" card: the same medals, bigger.

### Buddies and perks

- **Any hatched baby can be the buddy.** The 3-of-a-species unlock is gone (decided 2026-12-06, already built). The save's `buddy` holds the baby's id.
- **One perk per species, stronger with rarity.** Which baby you pick now matters, and there are still only 7 perks to tune. Rocco (legendary) keeps his roar beam.
- **Buddies never interact with levels** (decided 2026-12-08): no buddy-only routes or spots. Perks stay passive and general, so no-gates still holds.

Built with these numbers in Milestone 5.5 (tune in Milestone 9). *Retuned in Milestone 7.6 (E4, preview): the goat kid is sure-footed (no heart bonus any more; an updraft's lift is not halved, so the climbs still work), the radar follows the missing trophy, and Rocco's beam has a cooldown shown on SPECIAL (6 s as built; cut to 1 s on 2026-12-11 with the facing fix, `ROCCO_COOLDOWN_MS`), with the minions it beats counting for All baddies (decided 2026-12-10).* Checkpoint perks (regrowths, catches, the heart comeback) trigger only the first time each checkpoint lights. "Amber" for the super raptor means the power-up bubbles that pop out of amber.

| Species | Common | Rare | Super-rare |
| --- | --- | --- | --- |
| Raptor: **coin magnet** | pulls coins within 3 tiles | 5 tiles | 7 tiles, and pulls amber too |
| Bolt-baby: **egg radar** | points at the trophy still missing, if it is on screen: clutch eggs first (it chirps at the first), then the last minion, then the exit | the same, anywhere in the level (off screen too) | the same as rare |
| Woolly: **fluff guard** | blocks the first hit in each level | blocks 2 hits | blocks 1 hit, and it grows back at every checkpoint |
| Plesiosaur: **long powers** | timed powers last 25% longer | 40% | 60% |
| Pterodactyl: **catch** | catches 1 fall per level | 2 falls | 1 fall per checkpoint |
| Goat kid: **sure-footed** | no knockback from hits (spikes and other hazards still pop him off); wind and Screamer screams push half as hard | a quarter as hard (2026-12-21) | not at all (2026-12-21) |
| Parasaur (Starry Encore, added 2026-12-21): **encore** | once per level, a hit that takes the last heart gets Arni back up on the spot with 1 heart (hits only, not falls or the avalanche) | with 2 hearts | with 1 heart, and it comes back at every checkpoint |

### Moving in and v1 carry-over (rule decided 2026-12-08)

The same rule applies on moving in (preview, replacing today's `moveIn` rule of one kept egg per full-clutch v1 level, max 10) and to the v1 save at release (built in Milestone 9). Past progress turns into accolades: **goal** for each level beaten, **clutch** where the v1 best was 3 eggs (v1 keeps the best count *per run*, and the preview save's All Eggs trophy is per run too, so this matches the one-run rule), and **enemies never** (v1 didn't track it). That's at most **20 eggs**, so all 10 enemies eggs, including both worlds' rares and super-rares, are a reason to replay Worlds 1–2. Coins and unlocks were decided on 2026-12-12 (see "Milestone 9 decisions"). The preview dev shortcut `dev=beat10` marks the 10 goal accolades.

### The move-in intro

**Story cards** (tap to continue):
1. **Rex escaped!** He ran out the back of his factory… (as today)
2. **…with the whole clutch!** He snuck into the World Hub and grabbed every egg in the nest.
3. **Eggs everywhere!** As he fled over the mountains, the eggs tumbled out of his sack and scattered across the land. Silhouettes: a raptor, a bolt-baby, a woolly, a plesiosaur, a pterodactyl and a "?" — "…and they're not all dinos!"
4. **Bring them home.** "Earn 3 eggs in every level!" The 3 trophy medals (Clear, 3/3 eggs, All baddies) light up one at a time.

**Then a playable walkthrough in the hub**, which grows today's first-visit tour (`tour.ts`: an arrow to the nest, then to the World 1 door). It's led by the **nest keeper**, with one-line speech bubbles:
1. An arrow leads Arni to the nest. "You brought eggs home! Let's hatch one."
2. A guided hatch of the **first earned egg** (a random common; every save that can move in has at least 10 goal eggs, so no fallback is needed).
3. On the name card, **Make buddy** is highlighted, and you have to tap it. Then the perk card: "Pip pulls coins to you. Every kind of baby has its own trick, and rarer babies do it better."
4. "You've got 9 more eggs!" Then **Hatch them all!** and the group photo.
5. "3 eggs to earn in every level! Check the trophies behind each door. Try the World 1 door!" Then the arrow leads to the World 1 door, as today.

**Total eggs: 84 babies to rescue**: Worlds 1–5 give 15 each (5 levels × 3 accolades) and Goat Keep gives 9. All of them = 100% completion.

## Coins and the shop

- Coins become a **wallet that you spend** (not a best score per level). *Decided 2026-12-12:* an Arni 1 save does **not** turn its best coins into wallet coins; every Arni 1 player gets a flat **100-coin welcome gift** instead, so the kids can shop on day one.
- Every coin collected adds to the wallet, **including on replays**, which gives a reason to replay that v1 lacked.
- **The 40+ coins trophy is replaced (decided 2026-12-06):** most v1 levels hold only 9–23 coins, so it was out of reach. Arni 2's third per-level trophy is **beat every baddie** (`foes` in the v2 save; Mush splits count). The live game keeps the coin trophy until release.

**Cosmetics** (cheap to mid-price): hats (Viking helmet, crown, party hat, sunglasses, snorkel, propeller cap, goat horns), colors for Arni, a trail effect (sparkles, bubbles, leaves).
Hats draw as a layer over Arni at a fixed head anchor, so one hat sprite works for every pose.

**Upgrades** (expensive, each bought once):
- 4th heart
- Power-up timers +20% (stacks with the Plesiosaur buddy)
- "Lucky amber": every amber has a small chance to give a power-up instead of coins
- Start each level with your choice of one unlocked power-up (late game)

Upgrades must leave hard mode still hard. Hard mode turns off the 4th heart and start-with-power-up upgrades.

## Hub decorations (unlock by themselves)

Decorations are worked out from the save by a pure function, so nothing extra is stored:
- A **boss statue** for each boss you beat (Rex, Banana Split, Captain Plantain, Sky Rex, Goat King)
- **Rex's empty throne** after World 2
- A **fountain** at 25 babies, a **jukebox** at 50 (plays any music you've heard), a **treehouse** at 75
- A **goat statue** once the goat dungeon is found, with a golden goat after the Goat King
- A **golden Arni statue** at 100%
- A **night sky** in the hub after you finish hard mode

Every decoration still to earn has a **faint outline** of itself where it will stand (a pale silhouette; the "?" signposts were too noisy, replaced 2026-12-10): walking up to it shows what unlocks it ("Someday… Rescue 25 babies"), and walking past an unlocked decoration shows the achievement it marks. Secret ones (the goat statue, the hard mode door) get no outline until they're found.

**Barnaby's Wish Book (2026-12-10):** a sticker book of every decoration, on its own stand between home and the baby rewards, and in the hub's pause menu (moved out of the shop 2026-12-21, where it was easy to miss). One page each for boss trophies, baby rewards and secrets: got ones in colour, the rest as silhouettes with how to get them and a counter for the baby milestones; secrets not found yet are "???" cards with a nudge that names nothing. Built from the save (`wishBook.ts`); the Nest Book stays for babies and buddies only.

## Goats 🐐

### Goat Keep (secret bonus dungeon)
- **How you get in:** in *Avalanche Pass* (World 3, level 4), a hidden climb starts past the nest: hidden ledges, a cliff shelf and scaffolds up to a cave on a summit, out of sight from the nest. Cutie hops it ahead of Arni, a coin trail marks it, and the cave bleats from afar. Going in opens Goat Keep's door in the hub (beside World 3's) and puts the goat statue there. Layout: `arni-keep-levels.md` section 3.
- **Size:** 3 levels plus the boss. Mountain-fortress art, mostly vertical and full of goats, and noticeably harder than the main path. Optional content for the older kids.
- **Goat enemies:**

| Goat | Behavior |
| --- | --- |
| **Billy Ram** | Paws the ground (the warning), then charges along the floor; a hit knocks Arni back hard. Jump over him, or stomp him while he's stunned against a wall. |
| **Screamer** | Lets out a huge goat scream. The shockwave rings push Arni back (no damage, but it can push you off ledges). Its comedy sound effect matters. |
| **Fainting goat** | Startle it (land nearby, whip, or roar) and it goes stiff and topples, staying a **platform** for about 4s. Used for puzzles. |
| **Kid goats** | Herds of tiny bouncing goats that hop in waves. One hit each. |
| **Cutie (baby goat)** | **Doesn't fight.** A big goat **guard** blocks the Keep's **main door**. Find Cutie (she follows you once you reach her) and bring her to the guard. The guard melts at the cuteness (hearts, a happy bleat, a short cutscene-style moment where the camera holds still) and opens the door. |

- **Boss: the Goat King.** A giant horned goat on a mountain throne who mixes in the other goats' moves: ram charges, scream shockwaves, and calling in kid goat herds. The fainting goats he summons become your platforms to reach his head.
- **Reward:** **goat mode** unlocks, plus the goat-kid buddy, goat-horn hats in the shop, and the golden goat statue. Leaving the Keep after the King goes straight to the statue, which taunts **"BAAAAAH. HIT ME IF YOU DARE."**, so the player knows to whip it for goat mode.
- **Goats baa a lot.** Every goat baas on its own every few seconds near Arni, one at a time, in its own voice (deep rams, high kids), and when pawing, hit or beaten.

### Goat mode (a skin swap only)
- Switch it by whipping the hub goat statue. It's saved, and can be on or off for any level, including hard mode.
- **Everything becomes a goat**: Arni (a goat in its own fixed goat colors, still wearing the equipped **hat**; the color and trail cosmetics are ignored), every minion (goats colored by ripeness: green, yellow, bruised and so on), the bosses (Rex becomes a crowned billy goat), the buddy and the babies.
- **Every sound becomes a bleat**: the sound effects become pitch-shifted bleat recipes (jump = short high "meh", hit = indignant "MEHH", boss = deep bellow). Music stays the same, maybe with a bleat added to the drum track.
- **Gameplay doesn't change.** Hitboxes and AI stay the same. It's purely an asset swap: `goatified(key)` next to the existing `themed()` in `assets.ts`.

## Hard mode ("Rex's Revenge")

Unlocks after the ending. Same maps, remixed:
- **An overlay for each level**: a second ASCII layer that adds or removes entities (more and tougher minions, hazards moved, fewer checkpoints). It never changes the terrain, so the reachability tests still hold. About 1–2 hours of authoring per level.
- **Night color scheme** (palette tint plus darker backgrounds), so it feels like a new place.
- **Bosses get harder**: a higher difficulty input to the `bossConfig`-style configs (more health, more attacks, shorter dizzy windows).
- Upgrades that make you stronger (4th heart, starting power-up) are switched off. Buddy perks still work.
- **Rewards:** a separate **gold trophy** on each level, hard mode cosmetics (a golden crown, a dark Arni color), and the night-sky hub decoration when it's all done.
- Coins still go into the wallet.

## Technical plan

### Constraints that still apply
- **Safari 12 on old iPads**: no Svelte islands on `arni.astro`, no ES2020+ runtime APIs, the existing build target stays. New code must avoid `replaceAll`, `.at()`, `structuredClone`, `ResizeObserver` and similar.
- **Performance on old iPads**: keep each level to the size and entity counts of the largest v1 levels, or below. Water and tint effects are cheap overlays, not shaders. Test on the real iPad at the end of every milestone.
- **TDD**: pure logic in `src/lib/arni/`, tested first; Phaser scenes stay thin adapters.

### Changes to the core
1. **Save v2** (`save.ts`), used only while the preview flag is on, under its own key `arni-save-v2`. **It is entirely separate from the live v1 save** (`saveV1.ts`, frozen) and never reads or writes it. `saveStore.ts` picks one or the other by the flag. **Carrying v1 progress into v2 (unlocks, egg counts, coins) is decided at release.** `V1_LEVEL_IDS` is kept as the map for that.
   - `eggs: Record<levelId, boolean[3]>` (which eggs, not how many). *From Milestone 5.5: per level, the accolades earned (`goal`, `clutch`, `enemies`), and `hatched` keys become `"w1-2#goal"` etc.*
   - `wallet`, `purchases`, `equipped` (hat, color, trail), `buddy`
   - `worldsCleared`, `bossesBeaten`, `goatKeepFound`, `goatModeUnlocked`, `goatModeOn`
   - `hard: Record<levelId, LevelBest>`, `introSeen`
   - Decorations, buddy unlocks and open doors are **pure functions of the save** (`hub.ts`), never stored.
   - Level ids are strings (`"w3-2"`), not array indexes, so inserting levels can't break saves.
2. **Level metadata** (`LevelDef`): add `world`, `shape`, `goal: "nest" | "boss"`, `bossId`, optional `hardOverlay`, `water` (fixed level or tide program), `secretExit`, and background settings for vertical levels.
3. **Level tests** (`levels.test.ts`, `reachability.ts`): replace "Rex's arena at the end" with "ends at a goal nest or a boss arena". Teach reachability about power-ups. This is the hardest test change, so start with the simple version: an amber with power X makes "ability X zones" reachable, and tests check that every egg is reachable using only abilities from earlier in that level.
4. **Boss framework**: generalize `boss.ts` and `systems/Boss.ts` (Rex only today) into a `BossDef` (phases → attacks → vulnerable window → difficulty scaling) with a shared runtime. Port Rex first with no change in behavior (the existing boss tests must stay green), then add Banana Split, Captain Plantain, Sky Rex and the Goat King.
5. **Powers** (`powerups.ts`): split into `contextual`, `special` and `transform` kinds with the stacking rules above. The touch FIRE button becomes SPECIAL with a swappable icon (`touch.ts`).
6. **New tiles** in the legend: ice, thin ice, snow (diggable), sand (diggable), water, cloud, wind (direction), icicle, key, locked door, switch and gate, goal nest, mouse hole, secret exit. Each gets `TILE_PROPS` and collision tests.
7. **Camera and backgrounds**: vertical parallax (backgrounds today are a horizontal `tileSprite` pinned to the view bottom) and a vertical autoscroll or chase camera.
8. **Physics modes for the player**: swim (in water), wall-cling (claws), glide (wings), jet pack thrust, and transform sizes (baby or mega hitboxes in `bodyFor`). All are added to the existing player state machine (`player.ts`) with tests.

### New scenes and UI
- `HubScene`: a `LevelScene` with hub entities (doors, nest, shop, statues). The shop and nest are overlay scenes like `PauseScene`.
- `IntroScene` and `EndingScene`: title-card cutscenes.
- `LevelSelectScene` gets reused as each door's world level list (with 3 trophy medals per level and gold or hard-mode trophies).
- HUD: buddy icon, wallet, the new power badges, the jet pack fuel gauge.

### Content to make
- **Art (SVG):** about 12–15 tiles and 3 backgrounds per world; about 8 new minions; 5 bosses; about 10 goat sprites; Arni poses (glide, climb, swim, jet pack, dig, baby, goat Arni); 6 buddy species plus baby variants; about 10 hats and trails; hub props and decorations; intro and ending cards.
- **Music:** hub theme, Frozen Peaks, Lagoon, Sky, Goat Keep, final boss, ending. Seven new tunes in the `music.ts` format.
- **Sound effects:** about 30 new (powers, ice, water, wind, goats), plus the full bleat set for goat mode.
- **Levels:** 15 for the worlds, 3 for Goat Keep, and 25 hard-mode overlays.

## Milestones

Each milestone merges to `main` behind the **preview flag** (`src/lib/arni/preview.ts`): `/arni/?preview=on` turns it on for that device (the level map shows a PREVIEW badge) and `?preview=off` turns it off. Without it, the kids get exactly today's game. At release the flag defaults to on, and then the checks are deleted. Each milestone ends with green tests and a check on the real iPad.

| # | Milestone | Delivers |
| --- | --- | --- |
| 1 ✅ | **Foundations** | Save v2 (separate from the live save, preview only), the preview flag, string level ids and world metadata, goal-nest ending, Rex ported to the boss framework, the SPECIAL slot |
| 2 ✅ | **Hub and meta** | "Move into the World Hub" button on the level map after the 10 levels (preview only), then `HubScene` as the start screen, doors, the nest and hatching, buddies and perks, shop (cosmetics and upgrades), auto decorations, intro cards |
| 3 ✅ | **Movement powers and mechanics** | Wings, claws, jet pack, dig (they last the whole level); vertical camera and parallax; keys, doors and switches; snow and sand; reachability with abilities. *Ice, icicles and wind moved to Milestone 4, clouds to Milestone 7 (decided 2026-12-06).* |
| 4 ✅ | **World 3: Frozen Peaks** | Ice and thin ice, icicles, wind gusts; the **avalanche chase** in Avalanche Pass (a scrolling chase, reused for Sky's airship chase); ice breath; Frostling and Snowpeel; 5 levels with Banana Split; music. The secret goat trail waits for Milestone 5 (decided 2026-12-06). *First real playtest of the new level shapes.* |
| 5 ✅ | **Goat Keep and goat mode** | The secret goat trail in Avalanche Pass (its own milestone, not part of World 3's), 5 goat enemies plus Cutie, 3 levels, Goat King, goat mode skin swap and bleats. *Built 2026-12-07 (#55–#69); the real-iPad check is still to do.* Decided while building: the Keep is its own secret world 3-B with a hub door; stomping a fainting goat bounces Arni; Cutie scouts the trail when Arni walks up to her (not when the avalanche stops); the goat statue toggles goat mode; the King's rewards are goat-horn hats and a golden statue. *Added 2026-12-08 (#72):* Cutie guides Arni out of the Ram Halls' dead end (once he has key 1 and lingers there, or he walks right up to her), shouts "COWABUNGAAAH!" and dives down the chute. *Reworked 2026-12-08 after playing it:* the secret cave moved from a ledge over the nest to a summit at the top of a hidden climb (with a coin trail, Cutie leading the whole way, and the cave bleating from afar); leaving the Keep after the King goes to the statue, which taunts "BAAAAAH. HIT ME IF YOU DARE."; goats baa on their own. Level details: `arni-keep-levels.md`. |
| 5.5 ✅ | **Egg rescue rework** | Decided 2026-12-08 (see "Eggs → babies → buddies"): 3 accolade eggs per level (goal, clutch in one run, every minion), the hybrid draw (random commons, pinned rares and super-rares), eggs hatch on the end screen, the enemies-left flashes and LAST ONE marker, trophy medals (Clear, 3/3 eggs, All baddies) on the level map, end screen and level start, perks by rarity, the nest keeper and the new move-in intro with a walkthrough. Built before the Lagoon, so new worlds are made with accolades from the start. *Built and merged 2026-12-08 (#75–#83, #86); the real-iPad check is still to do, and so are the user's checks of the keeper's name, the perk numbers and the Skip button size.* Decided while building: on boss levels every placed minion counts, and "N bananas left behind!" flashes before the arena gate closes (LAST ONE! never points past a closed gate or at the boss); the common raptor reaches 3 tiles (192 px); the rare and super bolt-baby point to the nearest off-screen egg with no range limit; a baby is saved at the pop, and Skip or quitting leaves the egg waiting at the nest; the very first baby still becomes the buddy by itself, except in the walkthrough, where Make buddy is required; trophy medals also show on locked levels as a teaser, and the throne keeps its old badges; the 3 egg slots and the level-start banner were swapped for those medals after the first look (too confusing, too wordy); the nest keeper is "Nana Tess" (a placeholder in `NEST_KEEPER_NAME`), her walkthrough lines sit in a bubble pinned to the top of the screen (her own greeting stays hidden until the walkthrough ends), and she stays a dino in goat mode; her art (a triceratops in profile, apron tied at her back, monocle) was signed off after two rounds. |
| 6 ✅ | **World 4: Lagoon** | Water and tides, swim fins, Baby Arni, 2 minions, 5 levels, Captain Plantain, music. *Mechanics, minions, boss and music merged by #91; the 5 levels (Banana Beach, Coral Drop, Sunken Ship, Tide Pools, and the ship with a new 3-egg dock) built 2026-12-08, the real-iPad check is still to do.* Decided while building: the reachability lint now opens locked doors (it doesn't play the keys; `enoughKeys` checks they exist), a fall's nest may sit at the bottom of a tall level, and Goat Keep's play numbers moved to 21–24 to make room. |
| 7 ✅ | **World 5: Sky and the ending** | Clouds (wind and the scrolling chase come from Milestone 4), Mega Arni, 2 minions, 5 levels, Sky Rex, ending, credits. *Decided 2026-12-09 (see "World 5: Sky" and "Story"); built 2026-12-09 (#97–#108) on the milestone branch `claude/arni-v2-milestone-7-dbf866` and merged to `main` by #109; the real-iPad check is still to do, and so is a hand playtest of the Sky levels (Storm Tower's updraft floors, the Airship Chase's balloon gauntlet) and filling in the kids' names (`CREDITS_TESTERS` in `ending.ts`).* Decided while building: Sky Rex's split dash is a plain fast dash (capped at 900 px/s, wind-up at least 400 ms); he runs at difficulty 8; the airship deck has its own `airship` theme (its run-up plays the Sky tune); the chase has the storm only, no cannon fire; Goat Keep's play numbers moved to 26–29; Mega Arni is invincible to spikes too (pits and lava still count), smashes only what he runs into (never what he stands on, never transform amber), and a Mega bubble waits for Baby Arni to reach room; a shattered frozen Balloon Bunch pops both balloons; the dropped Bunchling ignores hits for 400 ms; the ending's first viewing can't skip the hatch or the credits, later ones skip with one tap; an interrupted ending plays again when the hub loads; Rocco is a goat kid in goat mode; the Nest Book has a Golden Egg page; Sky Rex's victory card has only "The ending"; a preview save unlocks the level after every beaten one when it loads; bosses can't be carried out of their arena on a long frame. The crumble and thin-ice regrow hitbox bug is fixed in live levels too (#108, it changes v1 play: a regrown tile is solid all the way across again). Left for later: in Cloud Steps (w5-1) the start Bunchling can still reach an idle Arni after about 13 s by dropping cloud to cloud (cols 20–22, then 15–18, then the start floor); `walkersNearStart` in `skyLint.ts` should follow chained drops and drop spawns placed in the air to where they land, and w3-2 should come off its known list (the lint does not flag it). |
| 7.5 ✅ | **Audit fixes and power rules** | The bug pile from the 2026-12-09 audit, the move-in gate, the avalanche start, classic powers that last until a hit, ground pound as a base move, the perk and upgrade rework, boss hard-mode hooks, level tooling, and the replay flow basics. See "Milestones 7.5 and 7.6: the audit follow-up". |
| 7.6 ✅ | **Content rework** | Every level retuned and the flat ones redesigned (Worlds 1–2 too, as preview-only maps), dig claws and ice breath placed, boss reworks with Sky Rex's multi-stage finale, the living hub, shop depth and the buddy perk retune. *Decided 2026-12-10 (see "Milestones 7.5 and 7.6: the audit follow-up"); built 2026-12-10 (#128–#159) straight to `main`, all preview only; vitest went from 3,827 to 4,607. Still to do: the real-iPad check, a hand playtest of the reworked levels (most were checked by teleport, reachability and lint, not played start to exit), and the kids' playtest.* Decided while building: see "Milestone 7.6 as built" below. Left for later: see the same section. |
| 8 | **Hard mode** | Overlay format, 25 overlays, night color scheme, boss scaling, gold trophies and rewards |
| 9 | **Polish and release** | **Build v1 → v2 carry-over** (eggs decided in 5.5; coins, unlocks and preview saves decided 2026-12-12, see "Milestone 9 decisions"), the release-switch PR, ~~the two must-fix bugs~~ (fine as they are), balancing (prices, difficulty), performance pass on the old iPad, PWA cache bump, update `arni-design.md`, release |

### Milestone 5.5 build order

Small PRs, tests first, all preview only:

| # | PR | What |
| --- | --- | --- |
| 1 | **Accolades core** | Save v2: per-level accolades, `hatched` keyed `w1-2#goal`, a small conversion of existing preview saves. `trophies()` becomes goal, clutch (all 3 eggs in one run) and enemies (`placedMinions(level)` counts beatable placed minions). The coin trophy goes. `waitingEggs` reads accolades. `moveIn` uses the new rule (goal per beaten level, plus clutch where the All Eggs trophy was won). `dev=beat10` sets goal accolades. |
| 2 | **Hybrid draw** | `PINNED_RARE: Record<levelId, babyId>` (enemies eggs), with the boss level → the super-rare; goal and clutch draw from commons only. Tests: every rare and super-rare is pinned exactly once, and each world has 2 × levels commons. |
| 3 | **Buddies by rarity** | `PerkState` takes the baby's rarity (table above). |
| 4 | **Enemies left** | "10 left!" and "5 left!" flashes and the LAST ONE marker (pure `enemiesLeftCue(before, after)` plus a thin scene system). |
| 5 | **End screen hatching** | Victory screen: 3 trophy medals, newly earned eggs hatch in place, skip → waits at the nest. Hints for missing accolades. |
| 6 | **Level list and banner** | 3 trophy medals per level (built first as egg slots with the pinned silhouette, and a start banner; both swapped for the medals). |
| 7 | **Nest keeper and intro** | Nest keeper sprite and spot, the 4 new story cards (scattered eggs, "not all dinos" silhouettes, the 3 trophies; they replace today's "Arni held onto N eggs" card), and the walkthrough added to `tour.ts`: first hatch → make buddy → perk card → hatch all → World 1 door. |
| 8 | **Wrap** | Changelog, `arni-babies.md`, a browser check of the whole move-in flow, then the real iPad. |

Art that can be made alongside PR 1: the nest keeper (idle and talking poses), card 3's scattered eggs, the LAST ONE marker, and the trophy medal icons.

### Milestone 7 build order

Decided 2026-12-09. Small PRs, tests first, all preview only. They target the milestone branch `claude/arni-v2-milestone-7-dbf866`, which merges to `main` as one PR at the end. Agent rules: `arni-m7-build-brief.md`.

| # | PR | What | Needs |
| --- | --- | --- | --- |
| A | **Sky terrain** | Clouds `+`, bobbing islands `Q`, balloon platforms `0`; the `sky` theme's tiles and backdrop; a sandbox; `arni-sky-lab.html` | — |
| B | **Mega Arni** | Amber `x`, the transform, its pose and badge, the boss rule, shrinking in tight spaces | — |
| C | **Sky minions** | Bananacopter `e`, Balloon Bunch `9`, their art, sounds and goat looks | — |
| D | **Sky Rex** | `skyRex` in the boss framework (3 phases borrowing Rex, Banana Split and Captain Plantain), the airship-deck arena, art, voice, a sandbox | — |
| E | **Music** | Sky, the final boss and the ending tunes, in the `music.ts` format | — |
| F | **The 5 Sky levels** | World 5 in `WORLDS`, Cloud Steps, Skyfall, Storm Tower, The Airship Chase, Rex's Airship; pinned rares; reachability | A–E |
| G | **The ending** | The Golden Egg hatch, Rocco and his roar beam, party cards, credits, `hardUnlocked`, the hard mode "coming soon" door, statues for Banana Split, Captain Plantain and Sky Rex | D (and F for the real trigger) |

Checkpoint 1 (after A–E) and checkpoint 2 (after F–G): a browser smoke test and an adversarial review, at most 2 review rounds each.

*Done 2026-12-09:* A–G merged as #97–#103, then fixes from the reviews and playtests: #104 (Sky Rex stays in his arena), #105 (Sky art polish), #106 (ending polish), #107 (Sky levels polish: start spots clear of minions, updraft signs, the airship deck's ground) and #108 (the regrow hitbox fix, live). The milestone merged to `main` as #109.

### Milestones 7.5 and 7.6: the audit follow-up

After Milestone 7 an audit (2026-12-09: five code sweeps plus browser spot checks; report: the "Arni 2 Audit" artifact) found that **Worlds 3 and 4 got easier rather than harder** (3 and 6 enemies per level on average against World 2's 23, few hazards), **dig claws and ice breath are in no real level**, the classic timed powers stop mattering after World 2, the finale is the flattest boss fight, and about nine real bugs, one of them a release blocker. This work goes **before hard mode**, so each hard-mode overlay is written once, on the final maps.

**Decided in the interview (2026-12-09):**

| Topic | Decision |
| --- | --- |
| When | Before Milestone 8, split in two: **7.5** (fixes, rules, tooling, small UX) and **7.6** (content rework) |
| Shipping | **Straight to `main`, one small PR at a time**, behind the preview flag (no milestone branch). Tests first, as always |
| Classic powers | Fire roar, sword and ground pound last **until Arni is hit** (preview only; the live game keeps 20 s). Mega Arni stays timed (10 s), because it makes him invincible |
| Ground pound | **A base move**: ↓ in mid-air always slams, breaking what's underfoot (crates, boulders, amber), cracking thin ice and pressing pound switches. The pound amber adds the **shockwave** (hits nearby minions, stuns goat herds, startles fainting goats) |
| Enemies-left flashes | Stay at **10 and 3**. Levels are sized so that at least "3 left!" fires (more than 3 minions); boss levels are exempt |
| Levels | **Everything**: retune every level, place the missing powers, redesign the flat Arni 2 levels, and grow some Worlds 1–2 levels vertically |
| Finale | **Multi-stage Sky Rex**: rigging chase, deck fight, balloon-roof fight; the blow that defeats him pops the balloon (a whipped-back ball only stuns him, as in every phase) |
| Hub and shop | Replay flow basics, the living hub, shop depth (**Barnaby stays at his stall**, no walking around) and the buddy perk retune are all in |

**Rules that follow:**
- **The live game must not change** unless a PR says so on purpose. Worlds 1–2 maps are shared with the live game, so their redesigns ship as **preview-only rows** (`LevelDef.previewRows`, picked by the flag); the live game keeps today's rows. Level ids, egg spots and save keys stay the same. A live bug fix (like #108) needs the user's OK in its PR.
- Powers are placed for the new rules: a level that hands out a power uses it within the next screen or two, and every world from 3 on has at least one classic-power amber.
- Level budget, checked by a test (C0; reworked 2026-12-10, see below): minions **per screen of level length** (a screen is 20 columns, or 11.25 rows in a tall level), counting the whole level as the All baddies trophy and the cues do: **W1** 0.7–1.4, **W2** 1.5–3.5, **W3** 1.5–2.5, **W4** 1.5–2.5, **W5** 2.0–3.5, **Keep** 1.5–3.0, and every non-boss level at least 4 minions. A boss level is split at its gate: at most 8 minions placed in the arena, and a run-up of 2 screens or more holds at least its world's floor (it may run busier). Plus hazards in every level from World 3 on, and every two checkpoints at least 35 tiles apart across or up and down (either axis; decided 2026-12-10, so a square level like the Screaming Tower can keep a checkpoint before each pit).
- Every level PR includes a minimap (from the C0 script) and a browser screenshot, and keeps reachability green.

#### Milestone 7.5 build order (fixes, rules, tooling)

| # | PR | What | Size |
| --- | --- | --- | --- |
| A1 | **Move-in gate** | Pre-move-in, "Next Level" after Rex's Throne goes back to the map with the Move-in button, and the old map never selects a World 3+ level. After moving in, Rex's Throne no longer says "Rex is beaten for good!" (`VictoryScene.ts:108`, `nextLevelIndex`, `bossInfo.ts:35`). **Release blocker** | S |
| A2 | **Death and respawn** | Pause can't open during the death spin (or cancels the queued respawn); the pterodactyl catch skips balloons and any `lastSafe` behind a chase front or outside a closed arena, and `lastSafe` clears on respawn; the Power Pack power comes back after a game over | S |
| A3 | **Boss bug fixes** | Rex's 3rd and 4th summons land inside the arena (live change: needs OK, else preview only); check in the browser whether Rex can hop through the gate, and fix if so; "Get them, minions!" only when minions come; drop the unused `crack` action | S |
| A4 | **Avalanche and chase starts** | The chase starts when Arni first moves (or after a "RUN!" countdown), with a rumble and snow spray at the left edge before the wave is on screen. Same for the Airship Chase's storm | S |
| A5 | **Power HUD and hints** | The ring uses the granted duration; pickup hints say "Tap SPECIAL"/"WHIP" on touch; fixed badge slots; a tick for the last 3 s and a fizzle when a power ends; a glow on Arni while fire or pound is on (embers, a dust ring) | S |
| A6 | **Visual fixes** | Shop tabs fit any number of cards (two rows or a scroll); hard mode door and Sky Rex statue spacing in the hub; the ship's node colour on the map; world lists label levels 3-1…3-5; Sky Rex's dash gets its own pose, speed lines and a "SPLIT DASH!" line | S |
| A7 | **Perf pass** | `Water.ts` and `Chase.ts` redraw only when something moved; no per-frame arrays and rects in `Mechanisms`, `Enemies` and `arniRect()`; cap hit and defeat tweens | S |
| A8 | **The Big Climb's left gap** | Asked for after playtests (2026-12-09): the one-tile hole in the ledge under the middle checkpoint (row 21, `##.#####`, col 2) is too tight. Arni can't get through it, even climbing the left wall with claws. Widen it to at least Arni's width plus a tile, so a claw climb or a jump passes cleanly. The pocket under that ledge (rows 22–26, left side) holds only icicles and a lone gem: give it a reason to visit (an amber or a clutch egg moved there) or fill it in. Reachability and the budget stay green | S |
| B1 | **Until-hit classic powers** | Fire, sword and pound (the shockwave) last until a hit, in preview. The HUD badge shows no ring for them. Mega stays timed. Tests in `powerups.test.ts` | M |
| B2 | **Ground pound as a base move** | ↓ in mid-air always slams (preview): breaks crates, boulders and amber underfoot, cracks thin ice, presses a new pound switch tile. The pound amber adds the shockwave. Reachability models the slam as a base ability. Check that no Worlds 1–2 secret opens early | M |
| B3 | **SPECIAL stacking** | A classic fire never takes SPECIAL from a level-long SPECIAL power: Power Pack and Lucky Amber skip fire then, and a lint stops fire ambers in levels with a jet pack, dig claws or ice breath | S |
| B4 | **Perks and upgrades rework** | Plesiosaur becomes **Tough powers** (a classic power survives 1 hit, 2 hits, or 1 that comes back at each checkpoint; it also stretches Mega and ice-breath freezes). "Longer Powers" becomes **Sticky Powers** (keep your power through a game over). **Lucky Amber** gives a chance that a beaten minion drops a power bubble. Purchase ids stay, so saves keep what they bought | M |
| C0 | **Level tooling** | `LevelDef.previewRows`; a level budget test (counts and ranges above, cue fires, hazards, checkpoint spacing, powers per world); a minimap script (`scripts/arni-minimaps.ts`) that writes an SVG per level; `skyLint` follows chained drops (the Cloud Steps start Bunchling) | M |
| D1 | **Boss hard-mode hooks** | Every boss takes a `hard` flag plus a difficulty that can go past 10; Banana Split's, Captain Plantain's and the Goat King's fixed windows and hits are derived from them. No hard content yet, just the hooks Milestone 8 needs | M |
| E1 | **Replay flow basics** | Retry on the end card when a trophy is missing; each hub door shows its world's medal count; on touch the world list's first tap selects (and shows what's missing) and the second plays; the hub starts at the last door used | S |

A1–A8, B3, C0, D1 and E1 don't touch each other's files and can run in parallel. B1, B2 and B4 go in that order. Checkpoint at the end of 7.5: a browser smoke test of the move-in flow, a classic-power level, a chase and a boss, and then the real iPad.

**7.5 merged (2026-12-09).** Every PR went straight to `main` after an adversarial review and a gate against `main` (typecheck, lint, full tests): #111 A4, #112 A8, #113 A2, #114 A1, #115 C0, #116 B3, #117 A3, #118 A5, #119 E1, #120 D1, #121 A7, #122 A6, #124 B1, #125 B2, #126 B4. Vitest went from 3,576 to 3,827. The browser smoke test passed on `main` (move-in from the old map through the intro to the hub, the Avalanche Pass start and catch, the Banana Split fight with an until-hit fire lost to a hit, and a live level with preview off; no console errors). The real iPad check is still to do.

What changed while building, beyond the table:
- A2's double-respawn fix (pause during the death spin) also applies to the live game, as OKed. A3's summon spread and arena hold stay preview only.
- A Baby Arni pop does not take a held power (decided 2026-12-09): you lose a power only when you lose a heart. A pit, lava or the avalanche counts as a hit.
- A fire picked up over a held jet pack, dig claws or ice breath stays timed (20 s), so it can't hide that power until a hit.
- A6 shrinks shop cards to one row rather than two rows or a scroll.
- B4: Tough charges belong to the power (a new pickup refills them); the last heart spends no charge; Sticky Powers keeps the power and its charges through a game over, and the Power Pack then only fills an empty slot; Sticky Powers drops the old +20% duration; Lucky Amber keeps the 15% coin-amber roll and adds a 10% drop from level-placed baddies (never fire during a level-long SPECIAL; boss summons never drop).
- D1 raised the boss difficulty cap to 15, with floors and caps per boss; `LevelDef.hard` exists but nothing sets it yet.

**Budget reworked (2026-12-10).** Measured, World 2 held about 2.2 minions a screen, World 3 about 0.5 and World 4 about 1.2, and the count ranges would have trimmed World 2 for being long rather than crowded. So the budget became a band of minions per screen that rises after World 1 (above). There is no per-screen rule: a level places its minions where it likes as long as the total fits its length, and later levels may be made longer when they need the room (same id, egg spots and save keys). No per-screen cap unless pile-ups show up.

Follow-ups for 7.6:
- The "Move into the World Hub" button on the old map covers the subtitle under the title.
- Sky Rex's dash speed lines are faint against the pale sky.
- When the first `previewRows` lands, add a guard that egg counts and ids match `rows`.
- A one-time hint teaching the base slam, and per-gate channels if a level needs separate pound-switch gates.
- The fire badge and the fizzle: the fizzle also plays when a level-long SPECIAL replaces a held fire (harmless).

**B2 as built** (see `slam.ts`): in the preview ↓ in genuine mid-air always slams. It is not offered in the coyote window after a ledge, while the jet pack thrusts, touching water, clinging, or on the ground; a ↓ held from before the jump (the super jump) never slams. Baby Arni can't slam; Mega Arni slams like normal Arni. The slam breaks crates, boulders and amber underfoot, makes thin ice give way at once, and presses **pound switches** (`_`, a floor plate): a press opens the same gates as a whipped switch, **once**: it latches, and pressing it again (or any slam) never closes them (the whip switch still toggles; per-gate channels can come in 7.6 if levels need them). The base slam needs 1.5 tiles of air under Arni's feet when ↓ is pressed, so a late tap before landing doesn't break what he meant to stand on; the pound power slams at any height. The pound amber adds the shockwave only. `level/slamAudit.ts` checks that no level opens early (none do); a test pins it, so 7.6 levels that seal a pocket under a floor crate will be flagged.

#### Milestone 7.6 build order (content rework)

Needs B1–B4 and C0. Each world is its own track, and the tracks can run in parallel.

| # | PR | What | Size |
| --- | --- | --- | --- |
| C1 | **Bring back old pieces** | Theme art so crumble, moving platforms, bounce pads and the Spotter, Bruiser, Mush and Crownie fit Peaks, Lagoon and Sky, so later worlds can remix them | M |
| C2a | **Peaks: Snowy Foothills and The Big Climb** | Retuned to budget; snow and the **dig claws** amber introduced in 3-1; more foes and an ice breath moment on the climb | M |
| C2b | **Icicle Caverns redesign** | A real keys level: key 1 down a dig-snow shaft, key 2 a trip back left through the wind, Frostlings frozen into steps with **ice breath** | L |
| C2c | **Avalanche Pass redesign** | A stepped downhill run with the wave rolling down behind you, then an escape chimney up an updraft; foes and thin ice on the way. The secret goat climb stays | L |
| C3a | **Lagoon: Banana Beach and Coral Drop** | Retuned; sand and dig claws; hazards; fewer checkpoints | M |
| C3b | **Sunken Ship redesign** | Stacked decks: key in a flooded bilge, door at the top; the Baby amber away from the Puffnana | L |
| C3c | **Tide Pools redesign** | A cliff where low tide opens a cave and high tide lets you swim up; an up-current elevator; a mouse-hole egg room | L |
| C4a | **Sky retune** | Cloud Steps, Skyfall and Storm Tower to budget; switch gates in Storm Tower; Crownies as flyers | M |
| C4b | **Airship Chase rigging** | A mid-chase climb up the rigging onto the airship | M |
| C5 | **Goat Keep check** | Budget and perf (the Ram Halls is 1.65× the biggest v1 map): trim if the iPad struggles | S |
| C6a–d | **Worlds 1–2 vertical (preview rows)** | Branch Hop gets a branch tower, Lava Lake a cave under the lake, Peel Plant a lift shaft, Rotten Row a sewer; no trimming (World 2 already sits in its band); Sunny Start gets a 4th minion and Rex's Throne its checkpoint spacing; classic powers placed for the until-hit rule | M each |
| D2 | **Banana Split** | An ice breath amber in the arena (a frozen half is a step and a hit); round 2 changes the lake (thin ice opens, icicles drop from his crashes) | M |
| D3 | **Captain Plantain** | Phase 2 differs from phase 1: he walks the deck, or fires two cannons, or his crew swings in | M |
| D4a | **Finale framework** | A boss fight with stages: an arena per stage, a camera move between them, health and phase carried over. Ported first with Sky Rex unchanged | M |
| D4b | **Stage 1: the rigging** | Rex taunts and fires from above while Arni climbs the rigging through gusts; it ends on the deck. Replaces Rex's Airship's run-up | L |
| D4c | **Stage 2: the deck** | Today's phases 1–2 with airship art (hull planks, rigging, the balloon above, clouds rushing past) | M |
| D4d | **Stage 3: the balloon roof** | Clouds, a jet pack amber, phase 3's moves (a sky duel since 2026-12-19); the blow that defeats him pops the balloon (a whipped-back ball only stuns him, as in every phase) and leads into the ending | L |
| D5 | **Boss personality** | Taunts that react (a miss, two hits in a row) for every boss; the babies and Rocco's egg cheer in the finale's last stage | S |
| E2 | **Living hub** | Babies roam the whole valley and sit on the decorations they unlocked; WHIP your buddy to pet it; Nana Tess's and Barnaby's lines point at your next missing trophy or a new world; a missing-trophies board by the nest that jumps into the level; doors in their world's look; the hub's empty right end gets decorations spread into it | L |
| E3 | **Shop depth** | Barnaby stays at his stall but gets a "today's special" and a line for every item; hats priced by tier, not list order; new tabs for **buddy accessories** and **hub furniture** (fixed spots); **one-run treats** (a feather that catches one fall, a heart snack); a big late coin sink (a golden nest); the set-complete prizes (snorkel, earmuffs, leaf crown) as rewards, not buys. Prices are tuned in Milestone 9 | L |
| E4 | **Buddy perk retune** | Goat kid becomes **sure-footed** (no knockback, wind and screams push half as hard) so it isn't a second Woolly; egg radar points at whatever trophy is still missing (clutch eggs, then the last minion, then the exit); Rocco's beam gets a cooldown. Numbers tuned in Milestone 9 | M |
| F1 | **Goat-mode coverage** | Decide on goat looks for snowballs, icicles, cannonballs and the ice-breath puff; a test that every minion, boss and projectile sprite has a goat or is on an explicit list | S |
| W | **Wrap** | Changelog, `arni-design.md` notes, the minimaps of every level in the PR, a browser pass of every world, then the real iPad and a kids' playtest | S |

**Decided 2026-12-10 (D4d):** the blow that defeats him pops the balloon (a whipped-back ball only stuns him, as in every phase).

#### Milestone 7.6 as built

**Merged 2026-12-10 (#128–#159).** Every PR went to `main` after an adversarial review and a gate. Vitest went from 3,827 to 4,607. New lints and tools: `liftLint` (lifts can't crush or strand Arni, and a plain jump can board and leave each one), `updraftLint` (the chimney exit simulation: the real player, wind and gust code from the foot of a column), `chaseClimb` and `chaseUpdraftProblems` (the lead a kid keeps through a climb inside a chase), `walkerLint` (ledge-blind walkers), `headroomLint`, `walkersNearStart` and `chargersNearSpots`, and a pure egg guard for `previewRows`.

Decided while building (beyond the table above):
- **Budget:** a whole-level density band per world, no per-screen cap, no trimming of World 2; every two checkpoints at least 35 tiles apart on either axis.
- **Captain Plantain:** only phase 2 gets the crew (at most 2 on deck, 3 from difficulty about 6); they are boss summons.
- **Rocco's beam:** a 6 s cooldown that starts when the beam ends (cut to 1 s on 2026-12-11); baddies it beats already counted for All baddies, so no code was needed.
- **Goat kid:** only headwinds are halved (never a tailwind or an updraft), and hazard tiles still pop it off.
- **Treats:** bought, spent on the next real level entered (not in the hub or a sandbox), win or lose; a retry does not refund them. The feather works after a pterodactyl's catch.
- **Shop:** the special is 25% off, rounded up, one pool item a day; the three prize hats did not exist, so they were added as hats and made rewards (leaf crown for raptors, earmuffs for woollies, snorkel for plesiosaurs).
- **Hub:** the board lists only unlocked or beaten levels in open worlds with a missing trophy; Goat Keep once found.
- **Finale:** the rigging stage ends when Arni crosses the deck's gate, never on hits; the deck stage ends on the hit that opens phase 3; the pop happens on the defeating blow, not on the reflect; a stage pan lasts 1.4 s and can't be skipped; a game over on the roof never puts Arni back on the deck.
- **Icicle Caverns:** the way to key 2 is two one-way branch steps at (87–88,11) and (87–88,9), all plain jumps, and it needs no minion (a test removes every minion). Freezing a Frostling is only for the optional egg shelf on islet B. There is no checkpoint in the bilge.
- **Calm respawns (#159):** `calmLint` checks that no foe can hurt an idle Arni within 3 s of the start or any checkpoint. It covers walkers, chargers, thrown peels and snowballs, flyers, Peel Sharks, and anything within 2 tiles. Preview maps were changed to pass; the Sky Rex rigging waits 3 s after a respawn before its first shot. Live World 1–2 `rows` are on its KNOWN list, per spot and pinned by hash; the w3b-2 Billy Ram pen is kept by decision.
- **Respawn reset (decided 2026-12-10, preview only):** on a respawn every living minion within `RESET_TILES` (27: the fastest minion's 3 s reach plus a margin) goes back to its placed spot, asleep. Defeated minions stay defeated, so All baddies and foes-left are unchanged. It skips the boss, boss summons and arena minions during a fight, and the chase front.
- **Boss reactions** are preview only. They never talk over a phase shout, and a reaction held back more than 2.5 s is dropped.
- **Walker lint:** bunchlings and frostlings on ice can't turn at a ledge, so they may not stand where their run ends in a fall of more than 3 rows (a downhill step on the route up to 6 is fine), a hazard or a pit. The preview maps were fixed by swapping 31 of them for bruisers or snowpeels.
- **Tall levels:** the camera rests Arni lower on screen (offset 190 instead of 40; look-up 270 instead of 170); held framing (a chase, a fight, a stage pan) is unchanged.
- Level changes that move eggs: egg ids are spawn-order indexes, so some preview levels (Banana Beach, w3-1, w1-4, w2-4) now map ids to different eggs. Only preview saves are affected.

Left for later (known, collected from the PRs):
- **Checks not done:** the real iPad (including the Ram Halls frame time, measured only on a desktop GPU with 4x throttling: 60 fps); a hand playtest of the reworked levels (Sunken Ship, Tide Pools, the Big Climb's alcove, Branch Hop's 12 tiers, the rigging climb, the balloon roof's jet pack, goat kid / bolt-baby / Rocco in play); the kids' playtest. Not tuned until Milestone 9: boss pacing numbers, prices, the Avalanche Pass chimney wait (about 3 s), Plantain's crew timing, the rigging gust timing.
- **KNOWN lint lists:** the live Worlds 1–2 `rows` still fail `walkerLint` (w1-2 to w1-5, w2-1 to w2-5: bunchlings over pits, thorns, lava or drops), `walkersNearStart` (w1-5, w2-1, w2-2, w2-3, w2-5) and `chargersNearSpots` (w1-1, w1-2, w1-4, w2-1, w2-5: a Peelback with a line onto a checkpoint). They stay because the live game must not change; the preview maps are fixed. Fixing them is a live change that needs the user's OK. One preview entry is kept on purpose: the Ram Halls (w3b-2) ram pen, where the Billy Ram paws for 0.7 s, 3 tiles from a checkpoint.
- **Finale roof HUD** (fine as it is, decided 2026-12-22; not being fixed): the HUD covers Arni when he stands at the roof's ceiling. An empty row above the ceiling doesn't fit (`balloonRoof.test.ts` wants the ceiling in row 0, and one more row takes w5-5 over its area cap in `skyLevels.test.ts`). The fix is to let the roof stage's camera bounds start one row above the world (`stageCameraBounds`, `stageCameraTarget` and four roof camera tests).
- **Lava Lake's cave** has no depth backdrop: it shares the sky and volcano backdrop, so it reads as a canyon under a roof. A dark backdrop swap would fix it.
- **Known weak spots:** Storm Tower has one checkpoint, on Floor 3 at (18,25), so a death on Floors 1–2 or 4–5 restarts from Floor 3 or the start; K1 and K3 lost checkpoints to the spacing rule (feel check in Milestone 9); babies with tall crests overlap the buddy halo; the shop's special changes at local midnight only when the shop is reopened; hub perch heights sit high on irregular statues; Peels, goats and other minions hitting Arni don't count as "the boss hurt Arni" for the smug taunt.
- **Wrap browser pass:** every level with preview on and off, the hub, the shop and a full forced finale (rigging, deck, roof, the pop, victory). No console errors, foe counts matched, nothing fell through or got stuck. Still open:
  - Live w1-5 and w2-2: an idle Arni is hit at the start at about 4.7 s (v1 behaviour, unchanged).
  - A boss line once drew over another on the roof in a stepped run; not confirmed in real time.
  - Foes that woke up and are re-woken after a reset can reach Arni at about 4 s. That is outside the calm window and accepted.
  - Respawning inside a boss arena doesn't reset arena foes, by design.
  - The reset can visibly snap foes on other floors within 27 tiles back to their spots.
- **Art follow-ups:** the new old-piece skins are accessories on the live SVGs and could be redrawn; Arni's `fireball`, the Crownie's `enemy-fire`, the thrown `peel` and the `goo` puddle have no goat look (on the goat coverage exceptions list).
- **Merge friction:** `pnpm lint`'s ESLint half reports a parse error in `src/lib/catan/store.svelte.ts` on `main` (unrelated to Arni).

**Rough size:** 7.5 is about 17 PRs (mostly small); 7.6 is about 30, so it's the bigger half, at roughly Milestone 7's scale twice over. If it needs trimming, cut in this order: C6 (Worlds 1–2 vertical), D5, E3's furniture and accessory tabs, then C4b.

**Still open:** whether A3's Rex summon fix also goes to the live game; the exact Lucky Amber chance and the treats' prices (Milestone 9).

### Milestone 9 decisions (2026-12-12)

Decided with the user, one question at a time. Milestone 9 goes before Milestone 8 (see "Tasks to add").

| Topic | Decision |
| --- | --- |
| Arni 1 coins | Not carried as a sum. Every Arni 1 player (any beaten level) gets a flat **100-coin welcome gift**, once. Prices are retuned in balancing |
| Arni 1 unlocks | **Kept.** Unlocked levels stay unlocked and beaten levels keep Clear. A kid who beat all 10 gets the "Move into the World Hub" button and the "Rex escaped!" intro straight away; a kid partway through carries on from the level map, on the new Worlds 1–2 maps |
| Arni 1 eggs | Unchanged from 5.5: goal per beaten level, clutch where All Eggs was won, never enemies, at most 20 |
| Owned cosmetics | Nothing to carry: the Arni 1 save has no wallet and no shop |
| Existing preview saves | **Kept as they are.** A device that already has an Arni 2 save carries on and skips the Arni 1 carry-over entirely (no welcome gift there either: it moved in already) |
| The Arni 1 save | Kept untouched as a backup; never deleted or written by Arni 2 |
| Release switch | **Built 2026-12-22.** Arni 2 is **on by default**; a hidden dev switch can bring back classic Arni 1. Deleting the classic code paths is a cleanup after release |
| When it goes live | The flip is **its own PR**; the user merges it when ready. No fixed gate written down |
| What's new | **The story intro is enough** (the "Rex escaped!" intro and Nana Tess's walkthrough). The changelog stays a doc for the user, not an in-game screen |
| Names | "Nana Tess" is **final**. The user sends the testers' names for `CREDITS_TESTERS` before release |
| Must fix before release | Nothing left. ~~The finale roof HUD covering Arni at the ceiling~~ and ~~the Lava Lake cave backdrop~~ are fine as they are (decided 2026-12-22). Cloud Steps' Bunchling drift and the missing goat looks (fireball, Crownie fire, thrown peel, goo) wait until after release |
| Still to tune in balancing | Prices (treats, Golden Nest), the Lucky Amber chance, boss pacing, the Avalanche Pass chimney wait, Plantain's crew, the rigging gusts, Storm Tower and K1/K3 checkpoints |

**Carry-over built 2026-12-21** (`carryOver.ts`), with the preview on too: it runs at boot when there's an Arni 1 save and no Arni 2 one, so the start menu says Continue. Reset Progress leaves a marker so the old progress doesn't come back. To try it, the dev panel has "Start over from the Arni 1 save". Part-way players go to the hub as well (this replaces "carries on from the level map" above).

Even though everything ships at once, try to put Milestone 4 in front of the kids privately to check that the new level shapes are fun before building two more worlds the same way.

## Open questions (resolved)

1. ~~**Cutie the baby goat**~~ **Decided:** the guard melts. A goat guard blocks the main door; bring Cutie to him and he melts and opens it.
2. ~~**Boss names**~~ **Decided:** keep Banana Split, Captain Plantain, Sky Rex and the Goat King (they can still change later).
3. ~~**Baby species**~~ **Decided:** as planned (raptor, bolt-baby, woolly, plesiosaur, pterodactyl, goat kid). Starry Encore's babies became **parasaurs** on 2026-12-21 (they were recoloured pterodactyls).
4. ~~**Door gates**~~ **Decided:** no baby gates; doors open by beating the previous world. Shop prices get tuned in Milestone 9 against the kids' real wallets.
5. ~~**Game title**~~ **Decided:** keep **Arni vs. Rex** (same name and icon). "Arni 2" is just our internal name for the big update.
6. ~~**Goat mode and cosmetics**~~ **Decided:** the hat only. Goat Arni keeps the equipped hat (the goat sprite needs a head anchor) and has its own goat colors, with no trail.
7. ~~**Bonus levels**~~ **Decided:** cut. Goat Keep is the only bonus content; the time goes into the main worlds.

All open questions are answered (2026-12-05).

## Tasks to add

- **Order of the last milestones (decided 2026-12-12):** Milestone 9 (polish and release) goes **first**. Arni 2 ships with the hard mode door still showing "coming soon". Milestone 8's map-independent groundwork (the overlay format, the night colour scheme, boss scaling, gold trophies and their save shape) is built alongside; the 25 overlays are written after the kids' playtest has settled the maps.
- **Best times and target times (decided 2026-12-12, preview only until release):** built, and changed along the way: times count only for a perfect run, the stopwatch unlocks after a level's three trophies, and targets come from best times shared off the hub's Best Times board rather than a dev recording mode. See the `done` entries below. A visible **ghost Arni** replaying the user's run comes later, on top of the target times.

- `done` **Best time per level** (asked for 2026-12-08). Keep each level's best time locally (in the save, per level id, preview save only until release) and show it on the end card beside this run's time ("Time: 0:57 · Best: 0:49"), with a little "New best!" when you beat it. Only a finished run counts (the goal or the secret exit), and a dev sandbox never records one.
- `done` **Target times and the stopwatch badge** (decided 2026-12-12, built 2026-12-12). Built as:
  - **Best time**: `LevelRecord.bestMs` in the preview save (optional, so older saves load unchanged; the v1 save never gets one). The end card shows "Time: 0:57 · Best: 0:49" (the best from before this run) and a "New best!" when it's beaten; a first finish shows just the time. Time spent in the pause menu no longer counts (preview only). The level map's summary line adds "Best 0:49". Logic: `levelTimes.ts`; the time row's layout: `timeRowLayout` in `victory.ts`.
  - **Target times** are baked into `src/lib/arni/targetTimes.ts`, keyed by the new `LevelId` union (`levelId.ts`). They come from real play, not a dev mode (decided 2026-12-12): play normally, then share your best times from the hub's Best Times board and send them to Claude to commit. Each shared line is paste-ready (`"w3-1": 45200, // Snowy Foothills 0:45`). They are that device's save's times, so record on a device the kids don't use (or reset the preview save first).
  - **Best Times board** (hub, Home district, beside the trophy board): a big stopwatch on a post. Whip it for a list of each level's best time and stopwatch, tap a level to play it, and **Share my times** opens the share sheet (a text message, Claude, Notes…) or copies to the clipboard where there's no share sheet. Layout: `TIME_BOARD` in `hubLayout.ts`; list and share text: `bestTimesRows` / `shareText` in `levelTimes.ts`; screen: `TimesScene`.
  - **Stopwatch badge**: won when the level's best time is at or under its target (worked out from the save, nothing extra stored, so re-recording a stricter target can take it back). Shown on the end card beside the time, as a 4th medal on the level map and the level-start row. It gives no egg and is not a trophy: `levelTrophies`, `worldTrophyCount`, the missing-trophies board, accolades and egg totals never see it. Levels without a target show nothing.
  - **Perfect runs only** (decided and built 2026-12-12): a time counts only when the run reaches the goal (never the secret exit) with every egg and every baddie in that one run (`levelTimes.ts` `isPerfect`). The save field is now `LevelRecord.perfectMs`; times saved under `bestMs` before this are dropped on load. The stopwatch is hidden until the level's three trophies are earned (over any runs; `stopwatchUnlocked`), then shows dim on the map, the level start and the end card. The first unlock in the game on a level with a target swaps the end card's blurb for a one-time explanation ("New challenge! Every egg and baddie in one run, under 0:50", plus "… and you did it!" when it's already beaten), remembered as `SaveData.stopwatchIntroSeen`. Later unlocks just pop the medal in. After unlocking, a run that isn't perfect shows "Time: 0:41 · Missed 1 egg, 2 baddies" in the same row. The Best Times board lists unlocked levels with no time yet as "Go for it!". The card's layout is unchanged; `endTimes` works out the whole row.
  - **End card and "Collin's time"** (decided and built 2026-12-13): the target is presented as Collin's time (`levelTimes.ts` `TARGET_SETTER`, `targetCaption` "Collin 0:50"; the map says "Collin's time 0:50 ✓"). On the end card the stopwatch moved from the time row to the trophy row as a 4th medal (`medalRowXs(4, 150)`, captions 17px), and the time row is just "Time · Best · New best!". The trophy medals show this run (`endHatch.ts` `EndSlot.thisRun`, `medalLook`): the green check means you have the trophy, the gold ring and full colour mean this run got it, and the caption is this run's count. The stopwatch medal follows the same rule (lit when this run was perfect and at or under Collin's time). The one-time intro is a banner above the card (`VictoryScene.drawIntro`), not the blurb. The Best Times board has Level · Your time · Collin's time columns.
  - **Ghost Arni (later)**: the seam is `LevelScene.win`, beside the best time (notes in `targetTimes.ts`). Recording a ghost needs LevelScene to sample Arni each physics step (elapsed ms, x, y, facing, pose, size), delta-encoded, exported like the times and baked per level; a ghost scene would draw a see-through Arni following the samples.

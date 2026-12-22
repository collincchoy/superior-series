# Arni: "Encore" bonus world: spec for review

Brent Smith (of Shinedown) is stuck on Captain Plantain's ship. Find him, bring
him home through the World Hub, and he opens a hidden Van Gogh bonus world:
**Sunflowers**, then **Starry Night**. That world ends by spinning into the
painting and waking up at a Shinedown concert, where Arni plays a rhythm game
while Brent performs.

Status: **reviewed; decisions in §6.** Nothing here is built yet, except Brent's
`idle`/`sing` sprites (untracked, in `public/arni/assets/rocker/`).

Decided so far:
- The world plugs into progress like Goat Keep: its own world id, eggs, trophies and minimaps.
- The concert is a rhythm minigame.
- Each level reuses the existing mechanics with painted art and adds one new mechanic.
- No separate gate is needed: world 4 is already preview-only, so Brent is too.

---

## 1. Player flow

1. **The find (w4-5, Captain Plantain's Ship).** Above the dry dock there is a
   new branch platform at about cols 20–24, rows 3–4. It sits a little off the
   path, and you reach it from the jelly bounce at col 14. Brent is standing on it.
   - He shows a `!` when you get close, and "WHIP to talk" when you're within reach.
   - Talking to him freezes the level and plays the meeting dialogue (§2).
   - When it ends, he vanishes in a puff of music notes and the level carries on.
   - `brentFound` is saved the moment the dialogue opens, so dying or quitting
     afterwards still counts.
   - He doesn't come back on replays. The spot is well before the boss gate
     (col 63) and above all three flood heights (16, 11.7, 8.5).
2. **The hub.** Once `brentFound` is set, Brent stands at about col 66 on row 11,
   between the World 4 door (col 63) and the World 5 door (col 71).
   - One WHIP plays his talk in the dialogue box (§2), and when it ends the 4-B
     level map opens, like a door does. The map's way out leads back beside him.
   - The first time, the end of the talk sets `encoreFound`, which unlocks 4b-1
     the way `findGoatKeep` does.
3. **4b-1 Sunflowers → 4b-2 Starry Night.** These are normal levels with eggs,
   trophies and times. 4b-2's goal is a **painting frame** in place of the nest.
4. **The spin.** Reaching the frame in 4b-2 plays the win sting. The camera then
   spins and zooms into a swirling starry-night sky, fades to white, and you wake
   up in the crowd.
5. **The concert (rhythm game, §5).** Brent performs and Arni plays along. Every
   finish ends with a star rating and Brent handing over the **VIP backstage
   pass**, which goes on the Trophy Board. Then a short thank-you card, and back
   to the hub at Brent's spot.
6. **Afterwards.** The pass, plus a **Concert** button on the 4-B map so you can
   replay the concert by itself. Brent stays in the hub for good, by the World 4
   door, as the way back into 4-B ("Back for an encore?").

## 2. Dialogue (draft lines)

These are original lines in a kid-friendly voice. Shinedown fans are
"Shinedown Nation", and that's what Brent calls Arni. No song titles, lyrics or
logos are used anywhere.

**Meeting him on the ship**

| Speaker | Line |
| --- | --- |
| Brent | Hey hey! What's up? It's me, Brent Smith, from Shinedown! |
| *(stage)* | *A scream sound plays, with the caption "(fans scream from somewhere far away)"* |
| Brent | I'm so glad you found me. I was playing a concert, then suddenly I blacked out. From rockin' out too hard, I'm sure. |
| Brent | When I woke up, I was on this banana boat! I've got a spare VIP backstage pass for you if you help me find my way back. |
| Arni | *(no words: a thought bubble shows the hub door → an arrow → Brent. Arni stays a silent hero)* |
| Brent | Alright, Shinedown Nation, come find me back at the World Hub! |

**In the hub:** "Hey, it's you! Thanks for rescuing me!" / "I found a way back to my concert, but I'm going to need your help. Ready to rock? Let's go!" On later visits: "Back for an encore? Let's rock!"

**After the concert:** "You rocked it! Here's that VIP pass, like I promised. Come back for an encore anytime!"

## 3. The Van Gogh world: "4-B Starry Encore"

| | 4b-1 Sunflowers | 4b-2 Starry Night |
| --- | --- | --- |
| Look | Warm yellows and ochre, heavy brush texture, giant sunflowers, a blue-green wall-like sky | Deep blue swirling sky, a crescent moon, glowing star halos, a dark flame-shaped cypress, a sleeping village at the bottom |
| New mechanic | **Drooping sunflowers:** sunflower heads are one-way platforms. After you stand on one for about 0.8 s it droops and tips you off, then springs back after about 2 s. A shaking telegraph warns you first | **Swirl currents:** circular wind fields (center + radius + spin direction) that carry Arni around. They reuse the lagoon current's push code with a rotational field in place of a straight one |
| Enemies | Existing minion kinds with a painted look (per-theme art through `themed()`), no new kinds | Same |
| Eggs | 3 (babies from the new painted `gallery` area) | 3 |
| Goal | Nest | Painting frame → the spin |

The Van Gogh paintings are public domain, so the motifs are fine to use. The art
is drawn fresh in SVG in the spirit of the paintings, not traced.

**How the painted look is made:** a generator script draws brush strokes as
short, thick, rounded dashes that follow a flow direction (radial for
sunflowers, swirl for the sky).
- It does **not** use SVG filters such as `feTurbulence`. Those are risky on
  the Safari 12.5 iPad target and when SVGs are turned into textures.
- It follows the pattern of the existing `scripts/arni/*-build.ts` generators,
  with the output committed.

## 4. Implementation

### 4.1 Plumbing: the world id, save data and hub logic (lands first, everything else depends on it)

- **`level/levels/index.ts`:**
  - Add `"4b"` to `WorldId` and add `ENCORE_WORLD = "4b"`.
  - Add a `WORLDS` entry: `{label:"4-B", theme:"gallery", secret:true}`.
  - Register `w4b-1` and `w4b-2` with `secretLevel`.
  - Add both to `ARNI_LEVEL_IDS` in `levelId.ts`.
- **`hub.ts`:** turn the Goat Keep-only checks (`doorState`, `findGoatKeep`,
  `totalEggs` and `levelsInPlay`'s `keepFound`) into a general
  `secretWorldFound(save, world)`.
  - 4-B has **no door**. It is `"hidden"` in `doorState`, and Brent is how you
    get into it, so `HUB_DOOR_WORLDS` and `hubLevel.ts` don't need a new `D`.
  - Add `DevAction`s for `find-brent`, `encore` and `concert`.
- **`save.ts`:** add booleans `brentFound`, `encoreFound` and `concertDone`, read
  with `bool()`. Leave `VERSION` alone: optional booleans need no bump, and
  bumping wipes saves.
- **Tables that list every world** and now need a 4b entry (typecheck finds the
  ones I missed): `pinned.ts` `WORLD_AREA`/`PINNED_RARE`, `budget.ts`
  `DENSITY_BANDS`, `mapNodes.ts` `NODE_COLOURS`, `Theme` in `assets.ts`,
  `backdrop.ts`, `songForLevel` in `audio/music.ts`, and the map background in
  `LevelSelectScene`.
- **`nextLevelId`** already stops at a secret world's edges. That's fine.

### 4.2 Brent: the NPC and a reusable dialogue box

- **New `brent.ts` (pure logic):**
  - Name, art keys and dialogue script data.
  - `brentWhere(save) → "ship" | "hub" | "gone"`.
  - `brentSpot(hubDoors)`, placed the way `goatStatueSpot` is.
  - `brentHubScript(save)` for the first visit versus "encore".
- **New `dialogue.ts` (pure logic):** a pager. A script is a list of
  `{speaker, text, sfx?}`. It tracks state, handles advance and skip, and says
  when it's done. It's tested, and later NPCs can reuse it.
- **New `scenes/systems/DialogueBox.ts`:** a box at the bottom of the screen
  with the speaker's name and a small portrait.
  - WHIP, JUMP or a tap advances it. Text types on, and a tap during typing
    finishes the line.
  - While it's open, a new `dialogueHold` flag on `LevelScene` pauses physics,
    using the same pattern as `holdForMelt`/`stageHold`.
- **Spawn kind `brent`:** a new character in `SPAWN_KINDS`/`SPAWN_CHARS`, a
  texture in `SPAWN_TEXTURES`, a symbol in `minimap.ts`, and placement in w4-5.
  Reachability lint has to pass.
- **Hub:** a `BrentSpot` system modelled on `BabyNest`'s keeper (zone plus WHIP),
  set up in `LevelScene` next to `ShopStall`. Add a `LevelStartData.hub.atBrent`
  spawn for coming back from the concert.
- **Scream sound:** a short filtered noise sweep in `SoundBank`, with the caption
  shown as stage text.
- **Art:**
  - Done: `rocker/idle`, `rocker/sing`.
  - New: `rocker/perform-1..3` for the concert (bob, mic up, guitar-hero
    knee-slide), and a portrait crop for the dialogue box.
  - Arni's reply is a thought-bubble picture (the hub door, an arrow, Brent).
    The dialogue box needs a "picture" line type: `{speaker:"arni", picture}`
    in place of text, drawn as a bubble over Arni. Arni gets no portrait.

### 4.3 The two levels and their mechanics

- New files `level/levels/w4b-1.ts` and `w4b-2.ts`.
- **Mechanics as pure logic, with tests:**
  - `droop.ts`: a state machine `upright → shaking → drooped → recovering`,
    driven by standing time.
  - `swirl.ts`: a velocity field. Given a point, center, radius and spin
    direction it returns the push. The push points along the circle and falls
    off at the edge.
- Legend entries for both mechanics, plus systems in `scenes/systems/`.
- The painting-frame goal is a new tile, or a per-level `goalArt` option on the
  nest. The option is simpler.
- Both levels must pass every lint suite that loops over levels: headroom, trap,
  walker, calmSpots, eggGuard, nearStart, reachability and budget. Regenerate
  the minimaps.

### 4.4 Art (`gallery` theme)

- A tileset (ground, platforms, branch variants) and two parallax backdrops.
- The drooping sunflower in three frames, swirl-current markers, the painting
  frame goal, and painted versions of the minions used.
- A generator script `scripts/arni/build-gallery.ts`.
- Concert art: stage and crowd silhouettes in two bob frames, drawn in greys so the
  game can light them: cool blue for the quiet parts (with phone lights), red for
  the riff, blazing gold for the choruses, confetti at the end. Also Arni's
  guitar, his strumming arm and the guitar-pick notes. No neon.

### 4.5 The swirl transition and the concert rhythm game

- **The swirl:** a transition helper that spins the camera with `rotateTo` +
  `zoomTo` over a rotating swirl sprite, fades to white, then starts
  `ConcertScene`. Check that Phaser's camera rotation works on Safari 12.5, and
  fall back to just rotating the sprite if not.
- **Reworked 2026-12-21 after the first playtest.** The first version (three
  lanes of falling notes, a 140 BPM chiptune, a neon stage) didn't feel like a
  Shinedown show and was awkward by touch. This section describes the rework.
- **Second rework, same day:** that version had Arni jump bolts of sound, but
  they looked like hazards to dodge. Now he has a guitar and strums.
- **How it plays:** Arni is up on stage with a guitar, on one of three catwalks.
  Guitar picks roll out of the amps into the ring by his guitar, and he strums
  each one on the beat. A pick with a tail is a long note: hold it. Red picks on
  all three catwalks are a big chord, and any catwalk will do.
- **The lesson:** before the count-in, three notes (strum, change catwalk, hold)
  each stop in the ring and wait until they are done right.
- **You can hear it's him:** the lead and the open chords are Arni's part. They
  drop out of the mix on a miss and come back on the next hit.
- **`rhythm.ts` (pure logic):**
  - **Charts:** a note is `{beat, lane, hold?}` (lane 0 top to 2 bottom, or
    `"all"`). At least a beat between strums, two beats to the next catwalk.
  - **Judging:** perfect within 80 ms, good within 180 ms. Long notes add points
    for each beat held; letting go early is not a miss.
  - **Kid-friendly:** **you can't fail**. Misses only lower your stars, and a
    strum at nothing costs nothing.
- **Controls:** SPACE strums, UP / DOWN change catwalk. On touch, the whole right
  half is STRUM; the left thumb goes straight to the catwalk it is level with, by
  tap or slide.
- **Pause:** the button, Esc / P or losing focus. The song freezes at its exact
  place (`SoundBank.pauseMusic()`), and a 3, 2, 1 leads back in. The menu has
  Keep Playing, Restart Show and Return to World Hub.
- **Timing:** judged on the audio clock (`SoundBank.songTime()`), not frame time.
- **The song:** an **original** rock anthem (`audio/encoreSong.ts`): drop-D,
  104 BPM, about 88 s. Shaped by research into Shinedown's style: struggle turning
  into uplift (D minor verse, F major chorus), a near-bare verse against a wall of
  sound, simple low riffs with gaps, a singable lead, a crowd singing "whoa", a
  beat of silence before the chorus, and a last chorus that tops the first.
  - It is played by a rock band (`audio/rockKit.ts`), not the chip oscillators:
    plucked strings through an amp and cabinet, double-tracked, with bass and a
    full kit. Any song can use it with `kit: "rock"`.
  - No melody goes above D5, and no coin bleeps on hits: you hear the pick.
  - **The style is the reference, not any one song.** No real Shinedown song's
    melody, riff or lyrics are copied or quoted.
  - One hand-made chart (`encoreChart.ts`). No difficulty toggle.
- **Results:** stars, Brent's thank-you line, the pass going on the Trophy
  Board, and back to the hub at `atBrent`.
- **Old iPad:** keep to Safari 12.5 syntax and APIs: no optional chaining at
  runtime unless the build transpiles it (check), and no ES2020+ APIs.

### 4.6 Tests to write first (TDD, in `src/test/arni/`)

- `brent.test.ts`: where he is in each save state, his hub spot, which prompt he shows.
- `dialogue.test.ts`: paging, finishing a line mid-type, skip, done.
- `hub.test.ts` / `keepWorld.test.ts`: `secretWorldFound` for both secret
  worlds, 4b hidden until found, 4b levels left out of `levelsInPlay` until
  found, egg totals.
- `save.test.ts`: the new flags normalize, and an old save loads with them false.
- `droop.test.ts`, `swirl.test.ts`.
- `rhythm.test.ts`: chart validation (the real `encore` chart must pass),
  judging windows, combo/score/stars.
- `babies.test.ts`: the new `gallery` area and its 6 babies (update the total count).
- The existing loops over every level and every asset pick up 4b. Update the
  hand-written lists in `levelBudget.test.ts`, `levelTimes.test.ts` and
  `hubDoorArt.test.ts`. The hub door art test has to allow a secret world with
  no door.

## 5. How the work splits across agents

Each workstream gets its own worktree and branch, divided by file so no two
touch the same files. I (Opus) set the shared types and merge everything.

| # | Workstream | Agent | Depends on | Main files |
| --- | --- | --- | --- | --- |
| A | Plumbing (§4.1) | Opus (me) | none | `levels/index.ts`, `levelId.ts`, `hub.ts`, `save.ts`, the world tables |
| B | Brent NPC + dialogue box (§4.2) | Sonnet | A's types | `brent.ts`, `dialogue.ts`, `DialogueBox.ts`, `BrentSpot.ts`, w4-5, legend |
| C | Levels + mechanics (§4.3) | Sonnet | A | `w4b-*.ts`, `droop.ts`, `swirl.ts`, their systems |
| D | Gallery art + Brent perform frames (§4.4) | Sonnet | asset keys from A | `scripts/arni/build-gallery.ts`, `public/arni/assets/gallery/`, `rocker/` |
| E | Swirl + concert + song (§4.5) | Sonnet (I review timing) | A | `rhythm.ts`, `ConcertScene.ts`, `music.ts` (song only), `SoundBank` getter |
| F | Wiring: minimaps, docs/changelog, 6 `gallery` babies (data + generated art) | Haiku | B–E | `scripts/arni-minimaps.ts` output, `docs/`, `babies.ts` data |

**Order:** A first, which is small. B–E then run in parallel. F and a playtest
in the browser come last.

**Change made while building:** the 4b world plumbing (§4.1) moved out of PR 1
and into PR 2. The new world can't exist without its levels and a babies area for
its eggs, and finding Brent needs neither. PR 1's groundwork is just
`save.brentFound`, `brent.ts` (where he is, his lines) and the script types in
`dialogue.ts`.

**Pull requests, each one playable by itself:**
1. **A+B, "Find Brent":** he's on the ship, appears in the hub, and his prompt
   works. Until the levels land, "yes" shows "Coming soon".
2. **C+D, "Starry Encore":** both levels.
3. **E, "Concert":** the swirl, the rhythm game and the pass.

## 6. Decisions (formerly open questions)

1. **Arni stays silent.** He answers Brent with a thought-bubble picture: the
   hub door, an arrow, Brent.
2. **Fans are "Shinedown Nation".** Brent calls Arni that.
3. **Brent stays in the hub** after the concert, as the way back into 4-B.
4. **3 eggs per 4-B level.** That means 6 new babies in a painted `gallery` area of the Buddy Book.
5. **The world is "4-B Starry Encore".**
6. **The scream is a fan scream:** a sound with the caption "(fans scream from
   somewhere far away)".
7. **The concert has one chart**, at a kid-friendly level, with no difficulty toggle.
8. **Brent goes live with world 4**, with no separate preview gate.

No open questions remain.

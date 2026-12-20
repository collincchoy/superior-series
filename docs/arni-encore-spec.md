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
   - WHIP shows "Okay, ready to rock?". WHIP again says yes; walking away says no.
   - Yes: a swirl transition, then straight into **4b-1**. This also sets
     `encoreFound`, which unlocks 4b-1 the way `findGoatKeep` does.
   - After that, talking to him opens the 4-B level map, like a door does.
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

**In the hub:** "Okay, ready to rock?" On later visits: "Back for an encore?"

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
  - `hubPrompt(save)` for the first visit versus "encore".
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
- Concert art: stage, lights, crowd silhouettes in two bob frames, and Arni in
  the crowd.

### 4.5 The swirl transition and the concert rhythm game

- **The swirl:** a transition helper that spins the camera with `rotateTo` +
  `zoomTo` over a rotating swirl sprite, fades to white, then starts
  `ConcertScene`. Check that Phaser's camera rotation works on Safari 12.5, and
  fall back to just rotating the sprite if not.
- **New `rhythm.ts` (pure logic, with thorough tests):**
  - **Charts:** a note is `{beat, lane}`. Validation checks notes are on the
    16th-note grid, inside the song, no closer than the minimum gap, and only
    in lanes 0–2.
  - **Judging:** `judge(noteTime, pressTime)` returns perfect (±70 ms), good
    (±140 ms) or miss.
  - **Scoring:** combo, score and a star rating from 1 to 3.
  - **Kid-friendly:** **you can't fail**. Misses only lower your stars.
- **`ConcertScene.ts`:**
  - Three lanes falling toward a hit line. Keyboard: LEFT / JUMP / RIGHT.
    Touch: tap the lane.
  - Brent cycles through his perform frames on the beat, the crowd bobs, and
    the lights flash on hits.
  - **Timing:** add a small public `songTime()` getter to `SoundBank`, computed
    from the song's start time and `ctx.currentTime`. Notes are judged against
    the audio clock, not frame time.
  - **Latency setting:** a fixed offset plus a "tap to the beat" calibration
    screen in pause. Good to have; it could slip to a follow-up.
- **The song:** an **original** chiptune song, `encore`, written to feel like a
  Shinedown-style hard-rock anthem. It's about 75 s long, in `SONGS`, and uses
  the existing pattern-string format, modelled on `ending`/`finalBoss`.
  - **The feel:** a minor key at about 140 BPM.
    - A palm-muted, chugging power-chord riff (driving 8ths on bass and a square
      lead), with big four-on-the-floor kick and snare.
    - A quieter verse, then a pre-chorus build with a snare roll.
    - A soaring chorus that lifts to the relative major, with long held lead notes.
    - A half-time breakdown before the last chorus, and a big ringing final chord.
  - **The style is the reference, not any one song.** The melody, riff and
    chords are written fresh. No real Shinedown song's melody, riff or lyrics
    are copied or quoted.
  - One hand-made chart at a kid-friendly level. No difficulty toggle.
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

---
name: combo-pipeline
description: Give a painted character a battle-phase combo (several attacks played in turn, one per button press, like Wylfred's 4 sword moves and Ylva's 3 shots) or a multi-hit spell (like Orm's 4 orbs): the ATTACK table, the move clips, effects that fly outside the 32 px frame, the press-vs-blow timing in main.ts, Soul Crush, balance and tests. Use when the user asks for a new attack, combo, spell, projectile or attack effect for a unit, or asks to change a combo's speed, lock, damage or moves. Builds on pixel-sprite-pipeline (read it first for stills, specs and contact sheets).
---

# Combo pipeline (rpg-tactics, learned 2026-12-24 from Wylfred, Ylva and Orm)

`CLAUDE.md` (Layout: the combo, Orm's spell, `crush.ts` bullets) is the source of truth for file layout. `pixel-sprite-pipeline` covers the still, the spec and the animation basics. This skill is the layer on top: what a combo is, how it is wired from the rules table to the pixels, and what went wrong before.

## 0. Rules that never bend
- **Rules stay simple: ONE press = ONE `Hit` in `battle.ts`.** A combo changes how many presses a unit gets (`moves`), how fast (`lock`) and how much one blow is worth (`blow`); a multi-hit spell is still one press, only SHOWN as several hits (`hits`). Never add a second damage path.
- Every move/spell clip starts and ends on the **idle frame 0 pose** (the engine's `rest`), so any move can follow any other and a press at the lock can cut the previous move's tail short.
- The blow (damage float, sound, shake, HP/Sin on the sheet, the victim's hit or death) fires on **clip frame `ATTACK_IMPACT` = 12**. A spell's hits fire on its own impact frames. Everything the player sees as "the hit" waits for that frame; the press itself is instant.
- Combo art follows the sprite rules: only colours that exist in the still (effects use their own small palettes in the pure modules), nothing on the frame border, right-facing figure, foot anchor unchanged.
- Specs import from `../keys` / `./engine` / `./wylfred-combo` (types only), never from `art.ts`.
- Commits authored `crougheinman <51248318+crougheinman@users.noreply.github.com>`, no Claude trailer, only when asked. Add a dated `CLAUDE.md` changelog line and fix the Layout bullets that became wrong.

## 1. Decide the design first (ask the user if open)
Write these down before any code; most of the user's Q&A was about exactly these:
- Which unit (key = its id in `ATTACK`, lower case; its name in `COMBO_MOVE`, as in `PAINTED_SPECS`) and which kind: **sequence** (N moves, N presses, e.g. Wylfred 4, Ylva 3), **spell** (one press, several hits) or both.
- Per move: a name/idea, silhouette, where the blow lands (frame 12), what flies outside the frame (arrow, orb, wing, slash trail).
- `lock` seconds between accepted presses (a press inside it is ignored and uses no pip), and whether it is shorter than the 1 s clip (Wylfred 0.8: the next move starts over frames 24-29 of the last).
- Does the move counter carry across battle phases? (Yes today: `Attacks` is created per stage / training start in `main.ts`; locks never carry.)
- `blow`: damage share of one hit. More presses = more hits, so balance usually needs `blow < 1` (see §6).
- What Soul Crush shows for this unit (its LAST combo move, or the plain attack when it has no combo).

## 2. The rules table (pure, `src/core/combo.ts`)
One line per character:
```ts
export const ATTACK: Record<string, { lock: number; moves: number; blow?: number; gauge?: number; hits?: number }> = {
  wylfred: { lock: 0.8, moves: 4, blow: 0.6, gauge: 10 },
  ylva: { lock: 1, moves: 3 },
  orm: { lock: 1.2, moves: 1, hits: 4 },   // spell: lock = length of the cast (36 frames / 30)
};
```
- `pipsFor(id, classPips)` = one battle press per move (used by `battle.ts` and `ui.ts`); `blowOf(id)` is applied in `battle.ts press()` AND `game.ts attackPreview`, so the tooltip odds match.
- `Attacks` (`next`, `wait`, `take`, `unlock`) is the lock and counter; `main.ts` calls `wait()` then `take()`. A spell's `lock * 30` must equal its clip length and its last impact must come before the lock ends (tested).
- A lock must be longer than the blow frame (`lock * 30 > ATTACK_IMPACT + 1`, tested) so no press can come before the blow of the move it cuts short.
- Add the unit to `combo.test.ts` (sequence order, lock refusal, carry-over, pips) - copy the Ylva/Orm cases.

## 3. The art (Opus agents, one per unit, see `pixel-sprite-pipeline` §4)
**Sequence moves** (`painted/<name>-combo.ts`, template `wylfred-combo.ts`):
- A `Clip[]` exported as `combo`, hooked into the character's spec (`combo` field of `PaintedSpec`) and built by `paintedCombo()` in `engine.ts` with the same palette and anchor as the normal frames. A keyframed clip runs to its last key, however long.
- Each clip = keyframes `[frame, Rig pose, ease]` with the shared eases (`EIN`, `ELIN`, `EOUT`): anticipation 0-10, blow on **12**, follow-through, back to `rest` by ~27-29. Reuse the spec's own Rig fields; extend `Rig` (e.g. `two`, `back`, `fx`) in `engine.ts` only when a move truly needs it (serialised, lead edits `engine.ts`), and rerun the checksum test so older characters' frames stay byte-identical.
- Effects in the frame (slash trail, star, sparks) are chosen by `Rig.fx` (ids from 10 up; 1-4 belong to the plain attack) and drawn with the still's own inks (`kit.ink('h'|'v'|'i')`). Draw a trail as an ellipse arc about a pivot, thin where it starts, wide and white at the blade.
- Make moves **distinct at the blow** (different silhouette; the test requires the frame-12 images to differ by more than 80 px). A move may turn the figure: Ylva's back views are `patch`-only parts transcribed from the user's other PixelLab rotations (so ask for / use more than the one rotation when a move needs a back or side view), selected by `Rig.back`.
- `COMBO_MOVE` (exported from `painted/wylfred-combo.ts` as `ComboMove`, registered by NAME in `painted/index.ts`): per move, `lift: number[]` (sprite px the scene raises the whole figure, 30 values) and `slide: number[]` (px backward). Use it for jumps and hops that would not fit the 32 px frame (move 4: parabola up to 10 px; move 3: hop back 7 px). Arrays must be as long as the clip (tested). The slide flips with Q/E.
- `art.ts` `comboSheet(name)` packs the rows (one per move, 960 px wide) plus a lone `shadow` canvas; it is `undefined` for characters without a combo or a failed load, and then the plain attack plays. Nothing to edit there for a new character.

**Things that do not fit the 32 px frame are drawn by the SCENE from a pure module** (template `arrow.ts` + `arrow.test.ts`): give it deterministic pure functions of the frame (`arrowAt(dx, dy, f)`, `wingAt`, `dustAt`) returning dots `{x, y, w, ink, a}` in its own small palette; constants for release/flight frames so the projectile is seen in flight and ARRIVES on frame 12 at any range (`FLIGHT` 3 frames, `RELEASE = 12 - 3`: fast, short, readable); a `Shot` on the move's `ComboMove` entry (`shot: { from, wing }`). Test it like the others (finite, ordered, deterministic, lands on 12).

**Spells** (template `spell.ts` + `painted/orm-spell.ts`): the clip may be any length (Orm 36 frames, frames 0 and 35 = idle frame 0); the pure module holds the whole timeline (`CAST`, `SUMMON`, `RELEASES`, `IMPACTS`, ground circle, orbs, flight with trail, bursts, smoke) plus `split(total)` that divides the damage into whole parts that sum exactly (22 -> 6,6,5,5; 1 -> 1,0,0,0). With the Destiny Bead state the colours change (all black with violet) via a `bead` flag.

## 4. Scene wiring (`scene.ts`, lead or one wiring agent, serialised)
Already generic; a new character should need no new scene code unless it adds a new effect kind:
- `combo(attackerId, victimId, n, onBlow)` swaps to the move's texture row, applies `lift` / `slide` per 1/30 s step, keeps the shadow on the tile, runs `onBlow` in the very step the victim's hit/death starts. `cast(...)` is the same for spells (`onBlow(i)` per impact).
- `stepShots()` / `stepSpells()` draw the effects in one shared mesh; `facesLeft()` mirrors the attacker when the target is behind it on screen.
- `landed(whole?)`, `arrived(id)` and `settle()` wait for pending blows; `build()` frees the combo textures (the GPU leak guard: geometries / textures must stay flat over repeated builds).
- A press at the lock shows one extra settling frame of the previous move (`SpriteEntry.cut`) so the join does not jump.

**Field spells (no battle press)**: Hild's mend (`mend.ts`, `painted/hild-mend.ts`, `View.mend()`, `main.ts mend()`) is a clip + scene effect started from the grid phase, not from `ATTACK`: register `COMBO_MOVE.<Name>` and `combo: [clip]` in the spec, give the move `cast: true` (so a Soul Crush's "last move" skips it for the plain attack), add NO `ATTACK` entry (battle pips and locks stay the class's), run the rules at the landing frame, and keep the click busy until `view.settle()`.

## 5. Battle flow (`main.ts battle()`, `ui.ts`, `index.html`)
- `press(id)`: `attacks.wait` refuses, `bp.press` runs the rules at press time (as ever), then ONLY the animation starts; damage float, hit sound, shake, chain sfx, sin float, HP/Sin on the sheet and the victim's reaction fire at the BLOW (~0.44 s later) via the `onBlow` callback and the `owed` bookkeeping (whichever blow lands first takes the HP).
- The battle sheet opens only once the leader has arrived; the phase stays open until the last move played out (`view.landed(true)`).
- UI: a strip of one cell per move on the button (`entries without moves show none`, brown = played, gold = next) and the cooldown fill (`transform: scaleX`, `steps()`), classes `.ub.locked .cool .moves .done .next`. Number keys obey the lock too.
- **Soul Crush** (`crush.ts`): plays each joined ally's LAST combo move through `swing()` -> `play()` (clip frame 12 lands on cinematic frame 48, so clips start on 32); allies without a combo (and everyone under reduced motion) play the plain attack; Orm keeps the plain attack. The crush waits for a pending blow, takes no press, locks nothing and does not touch the counter. Effects drawn by the scene draw above the dark (orders 10.5 / 11.5) and are cleared on skip.
- Field attacks, the enemy phase and retaliation always use the plain attack clip.
- No new sound is required (each blow reuses `sfx('hit')`); a special sound is one `sfx` case in `audio.ts`.

## 6. Balance (do not skip)
More presses or hits raise damage and fill the Soul Crush gauge faster. Wylfred's four presses pushed the greedy bot to 99 / 82 / 83 (guard red), so each blow was set to half damage (`blow: 0.5`) -> 93 / 79 / 69 (targets 91 / 78 / 60; guard bands 80-98 / 62-88 / 45-75 in `sim.test.ts`). The sim respects the locks (it takes `ATTACK` and `Attacks`), so a new entry is simulated automatically: run `npx vitest run src/core/sim.test.ts`, tune `blow` and `gauge` (Soul Crush gauge per hit, default 20), and TELL THE USER the before / after numbers. Since 2026-12-26 he has `blow: 0.6, gauge: 10` instead -> 94 / 83 / 61.

## 7. Tests that cover a new character without edits
`painted.test.ts` runs `describe.each(Object.keys(COMBO_MOVE))`: moves are ANIM_LEN frames (a spell: `CAST`), deterministic, in the still's colours, first and last frame = idle, blows differ, `lift` / `slide` as long as the clip. Add: a pure test for each new effect module (arrow/spell style), `combo.test.ts` cases, and a checksum for Wylfred's frames if `engine.ts` changed (update it only on purpose).

## 8. Verify yourself (agents' reports are claims)
1. Fresh `npx tsc --noEmit`, `npx vitest run`, `npm run build` (last known: 316 tests, app 264.17 kB).
2. Contact sheets: render each move at 4x and 1x (30 columns, mirrored as the player sees it) and view them; check distinct silhouettes, blow crescent / projectile on 12, clean return to rest. Effect strips for scene-drawn effects (frames 0-46) at 4x.
3. Live check in `/#training` (Draugr, Reaver Archer, Seidr Witch; synthetic touch at 375x812 too): presses play moves 1..N then 1 again; damage floats ~0.4 s after each press; a press inside the lock does nothing and uses no pip; the counter carries to the next phase and resets after Try again / new stage; a killing press dies on the blow; Soul Crush after a combo press and at several moments of a move (clip frame 12 on 48, skip at 20/38/42/46/52); Q/E turned views; hit or killed mid-combo stops cleanly; geometries / textures flat over 10-12 combos; no console errors. Step the scene by hand (the pane throttles rAF).
4. Report what you did NOT check: sound, a real device, the motion at 30 fps by a person, the production build in a browser.

## 9. Known looks (set expectations)
Move 2's wind-up short; a redrawn blade is blockier than the painted one and swaps near the clip's start/end; a projectile barely travels at 1 tile and crosses the body when the target is straight above / below; a wing has only ~0.27 s to grow; effects get clipped at the frame edge; bursts cover the target for ~15 frames; another ally's '+N sin' can pop before a killing blow lands (the blow is 0.4 s late); nothing in the training explains the move strip or the lock (one sentence in `BATTLE_PAGES` would help).

## 10. Checklist
design decided -> `ATTACK` line + `combo.test.ts` -> clips (+ `COMBO_MOVE`, + pure effect module and its test) -> registered in `painted/index.ts` -> generic painted tests green -> sim balance run and reported -> contact sheets viewed -> live check (training, touch, Soul Crush, Q/E) -> `CLAUDE.md` changelog + Layout -> report with what looks off and what was not checked -> commit only when asked.

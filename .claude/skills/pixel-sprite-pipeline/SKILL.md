---
name: pixel-sprite-pipeline
description: Make a 32x32 pixel-art game character (ally, foe, beast) and animate it in code: get a still (PixelLab AI, a hand-drawn letter grid, or an existing ally), register it, cut it into parts, write a PaintedSpec with idle / walk / attack / hit / death / ko at 30 frames, verify with contact sheets and in the live game. Use when adding or fixing a painted sprite or its animation in this repo (src/render/painted/), when the user sends PixelLab zips or a still, asks for a new unit, enemy variant or animation, or asks to draw a sprite by hand.
---

# Pixel sprite pipeline (rpg-tactics, learned 2026-12-23)

`CLAUDE.md` is the source of truth for file layout (`art.ts`, `painted/engine.ts`, `keys.ts`) and for the recipe "How to add a painted character". This skill is the workflow around it: what to do, in what order, what went wrong before.

## 0. Rules that never bend
- One frame = 32x32. A sheet = 6 rows x 30 frames (idle, walk, attack, hit, death, ko), 30 fps, the attack's blow lands on frame 12 (`ATTACK_IMPACT`).
- The engine and every spec work on a **right-facing** figure. Allies' files face right. **Foe files are stored facing LEFT** (as they appear in game): `stillFor` mirrors them for the engine, `paintedLook` mirrors the frames back. Never mirror anything inside a spec. If you only have a right-facing image for a foe, save its horizontal mirror as the file.
- Foot anchor: boots on column 14 (right-facing frame), lowest sole on row 31; the shift `[file, dx, dy]` in `PAINTED_SPRITES` does that. A quadruped centres its four paws on column 14.
- Nothing may touch the frame border (columns 0 and 31, row 0) in any frame; row 31 is allowed (soles). Frames use only colours that exist in the still (no new colours: tints are chosen among the still's own pixels). The generic tests in `painted.test.ts` enforce all of this for every registered spec.
- Specs import from `../keys` and `./engine`, never from `art.ts` (an import cycle crashes a spec's top-level constants).
- Never commit/push unasked; commits are authored `crougheinman <51248318+crougheinman@users.noreply.github.com>`, no Claude trailer. After every change add a dated line to the `CLAUDE.md` changelog and fix any section that became wrong.

## 1. Get the still
Pick the cheapest source that gives a good 32x32:
1. **User-supplied PixelLab zip(s)**: extract each into a NEW empty dir (scratchpad), check for path traversal, only PNG/JSON, read pixels with Pillow run as `python -I`, execute nothing from the archive. Allies use the south-**east** rotation (faces right, 3/4 front). Foes: the south-**west** rotation as-is (it faces left, and it shows a weapon clear of the body, which helps cutting). One rotation is enough: the other seven are not used.
2. **PixelLab MCP** (tools `mcp__pixellab__*`, paid, needs the user's key in their own config; never put the key in the repo or in any request; recommend rotating it after use): `create_character` at 32x32, low detail, single dark outline, flat 2-3 tone shading, then take one rotation. Ask the user about cost before bulk generation.
3. **Hand-drawn letter grid** (done for the Hel-Hound, worked): a Python script (Pillow only) with a 32-row string grid, one letter per palette colour, 16-22 colours, near-black outline `#0b0910`, plum/cold-teal shadows, light from top-left. Method that worked: silhouette first at 1x and 8x, render beside the PixelLab stills at 8x/2x/1x on `#3c3228`, critique like an art director, 5-8 rounds. **Judge at 1x too**: a "polished" version that stood the beast upright on straight legs was worse than the low crouched v1: keep the silhouette that reads (low, long stalker), polish colours and details only. Keep a rejected-version file, and restore the earlier version when the new one is not clearly better. Keep figure at most ~28 px wide so lunges have free columns.
4. **An ally as a foe**: no new file and no new spec. Register `'foe:<Name>'` pointing at the ally's file and spec, mark it as already right-facing, and dye the cloth (`painted/foe-cloth.ts`: hue 150-260 -> 345 crimson, lightness x0.72, only inside the spec's cloth mask letters). A spec ink letter whose colour sits on both cloth and something undyed (hair, steel) needs a twin letter.

Check the still first: 32x32 8-bit RGBA, not interlaced, bbox, colour count, a free row above the head if you want idle bobs. View it at 16x with Read.

## 2. Register
`PAINTED_SPRITES[key] = [file, dx, dy]` in `art.ts`; key = the ally's exact name or `foe:<unit name>` (generic foes are named after their class in `game.ts`: `Draugr`, `Seidr Witch`, `Reaver Archer`, `Hel-Hound`). Compute the shift so the lowest sole row lands on 31 and the figure sits on column 14; compare in the training yard beside a neighbouring painted unit (feet level). Add the spec line in `painted/index.ts` (`undefined` until written: the still then stands unanimated, death/ko from the code sprite). A failed PNG load falls back to the code sprite: test it by making the file fail once.

## 3. Cut and animate (the spec)
`painted/<name>.ts` exports a `PaintedSpec`: `mask` (32 rows of letters = parts; `.` drops a pixel, e.g. to trim a crest touching the edge), `patch` (pixels a moving part uncovers, in the still's own colours), `inks` (patch letters -> positions in the still), then `grip/ang/legs/pivot`, `draw(kit, pose)` (paint back to front), `attack` as a `Clip`. Idle/walk/hit/death/ko are shared; tune a few px params or replace through `clips`.
- Biped: use `kit.legs()`. Robed figure: no legs, hem/boot shuffle and a sink instead of a kneel. **Quadruped / non-biped**: skip `kit.legs()`, give the Rig fields your own meaning, draw parts with `stamp`, replace every shared animation through `clips` as functions, hand-draw whole poses (lying, folded legs) as patch-only parts; two strides per 30 frames for a trot so feet do not skate at the game's walk speed.
- Idle = breath as one wave: chest, then head, hands, weapon, cloth, each 1 px and a beat later; blink on frames ~16-18; extra life from glow flicker (eyes) or a separate layer (mist).
- Attack beats: anticipation 0-10, blow on **12** (flash/streak/star in colours already in the still), recover to rest by ~27-29. Weapon swings far from rest are redrawn from a small copy of the weapon's own pixels with a fresh outline; near rest, move the painted weapon as it is.
- Death: recoil, kneel/sink, fall (the engine turns the whole figure about the soles), bounce, settle; ko = 30-frame lying loop with a 1 px breath. Weapons dropped in death should land beside the body.
- Foes: measure mask/inks/grip on the MIRRORED still (x -> 31 - x), weapon on the right.

## 4. Delegate, then verify yourself
- Coding is delegated to Opus agents (`model: "opus"`, effort high); the main session does small edits, docs and git. One agent per character, **in parallel**, each writing only its own `painted/<name>.ts` plus its one line in `painted/index.ts` (the lead edits `CLAUDE.md`, `engine.ts`, `art.ts` serialised). Brief = goal, key and shift, orientation rule, files to read first (CLAUDE.md, `engine.ts`, a finished spec of the same family: Ylva for bows, Svala/Hild for staffs, Bersi for spears, Draugr for axes, `hel-hound.ts` for beasts), attack concept, the generic constraints above, how to verify, and "do not commit, do not touch the shared Browser pane" when several agents run.
- Agents' reports are claims. Re-run **fresh**: `npx tsc --noEmit`, `npx vitest run`, `npm run build`; open the 4x contact sheets (`<name>_all_mirrored_4x.png`, 30 columns x 6 rows, as the player sees it) with Read and look at idle, attack (frames 0-29), death. Then check it live.
- Live check in the preview pane: use `/#training` (has a Draugr, Reaver Archer, Seidr Witch) or add a unit from the console; step the scene by hand (the pane throttles `requestAnimationFrame`, screenshots advance frames); check feet on the tile, Q/E mirroring, a strike plays hit/death/ko with no code-sprite pop-in, the gallery `/#gallery`, no console errors. **The `#stage=N&faction=a|b` hash overwrites the saved campaign in localStorage**: back it up and restore it, or avoid it. Reset the viewport to desktop at the end.
- Foe/faction trap: `faction=a` means the player took Bersi, so the stage-3 FOE is Svala (the recruit turned down).

## 5. Known looks (set expectations, do not "fix" blindly)
Legs of 2-5 px merge in a walk when crossing; the redrawn weapon is blockier than the painted one and swaps visibly at the clip's start/end; death frames ~17-21 are jaggy; ko holds each image several frames (3-4 distinct); effects at the frame edge are clipped (no projectile flies); all units of one painted foe class now look identical; the motion has only been judged on stills, never at 30 fps by a person, and never on a real device. Say so in the report instead of claiming otherwise.

## 6. Checklist
still checked at 16x -> orientation right -> registered with shift -> spec cut (mask/patch/inks) -> six animations -> generic tests green -> contact sheets viewed (mirrored) -> live check -> CLAUDE.md changelog + Layout updated -> report with what looks off and what was not checked -> commit only when asked.

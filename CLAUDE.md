# CLAUDE.md — rpg-tactics

Read this first. Keep it current: **after every change, add a line to the Changelog and fix any section that became wrong** (the user asked for this on 2026-12-17).

## What this is
Zero-asset tactical RPG prototype ("Plume of the Cold Hall") inspired by *Valkyrie Profile: Covenant of the Plume* (DS, 2008). No image/audio/font files: all art and sound are generated in code. Stack: TypeScript + Vite + Three.js (orthographic iso camera) + Vitest. Only deps: `three`, `vite`, `typescript`, `vitest`, `@types/three`.

## Run / verify
```
npm run dev      # vite, port 5173 (.claude/launch.json config "rpg-dev" for the preview pane)
npm test         # vitest run
npm run build    # tsc --noEmit && vite build
```
Dev-only helpers: URL hash `#stage=3&plume=2&faction=b` jumps ahead; `__dev.win()` / `__dev.lose()` in the console; `/#gallery` (art review page: every class sprite ally/foe at in-game/1x/2x, every portrait at 72/110/220 px; reload after the hash change). All behind `import.meta.env.DEV`.

## Layout
- `src/core/game.ts` — pure logic: RNG (mulberry32), grid/pathing (height limit 1), classes + stats, STAGES data, damage (height ±15%), AP, Sin/overkill, Plume, statuses (Poison, Stagger), endings, enemy AI. No DOM/Three imports.
- `src/core/battle.ts` — pure real-time "battle phase" (unit buttons, attack pips, chain multiplier, Soul Crush).
- `src/render/scene.ts` — Three.js scene, procedural voxel terrain, sprite billboards, tile picking (`pickNearest`), highlights, camera Q/E.
- `src/render/art.ts` — `look()` (shared per-character palette/hair/headwear; fixed `CAST` table for Wylfred, Ylva, Orm, Hild, Bersi, Svala, Hel) + `unitSprite()` canvas sprites (+ `mix`/`tones` colour helpers, `SPRITE_FOOT` anchor).
- `src/render/portrait.ts` — `portrait(name, cls?, team?, seed?)` layered SVG busts.
- `src/render/gallery.ts` — dev-only `#gallery` page (dynamic import behind `import.meta.env.DEV`; absent from the prod bundle).
- `src/ui/ui.ts` + `index.html` (inline CSS) — HTML/CSS overlay: HUD, dialogue, battle overlay, stage-end summary.
- `src/audio.ts` — hand-written Web Audio SFX + generative music; starts only after first click; M mutes.
- `src/main.ts` — game flow, saves (`localStorage`), title screen, dev hooks.
- `src/data/story.json` — dialogue, faction choice.
- Tests: `src/core/core.test.ts` (rules), `src/core/sim.test.ts` (seeded bot win-rate guard), `src/audio.test.ts`.

## Design rules (keep)
- Two layers: grid tactics + short real-time battle phase (each unit = one button, only units in range join).
- Overkill → Sin; each stage has a Sin quota (miss it → Hel-Hound replaces an enemy next stage).
- Destiny Plume: once per stage, non-protagonist ally, buffs + clears/blocks statuses, ally dies permanently. `plumeUses` picks the ending (0 best, 1 atonement, ≥2 dark, ≥4 or Wylfred dead = game over).
- Knocked-out allies recover next stage; only Plume sacrifices are permanent (deliberate).
- Soul Crush gauge persists per stage, −20 each round, once per battle phase.
- Faction choice after stage 1 picks the recruit; the unchosen character is an enemy in stage 3.
- Balance targets (no Plume, greedy bot, 200 seeds): stage 1 ≈ 91%, stage 2 ≈ 78%, stage 3 ≈ 60%.

## Working preferences (from the user)
- Research tasks: Sonnet, medium effort. Coding tasks: Opus 5, high effort (delegated via the Agent tool).
- Use the `impeccable`, `ponytail` and `superpowers` skills (verification-before-completion) on this project. Ponytail = lazy code structure, never lazy art quality.
- Verify with fresh `tsc` / `vitest` / `build` output before claiming anything works.
- Commits: author must be `greg.peters`; never add Claude co-author / "Generated with Claude Code" lines. Repo identity is `Greg Peters <gregorypeteryanoc.gpy@gmail.com>` (the user's own commits use it); commits made by Claude use that configured identity, no Claude trailer. `.gitignore` covers `node_modules/` and `dist/`. `git config user.name` currently says "Greg Peters", not `greg.peters`: pass the author explicitly and ask about the email.
- Impeccable design hook: avoid glow box-shadows and layout-property animation.

## Changelog (newest first)
- 2026-12-17 — Added `.gitignore` (`node_modules/`, `dist/`); verified with `git check-ignore`. Nothing committed yet.
- 2026-12-17 — Character art redesign. Sprites (`art.ts`): ~7.5-head figures from canvas paths, 48x92 design units drawn at 2x (96x184 canvas), hard-stop 3-tone cel gradients lit from upper-left, banded metal with a white glint, ink line per part + silhouette ink pass, cool ambient falloff to the feet, contact shadow; per-class silhouettes (swordsman low-guard sword + team-colour cape + big pauldron; knight winged helm, plume, spear pennant, shield; archer circlet/hood, longbow, quiver; mage/warlock robe + mantle + staff; priest white/gold robe, winged tiara, sun staff; draugr bulky, horned, axe, green skin; Reaver hooded + recurve; hound = stalking wolf). Team read: allies steel/teal and face right, foes dark iron/crimson/plum and are mirrored to face left. Cached per (cls, seed, team, name); scene passes `u.name` so cast members match their portraits. Portraits (`portrait.ts`): 3/4 bust facing right, almond eyes with lash line/iris gradient/highlights, strand-group hair with shine band, fringe shadow, accent rim light, class headwear (winged helm/tiara, hood, circlet + feather, horns, Hel's spiked crown + half-corpse face, Wylfred's raven plume), tight 1.15x crop + vignette; unique SVG ids per call. `ui.ts` now imports `portrait` from `portrait.ts`; unit panel passes `hashStr(u.id+u.name)` so generic foes match their sprite. Scene (`scene.ts`): `SPRITE_H = 1.8` world units, anchor `SPRITE_FOOT` (feet on tile centre), linear+mipmap filtering (no NearestFilter), alpha pick threshold > 96, sprites offset `DEPTH_BIAS = 0.9` toward the camera along the view axis (no on-screen shift in ortho) so heads are not swallowed by higher tiles behind, idle breathing via `scale.y` (±1.2%), `screenOf` head offset 1.55. Verified visually (gallery + stage 1 both camera angles, dialogue/panel portraits, picking in the ally cluster, badges); tsc clean, 37/37 tests, build 67.4 kB app + 540.9 kB three, no warning; impeccable detector: 0 findings.
- 2026-12-17 — Stage 2 tuned: 4th enemy skirmisher → warlock (`STAGES[1]` in `game.ts`). No-Plume win rates 91/68/58 → 91/78/60.
- 2026-12-17 — Rough-edge pass: tile-based picking, clearer highlights, height variety + connectivity check, Poison/Stagger statuses, Soul Crush persists per stage, stage-end summary, hidden-tab-safe timer, Three.js split into its own chunk, seeded sim test. Tests 19 → 37.
- 2026-12-17 — Design-hook fixes: bars use `transform: scaleX`; Soul Crush "ready" cue uses a flat background pulse instead of a glow.
- 2026-12-17 — Initial prototype: 3 stages, battle phase, Sin/Plume/endings, procedural terrain/sprites/portraits/audio, saves.

## Known gaps
- Audio never listened to (only checked for bad parameter values). Full stages never hand-played (dev hooks used).
- Balance tested with a bot only. Below 10 fps the battle timer runs slower than real time.
- Procedural art cannot match hand-painted Valkyrie Profile art; true fidelity needs a human artist or external assets. Specific ceilings: one static idle pose per class (no walk/attack frames), faces at sprite scale are 2-3 px marks, no per-strand painterly hair or cloth folds, portraits share one face template (variation is palette/hair/headwear/brows only).
- The depth bias can let a unit's feet draw over a 1-level ledge directly in front of it (accepted).

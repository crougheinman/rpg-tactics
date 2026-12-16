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
Dev-only helpers: URL hash `#stage=3&plume=2&faction=b` jumps ahead; `__dev.win()` / `__dev.lose()` in the console; `#gallery` (art review page, if present). All behind `import.meta.env.DEV`.

## Layout
- `src/core/game.ts` — pure logic: RNG (mulberry32), grid/pathing (height limit 1), classes + stats, STAGES data, damage (height ±15%), AP, Sin/overkill, Plume, statuses (Poison, Stagger), endings, enemy AI. No DOM/Three imports.
- `src/core/battle.ts` — pure real-time "battle phase" (unit buttons, attack pips, chain multiplier, Soul Crush).
- `src/render/scene.ts` — Three.js scene, procedural voxel terrain, sprite billboards, tile picking (`pickNearest`), highlights, camera Q/E.
- `src/render/art.ts` — procedural unit sprites (canvas) and portraits (SVG).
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
- Commits: author must be `greg.peters`; never add Claude co-author / "Generated with Claude Code" lines. Repo has **no commits yet**; `.gitignore` covers `node_modules/` and `dist/`. `git config user.name` currently says "Greg Peters", not `greg.peters`: pass the author explicitly and ask about the email.
- Impeccable design hook: avoid glow box-shadows and layout-property animation.

## Changelog (newest first)
- 2026-12-17 — Added `.gitignore` (`node_modules/`, `dist/`); verified with `git check-ignore`. Nothing committed yet.
- 2026-12-17 — Character art redesign (in progress, Opus agent): taller 7.5–8-head vector-drawn sprites, richer SVG portraits, dev `#gallery`, Valkyrie-Profile-style design language (winged helms, plumes, capes, muted palette). *Update this entry with the result.*
- 2026-12-17 — Stage 2 tuned: 4th enemy skirmisher → warlock (`STAGES[1]` in `game.ts`). No-Plume win rates 91/68/58 → 91/78/60.
- 2026-12-17 — Rough-edge pass: tile-based picking, clearer highlights, height variety + connectivity check, Poison/Stagger statuses, Soul Crush persists per stage, stage-end summary, hidden-tab-safe timer, Three.js split into its own chunk, seeded sim test. Tests 19 → 37.
- 2026-12-17 — Design-hook fixes: bars use `transform: scaleX`; Soul Crush "ready" cue uses a flat background pulse instead of a glow.
- 2026-12-17 — Initial prototype: 3 stages, battle phase, Sin/Plume/endings, procedural terrain/sprites/portraits/audio, saves.

## Known gaps
- Audio never listened to (only checked for bad parameter values). Full stages never hand-played (dev hooks used).
- Balance tested with a bot only. Below 10 fps the battle timer runs slower than real time.
- Procedural art cannot match hand-painted Valkyrie Profile art; true fidelity needs a human artist or external assets.

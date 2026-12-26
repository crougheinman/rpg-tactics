# Beads of Sin (prototype)

A vertical-slice tactical RPG inspired by *Valkyrie Profile: Covenant of the Plume*. Terrain, props,
music and SFX are generated in code; character portraits (`public/portraits/`) and field sprites (`public/sprites/`) are
painted images, animated in code, with generated fallbacks.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm test         # vitest (rules, balance bot, art and audio data)
npm run build    # tsc --noEmit && vite build
```

GitHub Actions runs `npm test` and `npm run build` on every push and pull request (`.github/workflows/ci.yml`).

## Controls

| Input | Action |
|---|---|
| Click ally | select (teal = move range, red = attack range, bright red = targetable enemy, green = heal target, gold frame = selected/hovered; hover an enemy for the attack preview) |
| Click tile | move; then click an enemy in range to open the battle phase |
| Priest + click ally in range | heal (spends all AP, scales with AP) |
| W / Wait button | end that unit's action |
| V / Venom Arrow | archer: 2 AP, single shot that poisons (then click an enemy in range) |
| B / Bead button | Destiny Bead on the selected non-protagonist ally |
| Enter / End Turn | enemy phase |
| Esc / right-click | undo move / deselect |
| Q / E | rotate camera 90° |
| M | mute |
| Battle phase: 1-5 or click | that unit attacks (if in range, with pips left and its button not on cooldown) |
| Battle phase: Space | SOUL CRUSH when the gauge is full |
| Click / Space / Enter | advance dialogue |

## What the slice covers

- 3 stages on seeded value-noise heightmaps plus hand-placed hills, pits and terraces (cliffs with stairs), rock pillars;
  move step limit 1; every spawn is guaranteed to reach every enemy spawn (re-seed, else flatten).
- High ground: +15% damage from above, -15% from below; ranged units +1 range when 2+ levels up.
- Real-time battle phase: pips per unit (Wylfred 4 at 60% damage each, Ylva 3, others by class), a short button
  cooldown for Wylfred, Ylva and Orm, range check per unit, chain multiplier (1.5 s window),
  each button showing what its next press deals,
  Soul Crush gauge (20/hit, 10 for Wylfred, kept for the whole stage, -20 each new round, spent on use, once per battle phase),
  6 s timer (pauses while the tab is hidden and during a Soul Crush), single retaliation on the leader if the target survives in range.
- Status: Poison (8% max HP at its side's phase start, 3 turns, never lethal; Venom Arrow, Seidr Witch; priest heal cures)
  and Stagger (knight hit at chain 3+: target cannot move next phase). Bead-bound allies are cured and immune.
- Overkill converts to Sin (cap 100/enemy); per-stage Hel quota → relic (+1 ATK, +3 HP) or a Hel-Hound stalker next stage.
- AP (max 5): +1 per round, or +3 if the unit neither moved nor acted; mage spell and priest heal consume AP and scale with it.
- Destiny Bead: once per stage, non-protagonist; double ATK, +5 DEF, full party heal, fills quota; ally dies at stage end.
- **Only a Bead costs lives:** allies knocked out in battle recover for the next stage; a Bead-bound ally is gone for good.
  The stage-end summary lists each ally as Unharmed / Fallen, recovered / Bead-sacrificed.
- Endings by total beads spent (0 best / 1 atonement / 2+ dark; protagonist death or 4+ = game over → reload stage;
  one Bead per stage means a normal 3-stage run cannot reach 4).
- Dialogue and endings react to who was sacrificed and how often (`src/core/story.ts`).
- Faction choice after stage 1; the unchosen recruit fights you in stage 3.
- localStorage save at every stage start, Continue on the title screen.
- Code layout: `src/core` (pure logic, tested), `src/render` (Three.js + canvas/SVG art), `src/ui`, `src/audio.ts`, `src/main.ts`, `src/data/story.json`.

## Known gaps

- No items/inventory, no New Game+.
- A move can be undone only until the unit acts.
- Enemies have one plain attack animation each; only Wylfred, Ylva, Orm (combos and spell) and Hild (heal) have more.
- Balance is tuned against a greedy bot (`src/core/sim.test.ts`), not humans; enemies never use high ground deliberately beyond a small preference.
- With a 100 ms frame-delta clamp, the battle timer runs slower than wall-clock on a machine below 10 fps.

## Balance (`src/core/sim.test.ts`, 200 seeds, random maps per seed)

Win % per stage for a greedy bot, each stage from a "quota met so far" start: no Bead 94 / 83 / 61, with Bead 100 / 96 / 85.
Chained campaign without a Bead (missed quotas bring the hound), as a share of the runs that reach each stage: 94 / 69 / 48. Sin quotas: 30 / 50 / 110.

## Dev hooks (`npm run dev` only)

`#stage=3&plume=2&faction=b` jumps to a stage (`&fallen=hild,svala` picks who was sacrificed); `__dev.win()` / `__dev.lose()` in the console end the current stage.

# WHITE MERIDIAN

A 2.5D tilt-shift tactical roguelite survival diorama built with **Vite + TypeScript + Three.js** and **zero external assets or CDNs**.

## Core Pillars & Signature Twists

- **Kinematic Static:** World time eases down to `0.05×` when idle (with escapement watch-ticks and a subtle cool architectural hairline survey grid at screen edges) so you can inspect sightlines, trajectory hairlines, and hanging projectiles, ramping smoothly to `1.0×` with input intensity.
- **The Resonance Vane:** One chamfered tungsten riot-slab acting as both kinetic cleave weapon and deflecting acoustic mirror-face. Combo Steps `1→2→3` sweep curved GLSL slash arcs culminating in a golden **3-hit finisher**, while `3+` consecutive **Perfect Deflects** ignite **Overclock** (`+speed`, `+cleave DMG`, orbiting golden ground ring, spark aura) and charge **Meridian Pulse (`Q`/`E`)**.
- **Thermal-Static Bleed:** Taking damage cracks your suit seal and pulses a heartbeat-synced vignette (joined by a gentle low-HP critical heartbeat below `28%` HP) until purged aggressively via Perfect Deflects, clean kills/backstabs, glowing Thermal Vents (including **`VENT BLAST!`** shoves), or **`Signal Cache`** shrines.

## Modes & Replayability

- **`CAMPAIGN`:** 5 escalating sectors (*Alpine Radio Village* → *Prefab Conservatory* → *Listening Silo Ring* → *Geothermal Bore-Shafts* → *The Signal Vault*) with 5 multi-phase bosses, fair cross-phase bullet clearing, and stackable **Challenge Pacts** (`×1.00 .. ×2.80` score multiplier with live `DEPLOY ×mult` indicator).
- **`ENDLESS`:** Circular Bore-Shaft survival arena with escalating squads, elites from Wave 3+, rotating sector atmospheres every 5 waves (S04 → S05 → S03), fresh cryo/fuel barrel drops and Signal Salvage upgrades every 2 waves, mini-bosses every 5 waves, and persisted `endlessBestWave` / `endlessBestScore`.
- **`DAILY`:** UTC-seeded daily run with **6 rotating mutators** (*Zero Vents*, *High-Rail Drill*, *Perma-Dusk*, *Glass Cannon*, *Hyper Ballistics*, *White-Out Fog*) + **3 Daily Contracts** granting permanent Mastery XP.
- **`BOSS RUSH`:** Back-to-back 5-boss gauntlet with live `RUSH MM:SS` HUD split timer and PB tracking.
- **`RANGE 00`:** Deflect Chamber practice arena with live **`PARRIES`** counter and chain spark milestones.
- **Co-op & Bot:** `1P + BOT` (**KESTREL-4** drone with reactive `C`/`V` tactical ping replies), `1P SOLO`, and `2P CO-OP` (shared tether beam + revive sparkles) across `STANDARD` and `PURE SKILL` leaderboards.

## Visuals, Shaders & Audio

- **Procedural Diorama & FX:** Paired PBR maps, `GreaterDepth` **X-ray occlusion silhouettes** for players and enemies behind tall cover, sector-aware directional boot footprints, animated ground washes, grounded exterior prop plinths & contact pads, living props (gliding ridge snowbirds, conservatory pollen motes, S02 skylight arch frame, S03 grounded radar bar & amber beacons, molten embers, ice spires, rune halos), falling parabolic mortar shells, glancing-hit barrel fuse ignition + staggered chain explosions, burn/chill surface pools, and half-res selective HDR bloom + 9-tap motion blur.
- **Adaptive Web Audio:** Dynamic stem cross-fading with combo-reactive shimmer layer (`A`/`S`/`S+`), per-sector harmonic ambient drones, stereo convolution reverb, low-HP ducking, per-kind deflect bells, slow-mo watch-ticks, shrine charge hums, and fanfare/loss chords.

## Field Dossier, Upgrades & QoL

- **12 Upgrades & 6 Synergies:** Stack augments (`LV 1→2` badges, `[1–3]` hotkeys, live `EVOLVES:` preview badges, and Pause `NEXT:` near-synergy hints) to evolve *Resonant Wake*, *Prism Volley*, *Absolute Zero*, *Sonic Lance*, *Iron Front*, and *Nova Step*.
- **8-Tab Field Dossier (`Esc` to close):** `CREW` (Vera/Kova lead switch, Mastery Ranks `R01–R10`, **Controls Matrix**, **Save Export/Import/Reset**), `SUITS` (4 unlockable skins), `CODEX` (6 Synergy recipes), `LOGS` (10 Field Logs), `TARGETS` (5 Boss dossiers), `INTEL` (8-enemy bestiary), `HISTORY` (last 10 runs + **`REPLAY`** + **6-char Seed Launcher**), and `MEDALS` (3 Daily Contracts + 12 Medals).
- **Accessibility & Sharing:** `GFX HIGH / BALANCED / FAST` quality tiers, live `FPS` pill, **`PHOTO [H]`** HUD-free pause mode, Music/SFX sliders, `SHAKE 0/50/100%`, `REDUCED FX`, `HI-CONTRAST`, downloadable PNG run cards, **emoji share grid**, contextual `RunTips` coaching, and `?seed=` URLs.

## Controls

| Action | Keyboard + Mouse | Keyboard Only / P2 | Gamepad |
| --- | --- | --- | --- |
| Move | `WASD` | `WASD` (P2: `Arrows`) | Left Stick |
| Aim | Mouse | Smart auto-aim cone | Right Stick |
| Strike / Cleave | `LMB` / `J` | `F` (P2: `Enter` / `/`) | `RT / RB / X` |
| Deflect / Guard | `RMB` / `K` | `G` (P2: `.` / `RShift`) | `LT / LB / B` |
| Dash | `Space` / `Shift` | `Shift` (P2: `RCtrl` / `M`) | `A` |
| Meridian Pulse | `Q` / `E` | `Q` / `E` | — |
| Tactical Ping | `C` / `V` | `C` / `V` | — |
| Mini-Map Radar | `Tab` | `Tab` | — |
| Mute Audio (1P) | `M` | `M` | — |
| Photo Mode (Paused) | `H` | `H` | — |
| Title Preview / Deploy | `1`–`5`, `Enter` | `1`–`5`, `Enter` | — |
| Pause / Restart | `Esc` / `P`, `R` | `Esc` / `P`, `R` | `Start`, `A` |

Touch devices automatically display a virtual joystick and action cluster (including a dynamic pulsing `PULSE` button when charged).

## Local Development

```bash
npm install
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Typecheck and build vendor-split production bundle
npm test          # Run unit tests (71 tests across 34 suites, incl. 500-layout & Endless stress suites)
```

# WHITE MERIDIAN

A 2.5D tilt-shift tactical roguelite survival diorama built with **Vite + TypeScript + Three.js** and **zero external assets or CDNs**.

## Core Pillars & Signature Twists

- **Kinematic Static:** World time eases down to `0.05×` when idle (with escapement watch-ticks and a subtle cool architectural hairline survey grid at screen edges) so you can inspect sightlines, trajectory hairlines, and hanging projectiles, ramping smoothly to `1.0×` with input intensity.
- **The Resonance Vane:** One chamfered tungsten riot-slab acting as both kinetic cleave weapon and deflecting acoustic mirror-face. Combo Steps `1→2→3` sweep curved GLSL slash arcs culminating in a golden **3-hit finisher**, while `3+` consecutive **Perfect Deflects** ignite **Overclock** (`+speed`, `+cleave DMG`, orbiting golden ground ring, spark aura) and **Multi-Parry / Synchro Parry** chords charge **Meridian Pulse (`Q`/`E`)** (dual-wave radial deflect + full bleed purge).
- **Thermal-Static Bleed:** Taking damage cracks your suit seal and pulses a heartbeat-synced vignette (joined by a gentle low-HP critical heartbeat below `28%` HP) until purged aggressively via Perfect Deflects, clean kills/backstabs, glowing Thermal Vents (including **`VENT BLAST!`** shoves), or **`Signal Cache`** shrines.

## Modes & Replayability

- **`CAMPAIGN`:** 5 escalating sectors (*Alpine Radio Village* → *Prefab Conservatory* → *Listening Silo Ring* → *Geothermal Bore-Shafts* → *The Signal Vault*) with 5 multi-phase bosses, **Threat Ascension (`A0–A2`)**, stackable **Challenge Pacts** (`×1.00 .. ×2.80` score multiplier), and **Volatile / Cryo / Overcharged** elites.
- **`ENDLESS`:** Circular Bore-Shaft survival arena with escalating squads, elites from Wave 3+, rotating sector atmospheres every 5 waves (S04 → S05 → S03), fresh cryo/fuel barrel drops and Signal Salvage upgrades every 2 waves, **Supply Drops** every 3 waves, linearly scaled mini-bosses every 5 waves, and persisted `endlessBestWave` / `endlessBestScore`.
- **`DAILY`:** UTC-seeded daily run with **6 rotating mutators** (*Zero Vents*, *High-Rail Drill*, *Perma-Dusk*, *Glass Cannon*, *Hyper Ballistics*, *White-Out Fog*) + **3 Daily Contracts** granting permanent Mastery XP.
- **`BOSS RUSH`:** Back-to-back 5-boss gauntlet with live `RUSH MM:SS` HUD split timer and PB tracking.
- **`RANGE 00`:** Deflect Chamber practice arena with live **`PARRIES`** counter and chain spark milestones.
- **Co-op & Bot:** `1P + BOT` (**KESTREL-4** drone with reactive `C`/`V` tactical ping replies), `1P SOLO`, and `2P CO-OP` (shared tether beam + revive sparkles) across `STANDARD` and `PURE SKILL` leaderboards.

## Visuals, Shaders & Audio

- **Handcrafted Cutaway Dioramas:** Thick stratified rock slices, overhanging snow/limestone lips, stepped exterior snowbanks & conservatory planter terraces, 3-tier cantilevered Geothermal Bore-Shaft pit, weathered poured-concrete walls with buttresses & cool-slate wall-base/corner AO, multi-part timber cabins with live chimney smoke, tracked snowcats with feathered headlight glows, varied cargo pallets with folded tarps, sunken octagonal thermal vents (plus rising S04/S05 embers), clustered two-tone spruce groves & snow-dusted boulders, alpine festoon lights, twin S05 searchlights, dynamic `DynamicSnowCanvas` trails, reactive GLSL floor sonar (`[C]` Ping, `Meridian Pulse`, boss phase breaks), warm-sun vs. cool-shadow contrast, 5-tap miniature **tilt-shift depth-of-field**, `ACESFilmicToneMapping`, smooth **7-tap Gaussian radial-falloff dash motion blur**, optical **impact frames**, velocity-aligned metallic **spark streaks**, Kinematic Static Vane bevel shimmer & aim-reticle contraction, and **razor-minimal bare typography HUD** (world-space Kinematic Static foot ring; `F3` toggles dev `FPS · DC` readout; zero CSS `backdrop-filter` readbacks).
- **Performance Architecture:** Full-sector `StaticBatcher` merges static room geometry, exterior props, decals, and rigid sub-parts inside player, enemy, `KESTREL-4`, and sculpted boss rigs while pooling particles (`colorHex`, zero `THREE.Color` alloc), S02 pollen & S05 embers (`InstancedMesh`), brass shell casings & destructible rubble (`InstancedMesh`), Volkov echo clones (`bossCloneMatTele`/`Live`), shared hazard rings & mortar materials, trajectory hairlines (`projLinePool`), beacon repair tethers (`tetherLinePool`), shockwaves, decals, dash ghosts, and melee slash ribbons (`WeaponSlashFX`).
- **Storyline & Character Development:** `StoryEngine` with procedural inline SVG character portraits (*Vera*, *Kova*, *KESTREL-4*, *Volkov*) on live Comms, **portrait-illustrated Sector Clear directive cards**, and endings, **bare-mono `MHz` Title radio intercepts** per previewed sector, **distinct synthesized voice chirps** per speaker, **radio-comms music ducking**, live typewriter radio Comms cards (**`[N]`** / click to advance + Dossier **`RADIO`** cross-run transcript archive with **per-speaker count filter chips** & live **`SIGNAL TRAJECTORY`** arc banner), **bespoke intros across all 5 modes** (`CAMPAIGN`, `DAILY`, `BOSS RUSH`, `ENDLESS`, `RANGE 00`), 4 branching sector directive choices whose echoes alter **S2–S5 entry banter & boss dialogues** (plus saved choice log, end-of-run `DECISIONS` summary & evolving **`KESTREL-4` Stage `01–04`** bond card + discovered Ending epilogues in `CREW`), **all-10 Field Log voice reactions**, **all-8 Synergy Evolution callouts**, **clutch bleed-purge & deflect streak banter**, **room-clear & boss-gate banter**, **context-aware `[C]` tactical ping radio replies**, **5 boss last-stand callouts (`< 24% HP`) & shutdown epilogues**, reactive combat event callouts (`vent overload`, `backstab`, `combo fever`), `RESOLVE`/`BOND`/`SIGNAL DRIFT` meters, and **3 endings** (*White Silence*, *Two Voices*, *The Second Broadcast*).
- **Adaptive Web Audio:** Dynamic stem cross-fading with boss Phase 2/3 & combo-reactive fifth counter-harmony and rimshot backbeats (`A`/`S`/`S+`), 5-sector **environmental foley beds** & harmonic ambient drones with **organic breathing wind-gust envelopes**, **5-surface footsteps** (snow / tile / concrete / steel / obsidian), radio-comms & Pause low-pass ducking, stereo convolution reverb, Multi/Synchro Parry & chain-milestone chimes, boss defeat sub-bass drop, slow-mo watch-ticks, and fanfare/loss chords.

## Field Dossier, Upgrades & QoL

- **16 Upgrades & 8 Synergies:** Stack augments (`LV 1→2` badges, `[1–3]` hotkeys, live `EVOLVES:` preview badges, and Pause `NEXT:` near-synergy hints) to evolve *Resonant Wake*, *Prism Volley*, *Absolute Zero*, *Sonic Lance*, *Iron Front*, *Nova Step*, *Juggernaut*, and *Chrono Blade*.
- **9-Tab Field Dossier (`D` on Title, `Esc` to close):** `CREW` (Vera/Kova lead switch, Mastery Ranks `R01–R10`, `WIN% / PARRY/RUN / KILLS/RUN`, discovered Ending epilogues, **Controls Matrix**, **Save Export/Import/Reset**), `SUITS` (4 unlockable skins), `CODEX` (**`16 AUGMENTS · 8 EVOLUTIONS`**), `LOGS` (10 Field Logs), `RADIO` (live run transcript replay), `TARGETS` (5 Boss dossiers with inline SVG silhouettes & `LOW`/`MED`/`HIGH`/`APEX` threat badges), `INTEL` (8-enemy bestiary with SVG silhouettes & threat badges), `HISTORY` (last 10 runs with Ascension & multiplier tags, **`SCORE TREND`** sparkline, **`REPLAY`**, **`ROLL`** random seed & **6-char Seed Launcher**), and `MEDALS` (3 Daily Contracts + **15 Medals**).
- **Accessibility & Sharing:** `GFX HIGH / BALANCED / FAST`, **`AIM RING / CROSS / DOT`** GLSL reticles, **`PB GHOST`** toggle, live `F3` `FPS · DC` pill, **Pause narrative arc strip** (`SIGNAL TRAJECTORY`, `KESTREL` bond stage, `RESOLVE / BOND / DRIFT`), **`PHOTO [H]`** HUD-free pause mode, Music/SFX sliders, `SHAKE 0/50/100%`, `REDUCED FX`, `HI-CONTRAST`, dark-glass Title previews on S04/S05, mobile-ready `390×844` layout, downloadable PNG certificates with 5-segment progress bars, **emoji share grid**, contextual `RunTips`, and `?seed=` URLs.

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
| Advance Radio Comms | `N` / Click | `N` / Click | — |
| Dev Metrics (`FPS · DC`) | `F3` | `F3` | — |
| Mute Audio (1P) | `M` | `M` | — |
| Photo Mode (Paused) | `H` | `H` | — |
| Title Preview / Deploy | `1`–`5`, `C`, `S`, `L`, `D`, `M`, `Enter` | `1`–`5`, `C`, `S`, `L`, `D`, `M`, `Enter` | — |
| Pause / Restart | `Esc` / `P`, `R` | `Esc` / `P`, `R` | `Start`, `A` |

Touch devices automatically display a virtual joystick and action cluster (including a dynamic pulsing `PULSE` button when charged).

## Local Development

```bash
npm install
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Typecheck and build vendor-split production bundle (dist/, base: './')
npm run preview   # Preview production dist/ build locally
npm test          # Run unit tests (132 tests across 57 suites, incl. 500-layout, 5-boss & 8-enemy fuzz tests)
npm run test:bot  # Run deterministic 5-sector headless combat bot playtest & fairness JSON report
```

See [CHANGELOG.md](./CHANGELOG.md) for full release notes across `v1.0.0`–`v3.3.0`.

### Verified Showcase Metrics (`v3.3.0`)

- **Tests:** `132/132` passing across `57` suites + deterministic 5-sector headless bot playtest (`allPassed: true`, zero NaNs).
- **Bundle:** `vite build` (`~0.4s`), `base: './'`, zero external URLs or CDNs; debug query flags stripped in production `dist/`.
- **Measured `F3` (`1280×720`, software/headless Chromium):** Draw calls reduced from `639–987 DC` baseline to **S1 `186–243 DC` (`29–45 FPS`)**, **S2 `219 DC` (`35–37 FPS`)**, **S3 `236–237 DC` (`38–41 FPS`)**, **S4 `213–220 DC` (`32–42 FPS`)**, and **S5 Boss `265–299 DC` (`31–37 FPS`)**.
- **10-Category Visual Scorecard:** **`2.8 / 3.0` (`8/10` at `3`, `0` below `2`)**.

### Static Hosting / GitHub Pages

`vite.config.ts` uses `base: './'`, so the built `dist/` folder deploys directly to **GitHub Pages**, Netlify, or any static host with zero external assets or CDNs required. A ready-to-run workflow lives at `.github/workflows/pages.yml` (**Repo Settings → Pages → Source: GitHub Actions** enables automated publishing to `https://x10tiontermen8or.github.io/white-meridian/`). Debug `?sector=` / `?boss=1` query shortcuts are gated strictly behind `import.meta.env.DEV` and stripped from production builds.

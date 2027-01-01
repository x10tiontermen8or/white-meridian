# Changelog

All notable releases for **WHITE MERIDIAN** — zero external assets, zero CDNs, pure Vite + TypeScript + Three.js + Web Audio synthesis.

## v3.3.0 — Touch Input Resilience & Suit Locker Progress
- Added `TouchControls.reset()` wired to `window.blur`, `document.visibilitychange`, `setVisible(false)`, and `dispose()`, preventing stuck mobile joystick/hold states when switching apps or pausing.
- Added matching completion progress header bar to Dossier `SUITS` (`X / 4 UNLOCKED`), completing progress-bar parity across `SUITS`, `LOGS`, and `MEDALS`.
- Bumped package version to `3.3.0`.

## v3.2.0 — KESTREL-4 Bond Reactions, Dossier Progress Bars & Fill-Rate Tune
- Added live `CommsBeat` reactions for `KESTREL-4` overload/recovery (`getKestrelStatusBeat`) and 2P co-op teammate revives (`getCoopReviveBeat`).
- Added slim completion progress bars at the top of Dossier `LOGS` (`X / 10 DECRYPTED`) and `MEDALS` (`X / 15 EARNED`) tabs.
- Tuned ground mist/snow wisp fill-rate (`wispCount: 22 → 12`, `size: 28/22 → 15/12`) for lighter alpha overdraw while preserving drifting parallax depth.
- Added `v32_bond_reactions.test.ts` (`132/132` tests across `57` suites).

## v3.1.0 — Tactile PBR Surfaces & Ground-Level Weather Depth
- Applied procedural concrete formwork normal & roughness maps (`wallMaps`) onto cutaway `plinthMat` foundations and `coverMat` tactical pillars/barriers so every slab catches warm directional edge relief.
- Added dark-steel corner reinforcement brackets to military cargo pallet crates across all sectors.
- Added a single-draw-call low-altitude wind-driven ground mist/snow wisp layer (`wispPoints`) in `AtmosphereSystem` drifting coherently across all 5 sectors (snowdrifts, spore mist, dusk dust, bore-shaft steam, molten ash haze).

## v3.0.0 — Showcase Release
- Completed full 2-batch visual QA verification across desktop (`1280×720`), mobile (`390×844`), and production `dist/` preview (`vite preview --port 4173`, confirming `?sector=4&boss=1` dev-flag gating, zero console errors, zero failed requests, zero external URLs/CDNs).
- Strengthened `.title-intercept` contrast halo across both light alpine and dark-vault previews (improving `390×844` mobile readability) and cleaned up `Enter or /` phrasing in the `CREW` Controls Matrix.
- Bumped package version to `3.0.0`; **Visual Scorecard: 2.8 / 3.0 Showcase tier** (`8/10` categories at `3`, `0` below `2`, `0` automatic failures).

## v2.12.0 — Feathered Surface Pool Cache & Clean Teardown
- Replaced hard-edged per-explosion barrel spill circles with a pre-allocated 12-slot `surfacePoolSlots` pool textured with a silky radial-falloff gradient (`surfacePoolTex`), eliminating runtime material allocations during chain blasts.
- Removed duplicate disposal calls inside `GameEngine.dispose()` (`dashGhostGeo`, `poolCircleGeo`, `bossCloneGeo`, `bossCloneMatTele/Live`, `hazardGeo`, pooled arrays, and `projMatCache`).

## v2.11.0 — Zero-Alloc Trail Pool & HUD Contrast Polish
- Rebuilt `ProjectileTrailSystem` as a pre-allocated 48-slot object pool with clean `dispose()`, eliminating per-shot `BufferGeometry` and `MeshBasicMaterial` allocations during firefights (`v211_trail_pool.test.ts`: `130/130` tests, `56` suites).
- Raised `.hud-best .lbl` contrast opacity (`0.65 → 0.86`) and deepened dark-theme text shadows for crisp readability over Sector 3's misty dusk backdrop.
- Seated Sector 1 south snow-lip icicles slightly higher (`-0.68 → -0.62`) for a tighter physical bond against the overhang.

## v2.10.0 — Stratified Geology, Helipad Windsock & Last-Stand Tempo
- Sculpted Sector 1's alpine cutaway ridge base with lighter three-tier flat-shaded slate/granite strata, chiseled south cliff facets, and delicate snow-lip icicles; added recessed spillway drainage louvers & amber tabs to Sector 3's dam apron.
- Added an animated segmented safety-orange/white helipad windsock at the NW edge of Sector 1's boss arena.
- Exposed `AudioEngine.setMusicTempo()` to drive a tense `1.18×` tempo escalation whenever an active boss drops below `30%` HP.

## v2.9.0 — Tactical Encyclopedia, Zero-Alloc Tethers & Slow-Time Juice
- Replaced per-frame `shield_beacon` tether `BufferGeometry`/`LineBasicMaterial` allocations with pre-allocated `tetherLinePool` (8 slots in `poolGroup`), eliminating the last runtime line alloc/dispose path.
- Upgraded Dossier `INTEL` and `TARGETS` tabs with unique inline SVG silhouettes for all 8 enemies and 5 bosses plus color-coded `LOW`/`MED`/`HIGH`/`APEX` threat badges.
- Added Kinematic Static Resonance Vane bevel shimmer and ground aim-reticle corner contraction (`uStatic` uniform in `SurfaceFXShaders`), active-gameplay S01 chimney smoke and S04/S05 geothermal vent embers, boss low-HP (`< 30%`) pulsing core aura, and enhanced `KESTREL-4` disabled sparks/wobble & paint pitch tilt.
- Added unit tests (`v29_dossier_tethers.test.ts`): `128/128` tests across `55` suites.

## v2.8.0 — Alpine Variation & Zero-Alloc Clones
- Added two-tone alpine spruce foliage variation, snow-dusted boulders beside Sector 1 groves, and glowing amber crown rune slits on exterior monolith pylons.
- Replaced per-clone `MeshBasicMaterial` allocations in Sector 5 Volkov with shared `bossCloneMatTele` / `bossCloneMatLive`.

## v2.7.0 — Phase-Break Sonar & Dead-Band Intercepts
- Added bare-mono `MHz` radio intercept whispers per previewed sector beneath the Title wordmark (`1–5`).
- Wired boss phase-break floor sonar pulses, camera zoom punch, elite kill smoke plumes, and micro-punch.

## v2.6.0 — Synergy Voices & Radiant Finisher
- Added unique spoken radio callouts for all 8 Synergy Evolutions, clutch high-bleed deflect purges (`>= 2` stacks), and `3×` / `5×` / `8×` deflect streak escalations.
- Upgraded `WeaponSlashFX` 3-hit finisher crescent with shimmering dual-bevel acoustic echo rings.

## v2.5.0 — Sculpted Bosses & Cozy Glows
- Sculpted `Conservatory Mimic-Host` (embedded glass shards, flared collar petals, root anchor pads), brutalist `Dam Gatekeeper Twins` (`AEGIS UNIT` pauldrons, visor slit, shield brace, rear emerald turbine reactors + hooded sniper), and `Cryo-Shaft Leviathan` (cyan cryo-slit vents + bore-drill teeth).
- Upgraded Sector 1 cabin window spills and snowcat headlight beams to silky radial-falloff feathered amber glow textures.

## v2.4.0 — Feathered Lamp Pools & S03 Polish
- Replaced hard streetlamp circles with `TextureFactory.createWarmGlowPoolTexture()` exponential radial glows.
- Switched Sector 3 (`Listening Silo Ring`) to white-ink HUD and dark-glass Title preview with stronger dark-theme shadows.
- Rebuilt Conservatory exterior `spore_cluster` props as faceted low-poly mushroom caps on moss pads.

## v2.3.0 — Ambient Foley & Harmony
- Added 5-sector environmental foley beds (alpine ice-crack ping, conservatory glass droplet, silo steel groan, bore-shaft steam sigh, vault harmonic fifth).
- Added boss Phase 2/3 & `S`/`S+` combo fifth counter-harmony and rimshot backbeats in `ChiptuneSequencer`.
- Added `ROLL` random seed generator, `SCORE TREND` sparkline in `HISTORY`, and unlocked Ending epilogue cards inside `CREW`.

## v2.2.0 — Floor Sonar & Tactical Polish
- Wired reactive GLSL floor sonar waves (`GroundWashShader`) to `[C]` Ping, `Meridian Pulse` (`Q`/`E`), and boss phase breaks.
- Added unique Cold-War architectural floor stencils per sector (`ALPINE`, `HYDRO`, `DAM`, `BORE`, `VAULT`), aligned Sector 1 festoon bulbs east of the blast door, grounded Sector 2 trusses flush on terrace pads, and added `CHAIN BLAST!` & armor-shatter hitstop/zoom juice.

## v2.1.0 — Tilt-Shift Optics & Instanced Props
- Enabled 5-tap miniature tilt-shift depth-of-field (`uFocusY` / `uTiltShift`) and subtle Kinematic Static glass rim shimmer in `DioramaPostShader`.
- Converted Sector 2 pollen motes and Sector 5 embers into `InstancedMesh` pools (**S1: `186 DC`**, **S5 Boss: `308 → 265 DC`**).
- Added hanging warm alpine festoon string lights on Sector 1, twin monolith searchlights on Sector 5, and fixed Sector 1 power cable sway pivot.

## v2.0.0 — The Complete Signal
- Added bespoke spoken intros for `BOSS RUSH`, `ENDLESS`, and `RANGE 00`, hoisted cross-mode narrative/comms resets into `startNewRun()`, added per-speaker counts on `RADIO` filter chips, and bumped package version to `2.0.0`.

## v1.9.0 — Pause Arc & Prod Verified
- Added live narrative arc & `KESTREL-4` bond strip in `PAUSED`, updated Pause hotkey legend, fixed `botPingTimer` / `lastPingCommsAt` collision blocking `[C]` ping comms replies, and re-verified production `dist/` dev-flag gating.

## v1.4.0 – v1.8.0 — Echo Archive to Last Signal
- Instanced shell casings & rubble pools (`DestructibleSystem`), zero-alloc `projLinePool`, shared `hazardGeo`, zero-alloc particle `colorHex`, fixed shared crate material corruption, radio-comms music ducking, breathing wind-gust filter envelopes, cross-run persisted `RADIO` archive with speaker filters, evolving `KESTREL-4` Stage `01–04` bond card, portrait-illustrated Sector Clear directive cards, end-of-run `DECISIONS` strip, all-10 Field Log voice reactions, room-clear banter, 5 boss last-stand callouts & shutdown epilogues, and responsive `390×844` mobile stingers.

## v1.0.0 – v1.3.0 — Cutaway Dioramas to The Quiet Signal
- Complete handcrafted cutaway dioramas across all 5 sectors, 7-tap Gaussian dash motion blur, `StaticBatcher` rig/world batching, optical impact frames, `ChainBoltFX`, GitHub Pages CI, headless 5-sector `bot_playtest.ts`, Thermal Overload vents, Resonance Echo finisher bolts, choice-reactive S2–S5 banter & distinct speaker voices.

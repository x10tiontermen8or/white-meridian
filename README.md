# WHITE MERIDIAN

A 2.5D tilt-shift tactical roguelite survival diorama built with **Vite + TypeScript + Three.js** and **zero external assets or CDNs**.

## Core Pillars & Signature Twists

- **Kinematic Static:** World time eases down to `0.05×` when idle so you can inspect sightlines, trajectory hairlines, and hanging projectiles, ramping smoothly to `1.0×` with input intensity.
- **The Resonance Vane:** One chamfered tungsten riot-slab acting as both kinetic cleave weapon and deflecting acoustic mirror-face. Perfect deflects trigger hitstop, additive ribbon recolor, per-kind bell/gong chimes, `2×` speed reflections, dash refunds, bleed purges, and Resonance Charge (`Q`/`E` **MERIDIAN PULSE** overdrive).
- **Thermal-Static Bleed:** Taking damage cracks your suit seal and drains vitality until purged aggressively via Perfect Deflects, clean kills/backstabs, or Thermal Vents.

## Sectors, Bosses & Enemy Roster

1. **S01 · Alpine Radio Village** — *Helipad Relay-Walker* (painted helipad `H`, anemometers, ice puddles)
2. **S02 · Prefab Conservatory** — *Conservatory Mimic-Host* (skylight caustics, fern planters, spore regen interrupt)
3. **S03 · Listening Silo Ring** — *Dam Gatekeeper Twins* (chevron decks, wet puddles, rail-into-armor deflection)
4. **S04 · Geothermal Bore-Shafts** — *Cryo-Shaft Leviathan* (circular pit, ice crystals, steam rings, feathered headlamp)
5. **S05 · The Signal Vault** — *Director Volkov / The First Broadcast* (molten wash, rune halos, acoustic pylons, blackout flares)

**8 Enemy Archetypes:** `grunt`, `breacher` (bullet-tennis shield), `sniper`, `dasher`, `turret`, `parasite`, `mortar_trooper` (arcing ground hazards), and `shield_beacon` (healing tether relay) — plus **Overcharged** and **Cryo** elite variants.

## Character Progression, Modes & Replayability

- **Playable Leads:** Switch live between **Vera Lindholm (`VERA // P1`)** and **Tomasz Kova (`KOVA // P2`)** inside the Field Dossier.
- **Field Dossier:** `CREW` bios & Mastery Ranks (`R01–R10`), **4 Suit Skins**, **10 Collectible Field Logs (`REC-01`–`REC-10`)**, **5 Boss Dossiers**, **`INTEL` Enemy Bestiary**, and **12 Medals / Achievements**.
- **Modes:** `CAMPAIGN`, `DAILY` (UTC seeded with 6 mutators), `BOSS RUSH`, and `RANGE 00` practice chamber — across `1P + BOT` (KESTREL-4), `1P SOLO`, `2P CO-OP`, `STANDARD`, and `PURE SKILL`.
- **12 Upgrades & 6 Synergies:** Stack augments (`[1–3]` hotkeys + live `EVOLVES:` synergy badges) to evolve *Resonant Wake*, *Prism Volley*, *Absolute Zero*, *Sonic Lance*, *Iron Front*, and *Nova Step*.
- **Tactical HUD & Audio:** `Tab` blueprint mini-map radar, falling mortar shells, burn/chill surface pools, segmented boss phase ticks with delayed damage drain trail, sector-split PB deltas, per-sector ambient harmonic drones, and convolution reverb.
- **Accessibility & Sharing:** Persisted Music/SFX volume sliders, `SHAKE` scale (`0% / 50% / 100%`), `REDUCED FX`, `HI-CONTRAST` colorblind telegraphs, ghost replay, downloadable PNG run cards, and `?seed=` challenge URLs.

## Controls

| Action | Keyboard + Mouse | Keyboard Only | Gamepad |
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
| Preview Sectors (Title) | `1`–`5` | `1`–`5` | — |
| Pause / Restart | `Esc` / `P`, `R` | `Esc` / `P`, `R` | `Start`, `A` |

Touch devices automatically display a virtual joystick and action cluster.

## Local Development

```bash
npm install
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Typecheck and build vendor-split production bundle
npm test          # Run unit tests (50 tests, incl. 500-layout stress suite)
```

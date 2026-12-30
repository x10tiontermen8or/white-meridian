# WHITE MERIDIAN

A 2.5D tilt-shift tactical roguelite survival diorama built with **Vite + TypeScript + Three.js** and zero external assets or CDNs.

## Features

- **Kinematic Static:** World time eases down to `0.05×` when idle so you can inspect sightlines and hanging projectiles, ramping smoothly to `1.0×` as you move, dash, strike, or deflect.
- **The Resonance Vane:** One chamfered tungsten riot-slab serving as both kinetic cleave weapon and deflecting acoustic mirror-face. Perfect deflects trigger hitstop, sparks, harmonic bell chimes, `2×` speed / `2.5×` damage reflections, dash refunds, and bleed purges.
- **Thermal-Static Bleed:** Taking damage drains vitality until purged through aggressive play—perfect deflects, clean kills/backstabs, or activating exposed thermal vents.
- **5 Procedural Sectors & Bosses:** Alpine Radio Village → Prefab Conservatory → Listening Silo Ring → Geothermal Bore-Shafts → The Signal Vault.
- **Modes & Co-op:** `1P + BOT` (KESTREL-4 tactical cube drone), `1P SOLO`, and `2P CO-OP`, plus `STANDARD` (upgrades & permanent unlocks) and `PURE SKILL` leaderboards.
- **Native Procedural Audio & Controls:** Web Audio SFX + chiptune sequencer coupled dynamically to `worldTimeScale`, plus Keyboard+Mouse, Keyboard-Only fallback, Gamepad API, and auto-detected touch controls.

## Local Development

```bash
npm install
npm run dev
```

```bash
npm run build   # Typecheck and build production bundle
npm test        # Run headless unit tests
```

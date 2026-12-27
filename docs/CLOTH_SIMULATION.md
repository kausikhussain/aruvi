# Cloth Motion & Procedural Simulation — ARUVI

ARUVI pairs continuous GPU shader deformation (`StageCoordinator`) with lightweight CPU springs and bounded Verlet chains governed through unified DOM tickers (`stageCoordinator.registerDomTicker()`):

## 1. Damped Spring Solver (`engine/springs.ts` — `stepSpring`)
- Used across **Six Moods** curtains to drive smooth width-preserving parting pleats alongside quadratic Bezier tie-back ropes.
- Used across **Bridal Corridor** lamp intensities and pointer damping.

## 2. 8-Point Verlet Cloth Chains (`engine/springs.ts` — `VerletChain`)
- **The Rail (`sections/rail/RailSection.tsx`)**: Allocates one 8-node `VerletChain` per visible garment (`node 0` pinned at the wooden hanger hook; nodes `1..7` free) updated through `stageCoordinator.registerDomTicker("rail", ...)`. Brushing injects lateral impulses and spreads neighboring garments gently without orphan animation loops.
- **Ticker Ribbon (`components/JellyRibbon.tsx`)**: Desktop updates spring deflection via `stageCoordinator.registerDomTicker("ribbon", ...)` and halts cleanly on user pause or reduced motion.

## 3. Continuous Curve Ribbon (`sections/endless/EndlessSareeSection.tsx`)
- Renders 10 integrated editorial panels along a continuous curved ribbon with peripheral panels muted in warm gold and the centered panel lit in full silk chroma.

## 4. Row-Memory Progressive Loom (`sections/loom/LoomSection.tsx` & `sections/loom/loomEngine.ts`)
- Pure `loomEngine.ts` maintains an ordered `WovenRow[]` buffer (`INITIAL_WOVEN_ROWS = 68` up to `TOTAL_CLOTH_ROWS = 120`).
- Every shuttle throw records immutable Border, Body, and Pallu silk assignments for newly woven rows; changing a swatch afterwards affects only subsequent rows while earlier rows preserve their historical colors, checks, borders, and gold butti motifs.
- Repaints both the live Three.js `CanvasTexture` and non-WebGL fallback canvas from row memory (`paintRowMemoryToCanvas`), mirroring a run-length summary (`summarizeWovenRows`) onto `data-woven-history`.

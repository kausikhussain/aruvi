# Animation Architecture — ARUVI Digital Silk Atelier

Every continuously animated region on `/` is governed through a single coordinator rather than independent unthrottled `requestAnimationFrame` loops.

## 1. Central Coordinator (`engine/stage.ts`)

`StageCoordinator` owns:

- **Single shared WebGL context** (`<canvas data-testid="shared-webgl-canvas">`) managed via scissor + viewport clipping for registered WebGL scenes (`hero`, `bridal`, `loom`), ensuring `canvasCount === 1` in DOM inspection even when multiple 3D textile sections exist on the page.
- **Unified DOM Animation Ticker API** (`stageCoordinator.registerDomTicker({ id, element, onFrame })`):
  - Uses one shared `IntersectionObserver` (`rootMargin: "120px 0px"`) to suspend DOM-driven kinetic loops whenever their container scrolls off-screen.
  - Pauses automatically on `document.hidden` (`visibilitychange`), global user pause (`stageCoordinator.setPaused(true)`), or `prefers-reduced-motion: reduce`.
  - Exposes `stageCoordinator.getSchedulerStats()` (`activeRafRunning`, `registeredWebGLScenes`, `registeredDomTickers`, `activeDomTickerCount`, `paused`, `reducedMotion`) for runtime diagnostics.
- **Quality Governor (`engine/qualityGovernor.ts`)**:
  - Starts pixel ratio at `Math.min(window.devicePixelRatio || 1, 2)` and adapts downward with hysteresis across a rolling frame-time window without dropping DPR below `1`.

## 2. Per-Section Animation Ownership

| Section / Element | Controller & Owner | Technique | Pause / Reduced-Motion Behavior |
|---|---|---|---|
| Opening Curtain (`sections/opening/OpeningCurtain.tsx`) | React state + CSS keyframe & `sessionStorage` guard (`aruvi-opening-played-v1`) | Stitched crest outline, plaque pop, letter stagger, silk drop & nav handoff; bypassable via `/?skip=1` or `[data-testid="skip-opening-btn"]` | Renders skip action immediately; settles statically under `prefers-reduced-motion` |
| Navigation Pill (`components/GlobalNav.tsx`) | Scroll listener + CSS indicator transitions (`var(--ease-silk)`) | Hides during downward scroll past hero fold, restores on upward scroll or focus within, glides gold active pill on hover/route | Transitions snap without inertial slide when reduced-motion is requested |
| Global Ticker Ribbon (`components/JellyRibbon.tsx`) | Registered via `stageCoordinator.registerDomTicker` + spring points | Continuous horizontal marquee (`transform`) with damped pointer-contact displacement across ribbon nodes | Stops horizontal marquee & pointer springs immediately on Pause or reduced motion |
| Section 01 Hero (`sections/hero/HeroSection.tsx`) | Registered `usesWebGL: true` scene in `StageCoordinator` | Subdivided suspended silk mesh + anisotropic two-thread GLSL warp/weft shader + dual-portrait projective fold mask driven by single scrub progress (`0..1`) | Auto-tour advances at most once while visible, stops on any user interaction or Pause; renders static cloth shader frame under reduced motion |
| Section 02 Six Moods (`sections/moods/SixMoodsSection.tsx`) | Registered `registerDomTicker` ticker (`id: "moods"`) | Exponentially damped open progress (`archExpansion` + pleats) keeping curtain fabric width intact while gathering pleats | Snaps open/shut immediately under reduced motion; halts auto-cycling on user click/hover/focus |
| Section 03 Try the Look (`sections/full-look/FullLookSection.tsx`) | Pointer drag + React transforms with spring focus easing | Shortest-path circular offset wrapping (`8` looks), receding neighbor opacity/scale, normalized focal zoom per piece (`48` look-piece pairings) | Immediate focus transition under reduced motion; `Escape` or re-click restores full lineup |
| Section 04 The Muse / Endless (`sections/endless/EndlessSareeSection.tsx`) | Curvature-aligned SVG/DOM ribbon transform + drag velocity | Continuous arc-length curve hosting `10` panel windows in muted peripheral gold fading to full chromatic silk at centre | Stops idle drift on drag/arrow interaction or Pause |
| Section 05 Catalogue (`sections/catalogue/CatalogueSection.tsx`) | Registered `registerDomTicker` ticker (`id: "catalogue"`) | Signed wrapped arc displacement with quadratic vertical drop and tilt across up to `42` products; switches cleanly to accessible CSS grid in List View | Inertia snaps rapidly and halts cleanly under reduced motion |
| Section 06 The Rail (`sections/rail/RailSection.tsx`) | Registered `registerDomTicker` (`id: "rail"`) + `VerletChain` (`engine/springs.ts`) | Eight-point pinned Verlet cloth chain per brass/wooden hanger reacting to brush velocity and neighbor collision | Hangers hold static resting pose under reduced motion |
| Section 07 Films (`sections/films/FilmsSection.tsx`) | Scroll/card deck transition + portal `<video>` modal | Still posters on outer deck, active centre reel highlight, full modal playback only on explicit selection with WebVTT captions | Auto-advance stops on user interaction, Pause, or reduced motion; audio muted until explicit unmute & `AudioContext.close()` on cleanup |
| Section 08 Bridal (`sections/bridal/BridalCorridorSection.tsx`) | Registered `usesWebGL: true` scene in `StageCoordinator` + `IntersectionObserver` reveal | Lit carved-column corridor shader + seven localized warm point lights activated by lamp click or keyboard dropdown | Reveals bridal scene immediately when `prefers-reduced-motion` matches; no looping particles on reduced motion |
| Section 09 The Loom (`sections/loom/LoomSection.tsx` & `loomEngine.ts`) | Registered `usesWebGL: true` scene in `StageCoordinator` + `loomEngine` pure row-memory buffer | 3D wooden beam, shuttle throw, reed beat, and `120`-row immutable weaving history (`createInitialWovenRows`, `advanceLoomWeaveRows`) | Reduced-motion mode immediately shows finished row texture state and allows step/finish actions without blocking |
| Section 10 Footer (`sections/footer/FooterSection.tsx`) | Static woven maroon-gold canvas/SVG backdrop & accessible accordion | Quiet subtle sheen with zero scroll-jacking | Static presentation under reduced motion |

## 3. Lifecycle & Cleanup Guarantees

- No component outside `engine/stage.ts` holds an unmanaged permanent animation loop.
- Sections calling `useTransientFlag` (`hooks/useTransientFlag.ts`) cancel pending timers automatically on unmount.
- Modal playback (`FilmsSection`) pauses the background strip while open, closes temporary `AudioContext` instances on cleanup, and returns focus to the triggering reel button when dismissed via `Close` or `Escape`.

# Accessibility Report — ARUVI Digital Silk Atelier

## 1. Document Outline, Landmarks & Typography

- **Single `<h1>` on `/` (reading order)**: Exposed cleanly inside `sections/hero/HeroSection.tsx` in logical reading order (`"Silk woven for the divine."`), visually split across the left and right sides of the portrait without duplicating headings.
- **Landmark Regions**: Semantic `<header>`, `<nav>`, `<main>`, `<section id="...">`, and `<footer>` anchors (`#hero`, `#moods`, `#full-look`, `#endless`, `#catalogue`, `#rail`, `#films`, `#bridal`, `#loom`, `#footer`) with native `scroll-margin` offsets and skip navigation support.
- **Motion Safety**: Global `[data-testid="global-motion-pause"]` button in the fixed ribbon pauses continuous marquee movement, hero auto-cycling, mood carousel advancement, reel deck advancement, and Verlet/canvas loops across sections, alongside OS `prefers-reduced-motion: reduce` support verified in Playwright.
- **Scalability & Zoom**: Tested at `200%` zoom equivalence (`960x540` viewport) and across `320px–1920px` widths with `0` horizontal overflow (`scrollWidth <= innerWidth + 1`).

## 2. Keyboard & Non-Pointer Alternatives Across All 10 Interactive Scenes

| Scene | Pointer / Gesture Mode | Keyboard & Alternative Controls |
|---|---|---|
| **Opening** | Watch 4s stitched reveal | Immediate visible `Skip` (`[data-testid="skip-opening-btn"]`), `/?skip=1` deep-link bypass, session persistence |
| **Navigation** | Hover glides active gold pill | Keyboard focus moves indicator across links; mobile menu opens accessible drawer with backdrop dismissal |
| **Hero** | Drag/scrub cloth seam horizontally across hero | Previous/next chevron buttons, accessible swatch `<button>` list with double ring, `ArrowLeft`/`ArrowRight` keyboard switching |
| **Six Moods** | Hover/move across temple arches | Tab/focus/click opens arch (`aria-selected` toggle) and `Step inside` anchor routes cleanly to filtered catalogue/Bridal |
| **Try the Look** | Hold/hover accessory to zoom focal region | Click/focus toggles persistent zoom on touch/keyboard without requiring hold; `Escape` or re-click restores full lineup; `<select>` size control before bundle add |
| **Endless Saree** | Drag curved fabric ribbon | Lower-left Previous/Next `<button>` controls + live counter (`1 of 10`) |
| **Catalogue** | Swipe / drag 3D tilted arc | Arrow buttons, category buttons, Colour/Price `<select>` filters, `aria-live="polite"` result count (`catalogue-count`), and full accessible grid `List view` toggle |
| **The Rail** | Brush across hanging fabrics + click hanger | Category buttons, Previous/Next modal controls, `Front`/`Back` view toggle, explicit fitted blouse size selector with Size Help drawer, `Escape` dismissal restoring trigger focus |
| **Films** | Scroll cards + tap centre reel | Left/right controls, accessible dialog (`role="dialog"`, `aria-modal="true"`), audio starts muted with explicit sound toggle, `hold` or button pause, `Escape`/Close stops audio & returns focus, `<track kind="captions" src="/api/films/[id]/captions">` WebVTT captions |
| **Bridal** | Sweep pointer across 7 floor lamps | 7 individual HTML `<button>` elements aligned to wicks (`bridal-lamp-0..6`) plus direct accessible `<select>` selector (`[data-testid="bridal-quick-selector"]`) |
| **The Loom** | Swipe across wooden loom beam to throw shuttle | Explicit `Throw shuttle` `<button>` (`[data-testid="loom-throw-btn"]`), numbered circular swatch buttons, per-slot remove controls, immediate finish option, and `Weave another` full reset |

## 3. E-Commerce & Dialog Accessibility

- Bag and Wishlist drawers (`components/BagWishlistDrawers.tsx`) and Rail/Film dialogs support keyboard close (`Escape`), accessible controls with labels, `aria-live` count updates, and safe state recovery even if persisted `localStorage` is malformed.
- No autoplayed unmuted audio/video anywhere on the site.

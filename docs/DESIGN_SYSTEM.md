# Design System — ARUVI

## Palette (`app/globals.css`)
| Token | Value | Role |
|---|---|---|
| `--ink` | `#15110d` | Primary headings & editorial copy |
| `--muted` | `#6f685f` | Secondary captions & labels |
| `--gold` | `#b8862f` | Rules, arch mouldings, zari trim |
| `--gold-light` | `#e2b65c` | Dark-room highlights, active pills |
| `--kumkum` | `#8e1b2c` | Primary CTAs, crest plaque, active filters |
| `--paper` | `#ffffff` | Clean gallery & studio rooms |
| `--theatre` | `#170c0a` | Dark rooms (Endless Saree, Bridal Corridor) |
| `--ribbon` | `#2b0c15` | Persistent bottom textile ticker |

## Typography & Signatures
- **Typeface**: Self-hosted `@fontsource-variable/inter`.
- **Headings**: Weight `800`, letter-spacing `-0.035em`, line-height `1.0`, fluid `clamp(2.4rem, 4.6vw, 5.4rem)`.
- **Eyebrow & Rule**: `32px` `--gold` rule beside muted micro-label.
- **Crest**: Custom calligraphic SVG vector paths (`components/AruviCrest.tsx`) with individually animatable perimeter stitches, plaque cloth, letterforms, and geometric zari seal (`establishmentYear: 1952`, demo brand disclosure).

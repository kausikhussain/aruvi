# Unified GLSL Silk Shader — ARUVI

## Shared Shader Module (`engine/shaders/silkShader.ts`)
Hero drapes, Mood curtain descriptors, Loom fabrics, and the Footer maroon cloth share one material schema (`SilkMaterialSchema`) and GLSL factory (`createSilkShaderMaterial`).

### 1. Vertex Deformation (`SILK_VERTEX_SHADER`)
- **Breathing Silk Waves & Pointer Push**: Low-frequency sinusoidal folds combine with damped Gaussian pointer bulge modulated by `uWaveAmplitude`.
- **Scrubbable Raised Fold Wipe (`uFoldProgress`)**: Raises a continuous crest fold across the active wipe line while adjusting `vCompression` so woven patterns pinch realistically along the fold flank.
- **Analytical Normals**: Perturbs `vNormal` directly in shader space without expensive CPU geometry normal rebuilds.

### 2. Fragment Material Model (`SILK_FRAGMENT_SHADER`)
- **Two-Thread Optical Shot Mix**: Blends warp and weft colors across viewing angle (`ndotv`) and fine micro-weave grid coordinates.
- **Kajiya-Kay-Style Anisotropic Fibre Highlight**: Elongated directional specular sheen governed by `uRoughness` and `uSheenStrength`.
- **Directional Metallic Zari & Glints**: Border bands and woven motif SDFs sample `/media/textures/zari-border.webp` and modulate zari reflection with lighting direction so gold dims away from light and gleams along illuminated creases.
- **Synchronized Portrait Boundary**: Hero overlay portrait masking consumes the exact same fold progress uniform so cloth seam and garment portrait align seamlessly mid-drag (`1920x1080-hero-halfdrag.png`).

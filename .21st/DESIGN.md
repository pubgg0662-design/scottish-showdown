<!-- Edited with 21st design context. Source of truth: .21st/design.json. -->
# Project Design Context

## Project

- Name: scottish-showdown
- Product type: Web game
- Stack: vanilla JavaScript, Three.js r161, CSS, Playwright
- Color mode: dark
- Density: compact

## Sources

- Tokens: `styles.css` `:root` custom properties
- Components: static screens, overlays and HUD in `index.html`
- Assets: `assets/` (portraits and 3D character models/animation)
- Instructions: `README.md`

## Tokens

- Colors: ink `#f5f7fb`, muted `#9db0c4`, gold `#ffc85c`, gold soft `#ffe6ad`, red `#f36b65`, cyan `#5ce0d1`, background `#07101b`
- Typography: Barlow Condensed (display), Inter (body)
- Radius: 22px panels, 10px controls, 20px pills
- Shadows: deep navy panel shadow; gold extruded primary button

## Constraints

### Must

- Keep the school-playground arena and the navy/gold arcade identity.
- Keep all existing copy, controls, timings and gameplay hooks unchanged.

### Avoid

- Heavy post-processing that lowers frame rate on low-end GPUs.
- Decorative clutter that covers fighters, HUD values or buttons.

## Decisions

- 2026-12-22: Warm golden-hour arcade arena. Gradient sky with soft sun and clouds, warm key light, teal court with an SS centre emblem, roofline bunting, window flower boxes, porch sconces and slow dust motes.
- 2026-12-22: UI polish with richer glass panels and gold trim, gradient SHOWDOWN title, stronger roster selection states, glossy health bars and visible focus rings.
- 2026-12-22: Performance kept in step with the new look: instanced tree foliage and flower beds, half-rate shadow refresh, no rendering on menu/loading screens, and adaptive render scale down to 80% on very slow frames.
- 2026-12-22: 21st search returned HTTP 401, so no 21st component was installed. `21st init --design-context` and `21st review` were used; review reported only hardcoded-colour info findings.

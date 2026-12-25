# Changelog

## Build 1.1.6 — Performance, Power Saver, online lag and mobile touch parity
- Added a saved Graphics Quality selector (High, Balanced, Power Saver) to the title and Pause settings, with first-launch auto-detection, an FPS cap (60 / 30), a Show FPS toggle, and adaptive resolution. Power Saver lowers the render scale, disables antialiasing, shadows, bloom and extra lights, freezes the crowd and trims particles to about 25–30% while keeping all supers readable.
- Capped pixel density per preset (1.5 / 1.0 / 0.8–1.0), paused rendering in background tabs, slowed or froze the crowd per preset, pooled hit and super particles, reused geometry and materials, moved HUD bars to GPU transforms with change-only updates, compacted the court draw path, warmed shaders at match load and cleaned up effects on rematch.
- Clamped long frame spikes with fixed substeps so slow devices stay in real time and physics cannot jump.
- Overhauled online 1v1: the host simulates fixed 60 Hz steps and sends compact quantized batches at 20 Hz; the guest replays them from a small adaptive playout buffer. Movement masks use a second unreliable channel with buffered-amount backpressure; taps, supers, pauses and match end use the reliable channel. Added guest pause draining and a reliable match-over handoff. Multiplayer rules version 4 — both players need 1.1.6.
- Unified mobile web and Android touch controls: same joystick and four action buttons, Pointer Events with per-pointer tracking, `touch-action: none`, safe-area insets, `100dvh`, landscape rotate prompt, Fullscreen button and a Touch Controls (Auto / Always On / Off) setting.
- Added Playwright coverage for quality presets, touch controls on mobile web, and the existing online, rendering and phone-browser suites. Version bumped to 1.1.6 (versionCode 11).

## Build 0.5.0 — Playground and combat-view rebuild
- Removed Science Lab and Classroom from stage registry, selection UI, and runtime loading; School Playground is the only arena.
- Rebuilt the playground as a deeper 3D school environment with a layered façade, central entrance and veranda, framed windows, boundary wall/fencing, trees, planters, benches, basketball hoops, tiled apron and detailed court markings.
- Replaced the orthographic flat side camera with a perspective three-quarter arena camera and tuned lighting, fog, tone mapping and shadows.
- Added smooth opponent-relative fighter orientation; both fighters face one another with a near-profile stance and a small camera-side component.
- Reduced render pixel-ratio cap for the target integrated-GPU laptop and reused stage materials/geometries for lower draw/memory overhead.
- Added a low-poly crowd on the apron outside the playable lane. The spectators hop and hold boards that show the round winner's nickname; they never enter the court.
- Replaced the round 1, round 2 and fight announcer clips with the supplied recordings. The ghee khatam audio is unchanged.
- Held movement keys now register through the round intro and other locked states, and fighter turning and walk-limit easing are smoother.
- Static checks passed; actual in-browser appearance and performance still require validation on the exhibition laptop.

## Build 0.4
- Added Pawan's supplied portrait to character select and preview cards.
- Updated Pawan's individual 3D profile with side-parted hair, rectangular glasses, a fine moustache, light-blue pinstriped shirt, dark tie, red lanyard, and dark trousers.
- Added profile-driven rectangular glasses, fine moustache, shirt pinstripes, tie geometry, and lanyard color options for individualized modelling.
- Increased the inward fighter orientation from 45° to approximately 70° so both fighters face their opponent more clearly while retaining a visible three-quarter profile.

## Build 0.3
- Corrected the fighting orientation: player faces right and CPU faces left in a 2.5D side-on stance.
- Switched the fight camera to orthographic side-view framing.
- Removed all photo-textured face planes; added volumetric 3D facial geometry (eyes, brows, nose, ears, mouth, hair, facial hair and glasses).
- Reassigned slot 16 to Pawan. Bihu is retained as additional roster entry 21.
- Added an initials placeholder for Pawan because no Pawan portrait has been provided yet.

## Build 0.2
- Added selectable 3D playground, science laboratory and classroom stages.
- Added roster portraits and initial procedural fighter models.

# Rigged Character Pipeline

## What changed

Scottish Showdown now attempts to use full skinned humanoid GLB models instead of the original procedural mesh fighters. The 21 roster records each resolve to a local GLB under `assets/3d/characters/`. Teacher portraits remain only in the roster picker; the GLB bodies are separate generic characters. Run `npm run assets:fetch` once after cloning to retrieve the complete licensed asset set from Vinish.dev.

The game imports Three.js' `GLTFLoader` and `SkeletonUtils` through the import map in `index.html`. Models are loaded only when a match is requested from the game's own origin, cached by URL, cloned per fighter, and scaled to a common in-game height using precise skinned-vertex bounds (rather than cached geometry AABBs). The measured final height is exposed through `characterPipeline` and checked by the browser smoke test. Local hosting avoids cross-origin CORS failures. A ground shadow remains at floor level while the fighter root moves vertically. Rigged fighters also cache both foot/ankle joints and calibrate their ankle-to-sole offset from the precise idle-pose bounds. Each animation frame checks those two joints and applies only an upward correction if the animated pose would cross the court plane; it does not recompute skinned vertex bounds every frame.

## Skeletal animation retargeting

The original shared path remains unchanged for roster IDs 2–21: those clothed characters use the common 17-bone skeleton and the public Mannequin Man combat source provides 36 clips on a 65-bone Mixamo-named rig. The pipeline maps those 17 destination bones to their source counterparts with Three.js `SkeletonUtils.retargetClip`.

### Chandra Mohan's KinemIQ rig

Chandra alone uses `assets/3d/characters/chandra-mohan-punch.glb`. This is the KinemIQ Studio export named `Punch_-_jab_right.glb`; it contains Chandra's textured skinned mesh, 65 humanoid joints, 36 additional KinemIQ cloth-support joints, and the 2.77-second `Punch_-_jab_right` animation. Using this combined export avoids loading a duplicate character mesh.

The KinemIQ jab is bound directly to Chandra's cloned scene, preserving its finger animation tracks. Shared locomotion, defence, kick, hit, knockdown, recovery, victory and defeat clips continue to be retargeted from the existing Mannequin Man source. The Chandra target-to-Mixamo map is built by matching its named humanoid joints; KinemIQ cloth-support bones are intentionally excluded from that shared retarget map.

Chandra's jab playback duration is currently tuned to 0.82 seconds for the game's attack state. The combat controller still owns damage and hit detection; the existing hit is applied by the combat action code, not synchronized to the jab clip's precise impact frame. The controller also owns horizontal movement, facing, collision and jump trajectory, so the character animation does not move the fighter root around the arena.

Install the KinemIQ export after pulling the code:

```bash
mkdir -p assets/3d/characters
cp ~/Downloads/Punch_-_jab_right.glb assets/3d/characters/chandra-mohan-punch.glb
```

The standalone no-animation Chandra rig export is not needed at runtime because the animated KinemIQ GLB already contains the model and its jab.

| Game state | Source clip |
|---|---|
| Combat idle | Fight Idle |
| Walk forward / backward | Walk / Walk Backward |
| Run | Run |
| Jump | Jump |
| Jump anticipation / crouch / landing | Crouch |
| Block | Block |
| Punch / kick | Punch / Kick |
| Grab | Throw |
| Super | Push |
| Hit reaction | Hit Reaction |
| Victory | Cheering |
| Defeat | Death |

The game controller continues to own horizontal movement, facing, collision, jump trajectory and combat hit detection. The animation clips pose the skeleton; they do not move the fighter root. This keeps side-switching and jump-over behaviour deterministic. The crouch state no longer translates the whole fighter body downward; it uses the pose and body-scale channels so the feet stay at court level. The vertical fighter root is clamped to zero whenever it would fall below the floor.

## Loading and fallback

- A model and the shared combat-animation GLB are fetched concurrently when a match starts.
- Successful GLBs are cached in memory for rematches and later selections.
- The loader applies a timeout. Missing CORS permission, network failure, an incompatible skeleton or a malformed asset causes that fighter to use the previous procedural model.
- A failed external asset must not block the user from starting a match.
- The debug hook `window.__SCOTTISH_SHOWDOWN__.characterPipeline` reports whether each active fighter is rigged, which model URL was loaded, its bone count and measured character height.

## Signature super-move prototypes

Two roster entries now have original, character-specific cinematic super sequences:

- **Chandra Mohan — Bolo Zubaan Kesari:** an original red-and-saffron tin prop, rising saffron plume, orbiting particles, expanding shock ring and slogan title.
- **S.K.T. — Dahi Chura:** an original serving bowl, curd surface and swirl, animated spoon, airborne chura flakes and a translucent dahi-chura sphere around the opponent.

Both sequences are authored from Three.js primitives and canvas-generated labels. They use the existing Shakti meter, super input, damage/range checks and the shared rigged super-attack pose. They are independent visual sequences, not teacher-specific sculpted meshes; the generic GLB character bodies remain unchanged.

The sequences have explicit lifetimes, pause/resume behavior, disposal on match exit and a read-only superSequence diagnostic. A Playwright regression test triggers both with a full meter and checks their sequence identifiers.

### Cinematic timing

Signature super-move choreography uses the monotonic browser animation timestamp rather than the capped gameplay frame delta. This keeps the displayed sequence duration close to real time even when the renderer drops below 30 FPS. While the pause overlay is active, the sequence timestamp is refreshed without advancing elapsed time, so resume does not skip the paused interval. The fighter's short skeletal super pose remains independent from the longer prop choreography.

## Licensing and limits

All listed models and the animation source are CC BY 4.0 assets from Vinish.dev. The in-game footer links to the source pages and `ASSETS.md` records the model assignments and licence.

These are generic stylized/low-poly game characters, not photorealistic reconstructions and not likenesses of the named teachers. The new pipeline supplies real skinned meshes and actual punch/kick/block/hit clips, but it is not yet a claim of visual parity with FightKaro. A later art pass can replace individual models with higher-detail original/licensed characters without changing the combat controller or retargeting contract.

The previous procedural fighters remain as a fallback. No FightKaro proprietary character models, textures, source files or animations are included.


## Chandra boxing guard and additional attacks

Chandra's generic low-hand combat idle is replaced with a custom KinemIQ bind-pose guard. His upper arms and forearms are posed so both fists sit close to cheek height, the elbows remain tucked, and the torso has a subtle breathing loop. This is scoped to Chandra; no other roster member is changed.

Two optional animation-only GLBs are loaded without their duplicate character meshes:
- `chandra-cross-animation.glb` — `Punch_-_cross_right_2`
- `chandra-uppercut-animation.glb` — `Punch_-_uppercut`

The source exports share Chandra's 101-joint hierarchy. The animation-only versions preserve the 65 humanoid bone tracks and Hips translation while removing duplicate mesh, skin, texture and cloth-support animation payload. These clips are not assigned separate keyboard keys. Chandra uses a contextual `J` punch route: `J` is jab, `J,J` is cross, `J,J,J` ends in uppercut, `↓J` is low jab, `↓J,J` ends in uppercut, and `→J` is the forward-punch special. `→` means toward the opponent. The combo input buffer accepts follow-ups during the configured window and permits them through the preceding action's cooldown. The current implementation is Chandra-only; other roster members retain their existing punch mapping until their own animations are integrated. No separate `C` or `V` attack keys are used. If the optional cross or uppercut file is missing, that branch is rejected with a message while the base jab remains usable.

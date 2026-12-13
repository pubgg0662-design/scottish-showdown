# Rigged Character Pipeline

## What changed

Scottish Showdown now attempts to use full skinned humanoid GLB models instead of the original procedural mesh fighters. The 21 roster records each resolve to a local GLB under `assets/3d/characters/`. Teacher portraits remain only in the roster picker; the GLB bodies are separate generic characters. Run `npm run assets:fetch` once after cloning to retrieve the complete licensed asset set from Vinish.dev.

The game imports Three.js' `GLTFLoader` and `SkeletonUtils` through the import map in `index.html`. Models are loaded only when a match is requested from the game's own origin, cached by URL, cloned per fighter, and scaled to a common in-game height using precise skinned-vertex bounds (rather than cached geometry AABBs). The measured final height is exposed through `characterPipeline` and checked by the browser smoke test. Local hosting avoids cross-origin CORS failures. A ground shadow remains at floor level while the fighter root moves vertically.

## Skeletal animation retargeting

The clothed characters share a 17-bone skeleton. The public Mannequin Man combat source provides 36 clips on a 65-bone Mixamo-named rig. The pipeline maps the 17 destination bones to their source counterparts and calls `SkeletonUtils.retargetClip` for the required clips.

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

The game controller continues to own horizontal movement, facing, collision, jump trajectory and combat hit detection. The animation clips pose the skeleton; they do not move the fighter root. This keeps side-switching and jump-over behaviour deterministic.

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

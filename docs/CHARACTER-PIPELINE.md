# Rigged fighter animation

## Runtime

The game loads an animation-only GLB alongside a character model. Named tracks bind directly to nodes in the cloned model. Each fighter has an independent mixer, materials and action state. The loader caches immutable assets for the picker and rematches.

- Chandra Mohan uses `assets/3d/characters/chandra-mohan-punch.glb`, with 65 humanoid joints and 36 cloth helpers, and `assets/3d/animations/chandra-combat.glb`.
- Sahil, Sanjay Biswas, Geet Avinash, Dahi chura king and Bihu each use a supplied 65-joint model with an individual animation library named `sahil-combat.glb`, `sanjay-combat.glb`, `geet-combat.glb`, `skt-combat.glb` or `bihu-combat.glb`.
- Chandra falls back to the original cardigan model and `assets/3d/animations/roster-combat.glb` if the custom rig fails. A failed shared rig or animation load falls back to the procedural fighter. The full stunt set requires the skinned rigs.
- `window.__SCOTTISH_SHOWDOWN__.characterPipeline` reports the active models and floor contacts. The `animation` getter reports the current logical actions.

## Rebuilding the libraries

The six fighter libraries and Chandra’s fallback library ship with the game. Rebuild them after changing a rig, a source animation or the conversion scripts. To regenerate the five Rigbake character files from the supplied downloads, first run `python3 scripts/prepare-roster.py "$HOME/Downloads"`. This preserves the bind mesh, skin weights and textures and removes the four unused pose morphs. From the repository root, with Node.js 22 or newer installed, run

```sh
npm ci
node scripts/bake-fights.mjs "$HOME/Downloads"
```

When a character model changes, also run `node scripts/render-portraits.mjs` with Playwright Chromium installed. It loads the local GLBs, fits a square camera to the head and shoulders, and writes 512 × 512 transparent WebP images for the picker, HUD and cut-ins. During gameplay only the two selected fighters need their full 3D models.

The directory argument defaults to `~/Downloads`. The script reads the following Mixamo FBXs and samples at 30 frames per second. It reads the seven local models as target rigs and the local Mannequin Man animation library. It writes only the seven combat GLBs.

| Source file | Frames included | Action |
| --- | --- | --- |
| Fighting Idle.fbx | 0–212 | Looping guard |
| Mma Kick.fbx | 2–41 | Standing kick |
| Flying Kick.fbx | 0–40 | Toward the rival + kick |
| Leg Sweep.fbx | 5–42 | Down + kick |
| Sweep Fall.fbx | 16–58 | Opponent falls after a sweep |
| Shoulder Throw, Aggressor.fbx | 36–99 | Successful close grab |
| Shoulder Throw, Victim.fbx | 36–99 | Opponent in the same throw |
| Falling Back Death.fbx | 1–62 | Standing knockout |

Mannequin Man supplies Walk, Walk Backward, Crouch, Block, Punch, Push, Hit Reaction and Cheering. The bake converts world rotations to bind-relative transforms, compensates for the arm and leg directions of each target, then solves the local rotation against the target's actual parent. The smaller skeleton omits clavicles and an intermediate spine joint. The walks blend the guard into the torso and counter-swing the arms. The controller uses the same 1.54-unit stride for movement and clip playback, with a one-second forward cycle and a 1.12-second backward cycle at normal player speed. Braking slows the animation with the movement.

## Punch chains

Chandra’s jab comes from the original model. `src/motion.js` trims its lead-in and settling time, aims it into the lane and preserves the finger tracks. A crouch blend supplies the low jab. The optional files `chandra-cross-animation.glb` and `chandra-uppercut-animation.glb` supply the follow-ups without duplicating the mesh or textures. The combo buffer can queue two inputs while a strike winds up.

The other five fighters use separate cross and uppercut poses from `scripts/combat-poses.mjs`. Chandra keeps his supplied punch clips. The same input timing and damage apply to all six fighters.

## Jumps and knockdowns

`scripts/combat-poses.mjs` builds the tuck, air kick, launched fall and get-up clips. The jump starts on a press and samples the pose from flight progress. All jumps use the same 0.72-second flight and 1.34-unit peak. Forward jumps stop in front of the opponent. An air kick keeps directional control and angles down near the peak.

An uppercut, a flying or airborne kick, or a hit against an airborne opponent starts a 1.45-second knockdown. Each rig blends into the last pose of its sweep fall, then uses the same 0.82-second get-up. Normal strikes can connect once the torso rises about 0.30 seconds into the get-up. A held guard can block them. Grabs and supers wait for the full recovery. A match-ending strike keeps the loser on the ground.

`src/round.js` owns the announcements, hit counter and 60-second clock. Gameplay waits for the opening cues to finish. A tied timeout enters sudden death.

## Contact and recovery

`src/motion.js` controls playback duration and blends from the current action weights. Skinning a limited set of extreme vertices near each bone keeps shoes and falling bodies above the court. The original model files remain unchanged.

`src/main.js` owns jump physics, facing, attack timing, damage and the arena boundaries. It checks range and guard at contact, then briefly freezes the pose on impact. For the flying kick, the contact window stays open until the leg starts to retract. One grab starts three paired throws. Each landing at source frame 87 takes 4 HP and builds 4 Shakti. The two transition clips turn the hips opposite the new facing direction to keep the final pose in place, then blend through a crouch into the next grip. An early knockout ends the sequence immediately. Sweep and throw victims recover through a crouch. Knockouts stay down through the round transition.

## Signature supers

All supers target the rival directly, regardless of distance. At activation the fighter turns into the lane before props are anchored. The baked poses use local +Z for the direction toward the rival. `scripts/roster-hands.mjs` corrects yaw, curls the fingers and poses the individual joints of Geet’s hand sign. Gud Meteor and Bolo Zubaan Kesari use `src/super-timing.js` to map the 9.72-second gameplay clock to the original poses. The brief impact freeze brings playback to about 9.8 seconds. The banner enters for 0.30 seconds, holds for 1.05 and exits over 0.25 seconds. Both attacks connect 7.30 seconds after activation. Future timing changes can move the cues without rebuilding the original clips.

**Chandra Mohan · Bolo Zubaan Kesari** uses a 3.1-second clip built by `scripts/kesari-pose.mjs`. Two-bone inverse kinematics guide his wrist from the pocket to his mouth. The baked action is also in the shared library for Chandra's alternate rig. Only his roster entry selects it. The Vimal recording starts one clip length before release, so the jingle ends on the spray at every distance.

`src/kesari.js` draws the sachet with a canvas texture and animates it from the wrist. The pour, chewing motion, discard and spray follow the same gameplay clock as the body, including pauses and hit stops. The spray starts at the head-local mouth anchor and tracks the rival until impact. Long shots release earlier. The spray hits once for 40 HP, or 2 HP through a block. The rival's attack queue is cleared at activation. A knockout resolves after the cinematic finishes.

**Dahi chura king · Gud Meteor** uses a 4.45-second source clip. `scripts/combat-poses.mjs` bakes the raised hand and downward strike into `gudMeteor` on Dahi chura king’s supplied 65-joint rig. The launch glow follows `RightHand`. All six rigs have a `churaToss` reaction that ends in the starting pose of `getUp`.

`src/gud-meteor.js` uses distance at activation only to decide whether a block holds. Within 1.65 court units the whirlwind always catches the rival. Farther away, an existing guard prevents the lift and limits damage to 2 HP. The whirlwind travels from the caster to the rival before lifting them three times. The first lift starts between 1.76 and 2.58 seconds depending on distance. The block stays over the target, hits for 40 HP once, then drives the rival to the floor. A knockout waits for the shot to finish.

`src/gud-art.js` draws the comic backdrop, jaggery texture, impact burst and lettering. Dahi chura king starts `assets/audio/skt-madara.mp3` at activation. The six-second excerpt retains the quiet opening and ends before the drop at 6.85 seconds. `src/meteor-sound.js` lowers the wind and reveal effects under the recording and keeps the falling whistle, thud and shatter at full volume. Without the recording the original effects play at their usual levels.

**Sanjay Biswas · Reanimation Jutsu** uses the `bapuCast` clip in `sanjay-combat.glb`. Edit the move title, damage and phase times in `src/bapu.js`. Only matches featuring Sanjay preload the summon. `src/bapu-sketch.js` poses the repaired skin, renders a silhouette offscreen, traces the exterior and extracts detail from the rendered folds and glasses. The chalk plane and the model share a mirrored parent. Two head-local points on the glasses supply the beam origins. The registered figure and texture stay cached between casts.

Only Sanjay’s matchups preload `assets/audio/sanjay-world-cup.mp3`. The 8.63-second clip starts about 40 ms into the cast to align the returning beat with the eye charge. The original effects play more quietly under the recording and at their full levels if the recording fails to load. Each cast owns its playback sources and stops them during cleanup.

The banner clears after 1.3 seconds. The sketch completes at 3 seconds, the storm leads into the reveal at 4.5 seconds and the eye charge starts at 5.3 seconds. Four 4 HP pulses begin at 5.8 seconds. The 24 HP launch at 7 seconds is followed by recovery through 8.8 seconds. A preexisting block takes 2 HP on the final pulse only. A KO remains prone until round reset. `src/bapu-fx.js` provides the lighting effects, particles and Web Audio cues. Exit cleanup restores the arena lights and Sanjay’s briefcase before releasing controls.

**Bihu · Arduino Ka Jhatka** uses the `bihuCast` clip baked by `scripts/combat-poses.mjs`. Select Bihu, charge Shakti to 100 and press **L**, **Space** or the **SUPER** touch button while standing. Both fighters must be up. A guard already held when the move starts prevents the launch and takes 2 HP on the last hit.

The full `jhatkaAssets.voice` recording starts on the first cinematic frame. The electronic cues play more quietly under the voice and return to full volume for recovery. If the recording is unavailable, the effects keep their normal levels throughout. Edit the constants at the top of `src/jhatka.js` to tune the move without rebaking.

| Setting | Effect |
| --- | --- |
| `SUPER_SPEED_SCALE` | 1.0 plays the authored timing. Try 0.9 for slower or 1.1 for faster playback. Use a positive value. |
| `jhatka.connect` and `snare` | The board lands at 0.82 seconds. The banner clears and wires launch at 1.3 seconds. |
| `upload` and `fire` | Typing starts at 3 seconds. The voltage reaches 50,000 V and the shock starts at 5.2 seconds. |
| `climax`, `fade` and `end` | The finisher lands at 7 seconds. Retraction starts at 7.2 and control returns at 8.8, plus the hit stop. |
| `ticks`, `tick` and `finisher` | Six evenly spaced 3 HP shocks and a 22 HP finisher total 40 HP. |
| `errors` | Arcade popups in display order. An empty array hides them. |

The built-in Uno, chip, sockets, circuit floor and IDE are drawn in `src/jhatka-art.js`. The static board can be replaced by setting `jhatkaAssets.board` to a local GLB URL such as `./assets/3d/summons/uno.glb`. Export the board upright, centered, with +Y up and +Z toward the camera. The loader fits it to the original board’s bounds. Match the header sockets, LED offsets and chip center in `jhatka-art.js` to a different layout. For custom sound, set `jhatkaAssets.usb`, `buzzer`, `zap` and `boom` to local audio URLs. Use a short single beep for the buzzer and a 1.8-second discharge for the zap. Empty paths use the procedural board and synthesized cues.

Only a match featuring Bihu warms the pooled kit. `src/jhatka-fx.js` updates the lead, spark and arc buffers in place. The controller saves each opponent mesh’s exact material reference and the arena lighting. It restores them on completion or cancellation, including a rematch during the wireframe flash. Reduced motion removes shake and rapid material switching.

**Geet Avinash · Domain Expansion — Malevolent Campus** uses the `campusCast` clip baked by `scripts/combat-poses.mjs`. Choose Geet, fill Shakti to 100, then press **L** or **Space** while grounded. Touch players can use **SUPER**. A guard already held at activation takes just 2 HP on the last strike and prevents the launch.

The opening shot moves to the opponent’s viewpoint while Geet holds the seal with his index fingertips together and the other fingers folded. The `campusAssets.voice` recording starts at 0.09 seconds. The opening line accompanies the hand sign and the second line starts as the campus rises. The bell and rumble drop in volume during the second phrase. The settings at the top of `src/campus.js` control the move.

| Setting | Default behavior |
| --- | --- |
| `SUPER_SPEED_SCALE` | 1.0 plays at authored speed. Use a positive value, such as 0.9 for slower or 1.1 for faster. |
| `campus.seal`, `flash`, `barrier`, `enclose` | Hands meet at 0.46 seconds, the flash starts at 1.1, the banner exits at 1.3 and the playground disappears at 2.18. |
| `rise`, `fire`, `cross` | The campus rises at 3 seconds, the barrage starts at 4.8 and the last two blades cross at 6.8. |
| `climax`, `stop`, `fade`, `end` | Impact lands at 7 seconds. A 96 ms hit stop adds to playback time. Recovery starts at 7.3 and the cinematic ends at 8.8. |
| `slashCount`, `shards`, `palette` | 216 visual slashes, 152 glass shards and the main scene colors. |
| `ticks`, `tick`, `finisher` | Ten 2 HP pulses and one 20 HP launch total 40 HP. Changing visual density leaves this total unchanged. |

Set `campusAssets.model` to an optional local GLB URL such as `./assets/3d/summons/school.glb`. Export a static school with +Y up and +Z toward the viewer. The loader centers it, places its base at the waterline and scales the height to 5.85 arena units. Assign short audio URLs to `campusAssets.chime`, `bass`, `bell`, `slash` and `shatter`. Use a single brief swish for `slash`, since the game repeats it with pitch changes. Empty or unavailable paths use built-in geometry and synthesized effects.

`src/campus-art.js` builds the Scottish gate, windows, clock and textures. `src/campus-world.js` animates the barrier, moon, pillars, embers and water. `src/campus-fx.js` handles the cuts, impact frames and flying glass. Geet and Bihu share `src/super-kit.js` to preload optional assets and warm GPU buffers before the match. Geet’s cancellation hook restores the original stage visibility and draw order, lighting, fog and bag. Reduced motion removes the white flash, rapid camera moves and camera shake.

**Legendary Super Sahil** uses the `sahilCast` clip in `sahil-combat.glb`. Choose Sahil, fill Shakti to 100, stand on the court and press **L**, **Space** or **SUPER**. The animation lasts 8.8 seconds plus hit stop. The name clears at 1.3 seconds and the roar peaks at 3.5. Six bricks hit between 5.4 and 6.8 seconds for 3 HP each. The slab lands at 7 seconds for 22 HP. A held block takes 2 HP total.

- Edit the phase times, `SUPER_SPEED_SCALE`, `bulk`, `ticks`, `tick` and `finisher` in `src/sahil.js`. The speed multiplier applies to the animation, camera, damage cues and recording. The default width and depth reach 1.28 times normal. Height grows more slowly to broaden the stance.
- Place the recording in `assets/audio/sahil-scream.mp3` or point `BROLY_SCREAM_AUDIO_PATH` to another local MP3 or WAV. Set `AUDIO_START_OFFSET_SEC` to the recording's peak time minus the roar time. For the supplied clip this is 4.5 − 3.5 = 1.0 second. Reload after changing the file. If decoding fails, the synthesized effects still play.
- The arena exposes its walls, windows, framing, sign and flags through `stageGroup.userData.facade`. In `src/sahil-collapse.js`, matching cuts in two copies keep the flying section aligned with the hole. The originals are hidden only until repair or cancellation. `BUILDING_COLLAPSE_ORIGIN` sets world Y to 3.33 and Z to −9.46, with a half-width of 1.76 and a lower edge at 2.15. X is the rival's lane. For a custom slab set `BROKEN_SCHOOL_GLB` to a local static GLB, centered on its pivot, approximately 3.52 units wide with +Y up and +Z forward.
- `src/sahil-fx.js` builds the ground waves, aura, lightning and rising particles at match load. Its jaw and glow shaders are calibrated to the 65-joint Sahil model. Recheck the bind-space mouth and eye offsets when replacing that model. The shader uniforms return to zero after each cast.

Every super consumes a full Shakti meter and locks CPU and player input until the animation ends. The game drops new input, including pause and help, and disposes of the prop group on completion or exit. The `superSequence` diagnostic reports the current sequence and time. All six signature supers also expose their phase for regression tests.

## Sources

See [ASSETS.md](../ASSETS.md) for source attribution, bundled font licenses and distribution considerations.

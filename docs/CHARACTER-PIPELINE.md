# Rigged fighter animation

## Runtime

The game loads an animation-only GLB alongside a character model. Named tracks bind directly to nodes in the cloned model. Each fighter has an independent mixer, materials and action state. The loader caches immutable assets for the picker and rematches.

- Chandra Mohan uses `assets/3d/characters/chandra-mohan-punch.glb`, with 65 humanoid joints and 36 cloth helpers, and `assets/3d/animations/chandra-combat.glb`.
- The other 20 fighters use the 17-joint Vinish.dev skeleton and `assets/3d/animations/roster-combat.glb`.
- Chandra falls back to the original cardigan model if the custom rig fails. A failed shared rig or animation load falls back to the procedural fighter. The full stunt set requires the skinned rigs.
- `window.__SCOTTISH_SHOWDOWN__.characterPipeline` reports the active models and floor contacts. The `animation` getter reports the current logical actions.

## Rebuilding the libraries

The two generated GLBs ship with the game. Only rebuild them after changing the source animations or the conversion script. From the repository root, with Node.js 22 or newer installed, run

```sh
npm ci
node scripts/bake-fights.mjs "$HOME/Downloads"
```

The directory argument defaults to `~/Downloads`. The script reads the following Mixamo FBXs and samples at 30 frames per second. It also reads the local Chandra and Sahil models as target rigs and the local Mannequin Man animation library. It writes only the two combat GLBs.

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

Mannequin Man supplies Walk, Walk Backward, Jump, Crouch, Block, Punch, Push, Hit Reaction and Cheering. The bake converts world rotations to bind-relative transforms, compensates for the arm and leg directions of each target, then solves the local rotation against the target's actual parent. The smaller skeleton omits clavicles and an intermediate spine joint. The walks blend the guard into the torso and counter-swing the arms. The controller uses the same 1.54-unit stride for movement and clip playback, with a one-second forward cycle and a 1.12-second backward cycle at normal player speed. Braking slows the animation with the movement.

## Chandra's punches

The jab comes from the original model. `src/motion.js` trims its lead-in and settling time, aims it into the lane and preserves the finger tracks. A crouch blend supplies the low jab. The optional files `chandra-cross-animation.glb` and `chandra-uppercut-animation.glb` supply the follow-ups without duplicating the mesh or textures. The combo buffer can queue two inputs while a strike winds up.

## Contact and recovery

`src/motion.js` controls playback duration and blends from the current action weights. Skinning a limited set of extreme vertices near each bone keeps shoes and falling bodies above the court. The original model files remain unchanged.

`src/main.js` owns jump physics, facing, attack timing, damage and the arena boundaries. It checks range and guard at contact, then briefly freezes the pose on impact. For the flying kick, the contact window stays open until the leg starts to retract. One grab starts three paired throws. Each landing at source frame 87 takes 4 HP and builds 6 Shakti. The two transition clips turn the hips opposite the new facing direction to keep the final pose in place, then blend through a crouch into the next grip. An early knockout ends the sequence immediately. Sweep and throw victims recover through a crouch. Knockouts stay down through the round transition.

## Signature supers

**Chandra Mohan · Bolo Zubaan Kesari** uses a 3.1-second clip built by `scripts/kesari-pose.mjs`. Two-bone inverse kinematics guide his wrist from the pocket to his mouth. The baked action is also in the shared library for Chandra's alternate rig. Only his roster entry selects it.

`src/kesari.js` draws the sachet with a canvas texture and animates it from the wrist. The pour, chewing motion, discard and spray follow the same gameplay clock as the body, including pauses and hit stops. The spray starts at the head-local mouth anchor and aims at the rival's position at release. It checks contact once on arrival for 40 HP, or 2 HP through a block. The attacker still takes damage during the wind-up. A knockout interrupts the move.

**S.K.T. · Dahi Chura** retains its serving bowl, curd swirl, spoon, airborne flakes and translucent sphere. It uses the shared super attack and a separate animation timestamp for the longer prop sequence.

Both consume a full Shakti meter. The game disposes of the prop group on completion or exit. The `superSequence` diagnostic reports the current sequence and time. Chandra's sequence also exposes its phase for regression tests.

## Sources

See [ASSETS.md](../ASSETS.md) for source attribution, bundled font licenses and distribution considerations.

# Asset and Licensing Notes

## Chandra Mohan KinemIQ character and jab

Chandra's custom character path is isolated from the other 20 roster entries. The runtime expects the combined KinemIQ Studio GLB at `assets/3d/characters/chandra-mohan-punch.glb`. It contains the user-provided Chandra character mesh and textures, a 65-joint humanoid skeleton plus 36 KinemIQ cloth-support joints, and the `Punch_-_jab_right` animation clip. The clip includes rotation tracks for the right-hand finger joints.

The runtime clones the combined scene per fighter, uses the embedded KinemIQ jab directly on that clone, and retargets the existing shared Mannequin Man locomotion/defence clips onto its matching humanoid joints. Cloth-support bones are not part of the shared Mixamo retarget map. Roster IDs 2–21 remain on the existing 17-bone path.

The file is a KinemIQ Studio export containing an identifiable likeness based on a user-supplied photograph. Confirm the subject's permission for public distribution and review KinemIQ's current export/source-animation terms before publishing the binary. Do not assume that the exported GLB is CC BY or CC0 solely because other clips in a library carry those licences; retain any attribution required by the exact source clip used.

To install the local export:

```bash
mkdir -p assets/3d/characters
cp ~/Downloads/Punch_-_jab_right.glb assets/3d/characters/chandra-mohan-punch.glb
```

## Character system

The 21 teacher portraits under `assets/teachers/` remain roster/selection references. They are not pasted onto 3D head planes and are not used as face textures.

The fight scene uses public rigged human GLB models created by **Vinish.dev**. They are generic fictional characters, not scans or likenesses of the school's teachers. The GLBs are stored under `assets/3d/characters/` and loaded locally at runtime. This avoids the vendor host's browser CORS restriction and removes the dependency on a third-party model server during play.

The selected character files use a common 17-bone humanoid skeleton with the names `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `UpperArm_L/R`, `LowerArm_L/R`, `Hand_L/R`, `UpperLeg_L/R`, `LowerLeg_L/R` and `Foot_L/R`. The imported scene is cloned with Three.js `SkeletonUtils.clone` so each fighter has an independent skeleton.

### Per-roster character source

All model URLs below are hosted by Vinish.dev and are released under Creative Commons Attribution 4.0 (CC BY 4.0).

| Roster ID | Teacher | Model |
|---:|---|---|
| 1 | Chandra Mohan | Older Man in Cardigan |
| 2 | Sahil | Man in Hoodie |
| 3 | Namodip | Man in Flannel Shirt |
| 4 | Sanjay Biswas | Businessman with Briefcase |
| 5 | Suprita | Woman with Clipboard |
| 6 | Shree Niwas | Senior Executive |
| 7 | Kausik | Man in Polo Shirt |
| 8 | Jaydeep | Retired Man in Sweater Vest |
| 9 | Sanjay | Man in Three-Piece Suit |
| 10 | Avinash | Business Man |
| 11 | Geet Avinash | Man in Blazer and Chinos |
| 12 | Pradip | Casual Man |
| 13 | I.W. | Man Walking with Phone |
| 14 | S.K.T. | Man Carrying Laptop |
| 15 | Salace | Older Man in Overcoat |
| 16 | Pawan | Male Presenter |
| 17 | Coach 3 | Man in Shorts and Cap |
| 18 | Kunal | Man with Backpack |
| 19 | Naresh | Grandpa in Tracksuit |
| 20 | Huk | Retired Gardener |
| 21 | Bihu | Security Guard |

Source categories:
- [People](https://vinish.dev/free-3d-models/people)
- [Casual People](https://vinish.dev/free-3d-models/casual-people)
- [Business People](https://vinish.dev/free-3d-models/business-people)
- [Older People](https://vinish.dev/free-3d-models/older-people)
- [Workers and Jobs](https://vinish.dev/free-3d-models/workers-and-jobs)

## Combat animation source

The game loads a local copy of Vinish.dev's [36-clip rigged character animation library](https://vinish.dev/free-3d-models/character-animations), specifically `assets/3d/animations/mannequin-man.glb`. The animation source uses a 65-bone Mixamo-named skeleton and includes Fight Idle, Punch, Kick, Block, Hit Reaction, Death, Jump, Crouch, Walk, Walk Backward, Run, Throw, Push and Cheering clips.

The 65-bone clips are retargeted using Three.js `SkeletonUtils.retargetClip` onto the common 17-bone skinned characters. The game controller remains responsible for world-space movement, facing, collision, jumping and hit detection; skeletal clips only pose the character. This intentionally avoids animation root motion fighting with the game controller.

## Attribution

Character models and the Mannequin Man animation source are made by **Vinish.dev** and released under **CC BY 4.0**. This project adapts the assets by cloning, scaling, retargeting animations and using them as school-game fighters. The in-game footer links to the model and animation source pages.

- Models: Vinish.dev, [Free 3D Models](https://vinish.dev/free-3d-models/), CC BY 4.0.
- Animation source: Vinish.dev, [Free Character Animations](https://vinish.dev/free-3d-models/character-animations), CC BY 4.0.
- Licence text: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

## Runtime and fallback

- Run `npm run assets:fetch` once after cloning to download the 21 roster GLBs and shared combat-animation GLB into the local asset folders. The script checks each downloaded file for the glTF binary signature before accepting it.
- Once those files are present, the licensed character and combat-animation path is served from the same origin as the game. No external asset host or internet connection is needed during matches.
- GLBs are cached in memory after their first successful local load.
- A failed/timed-out model or animation load falls back to the existing procedural character so the match can still start.
- No proprietary FightKaro source, models, textures or animation clips are used.
- The School Playground environment is original procedural Three.js geometry.

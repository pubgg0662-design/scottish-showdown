# Asset and Licensing Notes

## Chandra Mohan KinemIQ character and jab

Chandra's custom character path is isolated from the other 20 roster entries. The runtime expects the combined KinemIQ Studio GLB at `assets/3d/characters/chandra-mohan-punch.glb`. It contains the user-provided Chandra character mesh and textures, a 65-joint humanoid skeleton plus 36 KinemIQ cloth-support joints, and the `Punch_-_jab_right` animation clip. The clip includes rotation tracks for the right-hand finger joints.

The runtime clones the combined scene per fighter, trims and aims the embedded jab and loads two animation-only exports for Chandra's cross and uppercut. The other actions come from the baked Chandra library. The renderer assigns trouser cloth weights to the adjacent thighs on a cloned geometry so the source GLB stays intact.

The file is a KinemIQ Studio export containing an identifiable likeness based on a user-supplied photograph. Confirm the subject's permission for public distribution and review KinemIQ's current export/source-animation terms before publishing the binary. Do not assume that the exported GLB is CC BY or CC0 solely because other clips in a library carry those licences; retain any attribution required by the exact source clip used.

To install the local export:

```bash
mkdir -p assets/3d/characters
cp ~/Downloads/Punch_-_jab_right.glb assets/3d/characters/chandra-mohan-punch.glb
```

## Character system

The 21 teacher portraits under `assets/teachers/` remain roster/selection references. They are not pasted onto 3D head planes and are not used as face textures.

Roster entries 2–21 and Chandra's alternate model use public rigged human GLB models created by **Vinish.dev**. They are generic fictional characters, not scans or likenesses of the school's teachers. The GLBs are stored under `assets/3d/characters/` and loaded locally at runtime. This avoids the vendor host's browser CORS restriction and removes the dependency on a third-party model server during play.

The selected character files use a common 17-bone humanoid skeleton with the names `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `UpperArm_L/R`, `LowerArm_L/R`, `Hand_L/R`, `UpperLeg_L/R`, `LowerLeg_L/R` and `Foot_L/R`. The imported scene is cloned with Three.js `SkeletonUtils.clone` so each fighter has an independent skeleton.

### Per-roster character source

All model URLs below are hosted by Vinish.dev and are released under Creative Commons Attribution 4.0 (CC BY 4.0).

| Roster ID | Teacher | Model |
|---:|---|---|
| 1 | Chandra Mohan (fallback) | Older Man in Cardigan |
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

The build script combines the user's eight Mixamo FBX downloads with selected locomotion, defence, reaction and celebration clips from Vinish.dev's [animation library](https://vinish.dev/free-3d-models/character-animations). The source mannequin is `assets/3d/animations/mannequin-man.glb`. The runtime loads `roster-combat.glb` or `chandra-combat.glb` from the same folder. See [the pipeline guide](docs/CHARACTER-PIPELINE.md) for per-clip provenance and reproduction steps.

The downloaded FBXs and KinemIQ exports have separate terms from the Vinish.dev assets. Check those terms before distributing the game or animation-only files. The original FBXs stay in the user's Downloads folder.

## Fonts

The bundled Latin WOFF2 fonts are Anton and Barlow Condensed Bold from Fontsource. Both include their SIL Open Font License text in `assets/fonts/`.

## Attribution

The generic roster models and the Mannequin Man animation source are made by **Vinish.dev** and released under **CC BY 4.0**. This project adapts the assets by cloning and scaling the models, retargeting animations and using them as school-game fighters. The in-game footer links to the model and animation source pages.

- Models: Vinish.dev, [Free 3D Models](https://vinish.dev/free-3d-models/), CC BY 4.0.
- Animation source: Vinish.dev, [Free Character Animations](https://vinish.dev/free-3d-models/character-animations), CC BY 4.0.
- Licence text: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

## Runtime and fallback

- If generic character or mannequin files are missing, run `npm run assets:fetch` to download the 21 roster GLBs and shared combat-animation GLB into the local asset folders. The script checks each downloaded file for the glTF binary signature before accepting it.
- Once those files are present, the licensed character and combat-animation path is served from the same origin as the game. No external asset host or internet connection is needed during matches.
- GLBs are cached in memory after their first successful local load.
- A failed/timed-out model or animation load falls back to the existing procedural character so the match can still start.
- No proprietary FightKaro source, models, textures or animation clips are used.
- The School Playground environment is original procedural Three.js geometry.

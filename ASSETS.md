# Asset and Licensing Notes

## Round announcer

The five local clips in `assets/audio/announcer/` use an original performance generated with OpenAI Sound for Scottish Showdown. Each call was cut separately, pitched down, levelled and mixed with a short echo. Round 1, Round 2, Final Round and Fight play at the start of their banners. Ghee Khatam plays only on a knockout.

## Supplied roster models and recordings

The five supplied exports `sahil-rigged.glb`, `sanjay biswas-rigged.glb`, `Geet avinash-rigged.glb`, `skt-rigged.glb` and `bihu-rigged.glb` provide the playable models for IDs 2, 4, 11, 14 and 21. The game copies in `assets/3d/characters/` keep the original 65-joint skeletons, meshes, skin weights and textures. See [the animation pipeline](docs/CHARACTER-PIPELINE.md) for the preparation and retargeting steps.

- `assets/audio/sanjay-world-cup.mp3` uses only the first ten seconds of the supplied `India – Unreal World Cup Anthem _ RYKGELD.mp3`. A 100 ms crossfade joins the opening 1.8 seconds to the section from 3.07143 to 10 seconds. The edit keeps the original tempo, raises the middle passage slightly and fades the last 89 ms.
- `assets/audio/geet-domain-shrine.mp3` combines 0–2.58 seconds and 9.04–12 seconds of the supplied `Domain Expansion! _ DUB _ JUJUTSU KAISEN.mp3` with a 180 ms crossfade, short edge fades and a slight lift on the second phrase. Both lines play at their recorded speed.
- `assets/audio/kesari-vimal-full.mp3` is an unchanged copy of the full six-second `Vimal Elaichi 6 Secs Ad - Bolo Zubaan Kesari.mp3` recording.
- `assets/audio/skt-madara.mp3` uses 0–6 seconds of the supplied `「NARUTO」MADARA UCHIHA - _Tengai Shinsei_.mp3` at its original speed. A 40 ms fade at the end smooths the cut.
- `assets/audio/bihu-arduino.mp3` is an unchanged copy of the supplied `Zenitsu-2026-12-24-12-26-(sighing)-(soft-tone)-Thunder-Breathing...-First.mp3`. The full 7.63-second recording plays during Arduino Ka Jhatka.

Check permission to distribute the supplied models, likenesses and recordings before public release.

## Sahil’s scream

`assets/audio/sahil-scream.mp3` is an unchanged copy of the supplied file `Dragon Ball Super Broly Power Up Scream Sound Effect.mp3`. No redistribution licence came with the file. Check permission or substitute a licensed recording before distributing the game. The impacts use synthesized sound. The school pieces use the playground's own meshes.

## Sanjay’s summon

`assets/3d/summons/Mbapu-rigged.glb` is a game copy of the supplied Rigbake export. The 65-joint rig and textures are retained. The game copy separates the joined heels, reweights the knees, legs and draped cloth, and omits four unused pose morphs. Rebuild it with `python3 scripts/prepare-bapu.py ~/Downloads/Mbapu-rigged.glb`. The input file is unchanged.

## Chandra Mohan KinemIQ character and jab

The runtime expects the combined KinemIQ Studio GLB at `assets/3d/characters/chandra-mohan-punch.glb`. It contains the user-provided Chandra character mesh and textures, a 65-joint humanoid skeleton plus 36 KinemIQ cloth-support joints, and the `Punch_-_jab_right` animation clip. The clip includes rotation tracks for the right-hand finger joints.

The runtime clones the combined scene per fighter, trims and aims the embedded jab and loads two animation-only exports for Chandra's cross and uppercut. The other actions come from the baked Chandra library. The renderer assigns trouser cloth weights to the adjacent thighs on a cloned geometry so the source GLB stays intact.

The file is a KinemIQ Studio export containing an identifiable likeness based on a user-supplied photograph. Confirm the subject's permission for public distribution and review KinemIQ's current export/source-animation terms before publishing the binary. Do not assume that the exported GLB is CC BY or CC0 solely because other clips in a library carry those licences; retain any attribution required by the exact source clip used.

To install the local export:

```bash
mkdir -p assets/3d/characters
cp ~/Downloads/Punch_-_jab_right.glb assets/3d/characters/chandra-mohan-punch.glb
```

## Character system

The picker, HUD and super banners use six transparent WebP renders under `assets/3d/portraits/`. Run `node scripts/render-portraits.mjs` to render them from the local character GLBs. The original photographs stay outside the game’s loading path.

Chandra’s fallback uses a 17-joint model by **Vinish.dev**. All fighters load from local GLB files and use Three.js `SkeletonUtils.clone` to keep each skeleton independent.

### Original generic model inventory

The table records the credits for the generic files kept on disk. The only active model from this set is Chandra’s fallback (ID 1).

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
| 13 | Retired | Man Walking with Phone |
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

The build script combines the user's eight Mixamo FBX downloads with selected locomotion, defence, reaction and celebration clips from Vinish.dev's [animation library](https://vinish.dev/free-3d-models/character-animations). The source mannequin is `assets/3d/animations/mannequin-man.glb`. The runtime loads the corresponding fighter’s combat library from the same folder. See [the pipeline guide](docs/CHARACTER-PIPELINE.md) for per-clip provenance and reproduction steps.

The downloaded FBXs and KinemIQ exports have separate terms from the Vinish.dev assets. Check those terms before distributing the game or animation-only files. The original FBXs stay in the user's Downloads folder.

## Fonts

The bundled Latin WOFF2 fonts are Anton, Barlow Condensed Bold and [Bebas Neue](https://fontsource.org/fonts/bebas-neue) from Fontsource. Bebas Neue is used for round announcements. Each font includes its SIL Open Font License text in `assets/fonts/`.

## Attribution

The generic roster models and the Mannequin Man animation source are made by **Vinish.dev** and released under **CC BY 4.0**. This project adapts the assets by cloning and scaling the models, retargeting animations and using them as school-game fighters. The in-game footer links to the model and animation source pages.

- Models: Vinish.dev, [Free 3D Models](https://vinish.dev/free-3d-models/), CC BY 4.0.
- Animation source: Vinish.dev, [Free Character Animations](https://vinish.dev/free-3d-models/character-animations), CC BY 4.0.
- Licence text: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

## Runtime and fallback

- If generic character or mannequin files are missing, run `npm run assets:fetch` to download the generic models and source animation library into the local asset folders. The script checks each downloaded file for the glTF binary signature before accepting it.
- Once those files are present, the licensed character and combat-animation path is served from the same origin as the game. No external asset host or internet connection is needed during matches.
- GLBs are cached in memory after their first successful local load.
- A failed/timed-out model or animation load falls back to the existing procedural character so the match can still start.
- No proprietary FightKaro source, models, textures or animation clips are used.
- The School Playground environment is original procedural Three.js geometry.

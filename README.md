# Scottish Showdown · Build 0.5.0

A browser-playable 2.5D fighting game for the Scottish Public School, Katihar computer exhibition. The only arena is a fully modelled 3D school playground.

## Run it

The game is served locally, but it downloads Three.js from jsDelivr (with an unpkg fallback), so the first run needs an internet connection.

### Linux / macOS

```bash
cd scottish-showdown
python3 -m http.server 8080
```

Open `http://localhost:8080` in Chrome, Firefox, or Edge. Use landscape orientation on a phone.

### Windows

```powershell
cd scottish-showdown
py -m http.server 8080
```

Then open `http://localhost:8080`.

## What's in Build 0.5

- Twenty-one roster entries: Pawan is now slot 16; Bihu (Robotics) is an additional slot 21.
- Teacher portraits remain available in character select; Pawan's new portrait is included.
- Pawan has an individualized procedural profile with rectangular glasses, fine moustache, side-parted hair, pinstriped shirt, tie, and lanyard.
- 3D fighters use volumetric head meshes with modelled eyes, eyelids, eyebrows, nose, ears, mouth, hair, optional moustache/beard and glasses; teacher photos are used only in the selection UI, never pasted onto the 3D face.
- Fighters dynamically orient toward their opponent with a slight camera-side bias for a readable three-quarter combat profile; the camera never drives fighter facing. A perspective three-quarter camera reveals playground depth while preserving 2.5D movement.
- One environment only: the School Playground. The Science Lab and Classroom are removed from the stage registry, selection flow and runtime environment loader.
- The playground is a deeper Three.js environment with a school façade, recessed windows, central entrance and veranda, boundary wall and fencing, trees, planters, benches, basketball hoops, tiled apron and court markings. It uses actual 3D geometry rather than a flat school photograph.
- The character-selection screen identifies the School Playground as the only arena; there is no stage cycling control.
- Single-player versus CPU with Easy / Normal / Hard difficulty.
- 2.5D side-view combat, movement, jump, crouch, back-block, punch, kick, grab, and meter-charged super.
- Best-of-three rounds, health bars, super meters, hit effects, pause, rematch, keyboard and touch controls.
- Teacher dialogue has intentionally not been written; it will be added after the user supplies approved lines.

## Controls

| Action | Keyboard |
|---|---|
| Character select (player) | `←` / `→` |
| Character select (CPU) | `↑` / `↓` |
| CPU difficulty | `1` Easy, `2` Normal, `3` Hard |
| Start match | `Enter` |
| Move | `A` / `D` or `←` / `→` |
| Jump | `W` or `↑` |
| Crouch | `S` or `↓` |
| Block | Hold away from the opponent |
| Punch | `J` |
| Kick | `K` |
| Grab | `I` |
| Super | `L` or `Space` when the meter is full |
| Pause | `Esc` |


### Roster order

01 Chandra Mohan · 02 Sahil · 03 Namodip · 04 Sanjay Biswas · 05 Suprita · 06 Shree Niwas · 07 Kausik · 08 Jaydeep · 09 Sanjay · 10 Avinash · 11 Geet Avinash · 12 Pradip · 13 I.W. · 14 S.K.T. · 15 Salace · **16 Pawan** · 17 Coach 3 · 18 Kunal · 19 Naresh · 20 Huk · 21 Bihu (Robotics).

Pawan's supplied portrait is included in the character-selection and preview UI. His 3D profile uses individually assigned geometry traits (side-parted dark hair, rectangular glasses, fine moustache, light-blue pinstriped shirt, dark tie, red lanyard, and dark trousers); his portrait is not mapped onto the 3D face. Bihu is retained as an extra entry at 21, rather than replacing Pawan.

## School playground reference

The single playground environment is an original 3D scene informed by the school's public Game Court gallery: https://scottishpublicschoolkatihar.com/Images/Gallery/GameCourt/g1.JPG

The game does not hotlink this photograph as a fight background. It is used as a broad visual reference for a separately modelled 3D school-court environment. The result is a stylised recreation, not a precise architectural scan.

## Teacher photographs and likenesses

The teacher portrait files in `assets/teachers/` were supplied by the user and are used only in the character-selection cards. Facial geometry and grooming are stylised 3D interpretations; they are not face scans and should not be represented as photorealistic likenesses. Pawan is listed in slot 16 and his portrait is included in the selection UI. The portrait is not used as a 3D face texture; his model uses separate procedural facial geometry and per-character styling. Bihu is listed as an additional character in slot 21. Obtain each teacher's permission before using their identifiable likeness in a public exhibition or sharing the game publicly. Obtain school/image-holder approval before public distribution of school references.

## Reference game

The game borrows high-level genre conventions from FightKaro / Sansad Showdown (select fighter, set CPU difficulty, then play a best-of-three match in the single playground arena). Its code, 3D environments, stage thumbnails, character models, text, and dialogue are independently created; it does not reuse FightKaro source code or proprietary assets.

Reference guide: https://www.fightkaro.com/how-to-play

## Known limitations

- This is an independent exhibition prototype, not a feature-for-feature FightKaro clone.
- The heads are procedural stylised 3D geometry, not photogrammetry or scanned heads. Facial similarity is limited by the available reference photos and manually authored per-character traits. Pawan now has a supplied portrait and a manually individualized stylised model profile; his facial resemblance remains an approximation rather than a scan. The game should be evaluated in the actual browser and on the exhibition laptop.
- Online multiplayer, accounts, story campaign, ranked matchmaking, persistent progression, and cinematic character-specific supers are not included.
- The school playground is a stylised Three.js reconstruction and should not be presented as an exact copy of the school grounds.
- Teacher dialogue remains unimplemented until approved lines are supplied.
- Static source and local asset checks have been run, but a complete in-browser gameplay/render test has not been confirmed in the build environment. Test on the actual exhibition laptop and display. Verify teacher and school permissions before public use.

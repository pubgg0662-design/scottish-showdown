# Scottish Showdown · Build 0.5.0

A browser-playable 2.5D fighting game for the Scottish Public School, Katihar computer exhibition. The only arena is a fully modelled 3D school playground.

## Run it

Run `npm ci` once to install Three.js for offline use. The fonts, portraits, fighters and animation libraries are included in this checkout. A static deployment without `node_modules` falls back to the Three.js CDN.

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
- The picker shows the full roster and 3D previews on landscape screens. Use the player and CPU tabs to choose either fighter.
- Pawan has an individualized procedural fallback profile with rectangular glasses, fine moustache, side-parted hair, pinstriped shirt, tie, and lanyard.
- Chandra Mohan uses the supplied 101-joint KinemIQ character. The other 20 teachers have generic rigged models. See [the animation pipeline](docs/CHARACTER-PIPELINE.md) for the source files, baking command and fallback behavior.
- Fighters dynamically orient toward their opponent with a slight camera-side bias for a readable three-quarter combat profile; the camera never drives fighter facing. A perspective three-quarter camera reveals playground depth while preserving 2.5D movement.
- One environment only: the School Playground. The Science Lab and Classroom are removed from the stage registry, selection flow and runtime environment loader.
- The playground is a deeper Three.js environment with a school façade, recessed windows, central entrance and veranda, boundary wall and fencing, trees, planters, benches, basketball hoops, tiled apron and court markings. It uses actual 3D geometry rather than a flat school photograph.
- The character-selection screen identifies the School Playground as the only arena; there is no stage cycling control.
- Single-player versus CPU with Easy / Normal / Hard difficulty.
- 2.5D side-view combat, movement, jump, crouch, blocking, punch, kick, grab, and meter-charged super.
- Best of three with a 60-second clock. Higher health wins on time. If health is tied, the next damaging hit decides the round.
- Teacher dialogue has intentionally not been written; it will be added after the user supplies approved lines.

## Controls

| Action | Keyboard |
|---|---|
| Character select (player) | `←` / `→` |
| Character select (CPU) | `↑` / `↓` |
| CPU difficulty | `1` Easy, `2` Normal, `3` Hard |
| Start match | `Enter` |
| Move | `A` / `D` or `←` / `→` |
| Jump | Tap `W` or `↑`. Hold toward a nearby rival to cross over. |
| Crouch | `S` or `↓` |
| Block | Hold `Shift` |
| Punch | `J` |
| Punch chain | `J`, `J`, `J` for jab, cross and uppercut |
| Low jab | `↓` + `J`, then `J` for uppercut |
| Lunging cross | Toward the rival + `J` |
| MMA kick | `K` |
| Air kick | Tap `K` during a jump |
| Flying kick | Toward the rival + `K` |
| Leg sweep | `↓` + `K` |
| Triple shoulder throw | Tap `I` once up close, even against a block. Each landing takes 4 HP (12 total). |
| Super | `L` or `Space` when the meter is full |
| Chandra’s Bolo Zubaan Kesari | Use Super on the ground. The spray deals 40 HP on contact or 2 HP through a block. |
| Pause | `Esc` |


### Damage and recovery

| Attack | HP | Reaction on a clean hit |
|---|---:|---|
| Jab or cross | 5 each | Recoil |
| Low jab | 4 | Recoil |
| Lunging cross or regular kick | 8 | Recoil |
| Uppercut | 10 | Launch, fall and get up |
| Flying kick | 10 | Launch, fall and get up |
| Air kick | 8 | Knockdown and recovery |
| Sweep | 8 | Low fall and recovery |

A complete jab, cross and uppercut takes 20 HP. Hitting an airborne rival also causes a fall. Fighters cannot attack or take another hit while down or rising. The three-part grab resolves its own landings.

Movement, attacks, pause, help, touch controls and the CPU are locked during every super. The round clock stops as well. A guard held before the super starts still applies. New button presses during the animation are discarded.

### Roster order

01 Chandra Mohan · 02 Sahil · 03 Namodip · 04 Sanjay Biswas · 05 Suprita · 06 Shree Niwas · 07 Kausik · 08 Jaydeep · 09 Sanjay · 10 Avinash · 11 Geet Avinash · 12 Pradip · 13 I.W. · 14 S.K.T. · 15 Salace · **16 Pawan** · 17 Coach 3 · 18 Kunal · 19 Naresh · 20 Huk · 21 Bihu (Robotics).

## School playground reference

The single playground environment is an original 3D scene informed by the school's public Game Court gallery: https://scottishpublicschoolkatihar.com/Images/Gallery/GameCourt/g1.JPG

The game does not hotlink this photograph as a fight background. It is used as a broad visual reference for a separately modelled 3D school-court environment. The result is a stylised recreation, not a precise architectural scan.

## Teacher photographs and likenesses

The user-supplied portraits appear in the picker and health display. Chandra's 3D model is based on his likeness. The remaining characters use separate stylized models. Confirm permission for identifiable likenesses and review the asset terms in [ASSETS.md](ASSETS.md) before a public release.

## Reference game

The game borrows high-level genre conventions from FightKaro / Sansad Showdown (select fighter, set CPU difficulty, then play a best-of-three match in the single playground arena). Its code, 3D environments, stage thumbnails, character models, text, and dialogue are independently created; it does not reuse FightKaro source code or proprietary assets.

Reference guide: https://www.fightkaro.com/how-to-play

## Testing

Run `npm run test:e2e -- --workers=1` with Playwright Chromium installed. On Linux with a working desktop OpenGL driver, use `SHOWDOWN_GPU=1 npm run test:e2e -- --workers=1` to use hardware rendering.

## Scope

The game supports local single-player CPU matches on one stylised playground. Chandra Mohan and S.K.T. have signature super sequences. Online multiplayer, accounts, story mode and recorded teacher dialogue are outside this build.

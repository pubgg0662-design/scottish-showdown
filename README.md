# Scottish Showdown · Build 1.1.6

[Play in your browser](https://pubgg0662-design.github.io/scottish-showdown/) · [Download the Android APK](https://github.com/pubgg0662-design/scottish-showdown/releases/latest/download/ScottishShowdown.apk) · [Release notes](https://github.com/pubgg0662-design/scottish-showdown/releases/tag/v1.1.6)

Scottish Showdown is a 2.5D fighting game for the Scottish Public School, Katihar computer exhibition. Pick one of six fighters and take on the CPU or a friend in the 3D school playground.

## What's new in Build 1.1.6

- **Graphics Quality presets:** choose **High**, **Balanced** or **Power Saver** in Settings (title screen and Pause). Your choice is saved. First launch picks Power Saver on low-end phones and Balanced on standard phones. High renders up to 1.5x pixel density with shadows and bloom; Balanced uses 1.0x and no post-processing; Power Saver lowers the render scale, turns off antialiasing, shadows, bloom and extra lights, freezes the crowd and uses about 25–30% of the particles. All six Super Moves stay clear and synced in every preset.
- **Frame pacing:** an optional FPS cap (**60 FPS** / **30 FPS Stable**, Power Saver defaults to 30) and a **Show FPS** toggle live in Settings. Adaptive resolution still lowers the 3D scale if frames stay slow.
- **Lighter rendering:** sharper pixel-density caps, GPU-friendly HUD meters, pooled hit and super particles, reused geometry and materials, shader warm-up during match load, a slower crowd tick and automatic pause when the tab is in the background.
- **Smoother online play:** the host sends compact 20 Hz step batches and the guest replays them through a small playout buffer, so a 30 FPS phone and a 60 FPS laptop stay in time. Movement uses an unreliable realtime channel with backpressure drops; attacks, supers, rounds, pauses and match end use the reliable channel.
- **Same touch controls on web and Android:** phone browsers now show the exact joystick and four action buttons of the APK, with multi-touch Pointer Events, no text selection or browser zoom, safe-area padding, a landscape rotate prompt and a Fullscreen button. Set **Touch Controls** to Auto, Always On or Off in Settings.

### Play on a phone

Open the [browser game](https://pubgg0662-design.github.io/scottish-showdown/) and turn your phone sideways. If the rotation prompt stays up, enable auto-rotate. Tap **I understand · Continue** on first launch. The **Fullscreen** button is at the bottom of the title screen; if your browser blocks fullscreen, you can still play in landscape.

The [Android APK](https://github.com/pubgg0662-design/scottish-showdown/releases/latest/download/ScottishShowdown.apk) and the mobile browser use the same touch layout: the left joystick moves, blocks and crouches, and the four buttons on the right jump, punch, kick and fire **Super** when Shakti reaches 100. If the game still stutters, open **Settings** from the title screen or Pause, choose **Power Saver**, and try **30 FPS Stable**.

### Play with a friend

Reload the web game or install the latest APK before creating a room. **Build 1.1.6** uses new compact multiplayer rules; both players must be on 1.1.6.

1. Open **Play with a Friend** on the fighter selection screen.
2. One player chooses **Host a Room** and shares the four-character code. The other enters it and chooses **Join**.
3. Pick different fighters and press **Ready**. Use **Cancel Ready** to change your pick before the match starts.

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

## Game features

- The six fighters are Kesari King, Bodybuilder, Bapuu Fan, Director Babu, Dahi chura king and Bhubhu.
- The picker shows the full roster and 3D previews on landscape screens. In solo mode, use the player and CPU tabs to choose both fighters.
- Kesari King uses the supplied 101-joint KinemIQ character. The other five fighters use their own 65-joint models with individual combat animations. See [the animation pipeline](docs/CHARACTER-PIPELINE.md) for the source files, baking command and fallback behavior.
- Fighters dynamically orient toward their opponent with a slight camera-side bias for a readable three-quarter combat profile; the camera never drives fighter facing. A perspective three-quarter camera reveals playground depth while preserving 2.5D movement.
- One environment only: the School Playground. The Science Lab and Classroom are removed from the stage registry, selection flow and runtime environment loader.
- The playground is a deeper Three.js environment with a school façade, recessed windows, central entrance and veranda, boundary wall and fencing, trees, planters, benches, basketball hoops, tiled apron and court markings. It uses actual 3D geometry rather than a flat school photograph.
- A crowd of 97 spectators cheers from two staggered rows along the back and both sides of the court. Their signs show the winner’s nickname after each round and reset when the next round starts.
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
| Jump | Tap `W` or `↑`. Hold forward to jump toward your rival and land on the same side. |
| Crouch | `S` or `↓` |
| Block | Hold `Shift` to stop punches and kicks. Throws and supers break guard. |
| Punch | `J` |
| Punch chain | `J`, `J`, `J` for jab, cross and uppercut |
| Kick and mixed chains | `K, K, K`, `J, J, K` or `K, J, K`. Tap ahead to queue up to two follow-ups. |
| Low jab | `↓` + `J`, then `J` for uppercut |
| Lunging cross | Toward the rival + `J` |
| MMA kick | `K` |
| Air kick | Tap `K` during a jump |
| Flying kick | Toward the rival + `K` |
| Leg sweep | `↓` + `K` |
| Triple shoulder throw | Tap `I` once up close, even against a block. Each landing takes 4 HP (12 total). |
| Super | Press `L` or `Space` on the ground at 100 Shakti. All six supers deal 40 HP through guard. |
| Kesari King’s Bolo Zubaan Kesari | Use Super on the ground. The spray follows the rival across the arena for one 40 HP hit. |
| Legendary Super Bodybuilder | Bodybuilder powers up, sends waves across the ground and tears the school apart above the rival. Six 3 HP hits lead to a 22 HP crush. |
| Bapuu Fan’s Reanimation Jutsu | Bapuu Fan draws M. Bapu in the air. Four laser hits deal 4 HP each. The 24 HP finisher launches the rival. |
| Dahi chura king’s Gud Meteor | The gud lands on the rival anywhere in the arena. The whirlwind juggles them three times before one 40 HP hit. |
| Bhubhu’s Arduino Ka Jhatka | Six wires trap the rival. Six shocks deal 3 HP each, followed by a 22 HP launch. |
| Director Babu’s Domain Expansion · Malevolent Campus | The school rises from dark water. Ten 2 HP hits lead into a 20 HP cross-slash. |
| Pause or resume | `Esc` or the pause button on the court |

### Recess and match results

Recess freezes the match, including the clock. Open Controls to check a move, then close it to return to Recess. Sound toggles the announcer, attacks and super clips. The Pause and title **Settings** panels hold Graphics Quality (High, Balanced, Power Saver), FPS Cap (60 or 30), Show FPS, and Touch Controls (Auto, Always On, Off). These choices are saved in the browser and carry over to rematches. When no setting is saved yet, graphics is chosen automatically for the device.

The first fighter to win two rounds makes the front page of *The Scottish Times*. The report shows the winner’s portrait, the final score and whether the match ended by knockout, time or sudden death. Choose Rematch to keep the fighters and CPU level, or Character Select to change them.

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

A complete jab, cross and uppercut takes 20 HP. Hitting an airborne rival also causes a fall. Fighters are protected while flat on the ground. A punch or kick can connect as the torso comes up. Hold Shift during recovery to guard against an incoming strike. The three-part grab resolves its own landings.

Both fighters start each round with 50 Shakti. Only clean hits charge the meter. A jab earns 7, a cross earns 8 and an uppercut earns 11. A regular kick earns 10, a flying kick earns 12 and each throw landing earns 4. Supers cost 100 and do not recharge the meter.

All CPU levels can guard while getting up and spend a full meter at the first legal opportunity, even across the court. Easy gives you more time to react between attacks. Normal blocks and counters more often and follows up more hits with combos. Hard closes distance during knockdowns, counters after blocking, intercepts jumps and uses throws against a held guard. The same damage, reach and combo limits apply to both fighters.

Each fighter faces the opponent when casting a super, including immediately after a side swap. Director Babu brings his index fingertips together as the camera moves to the opponent’s viewpoint for the Domain Expansion line. The Malevolent Shrine line accompanies the campus rising. Kesari King’s full six-second Vimal jingle ends as he releases the spray.

Every super reaches across the entire arena. Gud Meteor and Bolo Zubaan Kesari each run for about 9.8 seconds, including a 1.6-second name banner. The hit lands 7.3 seconds after activation. Legendary Super Bodybuilder, Reanimation Jutsu, Arduino Ka Jhatka and Malevolent Campus each run for 8.8 seconds plus a brief hit stop. Their banners last 1.3 seconds and their launches start at 7 seconds. Bodybuilder roars at 3.5 seconds and the first brick hits at 5.4 seconds. Director Babu’s slash barrage begins at 4.8 seconds. Bapuu Fan’s beams start at 5.8 seconds. Bhubhu’s upload starts at 3 seconds and the short circuit fires at 5.2 seconds.

Movement, attacks, pause, help, touch controls and the CPU are locked during every super. The round clock stops as well. New button presses during the animation are discarded.

### Roster order

01 Kesari King · 02 Bodybuilder · 04 Bapuu Fan · 11 Director Babu · 14 Dahi chura king · 21 Bhubhu.

## School playground reference

The single playground environment is an original 3D scene informed by the school's public Game Court gallery: https://scottishpublicschoolkatihar.com/Images/Gallery/GameCourt/g1.JPG

The game does not hotlink this photograph as a fight background. It is used as a broad visual reference for a separately modelled 3D school-court environment. The result is a stylised recreation, not a precise architectural scan.

## Teacher photographs and likenesses

All six fighters use supplied 3D models. The fighter picker, health display and super banners use portraits rendered from those same models. Confirm permission for identifiable likenesses and review the asset terms in [ASSETS.md](ASSETS.md) before a public release.

## Reference game

The game borrows high-level genre conventions from FightKaro / Sansad Showdown (select fighter, set CPU difficulty, then play a best-of-three match in the single playground arena). Its code, 3D environments, stage thumbnails, character models, text, and dialogue are independently created; it does not reuse FightKaro source code or proprietary assets.

Reference guide: https://www.fightkaro.com/how-to-play

## Testing

Run `npm run test:e2e -- --workers=1` with Playwright Chromium installed. On Linux with a working desktop OpenGL driver, use `SHOWDOWN_GPU=1 npm run test:e2e -- --workers=1` to use hardware rendering.

## Scope

Solo matches work offline with the bundled assets. Online 1v1 uses WebRTC with PeerJS and requires an internet connection. No account is required.

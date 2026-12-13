# FightKaro reference notes

Research checked: 13 December 2026.

## Observable gameplay reference

The official FightKaro / Sansad Showdown pages describe a browser-based 3D fighting game with best-of-three CPU matches, fighter-specific walk speeds, punches, kicks, grabs, sweeps, combos, blocking, jumps, and cinematic supers.

Official controls:
- A/D or left/right: move
- W/up: jump
- S/down: crouch
- Hold back (away from the opponent): block
- J: punch
- K: kick
- I or J+K: grab
- L/Space: super when SHAKTI is full

The official How to Play page lists forward+punch, forward+kick and down+kick specials, plus J/J/K combo chains. The official Fighters page says fighter speeds vary and each character has individually named moves, entrance lines, victory dances and super moves.

Sources:
- https://fightkaro.com/
- https://fightkaro.com/how-to-play
- https://fightkaro.com/fighters
- https://fightkaro.com/about

## Technical observations used in this project

Earlier inspection of publicly served FightKaro character GLBs found humanoid rigs with 74 joints and mostly in-place animation clips. The practical implication is to keep horizontal travel, collision and facing in the game controller while the animation system poses the rig. The FightKaro GLBs and clips are reference-only and are not bundled here.

## Scottish Showdown implementation boundary

This project uses original code, its own School Playground and its own teacher roster. The current procedural character geometry and keyframed group animation are an interim implementation, not a claim of equivalent rigging or animation quality. The jump-clearance gate prevents a fighter from crossing the opponent's horizontal body volume until the fighter's feet clear the opponent's measured character height.

## Candidate licensed character/animation foundation

Quaternius publishes Universal Base Characters with a humanoid rig, modular hairstyles and CC0 licensing, and a separate Universal Animation Library with retargetable humanoid clips. These are candidates for a later model pipeline; they have not been bundled or represented as installed in this repository.

- https://quaternius.com/packs/universalbasecharacters.html
- https://quaternius.com/packs/universalanimationlibrary.html

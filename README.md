# G0904: Amber Alembic

A 2D physics puzzle game built with **HTML5 Canvas**, **Vanilla JavaScript**, **CSS3**, and the **Web Audio API** — featuring zero external libraries, zero external assets, and custom delta-time physics simulation.

## Overview

Inside mysterious fossilized amber caverns, operate ancient amber-resin alembic mechanisms to condense vapor fractions and isolate pure elixirs. Control vapor flow, activate condensation nodes, regulate flask temperatures, clear hardening resin obstacles, and adapt to **shifting cavern gravity** (which rotates **90° clockwise after every 5th valid player action**).

## Project Structure

```
g0904-amber-alembic/
├── index.html          # Game screens, HUD, overlays, and canvas mount
├── style.css           # Fossilized amber cavern theme and responsive HUD styling
├── README.md           # Documentation, controls, and level guide
├── js/
│   ├── physics.js      # Custom 2D vector math & circle/rect/segment collision engine
│   ├── gravity.js      # 5-action clockwise gravity rotation state machine
│   ├── vapor.js        # Vapor fractions (Auric, Cinnabar, Ether) & particle simulation
│   ├── flasks.js       # Collection flasks, purity scoring, and temperature regulation
│   ├── resin.js        # Gravity-driven resin drips & solid hardening obstacles
│   ├── alembic.js      # Interactive condensers, diverter valves, coolers, purgers & pipes
│   ├── levels.js       # Five handcrafted, progressively challenging levels
│   ├── audio.js        # Synthesized Web Audio API sound effects
│   ├── ui.js           # Menu navigation, HUD updates, and localStorage save system
│   ├── game.js         # Main loop, win/loss orchestration, and Canvas 2D renderer
│   └── main.js         # Entry point and keyboard/mouse input bindings
└── tests/
    ├── game.test.js    # Automated Node.js physics, mechanics & 5-level solvability tests
    └── dom-render.test.js # DOM ID integrity & Canvas render-pass verification
```

## Installation & Running Locally

No build tools or external dependencies are required.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/KavyaVarsini/g0904-amber-alembic-game.git
   cd g0904-amber-alembic-game
   ```
2. **Run in a browser:**
   - **Option A (Direct):** Open `index.html` directly in any modern desktop browser (Chrome, Edge, Firefox).
   - **Option B (Local HTTP Server):**
     ```bash
     npx serve .
     ```
     or with Python:
     ```bash
     python -m http.server 8094
     ```
     Then open `http://localhost:8094` in your browser.

## Running Automated Tests

Requires Node.js v18+ (tested on Node.js v24.12.0):

```bash
node --test tests/game.test.js tests/dom-render.test.js
```

## Controls

### Mouse
- **Click Condensation Nodes**: Toggle condensation ON/OFF.
- **Click Diverter Valves**: Switch vapor/liquid routing branches.
- **Click Cryo Coolers**: Trigger cooling pulses to lower flask temperatures.
- **Click Resin Purgers**: Dissolve hardening and hardened resin nearby.
- **Click Vault Gates**: Toggle angled amber deflector baffles.

### Keyboard
- **Arrow Keys / WASD**: Cycle selected interactive mechanism.
- **Space / E**: Activate or toggle the selected mechanism.
- **R**: Instant restart of the current level.
- **Esc**: Pause or resume gameplay.

## Core Mechanics

- **Vapor Condensation**: Active condensation nodes convert gaseous vapor fractions into condensed elixir droplets. Uncondensed hot vapor entering a flask causes rapid heating and lowers purity.
- **Rotating Gravity (`0/5`)**: Starts pointing **Down** and rotates **90° clockwise** (`Down → Left → Up → Right → Down`) after every **5th valid player action**.
- **Flask Temperature & Purity**: Keep every flask below **100°C** (`<74°C` Safe, `74–87°C` Warning, `88–99°C` Critical, `≥100°C` Overheat Game Over).
- **Hardening Resin Drips**: Dripping resin obeys current gravity, sticks upon collision, and hardens into solid physics obstacles that can seal pipes and nodes unless avoided, diverted, or purged.

## Five-Level Progression

1. **Level 1 – Amber Awakening (Easy)**  
   Single-screen tutorial chamber introducing the two-node alembic, vapor condensation, flask temperature management, and safe gravity rotation.
2. **Level 2 – Resin Pressure Chamber (Medium)**  
   Introduces faster vapor pressure, dual pipe routes, shifting gravity, and moving amber-resin drips that threaten exposed condensers.
3. **Level 3 – Twin Elixir Laboratory (Medium–Hard)**  
   Separate **Auric** and **Cinnabar** vapor fractions into dual collection flasks with independent temperature gauges while avoiding cross-contamination.
4. **Level 4 – The Rotating Amber Vault (Hard)**  
   Multi-chamber vault featuring three condensation chambers, all four gravity directions, gravity-sensitive sliding platforms, deflector gates, and **Resin Purge** controls.
5. **Level 5 – Grand Amber Crucible (Hard)**  
   Final purification sequence isolating **Auric**, **Cinnabar**, and **Ether** elixirs across four interconnected chambers under dense resin drips, **limited coolant charges**, and a **180-second countdown timer**.

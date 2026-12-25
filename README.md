# CyberWarfare

A fast-paced 2D top-down tactical arena shooter inspired by **Deadshot.io**, themed around Cyber Warfare and built with **HTML5 Canvas + Vanilla JavaScript**. Zero external assets, zero build tools, and ready to deploy directly to **GitHub Pages**.

**Built by Hamid**

## Features

- **Server Core Arena:** Procedural dark slate arena (`#0a0e17`) with neon cyan (`#00f3ff`), magenta (`#ff0055`), and electric lime (`#39ff14`) server racks, animated firewalls, and data conduits.
- **Fast Movement & Cyber-Slide:** Responsive `WASD` movement, mouse aiming, and a high-speed `Shift` Cyber-Slide dash with exponential momentum decay, afterimage trails, and cooldown ring.
- **3 Weapon Loadout Classes:**
  1. **Pulse AR** — Balanced fire rate, medium-long range, crisp cyan hitscan laser bolts (`24` mag).
  2. **Rail-Sniper** — Slow fire rate, piercing ultra-fast beam, live Bresenham laser sight preview (`5` mag).
  3. **Glitch SMG** — Very high fire rate, close-range spread, **+18% movement speed boost** (`36` mag).
- **Data Uplink (Hardpoint) Mode:** Capture zone rotates across 5 Server Core nodes every 30 seconds. Hold the zone uncontested to reach **100%** before the AI Core does.
- **4 Smart AI Bots:** Flanking operatives (`Bot_01`–`Bot_04`) using A* pathfinding, Bresenham line-of-sight checks, and tactical strafing.
- **Procedural Web Audio:** Synthesized laser bolts, railgun crack, slide whoosh, hitmarkers, reload clicks, and uplink chimes with a mute toggle (`M`).
- **DSA X-Ray Overlay (`F2`):** Toggle live visualization of bot A* shortest-path routes and Bresenham raycast grid cells right on the arena canvas.
- **Mobile & Touch Support:** Automatically displays an on-screen virtual joystick and action buttons on touch devices.

## Mandatory Data Structures & Algorithms (`dsa.js`)

| # | Structure / Algorithm | Where It Is Used |
|---|---|---|
| 1 | **2D Grid & Bresenham's Raycasting** | `ArenaGrid` stores the 20×32 Server Core map matrix and runs integer Bresenham line raycasting for hitscan collisions, laser sight preview, and AI line-of-sight checks. |
| 2 | **Graph & A\* Pathfinding** | `NavGraph` converts walkable grid tiles into an adjacency-list graph. AI bots run `aStarSearch()` with an Octile heuristic and min-heap open set to flank around server racks toward the Data Uplink. |
| 3 | **Circular Linked List** | `CircularWeaponList` links `Pulse AR ↔ Rail-Sniper ↔ Glitch SMG` in a doubly-circular ring for seamless `Scroll` / `Q` / `E` / `1`–`3` cycling. |
| 4 | **Stack (LIFO)** | `AmmoStack` powers each weapon's magazine: firing calls `pop()`, reloading calls `clear()` and `push()`. |
| 5 | **Queue (FIFO)** | `KillfeedQueue` is a bounded 4-item queue displaying live eliminations (`[Player] > [Rail-Sniper] > [Bot_02]`) in the top-right corner. |
| 6 | **Max-Heap (Priority Queue)** | `LeaderboardMaxHeap` ranks all operatives in real time by score (tie-breakers: kills, fewer deaths) for the top-left HUD and `Tab` leaderboard. |

## Controls

| Key / Input | Action |
|---|---|
| `WASD` / Arrow Keys | Move |
| `Shift` | Cyber-Slide / Dash |
| `Mouse` + `Left Click` | Aim & Fire |
| `1` / `2` / `3`, `Q` / `E`, or `Scroll` | Switch Weapon |
| `R` | Reload Magazine |
| `Tab` | Expand Max-Heap Leaderboard |
| `F2` | Toggle DSA X-Ray Overlay (A* paths & Bresenham rays) |
| `M` | Mute / Unmute Audio |

## Repository Structure

```text
cyberwarfare/
├── index.html   # Entry point, HUD, title screen, and touch controls
├── styles.css   # Responsive neon cyberpunk UI styling
├── dsa.js       # All 6 explicitly commented DSA implementations
├── audio.js     # Procedural Web Audio synthesizer (no external files)
├── game.js      # Core loop, physics, AI bots, Data Uplink, Canvas renderer
├── .nojekyll    # Disables Jekyll on GitHub Pages
├── LICENSE      # MIT License
└── README.md    # Documentation & deployment guide
```

## Run Locally

1. Clone or unzip this repository.
2. Open `index.html` directly in any modern browser (no local server required), **or** run:
   ```bash
   python3 -m http.server 8000
   ```
   and visit `http://localhost:8000`.

## Deploy to GitHub Pages

1. Create a new public repository on GitHub (e.g., `cyberwarfare`).
2. Upload all files from this folder to the repository root (`main` branch):
   ```bash
   git init
   git add .
   git commit -m "Initial release: CyberWarfare by Hamid"
   git branch -M main
   git remote add origin https://github.com/<your-username>/cyberwarfare.git
   git push -u origin main
   ```
3. In your GitHub repo, go to **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
5. Your game will be live at `https://<your-username>.github.io/cyberwarfare/` within a minute.

## License

MIT License — Copyright (c) 2026 Hamid

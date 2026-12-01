# Jungle Dash

An endless jetpack runner in a bright cartoon style. You play a monkey with a coconut jetpack: hold to fly through the jungle, grab bananas and power-ups, and dodge thorny vines, hornets, lunging pythons and dangling spiders. The game gets faster and harder the further you go.

Built with React, HTML5 Canvas, CSS and JavaScript (Vite). There are no image or audio files: all the art is drawn in code and all the sounds are generated with the Web Audio API.

### ▶ [Play Jungle Dash in your browser](https://jungle-dash-parth.netlify.app/)

![Jungle Dash gameplay: flying from Misty Dawn into Blazing Afternoon](docs/screenshots/gameplay.gif)

## Screenshots

Every 350 m the world changes biome, each with its own time of day, weather and plants.

| | |
|---|---|
| ![Misty Dawn](docs/screenshots/1-misty-dawn.png) **Misty Dawn** | ![Blazing Afternoon](docs/screenshots/2-blazing-afternoon.png) **Blazing Afternoon** |
| ![Monsoon Storm](docs/screenshots/3-monsoon-storm.png) **Monsoon Storm** | ![Firefly Night](docs/screenshots/4-firefly-night.png) **Firefly Night** |
| ![Cold Cloud Forest](docs/screenshots/5-cloud-forest.png) **Cold Cloud Forest** | |

## Run

```
npm install
npm run dev
```

Open http://localhost:5173.

## Deploy

The game is hosted on Netlify at https://jungle-dash-parth.netlify.app. Every push to `main` rebuilds and republishes it, using the settings in `netlify.toml` (`npm run build`, publish `dist`).

There is also a GitHub Pages workflow (`.github/workflows/deploy.yml`). It only runs if Pages is switched on in the repository settings; the Vite `base` path changes to `/Jungle-Dash/` for that build alone.

## Controls

| Action | Input |
|---|---|
| Fly (hold) | Space / W / ↑, or hold the mouse button / finger |
| Pause | P or Esc |
| Start / retry | Space or Enter |

## Gameplay

- **Obstacles**, in the order they appear:
  - Thorny vines from the start.
  - Homing hornets from 300 m.
  - Spinning thorn vines from 600 m.
  - Pythons that lunge across a whole lane from 900 m.
  - Dangling spiders from 1200 m.
  - Combo patterns from 1500 m.
- **Biomes:** every 350 m the world fades into a new zone with its own time of day, climate and weather: Misty Dawn (drifting light motes), Blazing Afternoon (mesas, palms, pollen and heat haze), Monsoon Storm (rain, lightning and thunder), Firefly Night (moon, stars, fireflies and glowing mushrooms) and Cold Cloud Forest (snowy peaks, tree ferns and fog). After the last zone it loops back to dawn.
- **Speed** climbs with distance. A **level-up** banner appears every 350 m, followed by a short bananas-only breather.
- **Power-ups:**
  - 🍃 Leaf shield: absorbs one hit.
  - 🧲 Banana magnet: pulls bananas toward you.
  - 🌶️ Chili rush: you're invincible and smash through obstacles.
  - ×2 Double bananas.
  - 🪶 Feather glide: floatier, finer control.
- **Music:** an original, upbeat jungle groove generated live: a catchy marimba hook with freshly improvised phrases in between (so it never loops exactly), warm pads, a bouncy bass, four-on-the-floor kick, clap, hi-hats, hand drums and fills. It speeds up as you go faster, changes key in each biome, drops to just pads, marimba and shaker when you crash or are in the menu, and stops while paused. The 🔊 button mutes it along with the sound effects.
- **Close calls:** skimming past a hazard gives +5 bananas.
- **Saving:** your best distance and total bananas are stored in the browser. Spend bananas on monkey skins in the menu.

## Code layout

- `src/game/game.js`: game states, scoring, power-ups, collisions and rendering order
- `src/game/spawner.js`: difficulty curve and obstacle/banana patterns
- `src/game/entities.js`: bananas, power-ups, thorn vines, hornets, pythons and spiders
- `src/game/player.js`: monkey physics and drawing
- `src/game/background.js`: biome definitions, parallax layers, crossfades and weather
- `src/game/particles.js`, `audio.js`, `input.js`, `save.js`: effects, sound, controls and localStorage
- `src/components/`: React canvas host, HUD, menu (with monkey skin shop) and game-over screen

## Project report

The full project report is in [`report/`](report/), which explains the design, physics, collision detection, rendering, audio, testing and results.

# Slayer Moon

A 2D procedural HTML5 Canvas action-platformer built with Vite, React, and TypeScript—zero external image or audio files, ready for itch.io HTML5 iframe embedding and GitHub Pages.

## Controls

- **Move:** `WASD` or `Arrow Keys` (Hold `S` / `Down` to drop through platforms)
- **Jump / Double Jump:** `Space` / `W` / `Up`
- **Moon Slash & Parry:** `J` or `Z` (Time slash right before an enemy projectile hits to deflect it back and charge `+30%` Moon Meter)
- **Dash:** `K` or `X`
- **Cycle Moon Phase:** `Shift` or `E` (`Crescent` fast · `Half Moon` wide arc · `Full Moon` heavy guard-break & shockwave)
- **Moon Burst:** `L` or `C` (When Moon Meter ≥ 50%; heals `+1 HP` at 100%)
- **Pause / Mute / Fullscreen:** `P` or `Esc` / `M` / `F`
- **Touch / Mouse Controls:** Auto-enabled on touch devices or toggleable in the top-right HUD.

## 3-Step Export & itch.io Upload

1. **Export from AI Studio:** Download or export the project files from AI Studio into a local folder or GitHub repository.
2. **Build the ZIP:**
   - **Via GitHub Actions (Automatic):** Push to `main`/`master` (or run **Actions → Build itch.io Bundle**), then download the `slayer-moon-itch` artifact (`slayer-moon-itch.zip`).
   - **Or Locally:** Run `npm install && npm run build`, then zip the **contents inside `dist/`** (not the `dist/` folder itself) so `index.html` is at the root of the ZIP.
3. **Upload to itch.io:** Create an **HTML** project on itch.io, set pricing to **Free / Pay What You Want**, upload `slayer-moon-itch.zip`, check **This file will be played in the browser**, set viewport to **1280 × 720** with Fullscreen enabled, and publish.

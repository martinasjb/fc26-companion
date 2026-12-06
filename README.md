# FC26 Co-op Career Companion

A shared career mode for EA SPORTS FC 26 that runs next to the game. You play the matches in FC26's Custom Tournament, and this site handles budgets, player values, CPU transfers, offers for your players, prize money, awards and promotion, season after season.

## Put it online with GitHub Pages

1. Create a new **public** repository on GitHub, e.g. `fc26-companion`.
2. In VS Code: open this folder, then Source Control → Initialize Repository → commit all files → Publish Branch to the repo you made. Or from a terminal:
   ```
   git init
   git add .
   git commit -m "FC26 companion"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/fc26-companion.git
   git push -u origin main
   ```
3. On GitHub: Settings → Pages → Source: **Deploy from a branch**, Branch: **main**, folder **/ (root)** → Save.
4. After a minute the site is live at `https://YOUR-NAME.github.io/fc26-companion/`.

To try it locally first, open `index.html` in a browser or use VS Code's Live Server extension.

## Files

- `index.html`: the page shell
- `styles.css`: the look
- `app.js`: all the logic (steps, maths, saves)
- `data.js`: league line-ups and the player database address. Edit this to add leagues or presets.

## How saving works

Everything saves automatically in the browser you're using. To move a career to another device, or keep a backup, use **Export** (on the home page or under Squads & settings), then **Import a save file** on the other device. Two phones don't sync live, so keep one "main" device per career, or pass the export file back and forth.

## Player data

Squads come live from the community FC26 database at `api.msmc.cc` (EA's FC26 ratings, last updated 24 Nov 2025): men's players only, and no Icons or Heroes, since only real clubs are loaded. The database blocks you for about 5 minutes if you request too much at once, so the site loads one club at a time and caches each club in your browser. If it says you're rate-limited, wait and press Retry.

Club names must match FC26's own short names, for example `Nott'm Forest`, `Spurs`, `Lombardia FC` (Inter), `Latium` (Lazio), `Charlton Ath`.

## The maths

- **Player value** = 12 × e^(0.161 × (OVR − 75)) in €m, × age factor (≤20 ×1.6, 21–23 ×1.3, 24–27 ×1, 28–29 ×0.85, 30–31 ×0.65, 32–33 ×0.45, 34+ ×0.3), × position factor (GK ×0.7, defenders ×0.9, CM/CDM ×1, CAM/LM/RM ×1.05, attackers ×1.15). An 85 OVR 25-year-old striker comes out around €69m.
- **Starting budget** = 25 × e^(0.17 × (club rating − 75)) in €m, where club rating is the average OVR of the best 16 players. Scale all budgets on the Budgets page.
- **Asking price** is value + 10%. Selling to a CPU club pays 85%. Offers are 85–135% of value.
- **Prize money** runs on a curve from the champion's prize down to last place's. Defaults are 1.5× and 0.15× the average starting budget, and you can change both on the Review page.
- **Award bonus** for your players in the top 3 for goals, assists or clean sheets: €10m / €5m / €2.5m by default.

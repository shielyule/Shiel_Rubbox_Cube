# Shiel's Rubbox Cube

A 3D Rubik's cube built with Three.js and Vite — drag faces to turn, scramble/solve, themes including Group C country flags.

## Run locally

```bash
npm install
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173/`).

## Controls

- **Drag a face** — turn that layer
- **Drag the background** — rotate the view (OrbitControls)
- **Scramble** — randomise the cube and start the timer
- **Solve** — undo all moves since the last scramble
- **Undo** — reverse the last move
- **Reset** — return to solved state
- **⚙ Settings** — cube size, speed, themes, and more
- **Keyboard** — `U D L R F B` (Shift = reverse), `Z` = undo

Settings and best times are saved to localStorage automatically.

## Build

```bash
npm run build
npm run preview
```

Output is in `dist/`.

---

## Push to GitHub

Repo: [github.com/shielyule/Shiel_Rubbox_Cube](https://github.com/shielyule/Shiel_Rubbox_Cube)

### 1. Authenticate (pick one)

**Option A — GitHub CLI (recommended)**

```bash
gh auth login -h github.com
```

Choose: GitHub.com → HTTPS → Login with browser.

**Option B — HTTPS with a Personal Access Token**

1. GitHub → Settings → Developer settings → [Personal access tokens](https://github.com/settings/tokens) → Generate (classic).
2. Scope: `repo`.
3. When `git push` asks for a password, paste the token (not your GitHub password).

### 2. Initialise and push (first time)

Run from this project folder:

```bash
cd "/Users/shielyule/Desktop/CURSOR projects/Rubbok Cube"

git init
git add .gitignore README.md index.html package.json package-lock.json vite.config.js Staticfile src/ public/
git commit -m "Initial commit: Shiel's Rubbox Cube"

git remote add origin https://github.com/shielyule/Shiel_Rubbox_Cube.git
git branch -M main
git push -u origin main
```

If the remote already exists:

```bash
git remote set-url origin https://github.com/shielyule/Shiel_Rubbox_Cube.git
git push -u origin main
```

---

## Hosting

This app is **static** after `npm run build` — no server-side code. Both options below work well.

### Option A — Railway (good for a permanent site + GitHub auto-deploy)

Yes, Railway allows **new projects/sites** on the free/hobby tier. Connect your GitHub repo and it auto-builds Vite.

1. Sign in at [railway.app](https://railway.app) with GitHub.
2. **New Project** → **Deploy from GitHub repo** → select `Shiel_Rubbox_Cube`.
3. Railway detects Vite via `vite.config.js` and runs `npm run build`, then serves `dist/`.
4. Open the service → **Settings** → **Networking** → **Generate domain** (e.g. `shiel-rubbox-cube.up.railway.app`).

This repo includes a `Staticfile` so Railway serves `dist/` with SPA fallback. Do **not** set a custom start command like `vite` — let Railpack handle static serving.

If build detection fails, set in Railway **Variables**:

- `RAILPACK_SPA_OUTPUT_DIR` = `dist`

### Option B — here.now (fast, great for demos; permanent with free account)

[here.now](https://here.now) hosts static sites at `{slug}.here.now`. Your reference cube used this pattern.

**One-off deploy from your machine:**

```bash
npm run build
npx skills add heredotnow/skill --skill here-now -g
# Then run the skill's publish script (path may vary after install), e.g.:
# ~/.cursor/skills/here-now/scripts/publish.sh dist --slug shiel-rubbox-cube --client cursor
```

Or clone the skill once and publish:

```bash
npm run build
git clone --depth 1 https://github.com/heredotnow/skill.git /tmp/herenow-skill
/tmp/herenow-skill/here-now/scripts/publish.sh dist --slug shiel-rubbox-cube --client cursor
```

- Without an API key: site is live for **24 hours** (anonymous). Save the claim URL from the script output.
- For a **permanent** site: sign in at [here.now/dashboard](https://here.now/dashboard), create an API key, then save it:

```bash
mkdir -p ~/.herenow
echo "YOUR_KEY" > ~/.herenow/credentials
chmod 600 ~/.herenow/credentials
```

Re-run the publish script — the site stays on your account.

**Auto-deploy on git push (optional):** this repo includes `.github/workflows/deploy-here-now.yml`. Add a GitHub secret `HERENOW_API_KEY` and pushes to `main` will publish `dist/` to here.now.

| | Railway | here.now |
|---|---------|----------|
| Best for | Long-term hosting, GitHub CI | Instant shareable URL |
| Free tier | Yes (usage limits) | Yes — 500 sites, 10 GB |
| Custom domain | Paid plans | 1 on free tier |
| Setup | Connect GitHub repo | CLI publish `dist/` |

### Haiti flag image (optional)

Drop your reference PNG at `public/flags/haiti.png` — Group C uses it on the back face when present.

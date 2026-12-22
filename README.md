# Dimitri Delbrouck · Portfolio

A single-page portfolio told as a journey over a sea of WebGL particles. The landing is a living ocean with a light on the horizon; **Enter** dives toward it, and the camera then travels a glowing path through five stops (About, Career, Skills, Projects, Contact). At each stop, particles assemble into objects (logos, icons, shapes) with a card under each one. Without WebGL the same content is a plain scrolling page.

Live: <https://lanezriel.github.io/>

## Stack

- [Svelte 5](https://svelte.dev/) (runes) + TypeScript, built with [Vite 6](https://vite.dev/)
- [three.js](https://threejs.org/) with custom GLSL shaders, lazy-loaded so the HTML paints first
- No router, no backend: content is JSON, routing is the URL hash (`#career`)
- Three languages: English, French, Japanese
- [Playwright](https://playwright.dev/) end-to-end tests; [Tweakpane](https://tweakpane.github.io/docs/) debug panel (dev only)

## Commands

Node ≥ 18.16.

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server with the debug panel (<http://localhost:5173>) |
| `npm run check` | Type-check TypeScript and Svelte (`svelte-check`) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve `dist/` locally (add `-- --host` to test on a phone on the same network) |
| `npm run shots` | Full Playwright run, desktop + mobile; rewrites `screenshots/` |
| `npm run og-image` | Regenerate the social preview `public/og-image.png` (1200×630) from the landing |

The dev server is much slower than the build on phones (unbundled modules, debug panel). To judge load times and frame rate, use `npm run build && npm run preview -- --host`.

## Project layout

```text
index.html               Meta tags, boot loader, <noscript> message
public/                  favicon, og-image.png, robots.txt, sitemap.xml (copied as is)
src/
  App.svelte             Root: wires state to the engine, hash routing, one-stop-per-gesture stepper
  components/            UI: SiteHeader, LanguageSwitcher, Stop, ObjectCards, ItemDetail, stops/HomeStop…
  content/               journey.json (objects), content.<locale>.json (text), structure/types/visuals.ts
  engine/                three.js, framework-free
    Engine.ts            Orchestrator (landing / journey modes, adaptive quality, context loss)
    landing/             Ocean, horizon glow, intro reveal, Enter glide (LANDING_CONFIG)
    journey/             Path stream, objects, layout, ambient dust (JOURNEY_CONFIG)
    particles/shapes/    Shape generators (primitives.ts), registry, image (logo) sampling
  lib/                   i18n, navigation, state (*.svelte.ts runes), stepper, router, capabilities
  assets/logos/          Company and tool logos (SVG), sampled into particles
tests/e2e/               Playwright specs
```

## Editing content

The content is in two places:

1. **`src/content/journey.json`**: what each stop shows, the same in every language. One tree of objects per stop:

   ```json
   { "id": "svelte", "logo": "svelte", "shape": "flower", "level": "experienced", "sway": 0.35 }
   ```

   - `shape`: a generator from `SHAPES` in `engine/particles/shapes/registry.ts` (`sphere`, `helix`, `globe`, `book`, `envelope`…).
   - `logo`: a file in `src/assets/logos/<logo>.svg` (single color on a transparent background). It replaces `shape`, which becomes its fallback if the image fails to load.
   - `kids`: makes the object a group. Clicking it replaces the stop's objects with its kids.
   - `kind`: `detail` (default, the card expands), `link` (opens `href` in a new tab), `copy` (copies `value`, e.g. the email, stored in parts) or `download` (`href` + `filename`).
   - `color` (`cool` / `warm` / `pale`), `side` (`-1` left, `1` right of the path), `particles`, `spin` / `sway`, `level` (skills: `daily` / `experienced` / `familiar`), `ghost`, `autoOpen`, `params` (shape parameters).

2. **`src/content/content.<locale>.json`**: all visible text, per language. `items[id]` holds each object's text (`title`, `meta`, `detail`, `tags`, `subtitle`…); `stops`, `ui`, `person` and `meta` hold the rest. The three files are type-checked against `src/content/types.ts`, so `npm run check` reports a missing or misspelled key.

**Adding an object**: add a node to `journey.json` **and** an `items[id]` entry to every `content.<locale>.json`.

### Adding a shape

Write a generator in `engine/particles/shapes/primitives.ts`. It receives a `Float32Array` to fill with `count` points (`put(out, i, x, y, z)`), a seeded `rng` and `params`. Then register it in `SHAPES` (`registry.ts`). Shapes face +Z. Line drawings can reuse `sampleStrokes`.

### Adding a stop

Add its id to `STOP_IDS` (`src/lib/stops.ts`, which also sets the order), its objects to `journey.json`, and its `stops.<id>` entry (label, lead) to every content file. The camera path spaces stops evenly.

### Adding a language

Create `content.<locale>.json` (copy `content.en.json`), then import it into `dictionaries` and add it to `LOCALE_NAMES` in `src/lib/i18n/index.svelte.ts`. Also add the boot loader's text to the inline script in `index.html`. The initial language comes from `?lang=`, then the saved choice, then the browser languages, then English.

## Debug panel

In `npm run dev` only, a **Particles (dev)** panel (top right) shows the fps graph and the current quality level. It also exposes every value of `LANDING_CONFIG` and `JOURNEY_CONFIG` live: ocean, waves, glow, camera, path, stream, objects, layout, ambient. **Replay intro** reruns the landing reveal. Edits are not saved: copy the values you like into `engine/landing/config.ts` or `engine/journey/config.ts`. The panel is excluded from production builds.

## Performance and quality tiers

- **Tiers** (`lib/capabilities.ts`): `low` for touch devices or ≤ 4 CPU cores, else `high`. The tier caps the pixel ratio (1 or 1.5) and picks the starting quality level.
- **Adaptive quality** (`quality` in `JOURNEY_CONFIG`): three levels (pixel ratio, stream / ambient / per-object particle counts, trail lengths, far ocean). During the journey, an average below `minFps` (45) over 3 s steps one level down, never up. The landing never changes.
- The render loop pauses while the tab is hidden. Reduced motion (read at startup) slows the landing, turns off journey motion and trails, and shortens CSS transitions.
- Production bundle: ≈ 45 kB gzipped for the app and ≈ 150 kB for the lazy engine chunk (mostly three.js). A boot loader inlined in `index.html` shows until the first frame is drawn. Its text is the page's LCP.

### Device checklist

Automated runs use software WebGL, so check frame rate and quality on real hardware before tuning `quality.levels` and `minFps`:

- [ ] Low-end Android (Chrome): the landing is smooth and the journey settles on a level without flicker
- [ ] iPhone (Safari): the same, plus the safe areas and the bottom nav
- [ ] Laptop with an integrated GPU, at a high pixel ratio
- [ ] Open the debug panel (dev) or watch the level steps (`engine.stats.quality`)

## Robustness and accessibility

- **No WebGL** (or the engine fails to load): the stops become plain sections in a scrolling page, and the cards become a nested list.
- **WebGL context lost**: rendering pauses. If the browser restores the context, three.js re-uploads everything and the scene resumes. If not restored within 5 s, the app switches to the plain-sections fallback.
- **No JavaScript**: a `<noscript>` message with links.
- Keyboard: a skip link, Tab through the cards, arrows / Page Up / Page Down / Space to move between stops, and Escape to close a card or leave a group. Focus moves to the stop's label after a jump.
- Cards are real buttons and links with `aria-expanded` / `aria-controls`. Hidden cards leave the focus order. The language switcher is a labeled group of toggle buttons, each with its own `lang`.

## Tests

End-to-end only, in `tests/e2e/` (Playwright, software WebGL through SwiftShader, `desktop` and `mobile` projects):

- `stops.spec.ts`: landing, Enter, deep links, nav, keys and wheel. Rewrites `screenshots/`.
- `content.spec.ts`: cards, groups, item kinds, languages.
- `fallback.spec.ts`: no WebGL, and context loss with and without restore.
- `debug.spec.ts`: the debug panel stays clickable.
- `og-image.spec.ts`: only through `npm run og-image`.

They are slow. Run one spec and one project at a time:

```sh
npx playwright test tests/e2e/content.spec.ts --project=desktop
```

The tests start the dev server on port 5199 (or reuse a running one). The first run may need `npx playwright install chromium`.

## Deployment

The site is static: `npm run build` outputs `dist/`, served at the root of `https://lanezriel.github.io/` (`base: '/'` in `vite.config.ts`).

Every push to `main` deploys it: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs `npm ci`, `npm run check` and `npm run build`, then publishes `dist/` to GitHub Pages. It can also be started by hand from the repo's **Actions** tab. One-time setup: in the repo's **Settings → Pages**, set **Source** to **GitHub Actions**. The canonical URL, `og:image`, `robots.txt` and `sitemap.xml` all point to that domain; update them if it changes. After changing the landing's look, regenerate the social preview with `npm run og-image`.

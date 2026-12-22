# particles-portfolio

Single-page portfolio: Svelte 5 (runes) + TypeScript + Vite 6 + three.js (WebGL particles). No router, no backend. Git repo (local, branch `main`). Content is i18n-driven JSON.

## Working style (token budget matters)

- Be terse. No recaps of the diff, no restating the request, no plans for trivial edits.
- Read narrowly: `grep`/`view` with line ranges. Never read whole large files, `package-lock.json`, `node_modules/`, `dist/`, `screenshots/`, `test-results/`.
- Don't open or view PNGs in `screenshots/` unless the task is explicitly visual.
- Make the smallest edit that solves the task. No drive-by refactors, no new docs/markdown, no new comments unless the "why" is non-obvious.
- Don't ask for confirmation on routine edits; ask only when a decision changes the design.

## Verification policy (default: do NOT run anything)

- Do not run `npm run check`, `npm run build` or Playwright after every change.
- Run `npm run check` (svelte-check, slow) only when: you changed types/interfaces/exports shared across files, edited `.svelte` props/runes signatures, or before declaring a multi-file change done — once, at the end.
- For a small local edit (copy, CSS, a constant, a single-function tweak), re-read the edited region and stop.
- `npm run build` only for config changes (`vite.config.ts`, `svelte.config.js`, `tsconfig.json`, deps) or shader/import-path changes.
- Never run `npm install` unless `package.json` changed or a module is missing.
- Don't start the dev server unless asked or needed for a visual check; if running already (port 5199 for tests, 5173 default), reuse it.

## Tests

- E2E only (Playwright, `tests/e2e/`): `content`, `debug`, `fallback` (no WebGL, context loss), `stops`; `og-image` only via `npm run og-image` (own Playwright project). They are slow (software WebGL via SwiftShader, 2 projects: desktop + mobile, fixed `waitForTimeout`s) and `stops.spec.ts` **rewrites `screenshots/`**.
- Do NOT run them by default. Run only when explicitly asked, or when changing routing/scroll/stop navigation (`lib/router`, `lib/scroll`, `lib/state`, `lib/stops.ts`) or `content.*.json` structure.
- When you do run: a single spec and a single project, e.g. `npx playwright test tests/e2e/content.spec.ts --project=desktop`. Never the whole suite with both projects unless asked.
- Don't add new tests for visual/particle tweaks. Add one only for a new user-facing behavior that can't be checked by type-check, and keep it small. No unit-test framework is installed; don't add one.

## Commands

- `npm run dev` — Vite dev server
- `npm run check` — svelte-check (see policy above)
- `npm run build` / `npm run preview`
- `npm run shots` — full Playwright run, desktop + mobile (expensive; avoid)
- `npm run og-image` — regenerates `public/og-image.png` from the landing

## Architecture map (go straight to the right file)

- `src/App.svelte` — root; wires journey/scene state to the engine via `$effect`s, hash routing, the stop stepper, object click / Escape / hover cursor. Renders `HomeStop` + one `Stop` per road stop.
- `src/lib/stops.ts` — `STOP_IDS` (home, about, career, skills, projects, contact) = source of truth for the journey order.
- `src/content/journey.json` — locale-independent object tree per road stop: `{id, shape, logo?, params?, color?, side?, particles?, spin?, sway?, kind?, href?, filename?, value?, autoOpen?, level?, kids?}` (groups have `kids`; `kind` = `detail` (default) / `link` / `copy` / `download`; `logo` = `src/assets/logos/<logo>.svg`, `shape` is its fallback; `level` = `daily` / `experienced` / `familiar`, labels in `levels` of the content JSON; `ghost` = drawn as a dim, wispy ghost (not built yet); `href` on a `detail` item = a link at the end of its details). `structure.ts` types/reads it (`JOURNEY`, `nodesOf`, `nodeById`, `isGroup`, `kindOf`, `autoOpenOf`); text per id in `content.<locale>.json` (`items[id]` = `{title, meta?, detail?, tags?}`), typed by `types.ts`; `visuals.ts` turns the tree into engine `ObjectDef`s.
- `src/components/` — UI. `Stop.svelte` (breadcrumb `01 · About` or `‹ 03 · Skills / group` back button that anchors the group token, first-time hint, visually-hidden lead, cards), `ObjectCards.svelte` (cards pinned under their 3D objects each frame, rendered per item kind; plain nested list without WebGL), `ItemDetail.svelte` (detail card body), `stops/HomeStop.svelte` (landing hero), `SceneHost` (canvas host), `SiteHeader`, `Tags`.
- `src/lib/state/*.svelte.ts` — shared rune state (`journey`: active stop, open card, open group + `back()`, hint seen; `scene`, `viewport`, `intro`). `src/lib/i18n/index.svelte.ts` — `i18n` (`locale`, `content`, `set()`), `t`, `LOCALES` (en, fr, ja; initial: `?lang=`, saved choice, browser languages, English). `LanguageSwitcher.svelte` (top-right). Japanese typography: `:lang(ja)` rules in `app.css`. `lib/items.ts` (`activateItem`: what a click on an object/card does per kind: toggle, open link, copy + pulse, download), `lib/boot.ts` (hides, never removes, the boot loader inlined in `index.html`: its text is the LCP), `lib/stepper.ts` (wheel/keys/swipe, one stop per gesture), `lib/router/hash.ts`, `lib/scroll/progress.ts` (no-WebGL fallback only), `lib/layout.ts` (`wide` vs `tall`), `lib/capabilities.ts` (perf tiers), `lib/math.ts`.
- `src/engine/` — three.js, framework-free. `Engine.ts` (orchestrator; `landing` / `journey` modes; pauses on WebGL context loss, `onContextFailed` after 5 s → `onSceneFail` in `App.svelte` switches to the fallback), `CameraRig.ts`, `path.ts` (`cameraPose` on the prototype path), `shaders/wave.glsl` (waves + calm + path, shared by ocean/stream/objects), `landing/` (validated "B · Ocean" landing: `config.ts` = `LANDING_CONFIG`; `Ocean.ts` (+ far chunk, calm), `Glow.ts`, `Landing.ts` = intro reveal (`reveal`/`skipReveal`, stages via `onReveal`) + camera glide/Enter/flash + `journey()` frame; GLSL in `landing/shaders/`), `journey/` (`config.ts` = `JOURNEY_CONFIG`, every journey tunable; `Stream.ts` path ribbon with trails, `Objects.ts` per-object particles/hover/hit-test/screen positions, `layout.ts` screen-slot placement, `Ambient.ts` dust + stars; GLSL in `journey/shaders/`), `particles/shapes/` (shape generators, `registry.ts`, `image.ts`).
- Landing flow: `lib/state/intro.svelte.ts` (`landing` → `entering` → `journey`; `reveal` = intro stage `forming` → `text` → `ready` from the engine, gating the hero text/buttons; `navOpen` after the "go directly to a section" link under Enter; Home is an icon left of the nav pill and, like the header name, only shows off the landing) and `lib/navigation.ts` (`enter`, `arrive`, `skipIntro`, `showLanding`, `navigate`). The landing is outside the page flow (locked via `html[data-intro]`); with the scene (`html[data-scene]`) the journey page is locked too and moves one stop per gesture.

## Task → file (start here, don't search)

| Change | Go to |
|---|---|
| Which objects a stop shows, their shape / color / side, groups | `content/journey.json` (+ text in `content/content.<locale>.json` `items`) |
| Shape geometry | `particles/shapes/primitives.ts` (one exported generator per shape, grep `export const <name>`); `image.ts` = image (logo) sampling |
| Register a new shape | `SHAPES` in `shapes/registry.ts` |
| Object colors, sizes, assembly, hover, trails | `objects` in `JOURNEY_CONFIG` (`engine/journey/config.ts`, also in the debug panel) |
| Object positions (screen slots, road avoidance) | `layout` in `JOURNEY_CONFIG`, `engine/journey/layout.ts` |
| Path / camera / stop spacing / travel / stream / ocean calm / ambient | `JOURNEY_CONFIG`; `engine/path.ts`, `CameraRig.ts` |
| Adaptive quality (pixel ratio, counts, trails, far ocean per level; fps threshold) | `quality` in `JOURNEY_CONFIG`; `adaptQuality` / `applyQuality` in `Engine.ts`; start level per tier from `lib/capabilities.ts` |
| Landing look (ocean, waves, colors, camera, glow, Enter/flash timing) | `LANDING_CONFIG` in `engine/landing/config.ts` (also in the debug panel); hero markup/CSS in `stops/HomeStop.svelte` |
| Cards (look, placement, a11y), card details, item kinds | `components/ObjectCards.svelte`, `ItemDetail.svelte`, `lib/items.ts`, `lib/state/journey.svelte.ts` |
| Header, breadcrumb label | `SiteHeader.svelte`, `Stop.svelte` + `.crumb` in `app.css` |
| Layout breakpoint (wide vs tall) | `lib/layout.ts`, `lib/state/viewport.svelte.ts` |
| Styles / text | `src/app.css`, component `<style>`; text in `content/content.en.json` |

## Large files: grep, then view a range

`primitives.ts` (~730 lines), `Objects.ts` (~380), `Engine.ts` (~300), `app.css` (~240). Never read whole. Visual tweaks (shape, positions, colors, sizes) = edit config/JSON values only; don't open `Engine.ts` unless the frame loop or public `Engine` API must change. For visual values, apply what the user gives; don't iterate by self-screenshotting (user checks in the browser).

## Conventions

- Svelte 5 runes only (`$state`, `$derived`, `$effect`, `$props`); no legacy `$:`/stores. Shared state lives in `*.svelte.ts` files.
- Engine code must not import Svelte; UI talks to it through `Engine` methods (`setProgress`, `setGroup`, `objectScreen`, `pick`, ...).
- Locales: `content.en.json`, `content.fr.json` (vous), `content.ja.json` (です・ます). Adding a locale = its JSON + `dictionaries` and `LOCALE_NAMES` in `lib/i18n/index.svelte.ts`.
- Adding an object = a node in `journey.json` **and** an `items[id]` entry in every `content.<locale>.json`. Adding a stop = `stops.ts` + `journey.json` + `stops` in every locale.
- All user-visible strings go in the content JSON, not in components.
- Performance-sensitive: particle counts per quality level in `JOURNEY_CONFIG.quality`, tiers in `capabilities.ts`. The landing never changes with quality (its pixel ratio is restored on return). Avoid per-frame allocations in `engine/` (reuse vectors/arrays); respect `reducedMotion`.
- Shaders are `.glsl` imports; shared wave/path code lives in `engine/shaders/wave.glsl`. Per-object uniforms are `vec4` arrays sized by `#define OBJECTS` (cap `MAX_OBJECTS` = 64).
- Tweakpane is a dev tool (`engine/debug.ts`); don't ship it in the default path.
- Prefer existing helpers (`damp`, `smoothstep`, `easeOutCubic` in `lib/math.ts`) over new ones.

## Don'ts

- Don't commit unless asked, and don't touch `dist/`, `screenshots/`, `test-results/` (generated, gitignored).
- Don't add dependencies without asking.

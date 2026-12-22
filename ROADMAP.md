# Roadmap

Status legend: ✅ done · 🟡 partial · ⬜ to do

| Milestone | Scope | Status |
|---|---|---|
| M0 | Landing ported from the prototype, plus intro reveal (M0b) | ✅ |
| M1 | Scroll-driven camera path, stops, nav, landing → Home | ✅ |
| M2 | Particle objects (M2a–M2f) | 🟡 done except the CV file (M2e) |
| M3 | Content, i18n, groups | 🟡 done except the review of the French text |
| M4 | Performance, fallbacks, deployment, docs | 🟡 done except deployment (GitHub repo + Pages workflow), CI and the real-device pass |

---

## M0 · Landing port ✅

### M0a · Port ✅

Port the "B · Ocean" landing from `Landing prototype · B Ocean _ A Ribbons.html` into the project, compared side by side with the prototype.

- ✅ Ocean grid + far chunk, waves, glow (`engine/landing/Ocean.ts`, `Glow.ts`, GLSL in `landing/shaders/`).
- ✅ Camera glide, Enter button, flash transition (`engine/landing/Landing.ts`).
- ✅ All landing tunables in `LANDING_CONFIG` (`engine/landing/config.ts`).
- ✅ Hero markup/CSS (`components/stops/HomeStop.svelte`).
- ✅ Tweakpane debug panel, dev builds only (`engine/debug.ts`).

### M0b · Landing intro reveal ✅

On arrival, nothing is already standing; the landing builds itself.

- ✅ The sea's points start in a cloud filling the view (warm-tinted, slowly drifting) and converge onto the grid with a slight swirl, sweeping from the horizon toward the viewer. The glow rises with them. The end state is exactly the validated look (`ocean.vert.glsl`, `Landing.reveal`).
- ✅ Once the sea has formed, the hero text fades in, then the buttons (stages `forming` → `text` → `ready`, reported by the engine into `intro.reveal`).
- ✅ All tunables in `LANDING_CONFIG.reveal` (and the debug panel, "Replay intro"). The fade-in duration is passed to CSS as `--hero-in`.
- ✅ Pointer ripples, camera parallax and Enter wait for `ready`. The buttons are `inert` until then.
- ✅ Reduced motion: no scatter, a short fade instead.
- ✅ No WebGL: the hero shows at once. While three.js is loading, the hero waits.
- ✅ Plays in full on first load only. Returning via Home/Back plays the short fade. Deep links to a stop skip it.

## M1 · Journey camera and navigation ✅

- ✅ Camera path from the prototype (`engine/path.ts`, `CameraRig.ts`).
- ✅ Stops: home, about, career, skills, projects, contact (`lib/stops.ts`). The original plan had 5 stops; Home is the 6th.
- ✅ One stop per gesture, using wheel, keys or swipe (`lib/stepper.ts`).
- ✅ Hash routing + history (`lib/router/hash.ts`).
- ✅ Header nav pill and Home icon (`SiteHeader.svelte`).
- ✅ Landing → journey flow (`lib/state/intro.svelte.ts`, `lib/navigation.ts`), including "go directly to a section".

## M2 · Particle objects 🟡

The original "detach/assemble + signature shapes" goal was split into M2a–M2d. M2e adds item kinds and reworks the About and Contact stops.

### M2a · Ocean calm, flat path, materialization, trails ✅
- ✅ Ocean calms along the road; flat path (`engine/shaders/wave.glsl`).
- ✅ Path stream ribbon with trails (`journey/Stream.ts`).
- ✅ Per-object particles assemble from and dissolve into the stream, with trails (`journey/Objects.ts`).
- ✅ Signature shape for each item (`particles/shapes/primitives.ts`, `registry.ts`; portrait via `image.ts`).

### M2b · Side layout, cards, click, hover ✅
- ✅ Objects in screen slots beside the road (`journey/layout.ts`, `JOURNEY_CONFIG.layout`).
- ✅ A card pinned under each object every frame (`ObjectCards.svelte`) and card details (`ItemDetail.svelte`).
- ✅ Click/pick and hover cursor (`Engine.pick`, `App.svelte`).
- ✅ Left text panel removed.

### M2c · Groups, token, breadcrumb, Esc, hint ✅
- ✅ Groups defined by `kids` in `journey.json` (skills: craft/engineering; projects: professional/personal).
- ✅ Group token and breadcrumb back button (`Stop.svelte`); Esc / `journey.back()`.
- ✅ Hint shown once, with pointer and touch wording.

### M2d · Adaptive quality, mobile, cleanup ✅
- ✅ Quality levels for pixel ratio, counts, trails and far ocean; FPS-based step-down (`JOURNEY_CONFIG.quality`, `Engine.adaptQuality`).
- ✅ Starting tier from `lib/capabilities.ts`.
- ✅ Wide/tall layouts (`lib/layout.ts`) and mobile card placement.
- ✅ Final cleanup.

### M2e · Item kinds, About and Contact stops 🟡

Scope: only the About and Contact stops change. Every other stop, behavior and visual stays as it is.

**Item kinds.** Content items get an optional `kind`:
- ✅ `detail` (default): clicking toggles the details inside the card, as today.
- ✅ `link`: clicking opens `href` in a new tab (`rel="noopener noreferrer"`). The card is rendered as a real `<a>`.
- ✅ `copy`: clicking copies `value` and shows a "Copied" state (`aria-live="polite"`). The object gets a ~600 ms particle pulse that reuses the hover effect. Add a fallback for when the Clipboard API is unavailable.
- ✅ `download`: clicking downloads `href` as `filename`. An empty `href` shows the card as "Coming soon".
- ✅ Card glyphs: `+` for detail (unchanged), `↗` for link, a copy glyph for copy, `↓` for download.
- ✅ Screen-reader labels state the action (e.g. "opens in a new tab").
- ✅ `autoOpen: true` on a `detail` item opens its card on arrival.

**About stop.**
- ✅ Replace the single object with 3 `detail` objects: "Profile" (fingerprint, `autoOpen`), "Approach" (compass) and "Beyond code" (open book), with 2–3 sentences each.
- ✅ Use the same placement rules as the other stops.
- ✅ Flat, icon-like shapes sway (`sway` in `journey.json`) instead of spinning.

**Contact stop.** 4 objects:
- ✅ Email (`copy`, envelope). The address is assembled at runtime from parts in the content, so it never appears as plain text in the built HTML.
- ✅ LinkedIn ("in" tile) and GitHub (branch graph) (`link`).
- 🟡 CV (`download`, résumé page). Wired up and shown as "Coming soon". Still to do: add the PDF to `public/` and set its `href` in `journey.json` (e.g. `"/Dimitri-Delbrouck-CV.pdf"`).
- ✅ At this stop, the path converges toward the horizon glow (`stream.converge` in `JOURNEY_CONFIG`).

### M2f · Mixed stops and composite group visual ✅

Scope: a stop can mix groups and simple objects, and groups get a composite look.

**Mixed stops.**
- ✅ A stop may contain group objects (with `kids`) and simple objects together. Other rules stay the same: 3–4 top-level objects per view, same side/cascade placement, same group behavior (token, breadcrumb, back, Esc).
- ✅ A group must have 2 to 4 `kids`. An experience with a single item is a simple object. Dev builds warn when a stop has more than 4 top-level objects, a group has fewer than 2 or more than 4 kids, or an item has no shape (`content/structure.ts`).
- ✅ New optional `subtitle` (text, in `content.<locale>.json`), shown on the card under the title before any click. On a group, the kid count is appended (`stops.<stop>.kidCount`, e.g. "{count} projects", else `ui.groupCount`): "2022 – now · 2 projects". Group cards keep name + `· N ›`, simple cards name + `+`.

**Composite group visual.**
- ✅ A group without `shape` is drawn as a cluster of mini versions of its kids' shapes (max 4, each spinning in its own slot), in the kids' colors, splitting the group's particle budget (`JOURNEY_CONFIG.objects.cluster`). Used by Skills and Projects.
- ✅ Opening a cluster group: it shrinks into the token (same cluster, smaller and sparser) while each kid assembles out of its mini shape instead of the stream. Back reverses it.
- ✅ A `shape` on a group overrides the composite look (used by Career: the group shrinks to the token and the kids assemble from the stream, as before).

**Career content.** Most recent first (real content and logos done since).
- ✅ Infrabel: group (kids: project management app, asset management app).
- ✅ CGI: group (2 placeholder projects).
- ✅ Mind Technology: simple object (`detail`).
- ✅ Atlas Copco: simple object (`detail`).
- ✅ Company logos as particle shapes: `logo` in `journey.json` picks up `src/assets/logos/<logo>.svg` (Infrabel, CGI, Mind Technology, Atlas Copco). The SVG needs `xmlns="http://www.w3.org/2000/svg"` and a transparent background; its opaque, non-white pixels become particles. If the file is missing or can't be decoded, the item's `shape` is shown instead (with a console error naming it). A group's logo also becomes its breadcrumb token.

**Acceptance.** ✅ Career shows 4 logo objects (2 groups with visible subtitles, 2 simple objects). Opening and closing a group works as on Skills and Projects, which now use composite clusters. Without WebGL, the list shows the subtitles and the groups' kids.

---

## M3 · Content and i18n 🟡

### M3a · Skills content, logos and levels (M3 preparation) ✅

Scope: the Skills stop only. Sets its 3 groups (content and shapes) and adds a skill level.

**Groups and items.** Groups stay clusters of their kids' mini shapes (`particles: 1500` so each mini logo stays legible).
- ✅ Frontend: Angular, Svelte, Vue.
- ✅ Backend: Django, FastAPI, Databases.
- ✅ Creative & 3D: Three.js, Blender, Godot Engine.
- ✅ Engineering group removed.
- ✅ Real detail texts and tags for every skill.

**Shapes.**
- ✅ Each skill is its logo as particles (`logo` in `journey.json`, `src/assets/logos/<logo>.svg`, monochrome paths from Simple Icons, CC0). Their `shape` is the fallback.
- ✅ Databases has no single logo: a new procedural `database` shape (stacked cylinder, `primitives.ts`).

**Level.** New optional `level` on an item in `journey.json`: `daily` (Daily use) › `experienced` (Experienced) › `familiar` (Familiar) (`SKILL_LEVELS` in `content/structure.ts`; labels in `levels` of `content.<locale>.json`).
- ✅ Shown on the card under the title, before any click: a 3-dot meter + the label, in the accent color. The label is part of the card button's description for screen readers; the meter is decorative.
- ✅ Visual cue on the object: particle density (and so brightness, with additive blending) by level (`LEVEL_PARTICLES` in `content/visuals.ts`: 1600 / 1150 / 800). An explicit `particles` still wins.
- ✅ Levels confirmed.

**Acceptance.** Skills shows 3 clusters; opening Frontend, Backend or Creative & 3D shows 3 logo objects whose cards read "NAME" + "●●● DAILY USE" (or the matching level). Without WebGL, the list shows the same level lines.

### M3b · Projects content and shapes (M3 preparation) ✅

Scope: the Projects stop only. Few projects for now, so no groups: 3 simple `detail` objects.

- ✅ Monthly Charges: Svelte PWA (offline, installable, local storage). New `phone` shape (a month's checklist of charges). Its card ends with an "Open the app ↗" link to https://lanezriel.github.io/monthly-charges-pwa/.
- ✅ This portfolio. New `browser` shape (a window framing a small particle sea).
- ✅ Video games: a project I'd like to make (Three.js, Godot, Unreal). New `gamepad` shape, drawn as a ghost.
- ✅ **Ghost.** `"ghost": true` on any item in `journey.json`: the shape is blurred with wisps rising off it (`haunt` in `shapes/registry.ts`), its color is dimmed (`GHOST_DIM` in `journey/Objects.ts`), and it gets fewer particles (`GHOST_PARTICLES` in `content/visuals.ts`).
- ✅ **Link in a detail card.** An `href` on a `detail` item adds a link at the end of its details (`ItemDetail.svelte`), labeled by the item's `linkLabel` or `ui.visit`. The card keeps its text.
- ✅ Old groups (Professional, Personal) and their placeholder projects removed. Projects lead text rewritten.

### Remaining M3

Already done during M2:
- ✅ Content-driven overlays. Each object's tree is in `journey.json` and its text in `content.<locale>.json` `items`.
- ✅ i18n layer (`lib/i18n/index.svelte.ts`), with dictionaries type-checked against `Content` and `<html lang>` synced.
- ✅ Skills groups. Projects had groups too, replaced by 3 simple objects in M3b.
- ✅ Contact items (M2e item kinds in `journey.json`).
- ✅ **Real content.** About, Career, Skills (M3a), Projects (M3b), Contact and the stop leads; shapes are final.
- ✅ **Reading order on screen.** Placement follows content order: the near row first, left then right, then the far row (`placeView` in `journey/layout.ts`); a lone last item sits alone at the top. Tall layouts: rows moved apart (`layout.tall.rows` in `JOURNEY_CONFIG`) so the far row's cards no longer cover the near row's objects (e.g. Career on mobile). The Three.js logo is no longer cut at the right edge.
- 🟡 **Project links (optional).** Links inside `detail` cards are supported (M3b; Monthly Charges has one). Still possible: repo URLs, images, and the portfolio's own repo link once the git repo exists.
- 🟡 **French and Japanese versions.** `content.fr.json` (vous) and `content.ja.json` (です・ます), registered in `dictionaries` (`lib/i18n/index.svelte.ts`) and type-checked against `Content`. `journey.json` (shapes, logos, links, email parts), tags and product / company / tool names are shared.
  - Japanese: the name stays in Latin letters everywhere; the landing shows its katakana reading under it (`person.nameReading`). `:lang(ja)` rules in `app.css` add Japanese fonts after the Latin ones, strict line breaking and tight tracking (the name, `[data-latin]`, keeps its style).
  - Counts keep their number and word together (non-breaking space; `2件` in Japanese). The nav labels never wrap, with tighter spacing on phones up to 440px wide; narrower phones scroll the pill, keeping the current stop in view.
  - ✅ Japanese text reviewed (role: フルスタックエンジニア everywhere).
  - ⬜ Review the French text.
- ✅ **Language switcher.** EN / FR / 日本語 in the top-right corner (`LanguageSwitcher.svelte`), shown once the landing is ready and during the journey. A labeled group of buttons with `aria-pressed`, each with its own `lang`. Initial locale: `?lang=` in the URL, else the saved choice (`localStorage`), else `navigator.languages`, else English. Switching saves the choice, updates `?lang=` if present, `<html lang>`, the title and the meta description.
- ✅ **Projects filter.** Not needed with 3 projects; revisit (groups or a tag filter) if the list grows.

## M4 · Performance, accessibility, shipping 🟡

Already done during M2d and earlier:
- ✅ Adaptive quality with FPS-based step-down and per-tier starting level.
- ✅ Render loop paused when the tab is hidden (`visibilitychange`).
- ✅ Three.js lazy-loaded so the HTML paints first; debug panel excluded from production.
- ✅ Boot loader: a spinner + "Loading…" (in the visitor's language) inlined in `index.html`, faded out once the scene has drawn its first frame, or right away without WebGL (`lib/boot.ts`). The text shows from the first paint (it is the page's LCP; the spinner fades in after 300 ms), and the loader is hidden, not removed, because Lighthouse drops an LCP whose node leaves the layout. No percentage: module downloads and shader compilation don't report progress. Production bundle ≈ 200 kB gzipped (app 45 kB + three.js 151 kB); the dev server is much slower on phones (unbundled modules, debug panel), so test load times with `npm run build && npm run preview -- --host`.
- ✅ Reduced motion is read at startup. The landing runs slower, journey motion and trails are off, and CSS transitions are reduced.
- ✅ No-WebGL fallback: if the engine fails, the stops are plain scrolling sections (`lib/scroll/progress.ts`), and the cards render as a nested list.
- ✅ Basic SEO meta in `index.html` (title, description, canonical, OG, theme-color).
- 🟡 **Performance pass.** Automated part done:
  - Bundle: app 45 kB + engine 150 kB gzipped (three.js, lazy); `chunkSizeWarningLimit` raised for that chunk.
  - Startup: the logo images' Zhang-Suen thinning (`lines`, only used by the removed portrait) cost ~0.9 s of main thread; removed.
  - LCP: none was reported (every text faded in from opacity 0); fixed with the boot loader text (see above).
  - Lighthouse (software WebGL, so GPU-bound numbers are pessimistic): desktop performance 79 (FCP 0.4 s, LCP 0.8 s, TBT 350 ms, CLS 0); mobile 59 (FCP 1.6 s, LCP 3.3 s, TBT 2 s under 4× CPU throttling); accessibility, best practices and SEO 100.
  - ⬜ Real devices: low-end Android, iOS Safari, integrated GPUs; tune `quality.levels` and `minFps` (checklist in the README).
- ✅ **Robustness.** On `webglcontextlost` the engine pauses its loop; on `webglcontextrestored` three.js re-uploads every buffer and shader and the engine resumes (`Engine.ts`). Not restored within 5 s: `onContextFailed` → the app drops the scene for the plain-sections fallback (`onSceneFail` in `App.svelte`). `fallback.spec.ts` covers no WebGL, loss + restore, and loss without restore.
- ⬜ **Reduced motion while running (optional).** React to `prefers-reduced-motion` changes during a session. Today it is read once.
- ✅ **Accessibility audit.** axe (WCAG 2.x) on the landing, every stop, an open card and an open group, in EN / FR / JA, plus the fallback: no violations left. Fixes:
  - Language buttons named "EN, English" / "FR, Français" (the visible label leads the name, for voice control).
  - The group back button is named after its visible label ("Back to 03 · Skills").
  - The language switcher sits in the header (banner landmark); the header name is the page's h1 during the journey (the landing's h1 is hidden there).
  - A nav jump focuses the stop's label, like an in-page anchor (reading and Tab continue from the stop).
  - Keyboard walk-through: logical order, visible focus everywhere. Contrast: card text ≥ 6:1 over the particles (95th percentile of the background, desktop and mobile).
  - ⬜ Manual screen-reader pass on devices (VoiceOver, TalkBack).
- ✅ **SEO/social extras.** `og:image` (`public/og-image.png`, 1200×630, regenerated from the landing with `npm run og-image`) with its size and alt, `twitter:card` = `summary_large_image`, `robots.txt`, `sitemap.xml` (root URL only: `?lang=` URLs share the root's canonical), and a `<noscript>` message with links (the boot loader is hidden without JS).
- ⬜ **Deployment setup.** The canonical URL targets `https://lanezriel.github.io/`. Steps:
  - ✅ local git repo (branch `main`, first commit; `.gitignore` excludes `node_modules/`, `dist/`, `screenshots/`, `test-results/` and the prototype HTML files);
  - create the GitHub repo `lanezriel.github.io` and push;
  - add a GitHub Pages workflow (`.github/workflows/deploy.yml`: `npm ci` → `npm run build` → deploy `dist/`);
  - check `base` in `vite.config.ts` (`/` for a user site).
- ✅ **Pre-publish cleanup.** Removed `assets/portrait.svg`, `PORTRAIT` in `content/visuals.ts`, the `portrait` / `bust` generators and their `SHAPES` entries, plus what only they used (the image `lines` sampling and thinning, the `crisp` flag).
- ⬜ **CI checks (optional).** Run `npm run check` and `npm run build` on push. Playwright is optional because it is slow.
- ✅ **README.md.** Overview, stack, commands, layout, content editing, adding a shape / stop / language, debug panel, quality tiers and a device checklist, robustness and accessibility, tests, deployment.

## Suggested order for what's left

1. M3: review the French text.
2. M4: GitHub repo `lanezriel.github.io` + push, GitHub Pages workflow, CI checks (`npm run check`, `npm run build`, Playwright).
3. M4: performance check on real devices and a manual screen-reader pass (README checklist).
4. Optional: more project links/images, live reduced-motion updates.

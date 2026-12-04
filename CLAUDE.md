# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A personal portfolio served by GitHub Pages as a user site (`andrewyuan.github.io`) straight from the root of `master`. There is no build step, package manager, linter or test suite: the files in the repo are the site. **Pushing to `master` deploys.**

To preview, serve the repo root with any static file server (for example `python -m http.server 8000`) and open `http://localhost:8000/`. Use a server instead of `file://`, because `projects/world-history` fetches map data at runtime. To check a change, scroll through it in a desktop window and in a narrow, phone-shaped window. Most of the homepage logic is driven by scroll position and viewport aspect ratio.

## Layout: two generations of site

- **Current homepage**: `index.html`, `main.js` and `style.css` at the root. Plain HTML, CSS and ES5-style JS. No frameworks, no dependencies besides Google Fonts. Its images are the `img/*.webp` files, and `img/og-card.png` is the link-preview image named in the Open Graph tags.
- **Legacy pages**: `projects/fifa/*.html` (2014/2018 World Cup work: D3 v3, jQuery, Google Analytics) depend on `style/` (note: `style/default.css`, not the root `style.css`), `lib/` and `img/` through `../../` relative paths. Moving these files or folders breaks them. The large PNG/JPG files in `img/` are either used by these pages or left over from the previous homepage.
- `backup/index.html` is an older homepage and nothing links to it. `projects/magnif-popup.html` and `projects/test-ajax.html` are leftover third-party demos.
- `google79c9d67c29e6b5bb.html` is the Google Search Console verification file: keep it. `sitemap.xml` lists the homepage and the project pages.

## Homepage content rules

- Never invent facts about the owner, their products, patent or employer. If new copy needs a fact you don't have, leave it out or ask.
- Leave employer (MSD) figures off the page, and keep headline statistics out of the hero.

## Homepage architecture (`main.js`)

`main.js` is a single IIFE with these parts:

1. **Particle canvas** (`#particle-canvas`, fixed behind everything).
   - 250 particles, each with three morph targets `[nebula, sphere, galaxy]`. `scrollProg` runs from 0 to 2. From 0 to 1 is nebula→sphere, from the top of the page to the How I think section (`#focus`). From 1 to 2 is sphere→galaxy, across `#focus`'s scroll runway.
   - Crossing an integer boundary calls `spawnShockwave` (the galaxy crossing fires the supernova burst).
   - The canvas draws trails with a translucent fill instead of `clearRect`. The connection pass is O(N²) per frame, so raising `N` is expensive.
   - **Pointer field:** each particle also carries a screen-space offset (`ox/oy/ovx/ovy`) that springs back to zero. The cursor swirls nearby particles, and a click anywhere outside interactive elements calls `spawnRipple`, which pushes particles and makes them glow (`glow`).
   - **Quiet zones:** elements marked `data-quiet` (hero text, About copy) get a dark pool behind them, and particles fade over them so the text stays legible.
   - **Reduced motion** (`REDUCED`): there is no animation loop. `redraw()` paints a frame on scroll and resize, and the orbit calls `kick()` to ask for one. Card tilt and ripples are off.
2. **How I think orbit** (`#focus`). A 200vh section wrapping a `position: sticky` `.focus-stage`.
   - `focusFormationProgress()` maps scroll to `p ∈ [0,1]`. While `p` rises, the six cards spiral out of the "sun" onto an elliptical ring. That part follows the scroll.
   - After that the visitor turns the ring:
     - drag or swipe with a fling (pointer capture; `touch-action: pan-y` keeps vertical scrolling)
     - click a side card
     - the `[data-orbit-go]` number buttons and the `[data-orbit-step]` arrows
     - arrow keys, Home and End while `#focus-constellation` has focus
   - `orbitRot` is continuous and springs toward `orbitTarget`. The front card is `round(orbitRot) mod NC`. `#orbit-status` (aria-live) announces the thread once the ring settles.
   - `/#thread-N` deep links (`openFromHash`) scroll to the end of the section with thread N in front.
   - **JS→CSS contract:** JS never writes `transform` directly. On each card it sets custom properties and toggles state classes, and `.focus-constellation .focus-card` in `style.css` builds the transform.
     - Card properties: `--card-x/y`, `--card-rotate-y`, `--card-scale`, `--card-opacity`, `--title-opacity`, `--body-opacity`, `--rim-opacity`, `--card-z-index`.
     - Card classes: `is-active`, `is-readable`.
     - SVG connector paths use `--path-offset` and `--path-opacity`. The container uses `--focus-sun-opacity`, and `#orbit-controls` uses `--controls-opacity`.
   - The constellation is `transform-style: flat`, so `z-index` (derived from depth) decides which card is on top.
   - JS has one layout threshold, `narrow = cw < 760`, which gives a wider, flatter ring and dimmer side cards. Card sizes and fonts come from the CSS media queries (`max-width: 900px`, `max-aspect-ratio: 10/16`, `max-height: 700px`).
   - `updateScrollProgress()` and `focusFormationProgress()` compute the same start and end scroll positions from `#focus`. Keep them in step, or the galaxy morph and the card spiral drift apart.
3. Click ripples (`spawnRipple`) fire on clicks outside links, buttons, cards, the orbit and the nav. Nav reveal after half a viewport of scroll, the typed hero tagline (`phrases` array), `.reveal` → `.visible` through IntersectionObserver (with `.reveal-delay-N` staggering), and mouse tilt on `.project-card`.

**Adding or removing a thread** means changing all of the following:
- an `<article data-focus-card="i">` in `index.html`, with its `aria-label="N of 6"`
- a matching `<path data-focus-path="i" class="focus-path focus-path-N">` and its stroke colour in CSS
- a `<button class="orbit-dot" data-orbit-go="i">` with its `aria-label`
- the counts in the wording: "of 6" in the card labels, and "Six problems" in the constellation's `aria-label`

**Repeated facts:** the job title "Head of Decision Science, Asia Pacific" appears in the `<title>`, the meta description, the Open Graph tags, the JSON-LD block, the hero and About. The first typed phrase is also hard-coded in the hero HTML. Update these together.

Image filenames containing spaces are URL-encoded (`%20`) in `src` attributes.

## Rivers of Civilization (`projects/world-history/`)

A standalone D3 v7 canvas streamgraph with its own `styles.css`. D3 and topojson come from CDNs, and the world-atlas map is fetched at runtime.

- `data.js` declares the globals `REGIONS`, `ERAS`, `CIVILIZATIONS` and `EVENTS`.
- `app.js` (an IIFE) keeps per-civilization lookup tables keyed by civ `id`:
  - `POWER`: stream weight, defaulting to 10 when missing
  - `CIV_SWIMLANE_REGIONS`: extra regions for multi-continent civs
  - `CIV_TERRITORIES`: map blob centre and radius
  - `CIV_COUNTRY_IDS`: ISO 3166-1 numeric codes filled on the map
- Adding or renaming a civilization means changing `data.js` and these tables.
- `index.html` loads `app.js?v=7` as a cache-buster. Bump the number when you change `app.js`.

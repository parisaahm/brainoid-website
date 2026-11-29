# Brainoid

A sixteen-chapter scroll experience built with React, TypeScript, Vite and a persistent WebGL2 canvas. It uses the original Brainoid logo, a brand-derived particle palette, IBM Plex Mono and original procedural Web Audio.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4173
```

## Build and serve

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

Serve `dist/` from any static web host with directory indexes. The build includes the experience and product, research, vision, investor and contact pages. The official illustrative app images load on demand from Brainoid. The site does not require a backend or service credentials.

## Implementation

- `src/particles/formations.ts` builds stable particle poses and source groups. The closing pose returns to the opening cloud.
- `choreography.ts` maps the natural scroll position to scene holds, camera moves and GPU morphs. `staging.ts` defines which small particle groups move between workspace tools, memory and processing destinations.
- `engine.ts` renders one WebGL2 canvas at an adaptive budget and projects annotation leaders into HTML and SVG. Canvas 2D provides a still drawing on scroll or interaction for reduced motion and WebGL fallback.
- Product controls are keyboard-accessible and replay the illustrated stages. Fieldwork uses fixed content, and the controls run locally in the browser.
- `src/sound.ts` and `src/sound-palette.ts` handle the continuous score and discrete action cues. Sound starts off, with a toggle on the lower right.

[Content sources](CONTENT-SOURCES.md) maps the site’s claims to Brainoid’s official product, security, research, availability and pricing pages. Browser review captures are under `qa/product-story/`.

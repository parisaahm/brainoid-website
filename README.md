# Brainoid

A scroll experience built with React, TypeScript and Vite. After the opening four scenes and the product map, the reader follows a change in a memory topic back to its source. The experimental Timenix case leads into model choice, privacy and the five-layer comparison. The closing scene uses the invitation, Mac requirements and links to alpha access and startup support from [Brainoid’s homepage](https://brainoid.io/#start).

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

Serve `dist/` from any static web host with directory indexes. The build includes the experience and product, research, vision, investor and contact pages. App captures from the supplied final Phase 3 review are bundled in `public/images/fieldwork/`. The site does not require a backend or service credentials.

## Implementation

- `src/particles/formations.ts` defines the cloud and source groups. The first scroll chapter contains two scenes, followed by chapters showing scattered and connected sources.
- `src/particles/engine.ts` renders one shared particle world. `src/particles/choreography.ts` defines the opening transitions. `src/particles/fieldwork-scroll.ts` measures the five Fieldwork chapters and synchronizes their entry, progress and exit with native scrolling. Canvas 2D provides a still drawing for reduced motion and WebGL fallback.
- Chapters pin as the reader scrolls. A Fieldwork panel taller than the available viewport releases into normal document flow so its content and controls stay reachable.
- How it works fits the diagram below the header and stops at four steps with wheel, touch, keyboard and native page scrolling. The next forward gesture after step 04 opens the following chapter. Reduced-motion mode presents the same steps with static artwork.
- The source chapter shows Memory, Notes and Speech captures. After the Timenix case, Workspace Security explains the processing options. The layer walkthrough leads into the comparison at `/#compare-by-layer`, followed by the closing invitations. The script-free reading view includes all five tables.

[Content sources](CONTENT-SOURCES.md) maps the site’s claims to Brainoid’s official product, security, research, availability and pricing pages. Browser review captures are under `qa/product-story/`.

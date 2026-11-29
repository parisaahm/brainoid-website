# Brainoid

An immersive website for Brainoid IO. Ten chapters share one WebGL2 point cloud. Original particle formations tell the story of knowledge accumulating, fragmenting, reassembling and becoming useful to an agent. The product, research, founder, investor and contact pages are accessible directly.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the Local URL printed by Vite. Run `npm run check` for TypeScript checks, `npm run build` for the production bundle, and `npm run preview` to serve that bundle locally.

## Deploy

Publish the contents of `dist/` to a static host. Serve directory requests such as `/research/` from their own `index.html`. The project expects the domain root and does not need an SPA rewrite, backend, API key, runtime environment variable, or analytics integration. Verify the five detail routes, the contact links and a direct visit to `/research/#timenix` before release.

## Experience and implementation

- `src/Home.tsx` contains the narrative, controls and local choice. `src/Details.tsx` contains the source-linked detail pages.
- `src/particles/formations.ts` gives each of up to 46,000 grains a deterministic index and a position in every formation. `engine.ts` binds two target buffers at a time and maps actual document scroll to scene transitions. `shaders.ts` interpolates in the vertex shader and shades directional flakes in the fragment shader. Native WebGL2 keeps the renderer small enough to load separately from the HTML interface.
- A single renderer reduces draw count and resolution when frames are slow, limits the starting draw count on narrow screens and pauses outside the journey or while the tab is hidden. Its lower draw ranges retain all IDs reserved for the optional choice. Under reduced motion or after WebGL failure, static 2D snapshots use the same formation data and respond to the controls.
- The optional choice is an integer in `localStorage` under `brainoid-experience-memory-v1`. It never leaves the browser and can be cleared in chapters 3 and 10. If storage is blocked it works for the current visit.
- The browser font files and [official Brainoid mark](https://brainoid.io/brand/brainoid-logo-180.png) are bundled locally. The CSS brand tokens are sampled from the mark. The interface, the WebGL shader and the static particle fallback share those colors. No Higgsfield generation or paid operation was used.
- The founder scene draws all 15 edges and 10 vertices of the [Petersen graph from Brainoid’s live solver catalogue](https://demo.brainoid.io/static/graphs/peterson.json). The two-loop layout is original to this site. The research scene uses the same particle IDs for a labelled eight-vertex example, with a highlighted cycle and dotted alternative edges. The eight-vertex example explains the problem without representing a measured run.

## Editorial sources

- Brainoid’s [product guide](https://brainoid.io/product), [security and processing rules](https://brainoid.io/security#processing), [pricing](https://brainoid.io/pricing) and [alpha page](https://brainoid.io/alpha) describe the published build and commercial offering. The site distinguishes on-device files, memory and local models from permitted external inference.
- Brainoid’s [proof page](https://brainoid.io/proof) and [VivaArc demo](https://demo.brainoid.io/) describe the experimental solver. The home animation is a schematic, and the headline result is a company-reported single example. The [Cambridge Judge listing](https://www.jbs.cam.ac.uk/ventures/timenix/) establishes Timenix’s programme participation. The case-study outcomes and estimates are attributed to the company or Timenix as appropriate.
- The founder page cites the [Companies House officer record](https://find-and-update.company-information.service.gov.uk/company/16778202/officers), [Flinders research record](https://researchnow.flinders.edu.au/en/publications/genetic-theory-for-cubic-graphs/), [ANZIAM scholarship record](https://researchnow-admin.flinders.edu.au/ws/portalfiles/portal/145342093/anziam2024.pdf) and [Baniasadi’s research profile](https://uk.linkedin.com/in/pouya-baniasadi-141a041a3). Reconfirm product availability, pricing and evidence status before future releases.

[Igloo](https://www.awwwards.com/igloo-inc-case-study) informed the use of a continuous material and sparse instrumentation. [Kalian](https://kalianlabs.com/) demonstrates a narrative carried by successive changes to one subject. [Oryzo](https://blog.lusion.co/oryzo-bts-part-1-7-concept-and-creative-direction) shows how scale shifts and precise editorial framing can make an unfamiliar premise tangible. Brainoid’s design uses warm charcoal and ivory to frame the brighter colors in the original logo, with a pleated sheet that resolves into a threaded seal.

Browser captures from the local verification are in `qa/`. The production build passed Chrome checks at desktop, tablet and mobile viewport sizes, including keyboard input, direct links, recall after reload, reduced motion and the fallback when WebGL is unavailable. One desktop run with Chrome’s software WebGL driver measured 412 ms to first contentful paint and a 26.7 ms median animation frame interval. The 60 fps target still needs verification on representative physical hardware.

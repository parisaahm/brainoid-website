# Brainoid IO

An interactive redesign of Brainoid’s public website. The home page follows the knowledge sources, the illustrative Fieldwork project, experimental evidence, levels of autonomous work and alpha access. The investor overview connects the product, published evidence and licensing model.

## Run locally

Requires Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4173
```

## Build

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

Publish the contents of `dist/` to a static host with directory indexes. Product, Proof, Why it matters, Investors, Security, Pricing and For organisations support direct links. Older research, founder and contact addresses forward visitors to the corresponding redesigned pages.

The opening brain uses adaptive WebGL2 particles, a Canvas 2D fallback and reduced-motion support. Interactive diagrams and official Fieldwork screenshots accompany the written content. The site serves images and fonts locally. Alpha requests, organisational enquiries and the live solver use Brainoid’s official destinations.

[Content sources](CONTENT-SOURCES.md)

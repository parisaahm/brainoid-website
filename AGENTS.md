# Brainoid website

Use Git over the configured SSH remote for repository operations.

Use **Brainoid IO** for the site wordmark. Source app screenshots from the **After (final GUI)** panels in the supplied `phase3-ui-review.html`. Use the captions and local files in `src/app-captures.ts` across the homepage, Product page and script-free view.

Use Brainoid’s published material, the supplied final app screens or text explicitly approved by the owner for public-facing copy. Use the source’s actual examples, decisions, quotations and comparison criteria. Keep source links alongside comparisons and distinguish the official illustrative Fieldwork project from the reported experimental Timenix deployment.

## Shared Cloudflare preview

After each change to the Brainoid website, build it, deploy the finished site to [the shared preview](https://brainoid-fieldwork-preview.equal-bay.workers.dev/), and check the changed behavior on that URL before reporting completion. If the project owner supplies another preview URL, use its existing Cloudflare account. Keep any explicit instruction to work locally or defer publication for a particular change.

Run `npm run build`, then deploy with `wrangler deploy --config wrangler.preview.jsonc` in the Cloudflare account that owns the chosen preview subdomain. When using a temporary preview, confirm that the existing local Wrangler record matches the subdomain and is still valid before adding `--temporary`. If access expires, request access to that account so links keep the same address. Use Wrangler’s local credentials and keep private claim links out of the repository.

## Repository skills

Open this repository in Codex and invoke a skill with `$skill-name`. The skill directories live under `.agents/skills/`. Ground public-facing copy and investor claims in the official Brainoid sources listed in [CONTENT-SOURCES.md](CONTENT-SOURCES.md).

| Skill | When to use it |
| --- | --- |
| `build-awwwards-quality-sites` | Set the visual direction for a marketing page, including the hero, typography and motion. |
| `scroll-world-storytelling` | Map a product story to scroll chapters and choose between video, real-time 3D and HTML. |
| `build-threejs-scroll-worlds` | Implement a continuous 3D scene with scroll-driven camera movement, transitions and fallbacks. |
| `threejs-particles` | Build or tune point clouds, particle motion, density and rendering performance. |
| `threejs-shaders` | Write or debug GLSL materials, uniforms, lighting effects and vertex deformation. |
| `presentation-creator` | Turn a product narrative into a slide sequence, slide copy and speaker notes. |
| `pitch-deck-advisor` | Draft or critique an investor pitch, including its evidence, market, traction and fundraising ask. |
| `copywriting` | Write or revise homepage hooks, product explanations and calls to action. |

All eight skills load directly from a Git checkout. Individual projects may need tools for a particular output, such as Marp for slide export. [skills-lock.json](skills-lock.json) records the source, commit and content hash for each skill. Each source owner's MIT notice is under [.agents/licenses/](.agents/licenses/).

The Kage reference demo includes Three.js r149, Onest and Noto Sans JP. Their notices are under [.agents/licenses/MengTo/](.agents/licenses/MengTo/). Its wordmark uses the demo's fallback fonts because the two upstream `Wordmark` font subsets have no identifiable license. For a local copy with the exact upstream typography, run `node .agents/scripts/install-kage-demo.mjs` with Node.js 18 or later. It prints the path to a temporary copy of the full demo.

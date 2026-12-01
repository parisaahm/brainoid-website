// Restore the upstream demo for local review, outside the tracked skill tree.
import { createHash } from 'node:crypto';
import { cp, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const commit = 'ed2b99cf64df306e24bd718c5e213450cc41a586';
const upstreamDemo = 'agent-skills/web-design/build-threejs-scroll-worlds/demo';
const stylesheet = 'secret-pathways-assets/fonts.css';
const url = `https://raw.githubusercontent.com/MengTo/Skills/${commit}/${upstreamDemo}/${stylesheet}`;
const expectedHash = '985f85a904a4096f92c06552b06f42a45973ac004af4780d68f18af65ddcc1b0';

const response = await fetch(url);
if (!response.ok) throw new Error(`Downloading the Kage stylesheet failed (HTTP ${response.status}).`);
const css = Buffer.from(await response.arrayBuffer());
if (createHash('sha256').update(css).digest('hex') !== expectedHash) {
  throw new Error('The Kage stylesheet differs from the pinned upstream file.');
}

const demo = fileURLToPath(new URL('../skills/build-threejs-scroll-worlds/demo/', import.meta.url));
const destination = await mkdtemp(join(tmpdir(), 'brainoid-kage-'));
await cp(demo, destination, { recursive: true });
await writeFile(join(destination, stylesheet), css);
console.log(join(destination, 'index.html'));

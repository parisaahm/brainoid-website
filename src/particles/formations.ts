import { cycleVertices, otherEdges } from './research-graph'
import { petersenEdges, petersenVertices } from './petersen'

// Stable index i identifies the same grain in every formation.
export const PARTICLES = 46_000
export const RECALL_PARTICLES = 320
export const TAU = Math.PI * 2
type Point = [number, number, number]

export const FORM = {
  living: 0, lifetime: 1, fragments: 2, invention: 3, models: 4,
  information: 5, memory: 6, understanding: 7, action: 8,
  ownership: 9, founder: 10, research: 11, closing: 12,
} as const
export const sceneForms = [0, 1, 2, 3, 4, 5, 9, 10, 11, 12]
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function openFold(t: number, u: number, j: number): Point {
  // A pleated sheet changes which face catches the light as it bends through space.
  const twist = 2.05 + 2.7 * t + 0.36 * Math.sin(t * 5.2)
  const width = 0.45 + 0.6 * Math.pow(Math.cos(t * 1.23), 2)
  const pleat = Math.sin(u * 45 + t * 7) * 0.036
  const cross = u * width
  return [
    2.13 * t + 0.22 * Math.sin(t * 5) + 0.54 * cross * Math.sin(twist),
    0.84 * Math.sin(t * 3.35) + 0.46 * t + cross * Math.cos(twist) + pleat,
    0.68 * Math.cos(t * 3.45) + 1.38 * cross * Math.sin(twist) + j + pleat,
  ]
}

function seal(t: number, u: number, j: number): Point {
  const twist = 2 * t + 0.6
  const rib = u * (0.72 + 0.18 * Math.cos(t * 2))
  const x = 1.74 * Math.cos(t) + rib * Math.sin(twist) * 0.75
  const y = 0.97 * Math.sin(t * 2) + 0.26 * Math.sin(t) + rib * Math.cos(twist)
  const z = 0.74 * Math.sin(t) + rib * Math.sin(twist) + j
  return [x - 0.21 * y, y + 0.23 * x, z]
}

function petersen(r: number, u: number, v: number, j: number, node: boolean): { point: Point; mark: number } {
  if (node) {
    const [x, y, z] = petersenVertices[Math.floor(r * petersenVertices.length)]
    const radius = Math.sqrt(v) * 0.034
    return { point: [x + Math.cos(u * TAU) * radius, y + Math.sin(u * TAU) * radius, z], mark: 3 }
  }
  const segment = r * petersenEdges.length
  const [from, to] = petersenEdges[Math.floor(segment)]
  const a = petersenVertices[from], b = petersenVertices[to]
  const mark = to < 5 ? 1 : from >= 5 ? 2 : 0
  const offset = segment % 1
  const t = mark === 0 ? (Math.floor(offset * 16) + u * 0.48) / 16 : offset
  return {
    point: [a[0] + (b[0] - a[0]) * t + j * 0.11, a[1] + (b[1] - a[1]) * t + j * 0.11, a[2] + (b[2] - a[2]) * t],
    mark,
  }
}

function cycle(r: number, u: number, v: number, j: number, mark: number): Point {
  const segment = r * (mark === 0 ? otherEdges.length : cycleVertices.length)
  const index = Math.floor(segment)
  if (mark === 2) {
    const [x, y] = cycleVertices[index]
    const radius = Math.sqrt(v) * 0.036
    return [x + Math.cos(u * TAU) * radius, y + Math.sin(u * TAU) * radius, 0]
  }
  const [from, to] = mark === 0 ? otherEdges[index] : [index, (index + 1) % cycleVertices.length]
  const a = cycleVertices[from], b = cycleVertices[to]
  const offset = segment % 1
  const f = mark === 0 ? (Math.floor(offset * 12) + u * 0.42) / 12 : offset
  return [a[0] + (b[0] - a[0]) * f + j * 0.11, a[1] + (b[1] - a[1]) * f + j * 0.11, 0]
}

export function buildFormations(count: number) {
  const rng = random(41141)
  const positions = Array.from({ length: 13 }, () => new Float32Array(count * 3))
  const groups = new Float32Array(count)
  const diagramMarks = new Float32Array(count * 2)
  const fragments: Point[] = [[-2.0, 1.1, -0.6], [-1.28, -1.1, 0.5], [0.36, 0.1, -0.75], [1.8, 1.05, 0.4], [2.02, -1, -0.5]]

  for (let i = 0; i < count; i++) {
    const r = rng(), u = rng(), v = rng(), w = rng(), seed = rng()
    const strip = Math.floor(u * 108) / 108 * 2 - 1 + (v - 0.5) * 0.009
    const j = (w - 0.5) * 0.10
    const t = r * TAU
    const core = seal(t, strip, j)
    const living = openFold(-1 + r * 2, strip, j)
    // Distant grains are already present at the start. The lifetime scene draws them in.
    if (seed > 0.96) {
      living[0] *= 1.2 + v * 0.35
      living[1] *= 1.25 + v * 0.38
      living[2] -= 2.0
    }
    const band = Math.floor(r * 5)
    const cluster = fragments[band]
    const angle = t * 5
    const cloudRadius = Math.sqrt(u) * 0.72
    const split: Point = [
      cluster[0] + Math.cos(angle) * cloudRadius + j * 1.1,
      cluster[1] + Math.sin(angle) * cloudRadius * (0.72 + v),
      cluster[2] + strip * 0.54,
    ]
    const layer = strip * 0.64
    const stack: Point = [Math.cos(t) * (1.98 + layer), Math.sin(t) * (0.78 + layer * 0.5) + band * 0.42 - 0.84, 0.93 * Math.sin(t + layer) + j]
    const modelSlot = seed > 0.86
    // Model-shell grains start and finish within the same population as the core.
    const models: Point = modelSlot ? [1.7 * Math.cos(t) + band * 0.43 - 0.9, 1.65 * Math.sin(t) + strip * 0.17, j + 0.6] : core
    const signal: Point = [r * 4.56 - 2.28, Math.sin(t * 2.0) * (0.28 + u * 0.95) + j, strip * 0.71 + Math.cos(t) * 0.37]
    const result: Point = [r * 4.02 - 2.01, (band - 2) * 0.39 + Math.sin(t) * 0.46 + j, strip * 0.75 + j]
    const owned: Point = seed > 0.88
      ? [2.39 * Math.cos(t), 1.58 * Math.sin(t) + j, 0.54 * Math.sin(t * 2)]
      : core.map((n) => n * 0.77) as Point
    const founder = petersen(r, u, v, j, seed > 0.82)
    const graphMark = seed < 0.23 ? 0 : seed < 0.78 ? 1 : 2
    diagramMarks[i * 2] = founder.mark
    diagramMarks[i * 2 + 1] = graphMark
    const group = i < RECALL_PARTICLES * 4 ? Math.floor(i / RECALL_PARTICLES) + 1 : 0
    groups[i] = group + (modelSlot ? 0.25 : 0)
    const closing: Point = group ? [0.41 * Math.cos(t) + 1.30, 0.29 * Math.sin(t) + 0.47, 0.5 + layer + j] : core
    const states: Point[] = [
      living, stack, split, core, models, split, stack, signal, result, owned, founder.point, cycle(r, u, v, j, graphMark), closing,
    ]
    states.forEach((point, state) => positions[state].set(point, i * 3))
  }
  return { positions, groups, diagramMarks }
}

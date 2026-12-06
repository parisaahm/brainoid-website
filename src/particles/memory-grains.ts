import { lerp, ramp } from './choreography'
import { randomSource } from './random'

export const MEMORY_ORB_RADIUS = 95
export const OPENING_SPHERE_RADIUS = 1.90
export const MEMORY_GRAIN_STRIDE = 15
export const MEMORY_GRAIN_COUNT = 64 * 138

// The original orb sectors run clockwise from notes through chat, code and meetings.
const sourceForSector = [0, 2, 3, 1] as const
const fullTurn = Math.PI * 2
const range = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const fraction = (value: number) => value - Math.floor(value)

function knotPoint(u: number, v: number) {
  const fold = Math.sin(3 * u + v * .49) * .115 + Math.cos(2 * u - v * .87) * .073
  const band = (.32 + fold) * Math.cos(v)
  const x = (.68 + band) * Math.cos(u)
  const y = (.68 + band) * Math.sin(u)
  const z = (.42 + fold) * Math.sin(v) + .135 * Math.sin(2 * u + .3)
  const horizontal = .94 * x - .34 * y
  const along = .34 * x + .94 * y
  return [horizontal * 153 + z * 40, -along * 77 - z * 130 - horizontal * 36, along * .55 - z * .44] as const
}

let grainMap: Float32Array | undefined

export function memoryGrains() {
  if (grainMap) return grainMap
  const random = randomSource(20261129)
  const grains = new Float32Array(MEMORY_GRAIN_COUNT * MEMORY_GRAIN_STRIDE)
  let index = 0
  for (let section = 0; section < 64; section++) {
    const latitudeOffset = fraction((section + .5) * .61803398875)
    for (let sample = 0; sample < 138; sample++) {
      const u = (section + .5 + (random() - .5) * .98) * fullTurn / 64
      const v = (sample + .5 + (random() - .5) * .98) * fullTurn / 138
      const [x, y, depth] = knotPoint(u, v)
      const sourcePosition = (u / fullTurn + Math.round(3 * Math.sin(v + .3)) / 60 + 1) % 1
      const source = Math.floor(sourcePosition * sourceForSector.length)
      const mark = random(), variation = random(), glint = random() > .995
      const targetDepth = depth * 2.08
      const front = ramp(targetDepth, -1.45, 1.52)
      const highlight = glint ? ramp(front, .38, .8) : 0
      const tone = range(.85 - y / 111 * .28 - x / 115 * .05 + targetDepth * .03 + (variation - .5) * .35, .37, 1.19)
      const tint = range(.15 + variation * .31 - y / 111 * .08, 0, .48)
      const fine = 1.23 + 1.88 * mark ** 4
      const bead = 7 * mark ** 74
      const perspective = 6.5 / (6.5 - targetDepth)
      const diameter = range((fine * lerp(.67, 1, .88) + bead * .88) * lerp(.84, 1.09, front) * perspective + highlight * 1.4, .7, 5.2)
      const alpha = lerp(.54 + front * .34 + variation * .10, 1, highlight * .45)

      const latitude = 2 * fraction(v / fullTurn + latitudeOffset) - 1
      const azimuth = fullTurn * (.75 - sourcePosition) + .18 * Math.sin(latitude * 3.2 + u * .54)
        + .15 * Math.sin(sourcePosition * fullTurn * 2 + .55)
      const shell = variation < .16 ? .73 + mark * .21 : 1 - .12 * mark ** 3
      const ring = Math.sqrt(1 - latitude * latitude) * shell
      const delay = .026 + .114 * fraction(u / fullTurn + .36) + (1 - (latitude + 1) / 2) * .035 + mark * .014
      // Orb xyz, knot xyz, source traits, unfold and sizing traits, final alpha.
      grains.set([ring * Math.cos(azimuth), ring * Math.sin(azimuth), latitude * shell,
        x, y, targetDepth / 1.85, source, mark, Number(glint), variation, delay, diameter, tone, tint, alpha], index)
      index += MEMORY_GRAIN_STRIDE
    }
  }
  grainMap = grains
  return grains
}

// Keep early draw-budget prefixes spread across the complete surface of each sector.
export function indexMemoryOrbSources() {
  const offsets: number[][] = [[], [], [], []]
  const grains = memoryGrains()
  for (let offset = 0; offset < grains.length; offset += MEMORY_GRAIN_STRIDE) {
    offsets[sourceForSector[grains[offset + 6]]].push(offset)
  }
  const random = randomSource(716031)
  for (const source of offsets) {
    for (let i = source.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      const offset = source[i]
      source[i] = source[j]
      source[j] = offset
    }
  }
  return offsets
}

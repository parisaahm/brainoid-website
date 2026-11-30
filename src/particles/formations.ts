export type Point = readonly [number, number, number]
type Lobe = readonly [center: Point, radii: Point]
export const COUNT = 52_000

const HERO_LOBES: readonly (readonly [Lobe, Lobe, Lobe])[] = [
  [
    [
      [-1.24, 0.29, 0.02],
      [1.22, 0.58, 0.85],
    ],
    [
      [-0.83, 0.55, -0.32],
      [0.64, 0.48, 0.78],
    ],
    [
      [-0.38, 0.14, 0.49],
      [0.94, 0.47, 0.5],
    ],
  ],
  [
    [
      [1.28, -0.12, 0.08],
      [1.23, 0.61, 0.95],
    ],
    [
      [0.94, 0.37, -0.39],
      [0.84, 0.67, 0.89],
    ],
    [
      [1.57, -0.23, 0.49],
      [0.84, 0.45, 0.63],
    ],
  ],
  [
    [
      [-0.05, 0.61, -0.66],
      [1.0, 0.73, 0.84],
    ],
    [
      [0.49, 0.41, -0.1],
      [0.75, 0.79, 0.7],
    ],
    [
      [-0.39, 0.32, -0.5],
      [0.84, 0.55, 0.75],
    ],
  ],
  [
    [
      [-1.13, -0.1, 0.61],
      [1.24, 0.57, 0.89],
    ],
    [
      [-0.7, -0.25, 1.04],
      [0.87, 0.65, 0.56],
    ],
    [
      [-0.38, 0.13, 0.83],
      [0.65, 0.64, 0.52],
    ],
  ],
  [
    [
      [0.26, -0.47, 0.78],
      [1.16, 0.58, 0.72],
    ],
    [
      [0.76, -0.49, 0.59],
      [0.79, 0.51, 0.76],
    ],
    [
      [-0.36, -0.48, 1.07],
      [0.69, 0.46, 0.54],
    ],
  ],
]
export const HERO_ANCHORS: readonly Point[] = [
  [-1.35, 0.48, 0.91],
  [1.66, -0.12, 1.08],
  [0.24, 0.84, 0.44],
  [-1.28, -0.14, 1.35],
  [0.64, -0.41, 1.32],
]
export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function place(local: Point, center: Point, stretch: Point): Point {
  return [
    center[0] + local[0] * stretch[0],
    center[1] + local[1] * stretch[1],
    center[2] + local[2] * stretch[2],
  ]
}

function volume(r: number, azimuth: number, polar: number, fold: number): Point {
  const theta = azimuth * Math.PI * 2
  const up = 2 * polar - 1
  const transverse = Math.sqrt(1 - up * up)
  const radius =
    Math.pow(r, 0.46) * (0.87 + 0.13 * Math.sin(theta * 3 + up * 2) + 0.1 * Math.cos(theta * 5 - up))
  let x = Math.cos(theta) * transverse * radius
  let y = up * radius
  let z = Math.sin(theta) * transverse * radius
  x += 0.16 * Math.sin(y * 3.4 + z * 2 + fold) * (0.44 + Math.abs(z))
  y += 0.19 * Math.sin(x * 2.8 + z * 1.2 + fold)
  z += 0.12 * Math.cos(x * 3.7 - y * 1.1)
  return [x, y, z]
}

function heroParticle(local: Point, color: number, stratum: number): Point {
  const [main, crest, fold] = HERO_LOBES[color]
  const [center, radii] = stratum < 0.54 ? main : stratum < 0.82 ? crest : fold
  const [x, y, z] = place(local, center, radii)
  // Bend nearby lobes through the same folds to break up the ridge and give the base some weight.
  const ridge = 0.17 * Math.sin(x * 3.7 + z * 1.9) + 0.09 * Math.sin(z * 5.1 - x * 2.6)
  const channel = (x - 0.18 + 0.3 * Math.sin(z * 2.1)) / 0.29
  const cleft = 0.32 * Math.exp(-channel * channel)
  const height = y + ridge - cleft
  return [x + 0.09 * Math.sin(z * 3.4 + y * 1.3), height < -0.62 ? -0.62 + (height + 0.62) * 0.63 : height, z]
}

export function makeBrain() {
  const random = randomSource(20261129)
  const points = new Float32Array(COUNT * 3)
  const traits = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) {
    const color = i % HERO_LOBES.length
    const local = volume(random(), random(), random(), color * 0.93)
    const mark = random(),
      seed = random()
    const anchor = i === color * 16
    points.set(anchor ? HERO_ANCHORS[color] : heroParticle(local, color, seed), i * 3)
    traits.set([color, anchor ? 1 : mark, seed], i * 3)
  }
  return { points, traits }
}

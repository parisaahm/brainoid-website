import { useId } from 'react'

// Each source has a broad base, a raised crest and a smaller shoulder.
type Lobe = readonly [x: number, y: number, width: number, height: number]
const formations: readonly (readonly Lobe[])[] = [
  [[-2, 4, 19, 8], [-6, -4, 11, 10], [11, 0, 10, 7]],
  [[2, 3, 19, 8], [-9, -2, 12, 10], [7, -5, 9, 7]],
  [[-2, 4, 18, 8], [-3, -5, 10, 10], [10, 0, 12, 7]],
  [[0, 3, 20, 8], [-9, -3, 12, 8], [9, -6, 9, 8]],
]
const speckSizes = [.76, 1.06, 1.33, 1.68]
const speckOpacity = [.48, .72, .89, 1]

function sampleCloud(lobes: readonly Lobe[], index: number) {
  let seed = 2731 + index * 1409
  function sample() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const paths = speckSizes.map(() => '')
  const beads: { x: number; y: number; radius: number }[] = []
  const arrivals: [number, number][] = []
  for (let i = 0; i < 290; i++) {
    const choice = sample()
    const [cx, cy, rx, ry] = lobes[choice < .46 ? 0 : choice < .78 ? 1 : 2]
    const theta = sample() * Math.PI * 2
    const radius = Math.sqrt(sample())
    const depth = Math.sqrt(1 - radius * radius)
    const nx = Math.cos(theta) * radius
    const ny = Math.sin(theta) * radius
    const fold = Math.sin(nx * 6 + depth * 4 + index) * .95
    const x = cx + nx * rx + fold
    const y = cy + ny * ry - depth * 1.4 + Math.sin(nx * 5 + index) * 1.25
    const lighting = depth * .41 - nx * .14 - ny * .26 + sample() * .51
    const bucket = Math.max(0, Math.min(3, Math.floor(lighting * 4)))
    paths[bucket] += `M${x.toFixed(1)} ${y.toFixed(1)}h.01`
    if (i % 5 === 0) arrivals.push([x, y])
    if (i % 63 === 15 && depth > .3) beads.push({ x, y, radius: 1.36 + sample() * .6 })
  }
  return { paths, beads, arrivals }
}

const clouds = formations.map(sampleCloud)
export const sourceCloudArrivals = clouds.map(({ arrivals }) => arrivals)

export function SourceParticleCloud({ index, compact }: { index: number; compact: boolean }) {
  const gradient = useId()
  const cloud = clouds[index] ?? clouds[0]
  return <g aria-hidden="true" data-source-cloud={index} transform={compact ? 'scale(.79 .86)' : 'scale(1.21 1.18)'}>
    <defs>
      <radialGradient id={gradient} cx="31%" cy="25%" r="78%">
        <stop offset="0" stopColor="#fff8e8"/>
        <stop offset=".22" stopColor="currentColor"/>
        <stop offset=".65" stopColor="currentColor"/>
        <stop offset="1" stopColor="#1c212a"/>
      </radialGradient>
    </defs>
    {cloud.paths.map((d, i) => <path key={i} d={d} fill="none" stroke="currentColor"
      strokeWidth={speckSizes[i]} strokeOpacity={speckOpacity[i]} strokeLinecap="round"/>)}
    {cloud.beads.map(({ x, y, radius }, i) =>
      <circle key={i} cx={x} cy={y} r={radius} fill={`url(#${gradient})`}/>)}
  </g>
}

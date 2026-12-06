import { useId } from 'react'
import { randomSource } from './particles/random'

type Position = readonly [number, number, number]
type GrainBed = { x: number; y: number; width: number; rise: number; height: number }

export const memoryIndexPorts = { request: [-42, -28], delivery: [45, -19], recall: [-11.5, -21.9] } as const

// The cards are seen from the side in the stack and face the reader in flight.
function selectedOutline(front: number) {
  const y = (stack: number, level: number) => stack + (level - stack) * front
  return {
    face: `M-62 ${y(-12, -21)} Q-62 ${y(-16, -26)} -57 ${y(-19, -26)} L-15 ${y(-42, -26)}` +
      ` Q-9 ${y(-45, -26)} -9 ${y(-39, -20)} V${y(-9, 3)} Q-9 ${y(-5, 8)} -14 ${y(-2, 8)}` +
      ` L-56 ${y(22, 8)} Q-62 ${y(26, 8)} -62 ${y(20, 2)} Z`,
    rim: `M-61 ${y(-12, -21)} Q-61 ${y(-16, -25)} -56 ${y(-18, -25)}` +
      ` L-15 ${y(-41, -25)} Q-10 ${y(-43, -25)} -10 ${y(-39, -20)}`,
  }
}
const { face: standingFace, rim: standingRim } = selectedOutline(0)
const standingBed: GrainBed = { x: -61, y: -16, width: 51, rise: 25, height: 38 }

const leaves = [
  { x: 0, y: 0, face: '#322831', rim: '#9d7965', grain: '#dda46f' },
  { x: 11, y: 4.6, face: '#263036', rim: '#708e96', grain: '#89b9c9' },
  { x: 22, y: 8.8, face: '#29313a', rim: '#76929d', grain: '#99bbcc' },
  { x: 43, y: 15.8, face: '#2b2638', rim: '#7d6699', grain: '#ae8bd1' },
  { x: 55, y: 20.2, face: '#292237', rim: '#765689', grain: '#9c70bd' },
] as const

function texture(seed: number, bed: GrainBed, count: number) {
  const random = randomSource(seed)
  let fine = '', flecks = ''
  for (let index = 0; index < count; index++) {
    const along = random()
    const row = random() ** 1.65
    const x = bed.x + along * bed.width
    const y = bed.y - along * bed.rise + row * bed.height
    // Favor the lit edge and retain irregular gaps across the darker face.
    if (random() < row * (.36 + .19 * Math.sin(along * 21 + seed))) continue
    const dot = `M${x.toFixed(1)} ${y.toFixed(1)}h.01`
    if (random() > .90) flecks += dot
    else fine += dot
  }
  return { fine, flecks }
}

const standingTextures = leaves.map((_, index) => texture(8183 + 263 * index, standingBed, 292))
const liftedTexture = texture(102337, standingBed, 530)

function GrainBed({ pattern, color }: { pattern: ReturnType<typeof texture>; color: string }) {
  return <g fill="none" strokeLinecap="round" stroke={color}>
    <path d={pattern.fine} strokeWidth=".53" opacity=".64"/>
    <path d={pattern.flecks} strokeWidth=".95" opacity=".83"/>
  </g>
}

export function animateMemoryCard(svg: SVGSVGElement, layer: SVGGElement, compact: boolean) {
  const source = svg.querySelector<SVGGElement>('[data-memory-leaf="selected"]')
  const route = svg.querySelector<SVGPathElement>('[data-edge="memory-employee"]')
  const receiver = svg.querySelector<SVGGElement>('[data-node="employee"]')
  const rootMatrix = svg.getScreenCTM()?.inverse()
  const sourceMatrix = source?.getScreenCTM()
  const receiverMatrix = receiver?.getScreenCTM()
  const length = route?.getTotalLength() ?? 0
  if (!source || !route || !rootMatrix || !sourceMatrix || !receiverMatrix || length < 1) return

  const box = source.getBBox()
  const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2)
  const origin = rootMatrix.multiply(sourceMatrix)
  const start = center.matrixTransform(origin)
  const end = new DOMPoint(0, -1).matrixTransform(rootMatrix.multiply(receiverMatrix))
  const startTilt = Math.atan2(origin.b, origin.a) * 180 / Math.PI
  const widthScale = Math.hypot(origin.a, origin.b)
  const heightScale = Math.hypot(origin.c, origin.d)
  const travelScale = widthScale * (compact ? .76 : .62)
  const card = source.cloneNode(true) as SVGGElement
  card.removeAttribute('class')
  // The captured source matrix already includes the pose saved by Recall.
  card.style.removeProperty('transform')
  card.removeAttribute('data-memory-leaf')
  card.querySelector('[data-memory-anchor]')?.remove()
  card.setAttribute('data-memory-transfer', '')
  card.querySelectorAll<SVGElement>('.memory-index-selected-face, .memory-index-selected-grains, .memory-index-selected-rim')
    .forEach(item => { item.style.opacity = '1' })

  const face = card.querySelector<SVGPathElement>('.memory-index-selected-face')!
  const bevel = face.previousElementSibling!
  const rim = card.querySelector<SVGPathElement>('.memory-index-selected-rim')!
  const grains = card.querySelector<SVGGElement>('.memory-index-selected-grains')!
  const clip = svg.querySelector<SVGClipPathElement>('clipPath[id$="-selected"]')!.cloneNode(true) as SVGClipPathElement
  clip.id += '-flight'
  card.prepend(clip)
  grains.setAttribute('clip-path', `url(#${clip.id})`)

  let frontFacing = false
  function turnToFront(progress: number) {
    if (frontFacing) return
    const outline = selectedOutline(progress)
    face.setAttribute('d', outline.face)
    bevel.setAttribute('d', outline.face)
    rim.setAttribute('d', outline.rim)
    clip.firstElementChild!.setAttribute('d', outline.face)
    const shear = standingBed.rise / standingBed.width * progress
    grains.firstElementChild!.setAttribute('transform', `matrix(1 ${shear} 0 1 0 ${-shear * center.x})`)
    frontFacing = progress === 1
  }

  const pointAt = (distance: number) => route.getPointAtLength(distance)
  function place(x: number, y: number, scaleX: number, scaleY: number, tilt: number, opacity = 1) {
    card.setAttribute('transform', `translate(${x} ${y}) rotate(${tilt}) scale(${scaleX} ${scaleY}) translate(${-center.x} ${-center.y})`)
    card.setAttribute('opacity', String(opacity))
  }
  const ease = (value: number) => value * value * (3 - 2 * value)
  const between = (from: number, to: number, fraction: number) => from + (to - from) * fraction
  const entry = pointAt(0)
  const exit = pointAt(length)
  const extractDuration = 390
  const travelDuration = 1040
  const settleDuration = 290
  const started = performance.now()
  const previousVisibility = source.style.visibility
  let frame = 0

  const stop = () => {
    cancelAnimationFrame(frame)
    card.remove()
    source.style.visibility = previousVisibility
  }
  function paint(now: number) {
    const elapsed = Math.max(0, now - started)
    const opening = ease(Math.min(1, elapsed / extractDuration))
    turnToFront(opening)
    if (elapsed < extractDuration) {
      const t = opening
      const lift = (compact ? 5 : 13) * Math.sin(Math.PI * t)
      place(between(start.x, entry.x, t), between(start.y, entry.y, t) - lift,
        between(widthScale, travelScale, t), between(heightScale, travelScale, t), startTilt * (1 - t))
    } else if (elapsed < extractDuration + travelDuration) {
      const distance = length * (elapsed - extractDuration) / travelDuration
      const point = pointAt(distance)
      place(point.x, point.y, travelScale, travelScale, 0)
    } else if (elapsed < extractDuration + travelDuration + settleDuration) {
      const t = ease((elapsed - extractDuration - travelDuration) / settleDuration)
      const scale = travelScale * (1 - .86 * t)
      place(between(exit.x, end.x, t), between(exit.y, end.y, t), scale, scale, 0,
        Math.min(1, (1 - t) * 2))
    } else {
      stop()
      return
    }
    frame = requestAnimationFrame(paint)
  }

  place(start.x, start.y, widthScale, heightScale, startTilt)
  layer.append(card)
  source.style.visibility = 'hidden'
  frame = requestAnimationFrame(paint)
  return stop
}

export function MemoryIndex({ position: [x, y, scale], focused, overview, recalling }: {
  position: Position; focused: boolean; overview: boolean; recalling: boolean;
}) {
  const id = `memory-index-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const darkClip = `${id}-standing`, selectedClip = `${id}-selected`, selectedShade = `${id}-turquoise`
  const [deliveryX, deliveryY] = memoryIndexPorts.delivery

  const standingLeaf = ({ x, y, face, rim, grain }: typeof leaves[number], index: number) => <g key={index} transform={`translate(${x} ${y})`}>
    <path d={standingFace} transform="translate(1.1 1.35)" fill="#101218" stroke={rim} strokeWidth=".35" opacity=".6"/>
    <path d={standingFace} fill={`url(#${id}-${index})`} stroke={rim} strokeWidth=".48"/>
    <g clipPath={`url(#${darkClip})`}><GrainBed pattern={standingTextures[index]} color={grain}/></g>
    <path d={standingRim} fill="none" stroke={grain} strokeWidth=".65" opacity=".72"/>
  </g>

  return <g className="memory-index" data-node="memory" data-focus={focused || undefined}
    data-open={recalling || undefined} data-overview={overview || undefined}
    transform={`translate(${x} ${y}) scale(${scale})`} opacity={focused || overview ? 1 : .76}>
    <defs>
      <clipPath id={darkClip}><path d={standingFace}/></clipPath>
      <clipPath id={selectedClip}><path d={standingFace}/></clipPath>
      {leaves.map(({ face }, index) => <linearGradient key={index} id={`${id}-${index}`} x1="0" y1="0" x2=".30" y2="1">
        <stop stopColor={face}/><stop offset=".58" stopColor="#1b1c26"/><stop offset="1" stopColor="#12151d"/>
      </linearGradient>)}
      <linearGradient id={selectedShade} x1="0" y1="0" x2=".28" y2="1">
        <stop stopColor="#669e97"/><stop offset=".37" stopColor="#386c65"/>
        <stop offset=".75" stopColor="#1f4341"/><stop offset="1" stopColor="#152829"/>
      </linearGradient>
    </defs>
    {leaves.slice(0, 3).map(standingLeaf)}
    <g transform="translate(33 12.3)">
      <g className="memory-index-selected" data-memory-leaf="selected">
        <path d={standingFace} transform="translate(1.1 1.35)" fill="#122525" stroke="#4a7974" strokeWidth=".6"/>
        <path className="memory-index-selected-face" d={standingFace} fill={`url(#${selectedShade})`} stroke="#7eb9b2" strokeWidth=".85"/>
        <g className="memory-index-selected-grains" clipPath={`url(#${selectedClip})`}>
          <GrainBed pattern={liftedTexture} color="#bbf1e4"/>
        </g>
        <path className="memory-index-selected-rim" d={standingRim} fill="none" stroke="#b1f0e3" strokeWidth="1.12" strokeLinecap="round"/>
        <circle data-memory-anchor="return" cx="-52.183" cy="-3.920" r=".1" fill="none" stroke="none"/>
      </g>
    </g>
    {leaves.slice(3).map((leaf, index) => standingLeaf(leaf, index + 3))}
    <circle data-memory-anchor="request" cx={memoryIndexPorts.request[0]} cy={memoryIndexPorts.request[1]} r=".1" fill="none" stroke="none"/>
    <circle data-memory-anchor="delivery" cx={deliveryX} cy={deliveryY} r=".1" fill="none" stroke="none"/>
  </g>
}

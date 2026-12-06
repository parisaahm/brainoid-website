import { groupColor } from '../knowledge'
import type { Point } from './formations'
import { randomSource } from './random'
import { particlePointer, repelOffset, type ParticlePointer } from './pointer-field'
import { pointerInPlane } from './warp-particles'

export type GrainConnectionFrame = {
  width: number
  height: number
  dpr: number
  scale: number
  linkEnds: readonly number[]
  linkProgress: readonly number[]
  linkOpacity?: readonly number[]
  flowTime?: number
  project: (point: Point) => readonly [number, number]
}

export type GrainConnectionRoute = {
  source: number
  at: (progress: number) => Point
  color?: string
  pigments?: readonly string[]
  followPath?: boolean
}

type Grain = { along: number; cross: number; radius: number; opacity: number; tone: number; keep: number }
type RoutePattern = { grains: Grain[]; beads: Grain[]; wave: number; wavePhase: number }
type RoutePoint = { x: number; y: number; nx: number; ny: number }
type PaintedGrain = Grain & { x: number; y: number }
type RoutePaint = { path: RoutePoint[]; grains: PaintedGrain[]; beads: PaintedGrain[]; size: number }

const pathSteps = 56
const fineCount = 568
const tau = Math.PI * 2
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const between = (a: number, b: number, mix: number) => a + (b - a) * mix

function pattern(source: number): RoutePattern {
  const random = randomSource(95621 + source * 12571)
  const wave = 1.82 + random() * .47
  const wavePhase = (random() - .5) * 3.4
  const drift = random() * tau
  const grains = Array.from({ length: fineCount }, (_, index) => {
    const u = (index + random()) / fineCount
    // Compress some stretches and leave others loose without an even dotted cadence.
    const along = u + .036 * Math.sin(u * tau * 3.5 + drift) * Math.sin(u * Math.PI)
    const tier = random(), offset = random() + random() - 1
    const cross = offset * (tier < .49 ? .91 : tier < .87 ? 1.72 : 2.66)
    const radius = (.20 + random() ** 2.05 * .68) * (source === 4 ? 1.10 : 1)
    const opacity = .42 + random() * .56 - Math.abs(cross) * .105
    const tone = Math.floor(random() ** .87 * 6)
    return { along, cross, radius, opacity, tone, keep: random() }
  }).sort((a, b) => a.along - b.along)
  const beadCount = 9 + Math.floor(random() * 4)
  const earlyBead = 1 + Math.floor(random() * 3), lateBead = Math.floor(beadCount * .46) + Math.floor(random() * 3)
  const beads = Array.from({ length: beadCount }, (_, index) => {
    const along = .032 + .928 * (index + .18 + .66 * random()) / beadCount
    const cross = (random() - .5) * .82
    const large = index === earlyBead || index === lateBead
    const radius = large ? 3.15 + random() * .96 : .94 + random() ** 2.2 * 2.03
    return { along, cross, radius, opacity: .76 + random() * .23, tone: 0, keep: 0 }
  })
  return { grains, beads, wave, wavePhase }
}

function palette(document: Document, color: string, source: number) {
  const rgb = [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16))
  const tint = (amount: number) => {
    const target = amount < 0 ? 0 : 255
    const channels = rgb.map(value => Math.round(between(value, target, Math.abs(amount))))
    return `rgb(${channels.join(',')})`
  }
  const accent = source >= 3 ? .09 : 0
  const fine = [-.31, -.08, 0, .13, .28, .47].map(amount => tint(amount + accent))
  // Shade the larger mineral beads once, then stamp them at any size or DPR.
  const bead = document.createElement('canvas')
  bead.width = bead.height = 40
  const context = bead.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(13, 11, 1, 21, 22, 22)
    gradient.addColorStop(0, tint(.86))
    gradient.addColorStop(.23, tint(.57))
    gradient.addColorStop(.49, tint(.18 + accent))
    gradient.addColorStop(.71, tint(-.19))
    gradient.addColorStop(1, tint(-.73))
    context.fillStyle = gradient
    context.beginPath()
    context.arc(20, 20, 19, 0, tau)
    context.fill()
  }
  return { fine, bead }
}

function routePaint(route: GrainConnectionRoute, frame: GrainConnectionFrame, stop: number, material: RoutePattern): RoutePaint {
  const center = Array.from({ length: pathSteps + 1 }, (_, index) => frame.project(route.at(stop * index / pathSteps)))
  const length = center.slice(1).reduce((sum, next, index) => sum + Math.hypot(next[0] - center[index][0], next[1] - center[index][1]), 0)
  const scale = clamp(frame.scale / 145, .44, 1.35)
  const amplitude = route.followPath ? 0 : Math.min(frame.scale * .049, length * .081)
  const path = center.map(([x, y], index) => {
    const previous = center[Math.max(0, index - 1)], next = center[Math.min(pathSteps, index + 1)]
    const dx = next[0] - previous[0], dy = next[1] - previous[1]
    const segment = Math.hypot(dx, dy) || 1
    const nx = -dy / segment, ny = dx / segment
    const along = index / pathSteps
    const mask = Math.sin(along * Math.PI) ** 1.08
    const wave = Math.sin(along * tau * material.wave + material.wavePhase)
    const fold = Math.sin(along * tau * (material.wave + 1.2) - material.wavePhase)
    const bend = amplitude * mask * (wave * .84 + fold * .20)
    return { x: x + nx * bend, y: y + ny * bend, nx, ny }
  })
  // Follow the normal of the bent line so the layered grains follow each curve.
  const shaped = path.map((point, index) => {
    const previous = path[Math.max(0, index - 1)], next = path[Math.min(pathSteps, index + 1)]
    const dx = next.x - previous.x, dy = next.y - previous.y
    const segment = Math.hypot(dx, dy) || 1
    return { ...point, nx: -dy / segment, ny: dx / segment }
  })
  const density = clamp((70 + length * 2.32) / fineCount, .22, 1)
  const spread = (route.followPath ? 3.2 : 4.95) * scale
  return {
    path: shaped, size: scale,
    grains: material.grains.filter(grain => grain.keep <= density).map(grain => placeGrain(grain, shaped, spread, material.wavePhase)),
    beads: material.beads.map(grain => placeGrain(grain, shaped, spread, material.wavePhase)),
  }
}

function placeGrain(grain: Grain, path: RoutePoint[], spread: number, phase: number): PaintedGrain {
  const { along, cross } = grain
  const distance = along * pathSteps
  const index = Math.min(pathSteps - 1, Math.floor(distance)), mix = distance - index
  const a = path[index], b = path[index + 1]
  const envelope = (.22 + .78 * Math.sin(along * Math.PI) ** .64) * (1 + .37 * (1 - along) ** 5)
  const swell = 1 + .22 * Math.sin(along * tau * 2.4 + phase)
  const offset = cross * spread * envelope * swell
  return {
    ...grain,
    x: between(a.x, b.x, mix) + between(a.nx, b.nx, mix) * offset,
    y: between(a.y, b.y, mix) + between(a.ny, b.ny, mix) * offset,
  }
}

function revealOpacity(along: number, reveal: number) {
  return reveal === 1 ? 1 : clamp((reveal - along) * 28, 0, 1)
}

function geometryKey(frame: GrainConnectionFrame, routes: readonly GrainConnectionRoute[]) {
  const { width, height, dpr, scale, linkEnds, project } = frame
  const points = routes.map((route, index) => {
    const end = clamp(linkEnds[index] ?? 0, 0, 1)
    const projected = [0, end * .5, end].map(t => project(route.at(t)).map(value => Math.round(value * 8)).join(','))
    return `${Math.round(end * 10000)}:${projected.join('/')}`
  })
  return `${width}:${height}:${dpr}:${Math.round(scale * 8)}:${points.join(';')}`
}

// Time advances from each source (path[0]) toward its contact on the orb. The
// short, uneven tail makes the direction legible even between two nearby frames.
function drawCurrent(ctx: CanvasRenderingContext2D, route: RoutePaint, pigment: ReturnType<typeof palette>,
  reveal: number, time: number, routeIndex: number, pointer?:ParticlePointer) {
  const size = .64 + route.size * .57
  for (let packet = 0; packet < 2; packet++) {
    const head = (time / (2.65 + routeIndex * .14) + routeIndex * .213 + packet * .53) % 1
    for (let tail = 5; tail >= 0; tail--) {
      const along = head - tail * (.008 + tail * .0009)
      if (along <= 0 || along >= reveal) continue
      const t = along * pathSteps, step = Math.floor(t), mix = t - step
      const a = route.path[step], b = route.path[step + 1]
      const offset = tail === 0 ? 0 : Math.sin(tail * 2.7 + routeIndex + packet) * size * (1.1 + tail * .2)
      let x = between(a.x,b.x,mix) + a.nx * offset
      let y = between(a.y,b.y,mix) + a.ny * offset
      if(pointer){
        const [dx,dy]=repelOffset(x-pointer.x,y-pointer.y,pointer.radius,pointer.strength,along)
        x+=dx; y+=dy
      }
      const fade = clamp(along / .035,0,1) * clamp((1-along) / .045,0,1) * revealOpacity(along,reveal)
      ctx.globalAlpha = fade * (1 - tail * .115)
      const radius = size * (tail === 0 ? 3.35 : 1.96 - tail * .21)
      if (tail === 0) {
        ctx.drawImage(pigment.bead,x-radius,y-radius,radius*2,radius*2)
      } else {
        ctx.fillStyle = pigment.fine[tail < 3 ? 5 : 4]
        ctx.beginPath()
        ctx.arc(x,y,radius,0,tau)
        ctx.fill()
      }
    }
  }
}

export function createGrainConnections(canvas: HTMLCanvasElement, routes: readonly GrainConnectionRoute[],
  flowCanvas?: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) return null
  const ctx = context
  const flow = flowCanvas?.getContext('2d')
  const patterns = routes.map(route => pattern(route.source))
  const palettes = routes.map(route => [route.color ?? groupColor(route.source), ...(route.pigments ?? [])]
    .map(color => palette(canvas.ownerDocument, color, route.source)))
  let layoutKey = '', renderKey = ''
  let paints: RoutePaint[] = []

  function clear() {
    if (flowCanvas && !flowCanvas.hidden) {
      flow?.clearRect(0,0,flowCanvas.width,flowCanvas.height)
      flowCanvas.hidden = true
    }
    if (!renderKey) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
    renderKey = ''
  }

  function draw(frame: GrainConnectionFrame) {
    const { width, height, dpr } = frame
    const reveal = routes.map((_, index) => (frame.linkEnds[index] ?? 0) > 0
      ? clamp(frame.linkProgress[index] ?? 0, 0, 1) : 0)
    if (width <= 0 || height <= 0 || !reveal.some(value => value > 0)) {
      clear()
      return
    }

    const geometry = geometryKey(frame, routes)
    const emphasis = frame.linkOpacity?.map(value => Math.round(value * 1000)).join('/') ?? ''
    if (geometry !== layoutKey) {
      paints = routes.map((route, index) => routePaint(route, frame, clamp(frame.linkEnds[index] ?? 0, 0, 1), patterns[index]))
      layoutKey = geometry
    }
    let pointer:ParticlePointer|undefined
    if(particlePointer.sample().strength>0){
      const box=canvas.getBoundingClientRect()
      const p=pointerInPlane(box.left,box.top,box.width/width)
      // Keep the cached strands intact when a pointer only passes through empty diagram space.
      if(p && paints.some(paint=>paint.path.some(point=>(point.x-p.x)**2+(point.y-p.y)**2<(p.radius+20*paint.size)**2))) pointer=p
    }
    const pointerKey=pointer?`${pointer.x.toFixed(1)},${pointer.y.toFixed(1)},${pointer.radius.toFixed(2)},${pointer.strength.toFixed(3)}`:''
    const drawing = `${geometry}:${reveal.map(value => Math.round(value * 1000)).join('/')}:${emphasis}:${pointerKey}`

    const px = Math.max(1, Math.round(width * dpr)), py = Math.max(1, Math.round(height * dpr))
    // Keep the textured strands cached. Only the travelling grains need painting at rest.
    if (flow && flowCanvas && frame.flowTime !== undefined) {
      flowCanvas.hidden = false
      if (flowCanvas.width !== px || flowCanvas.height !== py) {
        flowCanvas.width = px
        flowCanvas.height = py
      }
      flow.setTransform(px/width,0,0,py/height,0,0)
      flow.clearRect(0,0,width,height)
      for (let i = 0; i < paints.length; i++) {
        if (reveal[i] > 0) drawCurrent(flow,paints[i],palettes[i][0],reveal[i],frame.flowTime,i,pointer)
      }
      flow.globalAlpha = 1
    } else if (flowCanvas && !flowCanvas.hidden) {
      flow?.clearRect(0,0,flowCanvas.width,flowCanvas.height)
      flowCanvas.hidden = true
    }
    if (drawing === renderKey) return
    if (canvas.width !== px || canvas.height !== py) {
      canvas.width = px
      canvas.height = py
    }
    ctx.setTransform(px / width, 0, 0, py / height, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const position=(grain:PaintedGrain)=>{
      if(!pointer)return grain
      const [dx,dy]=repelOffset(grain.x-pointer.x,grain.y-pointer.y,pointer.radius,pointer.strength,grain.keep)
      return dx===0 && dy===0 ? grain : {x:grain.x+dx,y:grain.y+dy}
    }
    for (let index = 0; index < paints.length; index++) {
      const progress = reveal[index]
      if (progress <= 0) continue
      const paint = paints[index], pigments = palettes[index]
      const opacity = clamp(frame.linkOpacity?.[index] ?? 1, 0, 1)
      const pigment = (grain: Grain) => {
        const fraction = (grain.along * 19 + grain.keep) % 1
        return pigments[pigments.length > 1 && fraction > .45 ? 1 + Math.min(pigments.length - 2,
          Math.floor((fraction - .45) / .55 * (pigments.length - 1))) : 0]
      }
      const { grains, beads } = paint
      for (const grain of grains) {
        if (grain.along >= progress) break
        const { x, y } = position(grain)
        const radius = grain.radius * (.47 + .53 * paint.size)
        ctx.fillStyle = pigment(grain).fine[grain.tone]
        ctx.globalAlpha = opacity * grain.opacity * revealOpacity(grain.along, progress)
        if (radius < .39) ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        else {
          ctx.beginPath()
          ctx.arc(x, y, radius, 0, tau)
          ctx.fill()
        }
      }
      for (const grain of beads) {
        if (grain.along >= progress) break
        const { x, y } = position(grain)
        const radius = grain.radius * paint.size
        ctx.globalAlpha = opacity * grain.opacity * revealOpacity(grain.along, progress)
        ctx.drawImage(pigment(grain).bead, x - radius, y - radius, radius * 2, radius * 2)
      }
      // The shared endpoints are supported by small grains where the stream meets each surface.
      ctx.fillStyle = pigments[0].fine[2]
      ctx.globalAlpha = opacity * .72
      for (const point of progress === 1 ? [paint.path[0], paint.path[pathSteps]] : [paint.path[0]]) {
        const radius = .49 * paint.size
        ctx.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2)
      }
    }
    ctx.globalAlpha = 1
    renderKey = drawing
  }

  return { draw, clear }
}

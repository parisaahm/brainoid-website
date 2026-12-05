import { SCENE } from '../content'
import { SOURCES } from '../knowledge'
import { clamp, lerp, ramp } from './choreography'
import { type makeCloud, type Point } from './formations'
import { memoryLandings, type MemoryLanding } from './memory-field-landings'

type Project = (point: Point) => readonly [number, number]
type Color = readonly [number, number, number]
type Strand = { departure: Point; arrival: MemoryLanding; targetColor: Color; depth: number }
const atRest = { opacity: 1, settling: false }

function channels(hex: string): Color {
  const color = Number.parseInt(hex.slice(1), 16)
  return [(color >> 16) & 255, (color >> 8) & 255, color & 255]
}

export function createMapHandoff(track: HTMLElement, cloud: ReturnType<typeof makeCloud>) {
  const section = track.querySelector<HTMLElement>('#how-it-works')
  if (!section) return null
  const chapter = section
  const diagrams = [...chapter.querySelectorAll<SVGSVGElement>('.how-it-figure .memory-stream')]
    .map(graphic => ({
      graphic,
      memory: graphic.querySelector<SVGGElement>('[data-memory-field]'),
    }))
  const surface = diagrams.find(({ memory }) => memory)?.memory?.querySelector('image')
  if (!surface) return null
  const texture = new Image()
  texture.src = surface.href.baseVal
  const textureBounds = [surface.x.baseVal.value, surface.y.baseVal.value,
    surface.width.baseVal.value, surface.height.baseVal.value] as const

  const departures: { position: Point; depth: number }[][] = SOURCES.map(() => [])
  const palette = SOURCES.map(({ color }) => channels(color))
  const pose = cloud.poses[SCENE.connected]
  const sharedCenter = cloud.anchors[SCENE.connected][2]
  const sourceEdge: Point = [sharedCenter[0] + .74, sharedCenter[1], sharedCenter[2]]
  const expected = memoryLandings.reduce((sum, points) => sum + points.length, 0)
  // The original grain keeps its source color as it travels to the corresponding fold.
  let sampled = 0
  for (let i = 2; i < cloud.librarySources.length && sampled < expected; i += 19) {
    if (cloud.traits[i * 4] !== 2) continue
    const source = cloud.librarySources[i]
    const group = departures[source]
    if (group.length >= memoryLandings[source].length) continue
    const offset = i * 3
    group.push({ position: [pose[offset], pose[offset + 1], pose[offset + 2]], depth: cloud.traits[i * 4 + 2] })
    sampled++
  }
  const strands: Strand[][] = departures.map((points, source) => {
    const angle = ({ position: [x, y] }: (typeof points)[number]) => Math.atan2(sharedCenter[1] - y, x - sharedCenter[0])
    const landings = [...memoryLandings[source]].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
    return points.sort((a, b) => angle(a) - angle(b)).map(({ position, depth }, i) => ({
      departure: position, depth, arrival: landings[i], targetColor: channels(landings[i][3]),
    }))
  })

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  canvas.className = 'how-handoff-visual'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true
  track.append(canvas)

  let start = 0
  let lastHash = location.hash
  let approach: { phase: number; crossedAt?: number } | null = null
  let settling: { time: number; from: number } | null = null

  function clear() {
    if (canvas.hidden) return
    canvas.hidden = true
    chapter.removeAttribute('data-handoff')
    chapter.style.removeProperty('--how-handoff-source-opacity')
  }

  return {
    measure(header: number) {
      start = chapter.getBoundingClientRect().top + scrollY - header
    },
    draw(now: number, y: number, width: number, height: number, header: number, enabled: boolean, project: Project) {
      const travel = Math.max(1, (height - header) * .78)
      const progress = clamp(1 + (y - start) / travel)
      const fragmentChanged = lastHash !== location.hash
      lastHash = location.hash
      if (!enabled || fragmentChanged) approach = null
      else if (y < start) {
        approach = y >= start - travel * 1.28 && progress < .92 ? { phase: progress } : null
      } else if (y - start < 4 && approach) {
        // A wheel tick can reach 01 before the handoff visibly started. Carry the
        // near approach over that jump without pausing or changing scroll input.
        if (approach.crossedAt === undefined || now - approach.crossedAt < 320) {
          settling = { time: now, from: Math.max(.48, approach.phase) }
        }
        approach = null
      } else if (approach) {
        approach.crossedAt ??= now
        if (now - approach.crossedAt >= 320) approach = null
      }
      if (!enabled || progress < 1 || y - start >= 4 || fragmentChanged) settling = null
      const phase = settling ? lerp(settling.from, 1, ramp(now, settling.time, settling.time + 230)) : progress
      if (!enabled || fragmentChanged || phase <= 0 || phase >= 1) {
        settling = null
        clear()
        return atRest
      }

      const visible = diagrams.find(({ graphic }) => graphic.getBoundingClientRect().width > 0)
      const target = visible?.memory?.getScreenCTM()
      if (!visible || !target) {
        clear()
        return atRest
      }
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      canvas.hidden = false
      chapter.toggleAttribute('data-handoff', true)
      ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.lineCap = 'round'
      const [centerX, centerY] = project(sharedCenter)
      const t = ramp(phase, .08, .88)
      const arc = Math.sin(Math.PI * t)
      const pivotX = lerp(centerX, target.e, t)
      const lift = Math.min(height * .075, Math.hypot(target.e - centerX, target.f - centerY) * .13)
      const pivotY = lerp(centerY, target.f, t) - lift * arc
      const compression = 1 - arc * .08
      const rotation = arc * .13
      const cos = Math.cos(rotation)
      const sin = Math.sin(rotation)
      const textureReady = texture.complete && texture.naturalWidth > 0
      const volume = ramp(phase, .19, .65)
      const fieldScale = Math.hypot(target.a, target.b)
      const visibility = ramp(phase, .035, .29) * (1 - ramp(phase, .62, .92))

      if (textureReady) {
        // The moving volume becomes the exact SVG placement before the overlay is removed.
        const [edgeX, edgeY] = project(sourceEdge)
        const startScale = Math.hypot(edgeX - centerX, edgeY - centerY) / 172
        ctx.save()
        ctx.globalAlpha = volume
        ctx.translate(pivotX, pivotY)
        ctx.rotate(rotation)
        ctx.scale(compression, compression)
        ctx.transform(lerp(startScale, target.a, t), target.b * t, target.c * t, lerp(startScale, target.d, t), 0, 0)
        ctx.drawImage(texture, ...textureBounds)
        ctx.restore()
      }

      for (const [source, points] of strands.entries()) {
        const color = SOURCES[source].color
        ctx.strokeStyle = color
        const [red, green, blue] = palette[source]
        for (const [index, { departure, arrival, targetColor, depth }] of points.entries()) {
          const [x, y] = project(departure)
          const [localX, localY, diameter] = arrival
          const planeX = target.a * localX + target.c * localY
          const planeY = target.b * localX + target.d * localY
          const offsetX = lerp(x - centerX, planeX, t) * compression
          const offsetY = lerp(y - centerY, planeY, t) * compression
          const px = pivotX + cos * offsetX - sin * offsetY
          const py = pivotY + sin * offsetX + cos * offsetY
          if (index % 4 === 0 && arc > .11) {
            const dx = target.e + planeX - x
            const dy = target.f + planeY - y - Math.PI * Math.cos(Math.PI * t) * lift
            const tail = arc * lerp(3, 7, depth) / Math.max(1, Math.hypot(dx, dy))
            ctx.globalAlpha = visibility * (.20 + depth * .31)
            ctx.lineWidth = .65 + depth * .3
            ctx.beginPath()
            ctx.moveTo(px - dx * tail, py - dy * tail)
            ctx.lineTo(px, py)
            ctx.stroke()
          }
          const [targetRed, targetGreen, targetBlue] = targetColor
          ctx.fillStyle = `rgb(${Math.round(lerp(red, targetRed, t))} ${Math.round(lerp(green, targetGreen, t))} ${Math.round(lerp(blue, targetBlue, t))})`
          ctx.globalAlpha = visibility * (.41 + depth * .55)
          ctx.beginPath()
          ctx.arc(px, py, lerp(lerp(.52, 1.55, depth), diameter * fieldScale / 2, t), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
      const memoryOpacity = textureReady ? 1 - ramp(phase, .015, .21) : 1
      chapter.style.setProperty('--how-handoff-source-opacity', memoryOpacity.toFixed(3))
      const backgroundOpacity = textureReady ? 1 - volume : 1 - ramp(phase, .27, .88)
      return { opacity: backgroundOpacity, settling: settling !== null }
    },
    reset() {
      settling = null
      approach = null
      clear()
    },
    dispose() {
      clear()
      canvas.remove()
    },
  }
}

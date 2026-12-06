import { clamp, lerp, ramp } from './choreography'
import { CONNECTED_ORB_CENTER, type Point } from './formations'
import { createMemoryOrb, MEMORY_ORB_RADIUS } from './memory-orb'
import { particlePointer } from './pointer-field'
import { warpParticlePixels } from './warp-particles'

type Project = (point: Point) => readonly [number, number]
type Approach = { phase: number; crossedAt?: number }
type Settle = { time: number; from: number; duration: number }
const atRest = { opacity: 1, settling: false, replacesCore: false }
const staticMap = { opacity: 0, settling: false, replacesCore: false }

export function createMapHandoff(track: HTMLElement) {
  const section = track.querySelector<HTMLElement>('#how-it-works')
  if (!section) return null
  const chapter = section
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d',{willReadFrequently:true})
  if (!context) return null
  const ctx = context
  const orb = createMemoryOrb()
  canvas.className = 'how-handoff-visual'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true
  track.append(canvas)

  let start = 0
  let lastHash = location.hash
  let approach: Approach | null = null
  let settling: Settle | null = null
  let landingTarget: SVGGElement | undefined
  let reverseScale = 1
  let styledPhase: number | null = null
  let styledConceal = 0

  function styleFlight(phase: number | null, conceal: number) {
    if (styledPhase !== phase) {
      if ((styledPhase === null) !== (phase === null)) chapter.toggleAttribute('data-handoff', phase !== null)
      if (phase === null) chapter.style.removeProperty('--how-handoff-phase')
      else chapter.style.setProperty('--how-handoff-phase', String(phase))
      styledPhase = phase
    }
    if (styledConceal !== conceal) {
      if (conceal > 0) chapter.style.setProperty('--how-handoff-source-opacity', String(1 - conceal))
      else chapter.style.removeProperty('--how-handoff-source-opacity')
      styledConceal = conceal
    }
  }

  function clear() {
    if (canvas.hidden) return
    canvas.hidden = true
    styleFlight(null, 0)
  }

  function reset() {
    approach = null
    settling = null
    reverseScale = 1
    clear()
  }

  function settlePhase({ time, from, duration }: Settle, now: number) {
    return lerp(from, 1, ramp(now, time, time + duration))
  }

  function flightPhase(now: number, y: number, raw: number) {
    if (y < start) {
      const phase = clamp(raw)
      // If a reader reverses during the final wheel settle, resume from the
      // visible point in the flight.
      if (settling) reverseScale = phase > 0 ? Math.min(1, settlePhase(settling, now) / phase) : 1
      else if (raw <= 0) reverseScale = 1
      settling = null
      return phase * reverseScale
    }

    if (y - start < 4 && approach) {
      if (approach.crossedAt === undefined || now - approach.crossedAt < 320) {
        settling = { time: now, from: approach.phase, duration: lerp(340, 125, approach.phase) }
      }
      approach = null
    } else if (y - start >= 4) {
      settling = null
      if (approach) {
        approach.crossedAt ??= now
        if (now - approach.crossedAt >= 320) approach = null
      }
    }

    const phase = settling ? settlePhase(settling, now) : 1
    if (phase >= 1) {
      settling = null
      reverseScale = 1
    }
    return phase
  }

  function draw(now: number, y: number, width: number, height: number, header: number, enabled: boolean,
    project: Project, reducedMotion = false, orbRadius = 83, connectedProgress = 1) {
    const hashChanged = lastHash !== location.hash
    lastHash = location.hash
    if (!enabled || hashChanged) {
      reset()
      if (!enabled || y >= start) return atRest
    }
    const usableHeight = height - header
    const span = Math.max(1, usableHeight * .78)
    const raw = 1 + (y - start) / span
    const mapInView = y >= start - usableHeight
    if (reducedMotion) {
      approach = null
      settling = null
      reverseScale = 1
      // Leave both prior-scene layers together when the static diagram enters.
      if (mapInView) {
        clear()
        return staticMap
      }
    }
    const phase = reducedMotion ? 0 : flightPhase(now, y, raw)
    const alpha = reducedMotion ? 1 : ramp(connectedProgress, .04, .30)
    if (phase >= 1 || alpha <= 0) {
      clear()
      return atRest
    }

    const isFlight = phase > 0 || settling !== null
    const [originX, originY] = project(CONNECTED_ORB_CENTER)
    const originScale = orbRadius / MEMORY_ORB_RADIUS
    let x = originX, visualY = originY, scale = originScale
    let arrived = 0
    if (isFlight) {
      // A selected scene can replace its SVG. Reacquire the rendered step-one sphere.
      if (!landingTarget?.isConnected || landingTarget.getBoundingClientRect().width <= 0) {
        landingTarget = [...chapter.querySelectorAll<SVGGElement>('.how-it-figure .memory-stream [data-memory-field]')]
          .find(node => node.getBoundingClientRect().width > 0)
      }
      const target = landingTarget?.getScreenCTM()
      if (!target) {
        clear()
        return mapInView ? staticMap : atRest
      }
      const travel = ramp(phase, .18, .92)
      const arc = Math.sin(Math.PI * travel)
      x = lerp(originX, target.e, travel)
      visualY = lerp(originY, target.f, travel) - arc * Math.min(28, height * .036)
      scale = lerp(originScale, Math.hypot(target.a, target.b), travel) * (1 + .08 * arc)
      // Exchange the two textures only after both spheres share the same center and scale.
      arrived = ramp(phase, .92, 1)
    }

    const dpr = Math.min(devicePixelRatio || 1, 1.5)
    const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr)
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }
    ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.globalAlpha = alpha * (1 - arrived)
    const drawn = orb.draw(ctx, 0, x, visualY, scale, reducedMotion ? 0 : now / 1000)
    if (!drawn) {
      approach = null
      clear()
      return atRest
    }
    const cursor=particlePointer.sample()
    if(cursor.strength>0 && Math.hypot(cursor.x-x,cursor.y-visualY)<scale*MEMORY_ORB_RADIUS+cursor.radius){
      warpParticlePixels(ctx,cursor.x*dpr,cursor.y*dpr,cursor.radius*dpr,cursor.strength)
    }

    canvas.hidden = false
    if (!reducedMotion && y < start) approach = phase < .96 ? { phase } : null
    // Apply the stage styling by the time even the map's leading edge enters.
    const incoming = !reducedMotion && (mapInView || isFlight)
    styleFlight(incoming ? phase : null, reducedMotion ? 0 : ramp(raw, -.15, .10) * (1 - arrived))
    const amount = ramp(phase, .075, .64)
    return { opacity: 1 - ramp(amount, .06, .83), settling: settling !== null, replacesCore: true }
  }

  return {
    ready: orb.ready,
    measure(header: number) {
      start = chapter.getBoundingClientRect().top + scrollY - header
    },
    draw,
    reset,
    dispose() {
      reset()
      orb.dispose()
      canvas.remove()
    },
  }
}

import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { EMPLOYEES } from './knowledge'
import { animateMemoryCard, MemoryIndex, memoryIndexPorts } from './MemoryIndex'
import { createGrainConnections } from './particles/grain-connections'
import { particlePointer, repelOffset } from './particles/pointer-field'
import { pointerInPlane, warpParticlePixels } from './particles/warp-particles'

type ApplicationEdge = `application-${1 | 2 | 3 | 4}`
type Edge = 'hub-memory' | 'hub-employee' | 'memory-employee' | ApplicationEdge
type Point = readonly [number, number]
type NodePosition = readonly [number, number, number]
type Route = { name: Edge; path: string; returnPath?: string; color: string; pigments?: readonly string[] }
type Cue = { edge: Edge; delay: number; reverse?: boolean; duration?: number; lane?: number }

const ink = '#edeeee'
const muted = '#b6b8c2'
const surface = '#101216'
const memoryInk = '#8fe1d8'
const employeeInk = '#c6a0df'
const applicationInks = ['#75d9e4', '#a0d8c1', '#d5aeef', '#f1bc80'] as const
const applicationEdges: readonly ApplicationEdge[] = ['application-1', 'application-2', 'application-3', 'application-4']
const applications = EMPLOYEES.map(({ label }, index) => ({
  name: applicationEdges[index], label, color: applicationInks[index],
}))
const compactApplicationLabels = [['Email', 'Assistant'], ['24/7 IT', 'Monitoring'], ['Customer', 'Service'], ['Co-Scientist']] as const

const employeeExchange: readonly Cue[] = [
  { edge: 'hub-employee', delay: 0, duration: 1600, lane: -3.5 },
  { edge: 'hub-employee', delay: 0, duration: 1600, lane: 3.5, reverse: true },
]
const stepCues: readonly Cue[][] = [
  [],
  [{ edge: 'hub-memory', delay: 0 }, { edge: 'hub-memory', delay: 1100, reverse: true }],
  [...employeeExchange, { edge: 'memory-employee', delay: 420 }],
  applicationEdges.map((edge, index) => ({ edge, delay: index * 160 })),
]

function indexPort([x, y, scale]: NodePosition, [dx, dy]: Point) {
  return `${(x + dx * scale).toFixed(2)} ${(y + dy * scale).toFixed(2)}`
}

// The four branches separate in row order and share a horizontal approach to their labels.
function applicationFan([startX, midY]: Point, portGap: number, outputs: readonly Point[]): Route[] {
  return applications.map(({ name, color }, index) => {
    const [endX, endY] = outputs[index]
    const startY = midY + (index - (outputs.length - 1) / 2) * portGap
    const span = endX - startX
    const firstX = startX + span * .23
    const firstY = startY + (endY - startY) * .64
    const shoulderX = startX + span * .36
    const landingX = startX + span * .72
    return { name, color, path: `M${startX} ${startY} C${firstX} ${firstY} ${shoulderX} ${endY} ${landingX} ${endY} H${endX}` }
  })
}

const wideMemory: NodePosition = [515, 102, 1.08]
const wideOutputs: readonly Point[] = [[1004, 74], [1004, 132], [1004, 190], [1004, 248]]
const wideIntake = 'M275 103 C317 75 389 71 448 71'
const wideRoutes: Route[] = [
  {
    name: 'hub-memory', path: `${wideIntake} Q459 71 ${indexPort(wideMemory, memoryIndexPorts.request)}`,
    returnPath: `${wideIntake} C473 71 486 75 ${indexPort(wideMemory, memoryIndexPorts.recall)}`, color: memoryInk,
    pigments: ['#ee823d', '#4fbbc6', '#c82e76', '#b25cc9'],
  },
  {
    name: 'hub-employee', path: 'M266 233 C414 322 565 314 742 166', color: '#baa1cd',
    pigments: ['#987cba', '#729ea9'],
  },
  { name: 'memory-employee', path: `M${indexPort(wideMemory, memoryIndexPorts.delivery)} C593 89 624 94 655 112 S700 143 742 157`, color: employeeInk },
  ...applicationFan([789, 161], 1.6, wideOutputs),
]

const compactMemory: NodePosition = [150, 70, .53]
const compactOutputs: readonly Point[] = [[246, 65], [246, 102], [246, 139], [246, 176]]
const compactIntake = 'M87 77 C98 62 109 56 121 55'
const compactRoutes: Route[] = [
  {
    name: 'hub-memory', path: `${compactIntake} Q125 55 ${indexPort(compactMemory, memoryIndexPorts.request)}`,
    returnPath: `${compactIntake} C131 55 137 56 ${indexPort(compactMemory, memoryIndexPorts.recall)}`, color: memoryInk,
    pigments: ['#ee823d', '#4fbbc6', '#c82e76', '#b25cc9'],
  },
  {
    name: 'hub-employee', path: 'M85 125 C117 149 146 149 182 123', color: '#baa1cd',
    pigments: ['#987cba', '#729ea9'],
  },
  { name: 'memory-employee', path: `M${indexPort(compactMemory, memoryIndexPorts.delivery)} C183 68 182 80 185 91 S189 106 192 111`, color: employeeInk },
  ...applicationFan([213, 120.5], 1, compactOutputs),
]

const layouts = {
  wide: {
    viewBox: '0 0 1240 365', size: [1240, 365], sphere: [188, 148, 1.27], memory: wideMemory, employee: [764, 159, .95],
    routes: wideRoutes, outputs: wideOutputs, markers: [[393, 15], [659, 239], [1007, 26]],
  },
  compact: {
    viewBox: '0 0 364 218', size: [364, 218], sphere: [54, 98, .44], memory: compactMemory, employee: [196, 119, .62],
    routes: compactRoutes, outputs: compactOutputs, markers: [[84, 15], [89, 156], [245, 32]],
  },
} as const satisfies Record<string, {
  viewBox: string; size: Point; sphere: NodePosition; memory: NodePosition; employee: NodePosition;
  routes: Route[]; outputs: readonly Point[]; markers: readonly Point[];
}>

function transform([x, y, scale]: NodePosition) {
  return `translate(${x} ${y}) scale(${scale})`
}

function Label({ value, at: [x, y], size, secondary = false, centered = false }: {
  value: string; at: Point; size: number; secondary?: boolean; centered?: boolean;
}) {
  return <text x={x} y={y} fontSize={size} textAnchor={centered ? 'middle' : 'start'} letterSpacing={secondary ? -.18 : -.45}
    style={{ fill: secondary ? muted : ink, fontFamily: secondary ? 'var(--body, sans-serif)' : 'var(--mono, monospace)' }}>
    {value}
  </text>
}

function StepMarker({ number, at: [x, y], compact }: { number: number; at: Point; compact: boolean }) {
  const width = compact ? 15 : 19
  const height = compact ? 10 : 13
  return <g className="stream-step-marker" data-step-marker={number} transform={`translate(${x} ${y})`} aria-hidden="true">
    <rect width={width} height={height} rx="2.5" fill={surface} stroke="var(--map-selected, #99d4ce)" strokeWidth=".8"/>
    <text x={width / 2} y={height * .72} textAnchor="middle" fontSize={compact ? 6.8 : 8.5} fontWeight="500"
      style={{ fill: 'var(--map-selected, #99d4ce)', fontFamily: 'var(--mono, monospace)' }}>0{number}</text>
  </g>
}

function VirtualComputer({ position, focused, overview }: { position: NodePosition; focused: boolean; overview: boolean }) {
  return <g data-node="employee" data-focus={focused || undefined} transform={transform(position)}
    fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={focused || overview ? 1 : .65}>
    <path d="M-28 4 L-4 -9 Q-1 -11 2 -9 L28 4 L3 19 Q0 20 -3 18 Z" fill="#20192a" stroke="#ab89be" strokeWidth="1"/>
    <path d="M-28 -1 L-4 -15 Q-1 -17 2 -15 L28 -1 L3 14 Q0 16 -3 13 Z" fill="#292035" stroke="#dbb9ed" strokeWidth={focused ? 1.65 : 1.3}/>
    <path d="M-9 -4 L-3 -1 L-11 1 M-2 4 L5 6" stroke="#e8d2f5" strokeWidth="1.7"/>
    <path d="M-28 -1 V4 M28 -1 V4 M0 15 V19" stroke="#b89acb" strokeWidth=".8"/>
  </g>
}

function routeOpacity(focused: boolean, overview: boolean, compact: boolean) {
  return focused || overview ? 1 : compact ? .60 : .49
}

function RouteBundle({ route, focused, overview, compact }: { route: Route; focused: boolean; overview: boolean; compact: boolean }) {
  return <g className="route-bundle" data-bundle={route.name} data-focus={focused || undefined}
    fill="none" strokeLinecap="round" opacity={routeOpacity(focused, overview, compact)}>
    <path data-edge={route.name} data-ink={route.color} d={route.path} stroke="none"/>
    {route.returnPath && <path data-return-for={route.name} data-ink={route.color} d={route.returnPath} stroke="none"/>}
    <path className="stream-grain-fallback" d={route.path} stroke={route.color}
      strokeWidth={focused ? 1.65 : 1.28} strokeDasharray=".28 2.15"/>
  </g>
}

function animateGlints(svg: SVGSVGElement, layer: SVGGElement, cues: readonly Cue[], id: string, compact: boolean) {
  const ns = 'http://www.w3.org/2000/svg'
  const lights = cues.flatMap(({ edge, delay, reverse, duration = 1030, lane = 0 }) => {
    const returnGuide = reverse ? svg.querySelector<SVGPathElement>(`path[data-return-for="${edge}"]`) : null
    const path = returnGuide ?? svg.querySelector<SVGPathElement>(`path[data-edge="${edge}"]`)
    const length = path?.getTotalLength() ?? 0
    if (!path || length < 1) return []
    const packet = document.createElementNS(ns, 'g')
    packet.setAttribute('class', 'edge-motion')
    packet.setAttribute('opacity', '0')
    packet.dataset.pulseRoute = edge
    packet.dataset.pulseDirection = reverse ? 'reverse' : 'forward'
    const particles = Array.from({ length: 6 }, (_, index) => {
      const grain = document.createElementNS(ns, 'circle')
      grain.setAttribute('class', index ? 'stream-grain-satellite' : 'stream-grain-carrier')
      grain.setAttribute('r', String((compact ? .71 : 1) * (index ? 1.5 - index * .18 : 2.7)))
      grain.setAttribute('fill', index ? path.dataset.ink ?? ink : `url(#${id}-${edge}-carrier)`)
      packet.append(grain)
      return grain
    })
    layer.append(packet)
    return [{ path, length, delay, reverse, duration, lane, packet, particles }]
  })
  const start = performance.now()
  let frame = 0
  function paint(now: number) {
    const matrix=particlePointer.sample().strength>0 ? svg.getScreenCTM() : null
    const pointer=matrix ? pointerInPlane(matrix.e,matrix.f,Math.hypot(matrix.a,matrix.b)) : undefined
    let moving = false
    for (const { path, length, delay, reverse, duration, lane, packet, particles } of lights) {
      const fraction = (now - start - delay) / duration
      if (fraction < 1) moving = true
      const visible = fraction >= 0 && fraction < 1
      const alpha = visible ? Math.min(1, fraction * 12, (1 - fraction) * 12) : 0
      packet.setAttribute('opacity', String(alpha))
      if (!visible) continue
      const head = (reverse ? 1 - fraction : fraction) * length
      particles.forEach((grain, index) => {
        const tail = index * (1.35 + .25 * index) * (compact ? .78 : 1)
        const distance = head + (reverse ? tail : -tail)
        if (distance < 0 || distance > length) {
          grain.setAttribute('opacity', '0')
          return
        }
        const point = path.getPointAtLength(distance)
        const next = path.getPointAtLength(Math.min(length, distance + 1))
        const dx = next.x - point.x, dy = next.y - point.y
        const scatter = Math.sin(index * 2.7) * (compact ? 1.15 : 1.7)
        const separation = lane * (compact ? .68 : 1) * Math.sin(Math.PI * distance / length)
        const offset = (scatter + separation) / (Math.hypot(dx, dy) || 1)
        let x=point.x-dy*offset, y=point.y+dx*offset
        if(pointer){
          const shift=repelOffset(x-pointer.x,y-pointer.y,pointer.radius,pointer.strength,index*.19)
          x+=shift[0];y+=shift[1]
        }
        grain.setAttribute('cx', String(x))
        grain.setAttribute('cy', String(y))
        grain.setAttribute('opacity', String(1 - index * .12))
      })
    }
    if (moving) frame = requestAnimationFrame(paint)
    else layer.replaceChildren()
  }
  frame = requestAnimationFrame(paint)
  return () => {
    cancelAnimationFrame(frame)
    layer.replaceChildren()
  }
}

function playCycles(play: () => (() => void) | undefined) {
  let stop = play()
  const timer = window.setInterval(() => {
    stop?.()
    stop = play()
  }, 4000)
  return () => {
    window.clearInterval(timer)
    stop?.()
  }
}

const orbUrl='/images/brainoid-memory-orb.webp'
let orbTexture:HTMLImageElement|undefined

function MemoryOrbImage() {
  const image=useRef<SVGImageElement>(null)
  const overlay=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const still=image.current, canvas=overlay.current
    if(!still || !canvas)return
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    if(!ctx)return
    if(!orbTexture){orbTexture=new Image(); orbTexture.src=orbUrl}
    const texture=orbTexture
    let painted=false
    const restore=()=>{
      if(!painted)return
      still.style.removeProperty('visibility')
      canvas.style.visibility='hidden'
      painted=false
    }
    const draw=()=>{
      const p=particlePointer.sample()
      if(!p.strength || !texture.naturalWidth){ restore(); return }
      const box=still.getBoundingClientRect()
      const scale=box.width/200
      if(!scale || Math.hypot(p.x-(box.left+box.width/2),p.y-(box.top+box.height/2))>scale*96+p.radius){restore();return}
      const size=Math.min(1024,Math.max(1,Math.ceil(330*scale*Math.min(devicePixelRatio||1,2))))
      if(canvas.width!==size || canvas.height!==size){canvas.width=size;canvas.height=size}
      const unit=size/330, cssToPixels=unit/scale
      ctx.clearRect(0,0,size,size)
      ctx.drawImage(texture,65*unit,65*unit,200*unit,200*unit)
      warpParticlePixels(ctx,(p.x-box.left)*cssToPixels+65*unit,(p.y-box.top)*cssToPixels+65*unit,
        p.radius*cssToPixels,p.strength)
      still.style.visibility='hidden'
      canvas.style.visibility='visible'
      painted=true
    }
    let unsubscribe:(()=>void)|undefined
    const visible=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){
        unsubscribe??=particlePointer.subscribe(draw)
        draw()
      }else{
        unsubscribe?.(); unsubscribe=undefined
        restore()
      }
    })
    visible.observe(still)
    texture.addEventListener('load',draw)
    return ()=>{visible.disconnect(); unsubscribe?.(); texture.removeEventListener('load',draw); restore()}
  },[])
  return <g data-orb-pulse="">
    <image ref={image} x="-100" y="-100" width="200" height="200" href={orbUrl}/>
    <foreignObject x="-165" y="-165" width="330" height="330" pointerEvents="none">
      <canvas ref={overlay} aria-hidden="true" style={{display:'block',visibility:'hidden',width:'100%',height:'100%'}}/>
    </foreignObject>
  </g>
}

export function MemoryStreamGraphic({ step, active, compact = false, overview = false, replay = 0 }: {
  step: number; active: boolean; compact?: boolean; overview?: boolean; replay?: number;
}) {
  const layout = compact ? layouts.compact : layouts.wide
  const id = 'memory-stream-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const graphic = useRef<SVGSVGElement>(null)
  const grainCanvas = useRef<HTMLCanvasElement>(null)
  const glints = useRef<SVGGElement>(null)
  const transfer = useRef<SVGGElement>(null)
  const cues = stepCues[step] ?? stepCues[0]
  const redrawGrains = useRef<() => void>(() => {})
  const grainOpacity = useRef<readonly number[]>([])
  const hubFocused = !overview && step === 0
  const recalling = step === 1
  const memoryFocused = !overview && recalling
  const training = step === 2
  const employeeFocused = !overview && training
  const applicationsFocused = !overview && step === 3
  const labelOpacity = (focused: boolean) => focused || overview ? 1 : .78

  useEffect(() => {
    const svg = graphic.current
    const canvas = grainCanvas.current
    if (!svg || !canvas) return
    let painter: ReturnType<typeof createGrainConnections>
    let nearViewport = false
    let unsubscribe:(()=>void)|undefined
    const all = layout.routes.map(() => 1)
    const [width, height] = layout.size

    function sync() {
      if (!nearViewport) return
      const matrix = svg?.getScreenCTM()
      if (!canvas || !svg || !matrix || svg.getBoundingClientRect().width <= 0) return
      if (!painter) {
        const geometry = layout.routes.map((route, source) => {
          const backbone = svg.querySelector<SVGPathElement>(`path[data-edge="${route.name}"]`)!
          const length = backbone.getTotalLength()
          return {
            source, color: route.color, pigments: route.pigments, followPath: true,
            at(progress: number) {
              const { x, y } = backbone.getPointAtLength(length * progress)
              return [x, y, 0] as const
            },
          }
        })
        painter = createGrainConnections(canvas, geometry)
      }
      if (!painter) return
      const dpr = Math.min(2, Math.max(1, (devicePixelRatio || 1) * Math.hypot(matrix.a, matrix.b)))
      painter.draw({
        width, height, dpr, scale: compact ? 88 : 143, project: ([x, y]) => [x, y],
        linkEnds: all, linkProgress: all, linkOpacity: grainOpacity.current,
      })
      if (!canvas.hasAttribute('data-grain-painted')) {
        canvas.setAttribute('data-grain-painted', '')
        svg.querySelectorAll('.stream-grain-fallback').forEach(path => path.setAttribute('visibility', 'hidden'))
      }
    }

    redrawGrains.current = sync
    const resize = new ResizeObserver(sync)
    const proximity = new IntersectionObserver(([entry]) => {
      nearViewport=entry.isIntersecting && entry.boundingClientRect.width>0
      if(nearViewport){
        unsubscribe??=particlePointer.subscribe(sync)
        sync()
      }else{
        unsubscribe?.(); unsubscribe=undefined
      }
    })
    proximity.observe(svg)
    resize.observe(svg)
    return () => {
      unsubscribe?.()
      proximity.disconnect()
      resize.disconnect()
      painter?.clear()
      canvas.removeAttribute('data-grain-painted')
      svg.querySelectorAll('.stream-grain-fallback').forEach(path => path.removeAttribute('visibility'))
      redrawGrains.current = () => {}
    }
  }, [compact, layout, overview])

  useEffect(() => {
    grainOpacity.current = layout.routes.map(route => routeOpacity(cues.some(({ edge }) => edge === route.name), overview, compact))
    redrawGrains.current()
  }, [compact, cues, layout, overview])

  useLayoutEffect(() => {
    const svg = graphic.current
    const layer = glints.current
    const transferLayer = transfer.current
    const leaf = svg?.querySelector<SVGGElement>('[data-memory-leaf="selected"]')
    if (!leaf || !svg || !layer || !transferLayer) return
    if (!recalling && !training) leaf.style.removeProperty('transform')
    if (!active) return
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const pan = overview ? svg.closest('.how-it-pan') : null
    const lowerArc = pan && training ? svg.querySelector<SVGPathElement>('path[data-edge="hub-employee"]') : null
    const midpoint = lowerArc?.getPointAtLength(lowerArc.getTotalLength() / 2)
    const upperArc = pan && training ? svg.querySelector<SVGPathElement>('path[data-edge="memory-employee"]') : null
    const takeoff = upperArc?.getPointAtLength(0)
    const arrival = upperArc?.getPointAtLength(upperArc.getTotalLength())
    const lights = cues.filter(cue => cue.edge !== 'memory-employee')
    const orb = step === 0 ? svg.querySelector<SVGGElement>('[data-orb-pulse]') : null
    let inView = false
    let glintsInView = false
    let cardInView = false
    let stopGlints: (() => void) | undefined
    let stopCard: (() => void) | undefined

    const playSignals = () => {
      const pulse = orb?.animate([
        { transform: 'scale(1)', filter: 'brightness(1)' },
        { transform: 'scale(1.04)', filter: 'brightness(1.18)' },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ], { duration: 2200, easing: 'ease-in-out' })
      const from = recalling ? getComputedStyle(leaf).transform : 'none'
      const recall = recalling ? leaf.animate([
        { transform: from },
        { transform: 'none', offset: from === 'none' ? 0 : .38 },
        { transform: 'var(--memory-recall-pose)' },
      ], { duration: 1030, easing: 'ease-in-out', fill: 'forwards' }) : undefined
      const stopLights = lights.length ? animateGlints(svg, layer, lights, id, compact) : undefined
      return () => {
        pulse?.cancel()
        if (recall) {
          // Training must pick up the card exactly where Recall left it, even mid-lift.
          leaf.style.transform = getComputedStyle(leaf).transform
          recall.cancel()
        }
        stopLights?.()
      }
    }

    function pointInView(point: DOMPoint | undefined, margin: number) {
      if (!pan || !point) return true
      const matrix = svg?.getScreenCTM()
      if (!matrix) return false
      const { x, y } = point.matrixTransform(matrix)
      const bounds = pan.getBoundingClientRect()
      return x > bounds.left + margin && x < bounds.right - margin && y > bounds.top && y < bounds.bottom
    }

    const sync = () => {
      const visible = inView && !document.hidden && !preference.matches && svg.getBoundingClientRect().width > 0
      const showGlints = visible && pointInView(midpoint, 20)
      if (showGlints !== glintsInView) {
        glintsInView = showGlints
        stopGlints?.()
        stopGlints = showGlints ? playCycles(playSignals) : undefined
      }
      // Let a reader pan to both ends of the route before playing it in the enlarged diagram.
      const showCard = visible && training && pointInView(takeoff, 26) && pointInView(arrival, 32)
      if (showCard !== cardInView) {
        cardInView = showCard
        stopCard?.()
        stopCard = showCard ? playCycles(() => {
          const stop = animateMemoryCard(svg, transferLayer, compact)
          // The traveling copy has captured the pose. Restock its slot behind it.
          leaf.style.removeProperty('transform')
          return stop
        }) : undefined
      }
      if (preference.matches) leaf.style.removeProperty('transform')
    }

    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      sync()
    })
    const resize = new ResizeObserver(sync)
    intersection.observe(svg)
    resize.observe(svg)
    if (pan) resize.observe(pan)
    pan?.addEventListener('scroll', sync, { passive: true })
    preference.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      intersection.disconnect()
      resize.disconnect()
      pan?.removeEventListener('scroll', sync)
      preference.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      stopGlints?.()
      stopCard?.()
    }
  }, [active, compact, cues, id, overview, recalling, replay, step, training])

  return <svg ref={graphic} className={`how-it-graphic how-it-graphic-${compact ? 'compact' : 'wide'} memory-stream`}
    viewBox={layout.viewBox} data-frame={overview ? 'overview' : compact ? 'compact' : 'wide'}
    role="img" aria-labelledby={`${id}-title ${id}-description`} focusable="false">
    <title id={`${id}-title`}>Inside project memory</title>
    <desc id={`${id}-description`}>Brainoid IO holds the connected knowledge library on your Mac and exchanges context with Auto-Memory. The lower route shows information moving in both directions between Brainoid IO and an AI Employee. Auto-Memory independently supplies relevant context to the employee, which works in an isolated virtual computer. The four example applications are Email Assistant, 24/7 IT Monitoring, Customer Service and Co-Scientist.</desc>
    <defs>{layout.routes.map(route => <radialGradient key={route.name} id={`${id}-${route.name}-carrier`} cx="30%" cy="26%" r="72%">
      <stop offset="0" stopColor="#fff8e9"/>
      <stop offset=".44" stopColor={route.color}/>
      <stop offset="1" stopColor={route.color} stopOpacity=".42"/>
    </radialGradient>)}</defs>
    <g className="stream-wires" aria-hidden="true">
      {layout.routes.map(route => <RouteBundle key={route.name} route={route} compact={compact} overview={overview}
        focused={!overview && cues.some(({ edge }) => edge === route.name)}/>)}
      <foreignObject width={layout.size[0]} height={layout.size[1]} pointerEvents="none">
        <canvas ref={grainCanvas} className="stream-grain-canvas" style={{ display: 'block', width: '100%', height: '100%' }}/>
      </foreignObject>
    </g>
    <g className="stream-field" aria-hidden="true">
      <g data-node="hub" data-focus={hubFocused || undefined} data-memory-field="" transform={transform(layout.sphere)}
        opacity={hubFocused || overview ? 1 : .54}>
        <MemoryOrbImage/>
      </g>
    </g>
    <g className="stream-nodes" aria-hidden="true">
      <MemoryIndex focused={memoryFocused} position={layout.memory} overview={overview} recalling={recalling}/>
      <VirtualComputer focused={employeeFocused} position={layout.employee} overview={overview}/>
    </g>
    <g className="stream-glints" ref={glints} aria-hidden="true" pointerEvents="none"/>
    <g ref={transfer} aria-hidden="true" pointerEvents="none"/>
    <g className="stream-labels" aria-hidden="true">
      <g data-label="memory" data-focus={memoryFocused || undefined} opacity={labelOpacity(memoryFocused)}>
        <Label value="Auto-Memory" at={compact ? [150, 25] : [515, 27]} size={compact ? 15 : 23} centered/>
        <Label value="Retrieves relevant context" at={compact ? [150, 41] : [515, 47]} size={compact ? 12.5 : 15} secondary centered/>
        {memoryFocused && <StepMarker number={2} at={layout.markers[0]} compact={compact}/>}
      </g>
      <g data-label="employee" data-focus={employeeFocused || undefined} opacity={labelOpacity(employeeFocused)}>
        {!compact && <path d="M764 188 V225" fill="none" stroke={employeeInk} strokeWidth=".85"/>}
        <Label value="AI Employee" at={compact ? [160, 169] : [764, 252]} size={compact ? 15.2 : 22.5} centered/>
        <Label value="Isolated virtual computer" at={compact ? [160, 189] : [764, 272]} size={compact ? 12.5 : 14.5} secondary centered/>
        {employeeFocused && <StepMarker number={3} at={layout.markers[1]} compact={compact}/>}
      </g>
      <g data-label="applications" data-focus={applicationsFocused || undefined} opacity={labelOpacity(applicationsFocused)}>
        <Label value="Example applications" at={compact ? [238, 26] : [1028, 40]} size={compact ? 12.5 : 14} secondary/>
        {applicationsFocused && <StepMarker number={4} at={layout.markers[2]} compact={compact}/>}
      </g>
    </g>
    <g aria-hidden="true">
      {applications.map(({ name, label, color }, index) => {
        const [x, y] = layout.outputs[index]
        const lines = compactApplicationLabels[index]
        return <g key={name} data-node={name} data-focus={applicationsFocused || undefined}
          className="stream-application" opacity={labelOpacity(applicationsFocused)}>
          <circle cx={x} cy={y} r={compact ? 2 : 2.8} stroke={color} fill={surface} strokeWidth={applicationsFocused ? 1.4 : 1.1}/>
          <path d={`M${x + (compact ? 6 : 12)} ${y - 8} V${y + 8}`} stroke={color} strokeWidth=".8"/>
          {compact ? <text x={x + 13} y={lines.length === 1 ? y + 4 : y - 1.5} fontSize="14.2" letterSpacing="-.35" aria-label={label}
            style={{ fill: ink, fontFamily: 'var(--mono, monospace)' }}>
            {lines.map((line, row) => <tspan key={line} x={x + 13} dy={row ? 14.2 : 0}>{line}</tspan>)}
          </text> : <Label value={label} at={[x + 23, y + 5.4]} size={18}/>}
        </g>
      })}
    </g>
  </svg>
}

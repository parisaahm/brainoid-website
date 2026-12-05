import { useEffect, useId, useRef } from 'react'
import { EMPLOYEES } from './knowledge'

type ApplicationEdge = `application-${1 | 2 | 3 | 4}`
type Edge = 'hub-memory' | 'hub-employee' | 'memory-employee' | ApplicationEdge
type Point = readonly [number, number]
type NodePosition = readonly [number, number, number]
type Thread = { path: string; color: string }
type StreamRoute = { name: Edge; path: string; color: string; strands?: Thread[] }
type Cue = { edge: Edge; delay: number; reverse?: boolean }

const ink = '#edeeee'
const muted = '#adb3b8'
const surface = '#101216'
const memoryInk = '#91c8c1'
const employeeInk = '#c7a4d2'
const contextInk = '#b59dc8'
const applicationInks = ['#99c5d3', '#91bfb2', '#b7a1cc', '#d8b48e'] as const
const applicationEdges: readonly ApplicationEdge[] = ['application-1', 'application-2', 'application-3', 'application-4']
const applications = EMPLOYEES.map(({ label }, index) => ({
  name: applicationEdges[index], label, color: applicationInks[index],
}))

const stepCues: readonly Cue[][] = [
  [],
  [{ edge: 'hub-memory', delay: 0 }, { edge: 'hub-memory', delay: 1100, reverse: true }],
  [{ edge: 'hub-employee', delay: 0 }, { edge: 'memory-employee', delay: 420 }],
  applicationEdges.map((edge, index) => ({ edge, delay: index * 160 })),
]

function strands(paths: string[], colors: readonly string[]): Thread[] {
  return paths.map((path, index) => ({ path, color: colors[index % colors.length] }))
}

function wideMemoryPath(offset: number) {
  return `M216 ${157 + 6 * offset} C275 ${218 + 18 * offset} 333 ${85 - 13 * offset} 405 ${91 - 10 * offset}` +
    ` S482 ${120 + 5 * offset} 552 ${120 + 1.8 * offset}`
}

function wideEmployeePath(offset: number) {
  return `M232 ${208 + 4 * offset} C335 ${244 + 10 * offset} 377 ${298 + 6 * offset} 489 ${277 + 4 * offset}` +
    ` S666 ${212 + 2 * offset} 751 ${224 + 2.2 * offset}`
}

const wideOutputs: readonly Point[] = [[1011, 74], [1011, 132], [1011, 190], [1011, 248]]
const wideRoutes: StreamRoute[] = [
  { name: 'hub-memory', path: wideMemoryPath(0), color: '#9dc9c0',
    strands: strands([-1, -.66, -.32, .32, .66, 1].map(wideMemoryPath), ['#f1a16d', '#b89578', '#c481a1', '#b186c9', '#83c2c5', '#77acba']) },
  { name: 'hub-employee', path: wideEmployeePath(0), color: '#b8a3c8',
    strands: strands([-.64, .7].map(wideEmployeePath), ['#95769c', '#708d9a']) },
  { name: 'memory-employee', path: 'M552 120 C628 120 661 137 696 174 S736 202 766 215', color: contextInk },
  ...applications.map(({ name, color }, index) => {
    const [x, y] = wideOutputs[index]
    const fromY = 220.5 + index * 1.5
    return { name, color, path: `M800 ${fromY} C872 ${fromY} 893 ${y} 960 ${y} H${x}` }
  }),
]

const portraitOutputs: readonly Point[] = [[177, 322], [177, 359], [177, 397], [177, 435]]
const portraitPorts: readonly Point[] = [[188, 258], [180, 261], [171, 261], [163, 257]]
const portraitApplicationPaths = [
  ['M188 258 C185 277 156 284 155 303 C155 314 166 321 177 322',
    'M186 258 C184 275 154 284 153 303 C152 316 165 322 177 323',
    'M190 258 C188 280 158 286 157 303 C158 313 167 320 177 321'],
  ['M180 261 C173 282 137 296 138 319 C139 345 151 358 177 359',
    'M178 261 C171 281 135 296 136 319 C137 346 150 360 177 360',
    'M182 261 C175 284 139 298 140 319 C141 344 152 357 177 358'],
  ['M171 261 C164 286 115 288 110 331 C105 371 134 396 177 397',
    'M169 261 C160 285 112 287 108 331 C103 373 133 398 177 398',
    'M173 261 C166 288 117 289 112 331 C108 369 135 395 177 396'],
  ['M163 257 C154 282 86 297 81 350 C76 399 124 434 177 435',
    'M161 257 C151 280 83 297 79 350 C74 400 122 435 177 436',
    'M165 257 C157 284 88 298 83 350 C79 398 125 433 177 434'],
]

const portraitRoutes: StreamRoute[] = [
  { name: 'hub-memory', path: 'M175 61 C207 56 225 68 239 82 S254 102 272 103', color: memoryInk,
    strands: strands(['M171 58 C206 52 226 64 240 79 S255 100 272 102',
      'M175 62 C208 56 224 68 238 83 S254 103 272 103', 'M173 66 C208 62 222 72 235 86 S253 106 272 104'],
    ['#9ec9d4', '#c4a5d6', '#7bbcb6']) },
  { name: 'hub-employee', path: 'M184 120 C230 139 215 173 188 195 C175 206 166 222 169 237', color: employeeInk,
    strands: strands(['M182 116 C230 138 211 171 185 195 C172 208 165 224 169 237',
      'M184 124 C231 143 218 174 190 196 C178 207 168 222 169 237'], ['#d8a381', '#a598cb']) },
  { name: 'memory-employee', path: 'M290 129 C294 164 271 192 232 209 C211 218 201 228 188 241', color: contextInk,
    strands: strands(['M288 129 C291 163 268 190 230 207 C209 217 200 229 188 241',
      'M292 129 C298 166 273 193 234 211 C213 220 202 230 188 241'], ['#94c8bf', '#c3a9d6']) },
  ...applications.map(({ name, color }, index) => {
    const [path, before, after] = portraitApplicationPaths[index]
    return { name, color, path, strands: strands([before, path, after], [color]) }
  }),
]

const layouts = {
  wide: {
    viewBox: '0 0 1240 365', field: [196, 160, 1.01], wordmark: [66, 318], memory: [552, 120, 1.05],
    employee: [778, 223, 1.06], routes: wideRoutes, outputs: wideOutputs,
  },
  portrait: {
    viewBox: '0 0 344 452', field: [112, 105, .515], wordmark: [19, 176], memory: [283, 108, .84],
    employee: [176, 247, .9], routes: portraitRoutes, outputs: portraitOutputs,
  },
} as const satisfies Record<string, {
  viewBox: string; field: NodePosition; wordmark: Point; memory: NodePosition; employee: NodePosition;
  routes: StreamRoute[]; outputs: readonly Point[];
}>

function transform([x, y, scale]: NodePosition) {
  return `translate(${x} ${y}) scale(${scale})`
}

function Label({ value, at: [x, y], size, mutedText = false, sans = mutedText, centered = false }: {
  value: string; at: Point; size: number; mutedText?: boolean; sans?: boolean; centered?: boolean;
}) {
  return <text x={x} y={y} fontSize={size} textAnchor={centered ? 'middle' : 'start'}
    letterSpacing={sans ? -.18 : -.48}
    style={{ fill: mutedText ? muted : ink, fontFamily: sans ? 'var(--body, sans-serif)' : 'var(--mono, monospace)' }}>
    {value}
  </text>
}

function Terminal({ at: [cx, cy], color, radius }: { at: Point; color: string; radius: number }) {
  return <circle cx={cx} cy={cy} r={radius} stroke={color} fill={surface} strokeWidth={1.2}/>
}

function MemoryLens({ position }: { position: NodePosition }) {
  return <g data-node="memory" transform={transform(position)} fill="none" stroke={memoryInk}>
    {[-2.5, -1.5, -.5, .5, 1.5, 2.5].map(slice => <ellipse key={slice} cx={slice * 3} cy="0" rx="7"
      ry={25 - Math.abs(slice) * .9} stroke={slice === -.5 ? '#b5eee3' : memoryInk}
      strokeWidth={slice === -.5 ? 1.25 : .86} opacity={1 - Math.abs(slice) * .17}/>)}
    <path d="M-17 0H17" stroke="#a6ddd0" strokeWidth=".85" opacity=".7"/>
  </g>
}

function VirtualComputer({ position }: { position: NodePosition }) {
  return <g data-node="employee" transform={transform(position)} fill="none" strokeLinejoin="round" strokeLinecap="round">
    <path d="M-27 4 L-5 -9 Q-3 -10 0 -9 L27 4 L7 17 Q4 19 2 18 Z" fill="#1b1922" stroke="#9e83ac" strokeWidth=".8"/>
    <path d="M-27 -1 L-5 -14 Q-3 -15 0 -14 L27 -1 L7 12 Q4 14 2 13 Z" fill="#25202b" stroke="#dbbedf" strokeWidth="1.18"/>
    <path d="M-15 -1 L-4 -7 L14 0 L4 6 Z" fill="#19151e" stroke="#8d719c" strokeWidth=".75"/>
    <path d="M-3 -3 L1 -1 L-3 1 M2 2 L6 0" stroke="#e6d1ec" strokeWidth="1.04"/>
    <path d="M-27 -1 V4 M27 -1 V4 M4 14 V18" stroke="#b49bc1" strokeWidth=".75"/>
  </g>
}

function RouteBundle({ route, id, compact, focused }: { route: StreamRoute; id: string; compact: boolean; focused: boolean }) {
  const fades = route.name.startsWith('hub-')
  const gradient = (index: number) => `${id}-${route.name}-${index}`
  return <g className="route-bundle" data-bundle={route.name} fill="none" strokeLinecap="round" strokeLinejoin="round">
    {fades && <defs>{route.strands?.map(({ color }, index) => <linearGradient key={index} id={gradient(index)} x2="100%" y2="0%">
      <stop offset="0" stopColor={color} stopOpacity=".02"/>
      <stop offset=".13" stopColor={color} stopOpacity=".47"/>
      <stop offset=".34" stopColor={color} stopOpacity=".96"/>
      <stop offset="1" stopColor={color}/>
    </linearGradient>)}</defs>}
    {route.strands?.map(({ path, color }, index) => <path key={index} className="filament" d={path}
      stroke={fades ? `url(#${gradient(index)})` : color} strokeWidth={compact ? .76 : .84} opacity=".67"/>)}
    <path className={focused ? 'backbone focus' : 'backbone'} data-edge={route.name} data-ink={route.color}
      d={route.path} stroke={route.color} strokeWidth={compact ? 1.06 : 1.16} strokeOpacity={fades ? .69 : .86}/>
  </g>
}

function DiagramLabels({ compact, wordmark: [x, y] }: { compact: boolean; wordmark: Point }) {
  const markSize = compact ? 19 : 25
  return <g className="stream-labels">
    <image x={x} y={y - markSize * .8} width={markSize} height={markSize} href="/brainoid-logo.png"/>
    <Label value="Brainoid IO" at={[x + markSize + 7, y]} size={compact ? 17 : 22}/>
    <Label value="On your Mac" at={[x + markSize + 7, y + (compact ? 15 : 19)]} size={compact ? 11.5 : 13} mutedText/>
    {!compact && <g fill="none" strokeWidth=".9">
      <path d="M551 76V87" stroke="#58736f"/>
      <path d="M782 250V266" stroke="#7c697f"/>
    </g>}
    <Label value="Auto-Memory" at={compact ? [274, 52] : [551, 43]} size={compact ? 16.4 : 22} centered/>
    <Label value={compact ? 'Relevant context' : 'Retrieves relevant context'} at={compact ? [274, 69] : [551, 63]}
      size={compact ? 11.9 : 13.5} mutedText centered/>
    <Label value="AI Employee" at={compact ? [17, 240] : [782, 292]} size={compact ? 17.5 : 22} centered={!compact}/>
    <Label value="Isolated virtual computer" at={compact ? [17, 258] : [782, 313]}
      size={compact ? 11.9 : 13.5} mutedText centered={!compact}/>
    <Label value="Example applications" at={compact ? [189, 299] : [1035, 39]} size={compact ? 11.4 : 12} mutedText sans={compact}/>
  </g>
}

function createGlint<T extends 'path' | 'circle'>(name: T, attributes: Record<string, string>, layer: SVGGElement) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const [attribute, value] of Object.entries(attributes)) node.setAttribute(attribute, value)
  node.setAttribute('class', 'edge-motion')
  node.setAttribute('opacity', '0')
  layer.append(node)
  return node
}

function animateGlints(svg: SVGSVGElement, layer: SVGGElement, cues: readonly Cue[], compact: boolean) {
  const lights = cues.flatMap(({ edge, delay, reverse }) => {
    const path = svg.querySelector<SVGPathElement>(`path[data-edge="${edge}"]`)
    const data = path?.getAttribute('d')
    const length = path?.getTotalLength() ?? 0
    if (!path || !data || length < 1) return []
    const streak = createGlint('path', {
      d: data, fill: 'none', stroke: path.dataset.ink ?? ink, 'stroke-width': '1.8',
      'stroke-linecap': 'round', pathLength: '100', 'stroke-dasharray': '0 110',
    }, layer)
    const tip = createGlint('circle', { r: compact ? '1.75' : '2.15', fill: '#f1eee7' }, layer)
    return [{ path, length, delay, reverse, streak, tip }]
  })
  const start = performance.now()
  let frame = 0
  function paint(now: number) {
    let moving = false
    for (const { path, length, delay, reverse, streak, tip } of lights) {
      const fraction = (now - start - delay) / 1030
      if (fraction < 1) moving = true
      const visible = fraction >= 0 && fraction < 1
      const alpha = visible ? Math.min(1, fraction * 12, (1 - fraction) * 12) : 0
      tip.setAttribute('opacity', String(alpha))
      streak.setAttribute('opacity', String(alpha * .9))
      if (!visible) continue
      const progress = reverse ? 1 - fraction : fraction
      const point = path.getPointAtLength(length * progress)
      tip.setAttribute('cx', String(point.x))
      tip.setAttribute('cy', String(point.y))
      const head = progress * 100
      const span = Math.min(reverse ? 100 - head : head, 1200 / length, 12)
      streak.setAttribute('stroke-dasharray', `${span} 110`)
      streak.setAttribute('stroke-dashoffset', String(reverse ? -head : span - head))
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

export function MemoryStreamGraphic({ compact, step, active }: { compact: boolean; step: number; active: boolean }) {
  const variant = compact ? 'portrait' : 'wide'
  const layout = layouts[variant]
  const id = 'memory-stream-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const graphic = useRef<SVGSVGElement>(null)
  const glints = useRef<SVGGElement>(null)
  const cues = stepCues[step] ?? stepCues[0]

  useEffect(() => {
    const svg = graphic.current
    const layer = glints.current
    if (!active || !svg || !layer || !cues.length) return
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    let inView = false
    let playingView = false
    let stop: (() => void) | undefined

    const sync = () => {
      const visible = inView && !document.hidden && !preference.matches && svg.getBoundingClientRect().width > 0
      if (visible === playingView) return
      playingView = visible
      stop?.()
      stop = visible ? animateGlints(svg, layer, cues, compact) : undefined
    }

    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      sync()
    })
    const resize = new ResizeObserver(sync)
    intersection.observe(svg)
    resize.observe(svg)
    preference.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      intersection.disconnect()
      resize.disconnect()
      preference.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      stop?.()
    }
  }, [active, compact, cues])

  return <svg ref={graphic} className={`how-it-graphic how-it-graphic-${variant} memory-stream`} viewBox={layout.viewBox}
    role="img" aria-labelledby={`${id}-title ${id}-description`} focusable="false">
    <title id={`${id}-title`}>Inside project memory</title>
    <desc id={`${id}-description`}>Brainoid IO holds the connected knowledge library on your Mac and exchanges context with Auto-Memory. Brainoid IO connects directly to an AI Employee. Auto-Memory independently supplies relevant context to the employee, which works in an isolated virtual computer. The four example applications are Email Assistant, 24/7 IT Monitoring, Customer Service and Co-Scientist.</desc>
    <g className="stream-field" aria-hidden="true">
      <g data-node="hub" data-memory-field="" transform={transform(layout.field)}>
        <image x="-184" y="-164" width="368" height="278" href="/brainoid-memory-field.webp"/>
      </g>
    </g>
    <g className="stream-wires" aria-hidden="true">
      {layout.routes.map(route => <RouteBundle key={route.name} id={id} route={route} compact={compact}
        focused={cues.some(({ edge }) => edge === route.name)}/>)}
    </g>
    <g className="stream-glints" ref={glints} aria-hidden="true" pointerEvents="none"/>
    <g className="stream-nodes" aria-hidden="true">
      <MemoryLens position={layout.memory}/>
      <VirtualComputer position={layout.employee}/>
      {compact && <>
        <Terminal at={[175, 61]} color={memoryInk} radius={2}/><Terminal at={[272, 103]} color={memoryInk} radius={2}/>
        <Terminal at={[184, 120]} color={employeeInk} radius={2}/><Terminal at={[169, 237]} color={employeeInk} radius={2}/>
        <Terminal at={[290, 129]} color={contextInk} radius={2}/><Terminal at={[188, 241]} color={contextInk} radius={2}/>
        {portraitPorts.map((port, index) => <Terminal key={applications[index].name} at={port} color={applications[index].color} radius={1.45}/>)}
      </>}
    </g>
    <g aria-hidden="true">
      <DiagramLabels compact={compact} wordmark={layout.wordmark}/>
      {applications.map(({ name, label, color }, index) => {
        const terminal = layout.outputs[index]
        const [x, y] = terminal
        const ledX = x + (compact ? 8 : 13)
        const ledHalf = compact ? 8 : 10
        return <g key={name} data-node={name} className="stream-application">
          <Terminal at={terminal} color={color} radius={compact ? 2.05 : 2.65}/>
          <path d={`M${ledX} ${y - ledHalf} V${y + ledHalf}`} stroke={color} strokeWidth=".9"/>
          <Label value={label} at={[x + (compact ? 16 : 24), y + (compact ? 3.9 : 5)]} size={compact ? 13.25 : 17}/>
        </g>
      })}
    </g>
  </svg>
}

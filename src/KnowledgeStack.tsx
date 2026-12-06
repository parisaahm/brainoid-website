import { memo, useId, type CSSProperties } from 'react'
import { inkStroke, ParticleInk } from './ParticleInk'

const layers = ['#eea56e', '#69c9c8', '#88a9e6', '#c18ad7', '#de83a6']
const plane = 'matrix(1.1 .46 -1.1 .46 0 0)'
const rim = 'M-72-84H72Q80-84 84-76V69L69 84H-72Q-84 84-84 72V-72Q-84-84-72-84Z'

// A fixed scatter, so scrolling and server rendering always show the same records.
const particles = Array.from({ length: 112 }, (_, i) => {
  const cluster = i % 4
  const angle = i * 2.39996
  const radius = Math.sqrt((i * 37 % 101) / 101) * 20
  return {
    x: [-32, 29, -18, 38][cluster] + Math.cos(angle) * radius,
    y: [-28, -24, 31, 28][cluster] + Math.sin(angle) * radius * .83,
    radius: i % 8 === 0 ? 2.8 : 1.35,
    color: ['#ee823d', '#4fbbc6', '#c82e76', '#b25cc9'][cluster],
  }
})

const sourceStrokes = [...new Set(particles.map(p=>p.color))].flatMap(color=>
  [1.35,2.8].map(radius=>inkStroke(
    particles.filter(p=>p.color===color && p.radius===radius).map(p=>[p.x,p.y]),
    radius*2,color,
  )).filter(stroke=>stroke.points.length),
)

const Surface = memo(function Surface({ index }: { index: number }) {
  if (index === 0) return <ParticleInk strokes={sourceStrokes} className="ks-ink"/>
  if (index === 1) return <g className="ks-ink">
    <path className="ks-trace" d="M-53-28-20-9 15-40 46-14 23 14 44 39M-20-9-40 30-4 40 23 14-20-9M-4 40 4 4 46-14" />
    {[[ -53,-28 ],[ -20,-9 ],[ 15,-40 ],[ 46,-14 ],[ 23,14 ],[ 44,39 ],[ -40,30 ],[ -4,40 ],[ 4,4 ]].map(([x,y], i) =>
      <g key={i}><circle cx={x} cy={y} r={i % 3 === 0 ? 5 : 3.6} className="ks-node"/><circle cx={x} cy={y} r="1.6" fill="currentColor"/></g>)}
  </g>
  if (index === 2) return <g className="ks-ink">
    <path className="ks-trace" d="M-52 0H-29L-7-29H21M-29 0H21M-29 0-7 29H21" />
    <circle className="ks-node" cx="-52" cy="0" r="7"/><circle cx="-52" cy="0" r="2.3" fill="currentColor"/>
    {[-29,0,29].map(y => <g key={y}><rect className="ks-node" x="21" y={y-9} width="28" height="18" rx="4"/><path d={`M29 ${y}h12`} className="ks-trace"/></g>)}
  </g>
  if (index === 3) return <g className="ks-ink">
    <path className="ks-node" d="M-44-34H5Q10-34 10-29V-9Q10-4 5-4H-21L-33 8V-4H-44Q-49-4-49-9V-29Q-49-34-44-34Z"/>
    <path className="ks-node" d="M-4 1H42Q47 1 47 6V26Q47 31 42 31H28V41L16 31H-4Q-9 31-9 26V6Q-9 1-4 1Z"/>
    <path d="M-37-23h29m-29 8h18M2 12h32M2 21h22" className="ks-trace"/>
  </g>
  return <g className="ks-ink">
    <circle cx="0" cy="0" r="32" className="ks-ring"/>
    <circle cx="0" cy="0" r="38" className="ks-ring" strokeDasharray="24 7 1 7"/>
    <g transform="rotate(-45)"><image href="/brainoid-logo.png" x="-19" y="-19" width="38" height="38"/></g>
  </g>
})

export function KnowledgeStack({ activeIndex, progress = activeIndex }: { activeIndex: number; progress?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  // An integer opens that plate completely. At -1 the whole stack is assembled.
  const exposure = layers.map((_, i) => Math.max(0, 1 - Math.abs(progress - i)))
  const positions = layers.map(() => 0)
  let travel = 0
  for (let index = layers.length - 1; index >= 0; index--) {
    positions[index] = travel
    if (index > 0) travel += 14 + 117 * exposure[index - 1] + 82 * exposure[index]
  }
  const origin = (450 - travel) / 2 - 3
  return <svg className="knowledge-stack" viewBox="0 0 460 450" aria-hidden="true" focusable="false">
    <defs>
      <path id={id + '-rim'} d={rim}/>
      <pattern id={id + '-grain'} width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r=".75" fill="#aabac5" opacity=".32"/>
      </pattern>
      <linearGradient id={id + '-face'} x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#2b3037"/><stop offset=".58" stopColor="#20252b"/><stop offset="1" stopColor="#1a1f25"/>
      </linearGradient>
    </defs>
    <g className="ks-guides" aria-hidden="true">
      {[-86, 86].map(x => <line key={x} x1={230+x} x2={230+x} y1={origin} y2={origin+travel}
        strokeDasharray="1 6" strokeLinecap="round"/>)}
    </g>
    {layers.map((color, index) => {
      const active = index === activeIndex
      const open = exposure[index]
      const style = {
        '--ks-accent': color,
        '--ks-exposure': open,
        transform: `translate(${230 + 23 * open}px, ${origin + positions[index]}px)`,
      } as CSSProperties
      return <g key={color} className="ks-plate" data-stack-plate={index + 1} data-selected={active || undefined} style={style}>
        <g transform="translate(0 8)" className="ks-base"><use href={'#' + id + '-rim'} transform={plane}/></g>
        <path className="ks-edge" d="M-179 0V8L-4 83Q0 85 5 82L170 13 181 4V-4L5 72Q0 75-5 72Z" />
        <g transform={plane}>
          <use className="ks-face" href={'#' + id + '-rim'} fill={`url(#${id}-face)`}/>
          <use href={'#' + id + '-rim'} fill={`url(#${id}-grain)`}/>
          <use className="ks-bevel" href={'#' + id + '-rim'} transform="scale(.94)"/>
          <path className="ks-registration" d="M-70-54v-15h15M54-69h15v15M68 49v10l-9 9M-68 52v16h16"/>
          <Surface index={index}/>
        </g>
        <path className="ks-band" d="M-141 22-20 72M17 71l71-30"/>
        <g className="ks-leader" opacity={open * open}>
          <path d="M174 0h21l11-7h9"/>
          <circle cx="215" cy="-7" r="2"/>
        </g>
      </g>
    })}
  </svg>
}

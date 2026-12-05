import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Arrow } from './components'
import { links } from './content'
import { SOURCES } from './knowledge'
import { SourceParticleCloud } from './SourceParticleCloud'

export const HOW_IT_WORKS_CAPTIONS = [
  'Select the sources to include in your project.',
  'Your sources come together in one knowledge library.',
  'Auto-Memory retrieves relevant context from the sources you include.',
  'Teach and review an AI Employee. 24/7 monitoring needs an always-on setup.',
]

const icons = {
  note: <><path d="M13 3H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-7M2 7h4M2 11h4M2 15h4"/><path d="m12 13 1-4 6-6a1.7 1.7 0 0 1 2.4 2.4l-6 6Z"/></>,
  audio: <path d="M2 10v4m4-8v12m4-16v20m4-14v8m4-12v16m4-10v4"/>,
  chat: <><path d="M3 3h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7l-5 4V5a2 2 0 0 1 1-2Z"/><path d="M8 16v2h9l5 4V10a2 2 0 0 0-2-2"/></>,
  code: <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18"/>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 19 6-7 4 4 3-4 4 5"/></>,
  contact: <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="10" r="3"/><path d="M6.5 19c.3-6 10.7-6 11 0"/></>,
  brain: <><path d="M12 18V5m3 8a4.2 4.2 0 0 1-3-4 4.2 4.2 0 0 1-3 4m8.6-6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.6 1.5M18 5.1a4 4 0 0 1 2.5 5.8M18 18a4 4 0 0 0 2-7.5m0 7a4 4 0 1 1-8 .5 4 4 0 1 1-8-.5M6 18a4 4 0 0 1-2-7.5m2-5.4a4 4 0 0 0-2.5 5.8"/></>,
  bot: <><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4H8M2 14h2m16 0h2M9 13v2m6-2v2"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/></>,
  server: <><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6h1m-1 11h1"/></>,
  headset: <><path d="M3 13v-1a9 9 0 0 1 18 0v5a5 5 0 0 1-5 5h-3"/><rect x="3" y="11" width="4.5" height="7" rx="2"/><rect x="16.5" y="11" width="4.5" height="7" rx="2"/></>,
  flask: <><path d="M9 2h6m-5 0v6L4.1 19a2 2 0 0 0 1.8 3h12.2a2 2 0 0 0 1.8-3L14 8V2M7 15h10"/></>,
}
type IconName = keyof typeof icons
type Chip = readonly [IconName, string, string]
const applications: readonly Chip[] = [
  ['mail', 'Email Assistant', '#83baf8'], ['server', '24/7 IT Monitoring', '#8cd1a5'],
  ['headset', 'Customer Service', '#d09ee9'], ['flask', 'Co-Scientist', '#eeba73'],
]
const memoryColor = '#cba0eb'
const employeeColor = '#8dbded'

function Icon({ name, x, y, size, color }: { name: IconName; x: number; y: number; size: number; color: string }) {
  return <svg aria-hidden="true" x={x} y={y} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}

// Every effect uses the same stage clock. The window places a departure,
// arrival or reaction inside one cycle, keeping related SVG elements in sync.
function timing(start: number, end: number): CSSProperties {
  return { '--phase-start': start + '%', '--phase-on': (start + 2) + '%',
    '--phase-off': (end - 3) + '%', '--phase-end': end + '%' } as CSSProperties
}

function Response({ kind, start, end, children }: { kind: string; start: number; end: number; children: ReactNode }) {
  return <g className="how-it-effect how-it-response" data-process={kind} data-phase-start={start}
    data-phase-end={end} aria-hidden="true" style={timing(start, end)}>{children}</g>
}

function Grains({ path, color, kind, start, end, size = 1 }: {
  path: string; color: string; kind: string; start: number; end: number; size?: number
}) {
  return <g className="how-it-effect how-it-flight" data-process={kind} data-phase-start={start}
    data-phase-end={end} aria-hidden="true" style={{ ...timing(start, end), color, offsetPath: `path("${path}")` }}>
    <g transform={`scale(${size})`} fill="currentColor">
      <circle r="2.6"/><circle cx="-4.8" cy="-1.5" r="1.6"/>
      <circle cx="-7.1" cy="1.5" r="1.35"/><circle cx="-10.2" cy="-.5" r=".9"/>
      <circle cx="-.55" cy="-.65" r=".95" fill="#fff8e8"/>
    </g>
  </g>
}

function Route({ name, path, color, lit, children }: {
  name: string; path: string; color: string; lit: boolean; children?: ReactNode
}) {
  return <g className="how-it-route" data-route={name} data-lit={lit || undefined}
    style={{ '--route-color': color } as CSSProperties} aria-hidden="true">
    <path className="how-it-wire" d={path} pathLength="100"/>
    {lit && children}
  </g>
}

function SourceStream({ index, branch, journey, step }: {
  index: number; branch: string; journey: string; step: number
}) {
  const color = SOURCES[index].color
  const launch = step === 0 ? index * 21 + 4 : index * 12 + 2
  return <g className="how-it-source-stream" data-route={`source-${index + 1}`} data-lit={step <= 1 || undefined}
    aria-hidden="true" style={{ color }}>
    <path d={branch} className="how-it-grain-trail"/>
    {step <= 1 && <Grains kind="source-emission" path={journey} color={color}
      start={launch} end={launch + (step === 0 ? 19 : 25)}/>}
  </g>
}

function ApplicationChip({ item, index, x, y, width, height, lit, compact }: {
  item: Chip; x: number; y: number; width: number; height: number
  index: number; lit: boolean; compact: boolean
}) {
  const [icon, name, color] = item
  const iconSize = compact ? 14 : 16
  const left = compact ? 10 : 14
  return <g className="how-it-chip how-it-application" data-lit={lit || undefined}
    style={{ '--chip-color': color } as CSSProperties} transform={`translate(${x} ${y})`}>
    <rect className="how-it-chip-bg" width={width} height={height} y={-height / 2} rx={height / 2}/>
    {lit && <Response kind="application-arrival" start={48+index*13} end={60+index*13}>
      <rect width={width} height={height} y={-height/2} rx={height/2} fill={color} fillOpacity=".14"
        stroke={color} strokeWidth="2"/>
      <circle cx={width-9} cy="0" r="2.4" fill={color}/>
    </Response>}
    <Icon name={icon} x={left} y={-iconSize/2} size={iconSize} color={color}/>
    <text x={left + iconSize + (compact ? 5 : 7)} y={.6} dominantBaseline="middle"
      fontSize={compact ? 12.4 : 15.5}>{name}</text>
  </g>
}

function Computer({ x, y, scale, lit, answer, compact }: { x: number; y: number; scale: number; lit: boolean; answer: boolean; compact: boolean }) {
  return <g className="how-it-hub" data-lit={lit || undefined} transform={`translate(${x} ${y}) scale(${scale})`}>
    <path className="how-it-metal" d="M-14 120h28l4 17h-36Z"/>
    <rect className="how-it-foot" x="-58" y="136" width="116" height="5" rx="2.5"/>
    <rect className="how-it-metal" x="-76" y="0" width="152" height="122" rx="12"/>
    <rect className="how-it-screen" x="-69" y="7" width="138" height="87" rx="7"/>
    {answer && <Response kind="screen-answer" start={90} end={99}>
      <rect x="-69" y="7" width="138" height="87" rx="7" fill={memoryColor} fillOpacity=".08" stroke={memoryColor} strokeWidth="2"/>
      <circle cx="-57" cy="49" r="3.6" fill={SOURCES[0].color}/><circle cx="-49" cy="45" r="3" fill={SOURCES[1].color}/>
    </Response>}
    {lit && <g className="how-it-screen-library">{SOURCES.map(({ name,color },index) => {
      const side = index % 2 ? 1 : -1
      const sx = side * (index < 2 ? 44 : 35), sy = index < 2 ? 31 : 48
      const arrival = 26 + index * 12
      return <g key={name}>
        <path className="how-it-record-guide" d={`M${sx} ${sy}l${side*5} -5m${-side*5} 5l${side*5} 4`} stroke={color}/>
        <g className="how-it-record-static" fill={color}><circle cx={sx} cy={sy} r="2.6"/></g>
        <Grains kind="screen-inlet" path={`M0 3Q0 10 ${side*10} 12Q${side*41} 13 ${sx} ${sy}`}
          start={arrival-1} end={arrival+14} color={color} size={.85}/>
        <Response kind="screen-record" start={arrival+10} end={99}>
          <path d={`M${sx+side*6} ${sy-5}L${sx} ${sy}l${side*6} 5`} fill="none" stroke={color} strokeWidth="1.2"/>
          <circle cx={sx} cy={sy} r="3.8" fill={color}/><circle cx={sx} cy={sy} r="1.35" fill="#fff7dd"/>
          <circle cx={sx+side*6} cy={sy-5} r="1.7" fill={color}/><circle cx={sx+side*6} cy={sy+5} r="1.5" fill={color}/>
        </Response>
      </g>
    })}</g>}
    <image href="/brainoid-logo.png" x="-22" y="16" width="44" height="44"/>
    <text className="how-it-wordmark" textAnchor="middle" y="81" fontSize={compact ? 18 : 18.5}>Brainoid IO</text>
    <text className="how-it-device-caption" textAnchor="middle" y="112" fontSize={compact ? 15.7 : 13.4}>Your computer</text>
  </g>
}

const satellites: readonly [number, number, IconName][] = [
  [-52,-53,'note'], [52,-53,'image'], [105,0,'code'], [52,53,'chat'], [-52,53,'audio'], [-105,0,'contact'],
]
function Memory({ x, y, scale, lit, compact }: { x: number; y: number; scale: number; lit: boolean; compact: boolean }) {
  return <g className="how-it-memory" data-lit={lit || undefined} transform={`translate(${x} ${y}) scale(${scale})`}>
    <g className="how-it-network" aria-hidden="true">{satellites.flatMap(([sx,sy], i) =>
      satellites.slice(i + 1).map(([ex,ey], j) => <path key={`${i}-${j}`} d={`M${sx} ${sy}L${ex} ${ey}`}/>))}</g>
    {lit && [0,4].map((node, index) => {
      const [sx,sy] = satellites[node]
      const edge = Math.sign(sy)*18
      const color = SOURCES[index].color
      const start = 16 + index*15
      const seek = `M-59 ${edge}Q-72 ${sy*.74} ${sx} ${sy}`
      const back = `M${sx} ${sy}Q-72 ${sy*.74} -59 ${edge}`
      return <g key={node} data-memory-source={index===0?'notes':'recordings'}>
        <path d={seek} fill="none" stroke={color} strokeOpacity=".57" strokeWidth="1.4"/>
        <Grains kind="memory-seek" path={seek} color={memoryColor} start={start} end={start+14}/>
        <Grains kind="memory-return" path={back} color={color} start={start+19} end={start+36} size={1.24}/>
      </g>
    })}
    {satellites.map(([sx,sy,icon]) => <g key={icon}>
      <circle className="how-it-satellite" cx={sx} cy={sy} r="12.5"/>
      {lit && (icon==='note'||icon==='audio') && <Response kind="memory-match" start={icon==='note'?27:42} end={icon==='note'?43:58}>
        <circle cx={sx} cy={sy} r="15.5" fill={icon==='note'?SOURCES[0].color:SOURCES[1].color} fillOpacity=".20"
          stroke={icon==='note'?SOURCES[0].color:SOURCES[1].color} strokeWidth="2.4"/>
      </Response>}
      <Icon name={icon} x={sx-7} y={sy-7} size={14} color="#b5beca"/>
    </g>)}
    <rect className="how-it-memory-core" x="-83" y="-18" width="166" height="36" rx="18"/>
    {lit && <Response kind="memory-resolved" start={59} end={83}>
      <rect x="-83" y="-18" width="166" height="36" rx="18" fill={memoryColor} fillOpacity=".12" stroke={memoryColor} strokeWidth="2"/>
      <circle cx="-70" cy="-10" r="2.9" fill={SOURCES[0].color}/><circle cx="-66" cy="9" r="2.4" fill={SOURCES[1].color}/>
    </Response>}
    <Icon name="brain" x={-72} y={-12} size={24} color={memoryColor}/>
    <text x={-42} y="1" dominantBaseline="middle" fontSize={compact ? 17.7 : 17.5}>Auto-Memory</text>
  </g>
}

function Employee({ x, y, scale, lit, compact }: { x: number; y: number; scale: number; lit: boolean; compact: boolean }) {
  return <g className="how-it-employee" data-lit={lit || undefined} transform={`translate(${x} ${y}) scale(${scale})`}>
    <rect className="how-it-metal" x="-54" y="-36" width="108" height="75" rx="7"/>
    <rect className="how-it-screen" x="-49" y="-31" width="98" height="63" rx="4"/>
    {lit && <Response kind="employee-receive" start={19} end={42}>
      <rect x="-49" y="-31" width="98" height="63" rx="4" fill={employeeColor} fillOpacity=".12" stroke={employeeColor} strokeWidth="1.7"/>
      <g fill={employeeColor}><circle cx="-29" cy="-9" r="2"/><circle cx="-23" cy="-9" r="2.6"/>
        <circle cx="23" cy="-9" r="2.6"/><circle cx="29" cy="-9" r="2"/></g>
    </Response>}
    <Icon name="bot" x={-14} y={-25} size={28} color={employeeColor}/>
    <text textAnchor="middle" y="22" fontSize={compact ? 16 : 14}>AI Employee</text>
    <path className="how-it-foot" d="M-62 40h124l-5 4H-57Z"/>
    <g className="how-it-isolation" transform="translate(0 59)">
      <rect x="-84" y="-10" width="168" height="21" rx="10"/>
      <Icon name="lock" x={-77} y={-6.5} size={13} color="#bdc9d8"/>
      <text x={-59} y="4" fontSize={compact ? 12.1 : 11.8}>Isolated virtual computer</text>
    </g>
  </g>
}

function DiagramGraphic({ compact, step }: { compact: boolean; step: number }) {
  const id = useId()
  const center = compact ? 185 : 520
  const rows = compact ? [47,82] : [62,108]
  const sourceOffset = compact ? 42 : 118
  const hubTop = compact ? 124 : 166
  const merge = compact ? 103 : 139
  const memory = compact ? {x:82,y:270,scale:.666} : {x:211,y:340,scale:1.13}
  const employee = compact ? {x:274,y:263,scale:.79} : {x:726,y:332,scale:1.08}
  const appX = compact ? [3,218,3,218] : [864,864,864,864]
  const appY = compact ? [370,370,411,411] : [298,337,376,415]
  const memoryRequest = compact ? 'M143 179C110 179 117 223 82 258' : 'M439 259C391 259 382 340 305 340'
  const memoryAnswer = compact ? 'M82 258C117 223 110 179 143 179' : 'M305 340C382 340 391 259 439 259'
  const employeeFeed = compact ? 'M227 179C267 179 274 209 274 236' : 'M601 259C637 259 626 332 669 332'
  const memoryFeed = compact ? 'M135 270Q181 306 233 270' : 'M283 349Q481 456 677 350'
  const sourceNodes = SOURCES.map((source, index) => {
    const side = index % 2 === 0 ? -1 : 1
    const x = center + side * sourceOffset, y = rows[Math.floor(index / 2)]
    const outlet = x - side * (compact ? 8 : 14)
    const junction = index < 2 ? (y + merge) / 2 : merge
    const branch = `M${outlet} ${y} C${(outlet+center)/2} ${y} ${center} ${y+4} ${center} ${junction}`
    return { source, side, x, y, branch }
  })
  return <svg className={`how-it-graphic how-it-graphic-${compact ? 'portrait' : 'wide'}`}
    viewBox={compact ? '0 0 370 454' : '0 0 1040 477'} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>Brainoid IO knowledge library</title>
    <desc id={`${id}-desc`}>Notes, meeting recordings, AI chat history and AI coding history connect to Brainoid IO on your computer. Auto-Memory retrieves relevant context. An AI Employee works on an isolated virtual computer. Example applications include Email Assistant, 24/7 IT Monitoring, Customer Service and Co-Scientist. Continuous monitoring needs an always-on deployment and the relevant connections.</desc>
    <g className="how-it-routes">
      <path className="how-it-grain-trail how-it-source-trunk" data-route="source-trunk" data-lit={step === 1 || undefined}
        d={`M${center} ${(rows[0]+merge)/2}V${hubTop+1}`}/>
      {sourceNodes.map(({ source, branch }, index) => <SourceStream key={source.name+step} index={index}
        branch={branch} journey={branch+'V'+(step===1 ? hubTop+1 : merge)} step={step}/>)}
      {step===0 && SOURCES.map(({ name,color },i) => <Response key={name} kind="junction-arrival" start={19+i*21} end={99}>
        <circle cx={center+(i%2 ? 2.5 : -2.5)} cy={merge+(i<2 ? -2.4 : 2.4)} r={compact?2.2:2.8} fill={color}/>
      </Response>)}
      <Route name="hub-memory" color={memoryColor} lit={step===2} path={memoryRequest}>
        <Grains kind="memory-request" path={memoryRequest} color={memoryColor} start={2} end={20}/>
        <Grains kind="memory-answer" path={memoryAnswer} color="#d4b8f0" start={70} end={94} size={1.3}/>
      </Route>
      <Route name="hub-employee" color={employeeColor} lit={step===3} path={employeeFeed}>
        <Grains kind="employee-input" path={employeeFeed} color={employeeColor} start={1} end={24}/>
      </Route>
      <Route name="memory-employee" color={employeeColor} lit={step===3} path={memoryFeed}>
        <Grains kind="employee-input" path={memoryFeed} color={memoryColor} start={7} end={28}/>
      </Route>
      {applications.map(([,name,color],i) => {
        const y = appY[i]
        const path = compact
          ? `M274 320C274 340 185 326 185 349V${y-8}Q185 ${y} ${i%2 ? 196 : 174} ${y}H${i%2 ? 218 : 152}`
          : `M779 332C821 332 811 ${y} 866 ${y}`
        return <Route key={name} name={`application-${i+1}`} color={color} path={path} lit={step===3}>
          <Grains kind="employee-output" path={path} color={color} start={31+i*13} end={51+i*13}/>
        </Route>
      })}
    </g>
    <text className="how-it-map-legend" x={center} y={compact ? 16 : 20} textAnchor="middle"
      fontSize={compact ? 13.3 : 20}>One unified knowledge library, private, connected</text>
    {sourceNodes.map(({ source, side, x, y }, index) => <g key={source.name} className="how-it-source" data-lit={step <= 1 || undefined}
      transform={`translate(${x} ${y})`} style={{ color: source.color, ...timing(index*21,index*21+19) }}>
      <g className="how-it-cloud-swatch"><SourceParticleCloud index={index} compact={compact}/></g>
      {step===0 && <Response kind="source-selected" start={index*21} end={index*21+19}>
        <g transform={compact?'scale(.72)':'scale(1.09)'} fill="currentColor">
          <circle cx="-15" cy="-4" r="2.6"/><circle cx="-4" cy="-7" r="2.1"/>
          <circle cx="4" cy="2" r="2.8"/><circle cx="13" cy="-3" r="1.9"/>
          <circle cx="-5" cy="6" r="1.6"/>
          <g fill="#fff2da"><circle cx="-15.5" cy="-4.7" r="1.15"/><circle cx="3.6" cy="1.3" r="1.3"/></g>
        </g>
      </Response>}
      <text x={side * (compact ? 21 : 32)} y=".6" dominantBaseline="middle"
        textAnchor={side < 0 ? 'end' : 'start'} fontSize={compact ? 12.6 : 16.5}>{source.name}</text>
    </g>)}
    {!compact && <g className="how-it-side-caption" textAnchor="middle" fontSize="18.5">
      <text x="211" y="215">A librarian that gives<tspan x="211" dy="22">you what is relevant</tspan></text>
      <text x="810" y="210">Teach Autonomous AI Employees<tspan x="810" dy="22">to work for you</tspan></text>
    </g>}
    <Computer x={center} y={hubTop} scale={compact ? .665 : 1.08} compact={compact} lit={step===1} answer={step===2}/>
    <Memory {...memory} compact={compact} lit={step===2}/>
    <Employee {...employee} compact={compact} lit={step===3}/>
    <text className="how-it-apps-legend" x={compact ? 3 : 864} y={compact ? 345 : 267}
      fontSize={compact ? 12 : 12.5}>Example applications</text>
    {applications.map((item,i) => <ApplicationChip key={item[1]} item={item} index={i}
      x={appX[i]} y={appY[i]} width={compact ? 149 : 171} height={compact ? 27 : 30} compact={compact} lit={step===3}/>)}
    <text className="how-it-privacy" x={center} y={compact ? 450 : 466} textAnchor="middle"
      fontSize={compact ? 12.8 : 16}>Private by default. Under your control.</text>
  </svg>
}

function Diagram({ step }: { step: number }) {
  return <div className="how-it-diagram"><DiagramGraphic compact={false} step={step}/><DiagramGraphic compact step={step}/></div>
}

export function HowItWorksMap({ step, direction, active }: { step: number; direction: 1 | -1; active: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  // The static, script-free rendering gets a transcript. The live diagram
  // needs its fitted layout from the first render so anchors measure it correctly.
  const interactive = typeof document !== 'undefined'
  return <div className="how-it-map" data-map-step={step+1} data-map-direction={direction===1 ? 'forward' : 'reverse'}
    data-flowing={active || undefined}>
    <div className="how-it-inner">
      <div className="how-it-heading">
        <h2 id="how-it-works-title">How it works</h2>
        <div className="how-it-heading-actions">
          {interactive && <button type="button" className="how-it-enlarge" ref={opener} aria-label="Enlarge diagram" onClick={() => {
            setExpanded(true); dialog.current?.showModal()
          }}><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4" fill="none" stroke="currentColor"/></svg><span>Enlarge diagram</span></button>}
          <a href={links.product}>Product guide <Arrow/></a>
        </div>
      </div>
      <figure className="how-it-figure" aria-labelledby="how-it-works-title">
        <Diagram step={step}/>
        <figcaption className="how-it-footer">
          <span className="how-reading-progress" aria-hidden="true"/>
          <span className="how-it-count">{String(step+1).padStart(2,'0')} / 04</span>
          <p>
            <span aria-live="polite" aria-atomic="true"><span key={step}>{HOW_IT_WORKS_CAPTIONS[step]}</span></span>
            <a className="how-watch-process" href="/media/how-brainoid-works.mp4">Watch animation</a>
          </p>
          {!interactive && <details className="how-it-transcript">
            <summary>Read the diagram</summary>
            <p>{HOW_IT_WORKS_CAPTIONS.join(' ')}</p>
          </details>}
        </figcaption>
      </figure>
    </div>
    <dialog ref={dialog} className="how-it-dialog" aria-label="Enlarged knowledge library diagram"
      onClose={() => { setExpanded(false); opener.current?.focus({ preventScroll: true }) }}>
      {expanded && <><div className="how-it-dialog-bar"><span>Brainoid IO · Knowledge library</span>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>Close ×</button></div>
        <div className="how-it-pan" tabIndex={0} role="region" aria-label="Enlarged diagram, scroll to explore"><Diagram step={step}/></div></>}
    </dialog>
  </div>
}

import { SOURCE_IDS } from '../knowledge'
import { chapters } from '../content'
import { cycleEdges, cycleVertices, otherEdges } from './research-graph'

export const COUNT = 52_000
export type Point = readonly [number, number, number]
type Lobe = readonly [center: Point, radii: Point]
type Cluster = { center: Point; anchor: Point; lobes: readonly [Lobe, Lobe, Lobe] }
const clusters: readonly Cluster[] = [
  { center: [-1.41,.78,.00], anchor: [-1.62,.93,.38], lobes: [
    [[-.10,-.12,.02],[.75,.42,.56]], [[-.14,.17,-.12],[.51,.47,.53]], [[.31,-.01,.06],[.46,.34,.43]],
  ] },
  { center: [1.38,.76,-.03], anchor: [1.53,.91,.41], lobes: [
    [[.15,-.12,.03],[.77,.39,.49]], [[-.23,.12,-.13],[.56,.48,.57]], [[.33,.06,.04],[.52,.32,.43]],
  ] },
  { center: [.04,-.04,.22], anchor: [.16,-.04,.45], lobes: [
    [[-.09,-.12,.07],[.77,.42,.55]], [[-.12,.24,-.04],[.49,.63,.49]], [[.28,-.06,.12],[.52,.36,.44]],
  ] },
  { center: [-1.43,-.78,.08], anchor: [-1.50,-.88,.50], lobes: [
    [[.04,-.08,.06],[.74,.38,.48]], [[-.20,.11,-.12],[.51,.39,.57]], [[.31,-.13,.16],[.48,.33,.39]],
  ] },
  { center: [1.34,-.87,.14], anchor: [1.39,-.99,.58], lobes: [
    [[.02,-.08,.03],[.59,.41,.51]], [[.13,.20,-.12],[.41,.49,.47]], [[-.21,-.14,.11],[.43,.33,.45]],
  ] },
]
export const CLUSTER_CENTERS = clusters.map(({ center }) => center)

const anatomyCenters: readonly Point[] = [
  [-1.43,.88,.03], [1.45,.89,.02], [0,-.03,.29], [-1.47,-.88,.12], [1.46,-.90,.14],
]

function anatomyStrand(x: number, y: number, t: number): Point {
  const side = Math.sign(x), row = Math.sign(y)
  const inv = 1-t
  return [
    inv**3*x*.82 + 3*inv**2*t*side*.84 + 3*inv*t*t*side*.92 + t**3*side*.16,
    inv**3*y*.84 + 3*inv**2*t*y*.55 + 3*inv*t*t*row*.12 + t**3*row*.10,
    .12 + t*.33,
  ]
}

type Route = { from: number; to: number; start: Point; bend: Point; end: Point }
const routes: readonly Route[] = [
  {from:0,to:1,start:[-.94,.86,-.03],bend:[.08,1.45,-.35],end:[.88,.83,-.02]},
  {from:0,to:2,start:[-1.03,.51,.09],bend:[-.52,.40,.13],end:[-.25,.23,.22]},
  {from:1,to:2,start:[1.19,.43,-.02],bend:[1.03,.07,-.14],end:[.50,.11,.16]},
  {from:2,to:3,start:[-.37,-.09,.14],bend:[-1.77,.12,-.09],end:[-1.63,-.64,.11]},
  {from:2,to:4,start:[.08,-.29,.11],bend:[.31,-1.06,-.02],end:[.89,-.73,.10]},
]

function routePoint({start,bend,end}:Route,t:number):Point {
  const inv=1-t
  return [
    inv*inv*start[0]+2*inv*t*bend[0]+t*t*end[0],
    inv*inv*start[1]+2*inv*t*bend[1]+t*t*end[1],
    inv*inv*start[2]+2*inv*t*bend[2]+t*t*end[2],
  ]
}

const linkStops = [.27,.52,.76]
export const ANATOMY_LINKS = SOURCE_IDS.map(from => {
  const [x,y] = anatomyCenters[from]
  const at = (t:number) => anatomyStrand(x,y,.16+.69*t)
  return {
    from, to:2, at,
    points: Array.from({length:25},(_,i)=>anatomyStrand(x,y,.08+.83*i/24)),
    beadIds: linkStops.map((_,i)=>(45+i)*clusters.length+from),
  }
})
export const ANATOMY_BEAD_COUNT = ANATOMY_LINKS.length*linkStops.length
const anatomyBeadsById = new Map(ANATOMY_LINKS.flatMap((route,i)=>
  linkStops.map((t,j)=>[route.beadIds[j],{slot:i*linkStops.length+j+1,point:route.at(t)}] as const)))

export const CLUSTER_LINKS = routes.map((route,i) => ({
  ...route,
  beadIds: linkStops.map((_,n)=>(20 + 3*i + n)*clusters.length + (n === 1 ? route.to : route.from)),
  at: (t:number)=>routePoint(route,t),
  points: Array.from({length:19},(_,j)=>routePoint(route,j/18)),
}))

// A few of the existing category beads move onto each link when knowledge connects.
const linkBeads = new Map(CLUSTER_LINKS.flatMap(route => linkStops.map((t,n)=>[route.beadIds[n],route.at(t)] as const)))

// The central ridge rises behind the warm folds. The cyan shoulder and violet base overlap their edges.
const HERO_LOBES: readonly (readonly [Lobe, Lobe, Lobe])[] = [
  [[[-1.24, .29, .02], [1.22, .58, .85]], [[-.83, .55, -.32], [.64, .48, .78]], [[-.38, .14, .49], [.94, .47, .50]]],
  [[[1.28, -.12, .08], [1.23, .61, .95]], [[.94, .37, -.39], [.84, .67, .89]], [[1.57, -.23, .49], [.84, .45, .63]]],
  [[[-.05, .61, -.66], [1.00, .73, .84]], [[.49, .41, -.10], [.75, .79, .70]], [[-.39, .32, -.50], [.84, .55, .75]]],
  [[[-1.13, -.10, .61], [1.24, .57, .89]], [[-.70, -.25, 1.04], [.87, .65, .56]], [[-.38, .13, .83], [.65, .64, .52]]],
  [[[.26, -.47, .78], [1.16, .58, .72]], [[.76, -.49, .59], [.79, .51, .76]], [[-.36, -.48, 1.07], [.69, .46, .54]]],
]
const HERO_ANCHORS: readonly Point[] = [
  [-1.35, .48, .91], [1.66, -.12, 1.08], [.24, .84, .44],
  [-1.28, -.14, 1.35], [.64, -.41, 1.32],
]
export const MEMORY_CENTERS: readonly Point[] = [
  [-0.69, 0.54, 0.33], [-0.77, -0.36, 0.54], [0.67, 0.59, 0.09],
  [0.71, -0.44, 0.18], [0.07, 0.05, -0.56],
]
export const SOURCE_STACK: readonly Point[] = [
  [-1.52,.85,.16], [-1.52,.29,.19], [-.49,.05,-.46], [-1.52,-.29,.21], [-1.52,-.85,.26],
]
const LIBRARY_TILES: readonly Point[] = [
  [-.91,.84,.05], [.91,.84,-.14], [-.91,-.76,-.08], [.91,-.76,.13],
]
export const LIBRARY_FRAME = [[-.70,-.33],[.62,-.33],[.72,-.23],[.72,.33],[-.60,.33],[-.70,.23],[-.70,-.33]] as const

export function libraryTilePoint(index:number,u:number,v:number,depth=0):Point {
  const [x,y,z]=LIBRARY_TILES[index]
  return [x+u+v*.09,y+v+u*.095,z+u*.36-v*.23+depth]
}
export const CURATED: Point = [.70,.03,.22]
export const MEMORY_ITEM: Point = [1.49,-.59,.32]
export const MODELS: readonly Point[] = [[1.71,.80,.09], [1.85,.27,.03], [1.85,-.28,-.03], [1.71,-.82,-.09]]
export const DEVICE_MODEL: Point = [.68,-.57,.19]
export const CHAT: Point = [1.38,.43,.24]
export const ANSWER_SLOT: Point = [1.38,-.44,.24]
export const EMPLOYEE: Point = [1.38,.04,.21]
export const WORKFLOW: readonly Point[] = [[.24,.68,.03],[.93,.02,.18],[1.70,-.65,.32]]

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function place(local: Point, center: Point, stretch: Point): Point {
  return [center[0] + local[0] * stretch[0], center[1] + local[1] * stretch[1], center[2] + local[2] * stretch[2]]
}

function libraryParticle(index:number,radius:number,sweep:number,latitude:number,phase:number,mark:number):Point {
  const jitter=(latitude-.5)*.029
  const depth=(mark-.5)*.098
  if(radius<.15){
    const distance=sweep*(LIBRARY_FRAME.length-1)
    const side=Math.floor(distance)
    const [u0,v0]=LIBRARY_FRAME[side], [u1,v1]=LIBRARY_FRAME[side+1]
    const t=distance-side
    return libraryTilePoint(index,u0+(u1-u0)*t+jitter,v0+(v1-v0)*t+jitter,depth*.45)
  }
  const row=Math.floor(phase*5)
  switch(index){
    case 0:
      return libraryTilePoint(index,-.54+sweep*[.97,.78,1.01,.63,.84][row],.22-row*.105+jitter,depth)
    case 1: {
      const u=(Math.floor(sweep*46)/45-.5)*1.14+jitter*.25
      const envelope=.025+.205*Math.pow(Math.sin(sweep*14.2)*Math.sin(sweep*28.6),2)
      return libraryTilePoint(index,u,(latitude*2-1)*envelope,depth)
    }
    case 2: {
      const upper=phase<.56
      const u=(upper?-.51:-.10)+sweep*(upper?.77:.64)
      const v=(upper?.119:-.13)+(latitude-.5)*.102
      return libraryTilePoint(index,u,v,depth)
    }
    default:
      return libraryTilePoint(index,[-.55,-.46,-.32,-.45,-.55][row]+sweep*[.59,.83,.73,.61,.48][row],.22-row*.105+jitter,depth)
  }
}

function volume(r: number, azimuth: number, polar: number, fold: number): Point {
  const theta = azimuth * Math.PI * 2
  const up = 2 * polar - 1
  const transverse = Math.sqrt(1 - up * up)
  const radius = Math.pow(r, 0.46) * (0.87 + 0.13 * Math.sin(theta * 3 + up * 2) + 0.10 * Math.cos(theta * 5 - up))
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
  const [center, radii] = stratum < .54 ? main : stratum < .82 ? crest : fold
  const [x, y, z] = place(local, center, radii)
  // Bend nearby lobes through the same folds to break up the ridge and give the base some weight.
  const ridge = .17 * Math.sin(x * 3.7 + z * 1.9) + .09 * Math.sin(z * 5.1 - x * 2.6)
  const channel = (x - .18 + .30 * Math.sin(z * 2.1)) / .29
  const cleft = .32 * Math.exp(-channel * channel)
  const height = y + ridge - cleft
  return [x + .09 * Math.sin(z * 3.4 + y * 1.3), height < -.62 ? -.62 + (height + .62) * .63 : height, z]
}

function clusterParticle(local: Point, color: number, stratum: number, radial: number): Point {
  const { center, lobes: [core, crest, shoulder] } = clusters[color]
  const [origin, radii] = stratum < .54 ? core : stratum < .81 ? crest : shoulder
  const [x, y, z] = place(local, origin, radii)
  const crestHeight = .095 * Math.sin(6.8*x + 3.3*z + color*1.6) + .041 * Math.cos(10*z - x*4.2)
  const horizon = 1 + Math.max(0, radial - .968)*9
  return place([x*horizon, (y + crestHeight)*horizon, z*horizon], center, [1,1,1])
}

export function makeCloud() {
  const rng = randomSource(20261129)
  const count = COUNT
  const poses = chapters.map(() => new Float32Array(count * 3))
  const traits = new Float32Array(count * 4)
  const librarySources = new Float32Array(count)
  const anatomyBeads = new Float32Array(count)
  const graph = new Float32Array(count * 2)
  const anchorIds = Array.from({ length: 5 }, (_, category) => category * 16)
  const anchors = poses.map(() => Array.from({ length: 5 }, () => [0, 0, 0] as Point))
  for (let i = 0; i < count; i++) {
    const color = i % clusters.length
    const radius = rng(), sweep = rng(), latitude = rng(), mark = rng(), phase = rng()
    const anchor = i === anchorIds[color]
    const local = volume(radius, sweep, latitude, color * 0.93)
    const original = anchor ? HERO_ANCHORS[color] : heroParticle(local, color, phase)
    let sourceIndex = SOURCE_IDS.findIndex(group=>group===color)
    // Extend the neighbouring colours across the ivory ridge without moving any particles.
    if (color === 2) {
      let nearest = Infinity
      for (const [index,source] of SOURCE_IDS.entries()) {
        const [x, y, z] = HERO_LOBES[source][0][0]
        const distance = (original[0]-x)**2 + (original[1]-y)**2 + (original[2]-z)**2
        if (distance < nearest) {
          nearest = distance
          sourceIndex = index
        }
      }
    }
    const classified = anchor ? clusters[color].anchor : clusterParticle(local, color, phase, radius)
    const link = linkBeads.get(i)
    const connected = link ?? classified
    const anatomyCenter = anatomyCenters[color]
    const clusterCenter = clusters[color].center
    const anatomyOffset: Point = [classified[0]-clusterCenter[0], classified[1]-clusterCenter[1], classified[2]-clusterCenter[2]]
    const anatomyBead = anatomyBeadsById.get(i)
    const anatomy = anatomyBead?.point ?? place(anatomyOffset, anatomyCenter, color===2?[.97,.88,1.07]:[1,1,1])
    anatomyBeads[i] = anatomyBead?.slot ?? 0
    // Shared particles fill all four tiles. Keep each tile in its own source colour.
    librarySources[i] = color===2 ? Math.floor(mark*SOURCE_IDS.length) : sourceIndex
    const library = libraryParticle(librarySources[i],radius,sweep,latitude,phase,mark)
    const entry = place(local, SOURCE_STACK[color], [.62,.25,.47])
    const tool = color === 2 ? place(local,[.68,.04,-.06],[1.05,.61,.76]) : entry
    const isOriginal = color !== 2 && (phase < .58 || anchor)
    let memory = isOriginal ? entry : place(local,place(MEMORY_CENTERS[color],CURATED,[.48,.56,.67]),[.61,.48,.66])
    if(color===2&&mark<=.083&&!anchor)memory=place(local,MEMORY_ITEM,[.27,.095,.28])
    const retained = place(original, [-.77,.02,-.16], [.56,.75,.69])
    const reactive = color === 0 || color === 1 ? entry : place(original, [-.97,-.29,-.19], [.48,.62,.61])
    const employee = place(original, [-.93,.07,-.14], [.52,.71,.65])
    const practice = color === 4 && phase > .91 ? place(local,[-.23,-.79,.37],[.42,.18,.38]) : employee
    const autonomy = phase > .78 ? place(local,WORKFLOW[color%3],[.42,.24,.47]) : place(original,[-1.24,.03,-.16],[.40,.61,.58])
    const owned = place(original,[-.70,.01,-.12],[.52,.74,.66])
    const vision = place(original,[0,-.11,0],[.77,.78,.81])
    // Share the particle budget between compact hubs, the route and the other edges.
    const vertexIndex = Math.min(cycleVertices.length-1,Math.floor(phase/.68*cycleVertices.length))
    let evidence=place(local,cycleVertices[vertexIndex],[.182,.176,.182])
    if(phase>.68){
      const onCycle=phase<.90
      const edges=onCycle?cycleEdges:otherEdges
      const edgeIndex=Math.floor(sweep*edges.length)
      const [a,b]=edges[edgeIndex]
      const position=Math.min(.995,Math.max(.005,latitude))
      const from=cycleVertices[a],to=cycleVertices[b]
      const center:Point=[
        from[0]+(to[0]-from[0])*position,
        from[1]+(to[1]-from[1])*position,
        from[2]+(to[2]-from[2])*position,
      ]
      evidence=place(local,center,[.022,.022,.022])
      graph.set([onCycle?1:2,edgeIndex+position],i*2)
    }else{
      graph.set([0,vertexIndex],i*2)
    }
    const close = place(original,[0,0,0],[.97,.96,1])
    const variants = [original, anatomy, connected, library, tool, memory, retained,
      reactive, employee, practice, autonomy, owned, vision, evidence, close]
    variants.forEach((point, pose) => {
      poses[pose].set(point, i * 3)
      if (anchor) anchors[pose][color] = point
    })
    traits.set([color, anchor ? 1 : link ? .981 : mark, phase, sourceIndex], i * 4)
  }
  return { poses, traits, graph, anchors, anchorIds, librarySources, anatomyBeads }
}

import { SOURCE_IDS } from '../knowledge'
import { SCENE } from '../content'
import { ANATOMY_GRID_STEP, anatomyFields } from './anatomy-field'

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
export const CONNECTED_ORB_CENTER: Point = [0,-.03,.29]

const knowledgeCenters: readonly Point[] = [
  [-1.43,.88,.03], [1.45,.89,.02], CONNECTED_ORB_CENTER, [-1.47,-.88,.12], [1.46,-.90,.14],
]

export const CONNECTED_SHELL_BUILD = .30

function sourceShell(group: number, angle: number, radius: number, depth: number, pin: number) {
  const [x,y,z]=knowledgeCenters[group]
  const center:Point=[x*.86,CONNECTED_ORB_CENTER[1]+(y-CONNECTED_ORB_CENTER[1])*.86,z]
  return { center, x: Math.cos(angle), y: Math.sin(angle), radius, depth, pin, contact: group>2 ? .36 : .30 }
}

const sourceShells = [
  sourceShell(0,2.37,.85,.57,.26),
  sourceShell(1,.80,.84,.60,-.26),
  null,
  sourceShell(3,3.85,.85,.63,-.30),
  sourceShell(4,5.48,.82,.64,.32),
] as const

type SourceShell = NonNullable<(typeof sourceShells)[number]>

function shellPoint(shell: SourceShell, length: number, width: number, face: number): Point {
  const along=length*.969
  const rim=Math.sqrt(1-along*along)
  // The opening bends back out to meet the convex rim at both tapered tips.
  const hollow=.037+(Math.sqrt(1-.969**2)-.037)*Math.abs(length)**1.68
  const outward=hollow+width*(rim-hollow)
  const depth=Math.sqrt(Math.max(0,1-along*along-outward*outward))*face*shell.depth
  const { center, x, y, radius }=shell
  return [center[0]+radius*(x*outward-y*along),center[1]+radius*(y*outward+x*along),center[2]+radius*depth]
}

function shellParticle(shell: SourceShell, local: Point, sweep: number, radial: number, seed: number) {
  const tangent=local[1]*shell.x-local[0]*shell.y
  const atOpening=seed>.958
  const length=.998*Math.sin(Math.max(-1,Math.min(1,tangent))*Math.PI*.5)*(atOpening?.36:1)
  const width=atOpening ? shell.contact-.115+radial*.21 : 1-(seed/.958)**2.16
  const face=(atOpening||sweep>.33 ? .92 : -.61)*(.89+radial*.17)
  const point=shellPoint(shell,length,width,face)
  // Keep fine grains along the opening and concentrate larger mineral beads on the outer rind.
  const density=Math.min(1,Math.max(0,(width-.036)/.82))
  const finish=atOpening ? .32+.12*radial : .20+.80*density*density*(3-2*density)
  return { point, finish }
}

type AnatomyCell = { x:number; y:number; tone:number; weight:number; order:number }

function anatomyPoint(x: number,y: number,z: number): Point {
  return [(x-590)/177,(350-y)/180,z]
}

function readAnatomy(group: typeof SOURCE_IDS[number]) {
  const field=anatomyFields[group], shell=sourceShells[group]
  const packed=atob(field.packed)
  const cells:AnatomyCell[]=[]
  let index=-1, weight=0
  for (let byte=0;byte<packed.length;) {
    let gap=packed.charCodeAt(byte++)
    while (gap===255) { index+=255;gap=packed.charCodeAt(byte++) }
    index+=gap+1
    const pixel=packed.charCodeAt(byte++)
    const x=field.x+(index%field.columns+.5)*ANATOMY_GRID_STEP
    const y=field.y+(Math.floor(index/field.columns)+.5)*ANATOMY_GRID_STEP
    const [sceneX,sceneY]=anatomyPoint(x,y,0)
    const density=pixel>>4
    weight+=density
    cells.push({ x,y,tone:(pixel&15)/15,weight:density,order:sceneY*shell.x-sceneX*shell.y })
  }
  cells.sort((a,b)=>a.order-b.order)
  return { cells, weight, pin:anatomyPoint(field.pin[0],field.pin[1],.39) }
}

const linkStops = [.27,.52,.76]
export const KNOWLEDGE_LINK_RANGE = .91
export const KNOWLEDGE_LINKS = SOURCE_IDS.map(source => {
  const shell=sourceShells[source]
  const [x,y]=shell.center
  const side = Math.sign(x), row = Math.sign(y)
  const contact=shellPoint(shell,0,shell.contact,.92)
  const controls: readonly Point[] = [contact,[side*.98,y*.64,.29],[side*.91,row*.14,.34],[side*.16,row*.10,.45]]
  const at = (progress:number):Point => {
    const t=KNOWLEDGE_LINK_RANGE*progress, inv=1-t
    const [a,b,c,d]=controls
    const axis=(i:0|1|2) => inv**3*a[i]+3*inv**2*t*b[i]+3*inv*t*t*c[i]+t**3*d[i]
    return [axis(0),axis(1),axis(2)]
  }
  return {
    source, at, controls,
    points: Array.from({length:25},(_,i)=>at(i/24)),
    beadIds: linkStops.map((_,i)=>(45+i)*clusters.length+source),
  }
})
export const KNOWLEDGE_BEAD_COUNT = KNOWLEDGE_LINKS.length*linkStops.length
const knowledgeBeadsById = new Map(KNOWLEDGE_LINKS.flatMap((route,i)=>
  linkStops.map((t,j)=>[route.beadIds[j],{slot:i*linkStops.length+j+1,point:route.at(t)}] as const)))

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
export const SOURCE_STACK: readonly Point[] = [
  [-1.52,.85,.16], [-1.52,.29,.19], [-.49,.05,-.46], [-1.52,-.29,.21], [-1.52,-.85,.26],
]
const LIBRARY_TILES: readonly Point[] = [
  [-1.12,.73,.11], [1.12,.73,-.08], [-1.12,-.66,-.08], [1.12,-.66,.14],
]
export const WORKSPACE_CORE: Point = [0,.03,.20]

export function libraryTilePoint(index:number,u:number,v:number,depth=0):Point {
  const [x,y,z]=LIBRARY_TILES[index]
  return [x+u+v*.10,y+v+u*.075,z+u*.30-v*.24+depth]
}
export const WORKSPACE_LINKS = SOURCE_IDS.map((category,index)=>({
  category, from:libraryTilePoint(index,index%2===0?.37:-.37,0), to:WORKSPACE_CORE,
}))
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
  const poses = Array.from({length: SCENE.connected + 1}, () => new Float32Array(count * 3))
  const traits = new Float32Array(count * 4)
  const librarySources = new Float32Array(count)
  const knowledgeBeads = new Float32Array(count)
  const shellFinish = new Float32Array(count)
  const anatomyFinish = new Float32Array(count)
  const anatomyOrder = new Float32Array(count)
  const anatomyDepth = new Float32Array(count)
  const anatomyGroups = Array.from({ length:clusters.length },()=>[] as number[])
  // The shared renderer binds a graph attribute even for these non-graph poses.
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
    const clusterCenter = clusters[color].center
    const clusterOffset: Point = [classified[0]-clusterCenter[0], classified[1]-clusterCenter[1], classified[2]-clusterCenter[2]]
    const knowledgeBead = knowledgeBeadsById.get(i)
    const cluster = place(clusterOffset, knowledgeCenters[color], color===2?[.97,.88,1.07]:[1,1,1])
    const originGroup = SOURCE_IDS[Math.floor((Math.fround(phase)*23%1)*SOURCE_IDS.length)]
    const separatedGroup = color===2 ? originGroup : color as typeof SOURCE_IDS[number]
    const fromShell=sourceShells[separatedGroup]
    anatomyGroups[separatedGroup].push(i)
    anatomyOrder[i]=local[1]*fromShell.x-local[0]*fromShell.y
    anatomyDepth[i]=local[2]
    const shell = sourceShells[color]
    const grain = shell ? shellParticle(shell,local,sweep,radius,phase) : null
    const connected = knowledgeBead?.point ?? (shell && anchor ? shellPoint(shell,shell.pin,.90,.92) : grain?.point ?? cluster)
    knowledgeBeads[i] = knowledgeBead?.slot ?? 0
    shellFinish[i] = anchor ? 1 : grain?.finish ?? 0
    // Keep each shared particle's source colour as it moves into the workspace.
    librarySources[i] = color===2 ? SOURCE_IDS.indexOf(originGroup) : sourceIndex
    const offset = i * 3
    poses[SCENE.living].set(original, offset)
    poses[SCENE.connected].set(connected, offset)
    if (anchor) {
      anchors[SCENE.living][color] = original
      anchors[SCENE.connected][color] = connected
    }
    traits.set([color, anchor ? 1 : mark, phase, sourceIndex], i * 4)
  }

  for (const group of SOURCE_IDS) {
    const { cells, weight, pin }=readAnatomy(group)
    const indices=anatomyGroups[group]
    // Preserve order along each ridge as the same grains curl into the Connected shell.
    indices.sort((a,b)=>anatomyOrder[a]-anatomyOrder[b])
    let cellIndex=0, accumulated=cells[0].weight
    indices.forEach((id,rank)=>{
      const quantile=(rank+.5)*weight/indices.length
      while (accumulated<quantile && cellIndex<cells.length-1) accumulated+=cells[++cellIndex].weight
      const { x,y,tone }=cells[cellIndex]
      const seed=traits[id*4+2], mark=traits[id*4+1]
      const dx=(seed*164.56%1-.5)*ANATOMY_GRID_STEP
      const dy=((seed*311.331+mark*22.77)%1-.5)*ANATOMY_GRID_STEP
      const depth=.10+.32*tone+.19*anatomyDepth[id]+dx*.020
      const separated=id===anchorIds[group] ? pin : anatomyPoint(x+dx,y+dy,depth)
      poses[SCENE.anatomy].set(separated,id*3)
      anatomyFinish[id]=id===anchorIds[group] ? 1 : tone
      if (id===anchorIds[2]) anchors[SCENE.anatomy][2]=separated
    })
    anchors[SCENE.anatomy][group]=pin
  }
  return { poses, traits, graph, anchors, anchorIds, librarySources, knowledgeBeads, shellFinish, anatomyFinish }
}

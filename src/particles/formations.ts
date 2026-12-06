import { SOURCE_IDS } from '../knowledge'
import { SCENE } from '../content'
import { ANATOMY_GRID_STEP, anatomyFields } from './anatomy-field'
import { randomSource } from './random'
export { randomSource } from './random'

export const COUNT = 52_000
export type Point = readonly [number, number, number]
type Lobe = readonly [center: Point, radii: Point]
export const CLUSTER_CENTERS: readonly Point[] = [
  [-1.41,.78,.00], [1.38,.76,-.03], [.04,-.04,.22], [-1.43,-.78,.08], [1.34,-.87,.14],
]
export const CONNECTED_ORB_CENTER: Point = [0,-.03,.29]

type SourceId = typeof SOURCE_IDS[number]
const ridgeTangents = [2.37,.80,0,3.85,5.48].map(angle=>[Math.cos(angle),Math.sin(angle)] as const)
// Sampled, populated cells on the inner edge of each reference ridge (pixel x, pixel y, tone).
const routeOrigins = {
  0: [269.5,189.5,10], 1: [890.5,165.5,4], 3: [260.5,516.5,9], 4: [880.5,522.5,5],
} as const satisfies Record<SourceId, Point>

type AnatomyCell = { x:number; y:number; tone:number; weight:number; order:number }

function anatomyPoint(x: number,y: number,z: number): Point {
  return [(x-590)/177,(350-y)/180,z]
}

function anatomyInset(group: SourceId) {
  return [group===0||group===3 ? 60 : -60,group<2 ? 20 : -20] as const
}

function readAnatomy(group: SourceId) {
  const field=anatomyFields[group], [tangentX,tangentY]=ridgeTangents[group]
  // Move the whole ridge and its label pin together in reference-image pixels.
  const [insetX,insetY]=anatomyInset(group)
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
    cells.push({ x:x+insetX,y:y+insetY,tone:(pixel&15)/15,weight:density,order:sceneY*tangentX-sceneX*tangentY })
  }
  cells.sort((a,b)=>a.order-b.order)
  return { cells, weight, pin:anatomyPoint(field.pin[0]+insetX,field.pin[1]+insetY,.39) }
}

const knowledgeLinkRange = .91
export const KNOWLEDGE_LINKS = SOURCE_IDS.map(source => {
  const [referenceX,referenceY,tone]=routeOrigins[source]
  const [insetX,insetY]=anatomyInset(source)
  const contact=anatomyPoint(referenceX+insetX,referenceY+insetY,.21+.32*(tone/15))
  const [x,y,z]=contact, orbY=CONNECTED_ORB_CENTER[1]
  const controls: readonly Point[] = [contact,[x*.72,orbY+(y-orbY)*.56,z],[x*.48,orbY+(y-orbY)*.12,.34],CONNECTED_ORB_CENTER]
  const at = (progress:number):Point => {
    const t=knowledgeLinkRange*progress, inv=1-t
    const [a,b,c,d]=controls
    const axis=(i:0|1|2) => inv**3*a[i]+3*inv**2*t*b[i]+3*inv*t*t*c[i]+t**3*d[i]
    return [axis(0),axis(1),axis(2)]
  }
  return { source, at }
})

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

// Volume sectors follow the source layout: notes and meetings above chat and code.
const sourceSectors = [1, 0, 2, 3] as const
function openingParticle(source: number, random: () => number): Point {
  for (;;) {
    const depth = 2 * random() - 1
    const rim = Math.sqrt(1 - depth * depth)
    const radius = Math.cbrt(random())
    const ring = rim * radius
    // Warp the shared boundaries through the volume rather than tinting by screen position.
    const bend = .16 * Math.sin(3 * ring - .7) + .12 * Math.sin(2.3 * depth + ring)
    const azimuth = (sourceSectors[source] + random()) * Math.PI / 2 + bend
    const x = rim * Math.cos(azimuth) * radius
    const y = rim * Math.sin(azimuth) * radius
    const z = depth * radius
    const fold = Math.sin(7 * x + 3 * y - 2 * z + 2.1 * Math.sin(3.5 * y + 4 * z))
    const grain = .5 + .5 * Math.cos(7 * z - 5 * y + 1.6 * Math.sin(5 * x))
    if (random() > .19 + .81 * (1 - fold * fold) * (.46 + .54 * grain)) continue
    // A thin fringe of strays softens the silhouette without flattening its poles.
    const edge = 1 + .026 * fold + .022 * Math.sin(4 * x + 3 * z)
    const fringe = random() ** 24 * .12
    const scale = 1.83 * (edge + fringe)
    return [x * scale, y * scale, z * scale]
  }
}

// Trade a few nearby grains between adjoining lobes in the second scroll pose.
// The cloud keeps the same silhouette and each grain keeps its source colour through the morph.
function mingleCloudEdges(pose: Float32Array, anchors: readonly number[]) {
  const random = randomSource(160724)
  const neighbours = [[0,1], [1,4], [4,3], [3,0]] as const
  for (let first = 0; first + 4 < pose.length / 3; first += CLUSTER_CENTERS.length) {
    if (random() > .55) continue
    const [left,right] = neighbours[Math.floor(random() * neighbours.length)]
    const a = (first + left) * 3, b = (first + right) * 3
    if (first + left === anchors[left] || first + right === anchors[right]) continue
    if (Math.hypot(pose[a] - pose[b], pose[a+1] - pose[b+1]) > 1.6) continue
    for (let axis = 0; axis < 3; axis++) {
      const coordinate = pose[a+axis]
      pose[a+axis] = pose[b+axis]
      pose[b+axis] = coordinate
    }
  }
}

export function makeCloud() {
  const rng = randomSource(20261129)
  const sphereRandom = randomSource(716031)
  const count = COUNT
  const openingSphere = new Float32Array(count * 3)
  const poses = Array.from({length: SCENE.connected + 1}, () => new Float32Array(count * 3))
  const traits = new Float32Array(count * 4)
  const librarySources = new Float32Array(count)
  const anatomyFinish = new Float32Array(count)
  const anatomyOrder = new Float32Array(count)
  const anatomyDepth = new Float32Array(count)
  const anatomyGroups = Array.from({ length:CLUSTER_CENTERS.length },()=>[] as number[])
  // The shared renderer binds a graph attribute even for these non-graph poses.
  const graph = new Float32Array(count * 2)
  const anchorIds = Array.from({ length: 5 }, (_, category) => category * 16)
  const anchors = poses.map(() => Array.from({ length: 5 }, () => [0, 0, 0] as Point))
  for (let i = 0; i < count; i++) {
    const color = i % CLUSTER_CENTERS.length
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
    const originGroup = SOURCE_IDS[Math.floor((Math.fround(phase)*23%1)*SOURCE_IDS.length)]
    const separatedGroup = color===2 ? originGroup : color
    const [tangentX,tangentY]=ridgeTangents[separatedGroup]
    anatomyGroups[separatedGroup].push(i)
    anatomyOrder[i]=local[1]*tangentX-local[0]*tangentY
    anatomyDepth[i]=local[2]
    // Keep each shared particle's source colour as it moves into the workspace.
    librarySources[i] = color===2 ? SOURCE_IDS.indexOf(originGroup) : sourceIndex
    const offset = i * 3
    openingSphere.set(openingParticle(sourceIndex,sphereRandom),offset)
    poses[SCENE.living].set(original, offset)
    if (anchor) anchors[SCENE.living][color] = original
    traits.set([color, anchor ? 1 : mark, phase, sourceIndex], i * 4)
  }

  mingleCloudEdges(poses[SCENE.living],anchorIds)
  for (const group of SOURCE_IDS) {
    const { cells, weight, pin }=readAnatomy(group)
    const indices=anatomyGroups[group]
    // Keep the sampled color and density in the same neighborhoods across both scenes.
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
  poses[SCENE.connected].set(poses[SCENE.anatomy])
  anchors[SCENE.connected]=anchors[SCENE.anatomy].slice()
  return { poses, openingSphere, traits, graph, anchors, anchorIds, librarySources, anatomyFinish }
}

import { lerp, ramp } from './choreography'
import type { Point } from './formations'

// First carry a source out of the mixed cloud, then let its grains settle into their ridge.
// These three weights per source drive the GPU, the canvas fallback and the label pins.
export function separationPhases(progress:number, phases:Float32Array) {
  for (let source=0;source<4;source++) {
    const start=source*.055
    const travel=ramp(progress,start,start+.78)
    const settle=ramp(progress,start+.12,start+.835)
    phases[source*3]=settle
    phases[source*3+1]=travel-settle
    phases[source*3+2]=travel*(1-travel)
  }
  return phases
}

export function sourceTravel(from:Float32Array,to:Float32Array,traits:Float32Array) {
  const delta=new Float64Array(12), counts=new Uint32Array(4)
  for (let i=0;i<from.length/3;i++) {
    const source=traits[i*4+3]
    counts[source]++
    for (let axis=0;axis<3;axis++) delta[source*3+axis]+=to[i*3+axis]-from[i*3+axis]
  }
  return Float32Array.from(delta,(total,index)=>total/counts[Math.floor(index/3)])
}

export function peelPosition(from:Point,to:Point,source:number,seed:number,phases:Float32Array,groupTravel:Float32Array):Point {
  const offset=source*3, side=source%2===0?-1:1, row=source<2?1:-1
  const settle=phases[offset], pulse=phases[offset+2]
  // Outer grains lead, drawing a short tail from the body of each colour.
  const edge=Math.max(-.5,Math.min(.6,.38*(side*from[0]+row*from[1])-.35+(seed-.5)*.28))
  const carry=phases[offset+1]+pulse*edge
  return [
    lerp(from[0],to[0],settle)+carry*groupTravel[offset]+pulse*.32*side,
    lerp(from[1],to[1],settle)+carry*groupTravel[offset+1]+pulse*.46*row,
    lerp(from[2],to[2],settle)+carry*groupTravel[offset+2]+pulse*.45,
  ]
}

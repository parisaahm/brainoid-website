// The eight vertices of a cuboid, ordered along one Hamiltonian cycle.
export const cycleVertices = [
  [-1.22, -.86, .93], [-1.22, .86, .93], [1.22, .86, .93], [1.22, -.86, .93],
  [1.22, -.86, -.93], [1.22, .86, -.93], [-1.22, .86, -.93], [-1.22, -.86, -.93],
] as const

export const cycleEdges = cycleVertices.map((_,i)=>[i,(i+1)%cycleVertices.length] as const)
export const otherEdges = [[0,3],[1,6],[2,5],[4,7]] as const

export function cycleProgress(scroll:number) {
  return cycleVertices.length*Math.min(1,Math.max(0,(scroll-.07)/.83))
}

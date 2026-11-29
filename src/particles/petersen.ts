// Edges from the Brainoid demo: https://demo.brainoid.io/static/graphs/peterson.json
export const petersenEdges = [
  [0, 1], [0, 4], [0, 5], [1, 2], [1, 6], [2, 3], [2, 7], [3, 4],
  [3, 8], [4, 9], [5, 7], [5, 8], [6, 8], [6, 9], [7, 9],
] as const

// Place the two actual five-cycles on adjacent planes. This layout is ours.
const cycles = [[0, 1, 2, 3, 4], [5, 7, 9, 6, 8]]
export const petersenVertices = Array.from({ length: 10 }, (_, vertex) => {
  const ring = vertex < 5 ? 0 : 1
  const side = ring === 0 ? -1 : 1
  const angle = Math.PI / 2 - side * 0.16 + cycles[ring].indexOf(vertex) * Math.PI * 2 / 5
  return [
    side * 1.12 + Math.cos(angle) * 0.96,
    Math.sin(angle) * 1.13 - side * 0.15,
    -side * 0.35 + Math.cos(angle) * 0.23,
  ] as const
})

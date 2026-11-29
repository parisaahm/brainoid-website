import { buildFormations, FORM, PARTICLES, RECALL_PARTICLES, sceneForms } from './formations'
import { fragmentShader, vertexShader } from './shaders'
import { cycleVertices } from './research-graph'

export type VisualState = { choice: number; model: number; action: number }
type Display = { width: number; height: number; dpr: number; x: number; y: number; scale: number }
type Frame = { a: number; b: number; mix: number; angle: number; tilt: number; shell: number; recall: number; graph: number; founderPlot: number; display: Display }

const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const placements = [
  [0.699, 0.46, 0.118], [0.42, 0.44, 0.146], [0.67, 0.49, 0.113],
  [0.705, 0.47, 0.118], [0.33, 0.47, 0.132], [0.67, 0.47, 0.128],
  [0.50, 0.40, 0.155], [0.705, 0.47, 0.113], [0.70, 0.47, 0.112], [0.5, 0.37, 0.165],
]
const turns = [[-0.23, 0.22], [-0.36, -0.16], [0.27, 0.07], [-0.1, 0.14], [0.11,-0.13], [0.11, 0], [-0.05, 0.04], [0,0], [0,0], [-0.12, 0.02]]

function resolveFrame(progress: number, state: VisualState, display: Display, compact: boolean): Frame {
  const index = Math.min(sceneForms.length - 1, Math.floor(progress))
  const next = Math.min(sceneForms.length - 1, index + 1)
  const mix = ease((progress - index - 0.08) / (next === 7 || next === 8 ? 0.70 : 0.84))
  const from = placements[index], to = placements[next]
  const place = (d: number) => lerp(from[d], to[d], mix)
  const form = (scene: number) => scene === 5 ? FORM.information + state.action : sceneForms[scene]
  const x = compact ? 0.55 : place(0)
  const y = compact ? 0.32 : place(1)
  return {
    a: form(index), b: form(next), mix,
    shell: lerp(Number(index === 4), Number(next === 4), mix),
    recall: lerp(Number(index === 9), Number(next === 9), mix),
    graph: lerp(Number(index === 8), Number(next === 8), mix),
    founderPlot: lerp(Number(index === 7), Number(next === 7), mix),
    angle: lerp(turns[index][0], turns[next][0], mix) + Math.sin(mix * Math.PI) * 0.17,
    tilt: lerp(turns[index][1], turns[next][1], mix),
    display: {
      ...display, x: (x - 0.5) * display.width, y: (0.5 - y) * display.height,
      scale: compact ? display.width * 0.162 : Math.min(display.width * place(2), display.height * 0.215),
    },
  }
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Shader allocation failed')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  const message = gl.getShaderInfoLog(shader)
  gl.deleteShader(shader)
  throw new Error(message ?? 'Shader compilation failed')
}

function particleColors() {
  const style = getComputedStyle(document.documentElement)
  const hex = (token: string) => style.getPropertyValue(token).trim()
  const rgb = (color: string) => Float32Array.from([1, 3, 5], (start) => parseInt(color.slice(start, start + 2), 16) / 255)
  const choices = ['--brand-gold', '--brand-coral', '--brand-sky', '--brand-orchid'].map(hex)
  return {
    choices,
    choiceRgb: choices.map(rgb),
    gold: rgb(choices[0]),
    blue: rgb(hex('--brand-blue')),
    sky: rgb(choices[2]),
    graph: [hex('--quiet'), choices[0], hex('--ink')],
    founder: [hex('--quiet'), choices[0], choices[2], hex('--ink')],
  }
}

type ParticleColors = ReturnType<typeof particleColors>

function makeRenderer(canvas: HTMLCanvasElement, data: ReturnType<typeof buildFormations>, colors: ParticleColors) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const program = gl.createProgram()
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexShader)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentShader)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed')
  gl.useProgram(program)

  const vao = gl.createVertexArray()
  const buffers: WebGLBuffer[] = []
  gl.bindVertexArray(vao)
  function attribute(name: string, size: number, content: Float32Array) {
    const buffer = gl!.createBuffer()
    buffers.push(buffer)
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer)
    gl!.bufferData(gl!.ARRAY_BUFFER, content, gl!.STATIC_DRAW)
    const location = gl!.getAttribLocation(program, name)
    gl!.vertexAttribPointer(location, size, gl!.FLOAT, false, 0, 0)
    gl!.enableVertexAttribArray(location)
    return location
  }
  const fromLocation = attribute('aFrom', 3, data.positions[0])
  const toLocation = attribute('aTo', 3, data.positions[0])
  attribute('aGroup', 1, data.groups)
  attribute('aDiagramMarks', 2, data.diagramMarks)
  const targets = data.positions.map((values) => {
    const buffer = gl.createBuffer()
    buffers.push(buffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW)
    return buffer
  })
  const closing = data.positions[FORM.closing].slice()
  const renderClosing = data.positions[FORM.invention].slice()
  let lastChoice = -1

  const uniformNames = ['Mix', 'Time', 'Scale', 'Dpr', 'Choice', 'ChoiceOn', 'Model', 'Shell', 'Recall', 'Graph', 'FounderPlot', 'Resolution', 'Center', 'Pointer', 'Turn', 'Tint', 'BrandGold', 'BrandBlue', 'BrandSky'] as const
  const uniforms = Object.fromEntries(uniformNames.map((name) => [name, gl.getUniformLocation(program, 'u' + name)])) as Record<(typeof uniformNames)[number], WebGLUniformLocation | null>
  gl.uniform3fv(uniforms.BrandGold, colors.gold)
  gl.uniform3fv(uniforms.BrandBlue, colors.blue)
  gl.uniform3fv(uniforms.BrandSky, colors.sky)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  let lastA = -1, lastB = -1, lastDpr = 0
  let actionTarget = FORM.information as number, actionFrom = actionTarget, actionStart = -1000

  return {
    draw(frame: Frame, state: VisualState, pointer: number[], time: number, count: number, still: boolean) {
      const { display: d } = frame
      const width = Math.round(d.width * d.dpr), height = Math.round(d.height * d.dpr)
      if (canvas.width !== width || canvas.height !== height || lastDpr !== d.dpr) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
        lastDpr = d.dpr
      }
      if (state.choice !== lastChoice) {
        renderClosing.set(data.positions[FORM.invention])
        if (state.choice > 0) {
          const begin = (state.choice - 1) * RECALL_PARTICLES * 3
          const end = begin + RECALL_PARTICLES * 3
          renderClosing.set(closing.subarray(begin, end), begin)
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, targets[FORM.closing])
        gl.bufferData(gl.ARRAY_BUFFER, renderClosing, gl.STATIC_DRAW)
        lastChoice = state.choice
      }
      if (state.action + FORM.information !== actionTarget) {
        actionFrom = actionTarget
        actionTarget = state.action + FORM.information
        actionStart = time
      }
      const actionTween = still ? 1 : ease((time - actionStart) / 0.72)
      // Inside the action scene, deliberate selections interpolate between the same IDs.
      const actionIsPrimary = frame.mix < 0.01 && frame.a === actionTarget || frame.mix > 0.99 && frame.b === actionTarget
      const a = actionIsPrimary && actionTween < 1 ? actionFrom : frame.a
      const b = actionIsPrimary && actionTween < 1 ? actionTarget : frame.b
      if (a !== lastA || b !== lastB) {
        gl.bindBuffer(gl.ARRAY_BUFFER, targets[a])
        gl.vertexAttribPointer(fromLocation, 3, gl.FLOAT, false, 0, 0)
        gl.bindBuffer(gl.ARRAY_BUFFER, targets[b])
        gl.vertexAttribPointer(toLocation, 3, gl.FLOAT, false, 0, 0)
        lastA = a
        lastB = b
      }
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(uniforms.Mix, actionIsPrimary && actionTween < 1 ? actionTween : frame.mix)
      gl.uniform1f(uniforms.Time, still ? 0 : time)
      gl.uniform1f(uniforms.Dpr, d.dpr)
      gl.uniform1f(uniforms.Scale, d.scale)
      gl.uniform1f(uniforms.Choice, state.choice)
      gl.uniform1f(uniforms.ChoiceOn, Number(state.choice > 0))
      gl.uniform1f(uniforms.Recall, frame.recall)
      gl.uniform1f(uniforms.Graph, frame.graph)
      gl.uniform1f(uniforms.FounderPlot, frame.founderPlot)
      gl.uniform1f(uniforms.Model, state.model)
      gl.uniform1f(uniforms.Shell, frame.shell)
      gl.uniform2f(uniforms.Resolution, d.width, d.height)
      gl.uniform2f(uniforms.Center, d.x, d.y)
      gl.uniform2f(uniforms.Pointer, pointer[0], pointer[1])
      gl.uniform2f(uniforms.Turn, frame.angle, frame.tilt)
      gl.uniform3fv(uniforms.Tint, colors.choiceRgb[state.choice - 1] ?? colors.gold)
      gl.drawArrays(gl.POINTS, 0, count)
    },
    dispose() {
      buffers.forEach((buffer) => gl.deleteBuffer(buffer))
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
    },
  }
}

function makeFallback(canvas: HTMLCanvasElement, data: ReturnType<typeof buildFormations>, colors: ParticleColors) {
  const context = canvas.getContext('2d')
  return (frame: Frame, state: VisualState) => {
    if (!context) return
    const d = frame.display
    canvas.width = d.width
    canvas.height = d.height
    context.clearRect(0, 0, d.width, d.height)
    const form = frame.mix < 0.5 ? frame.a : frame.b
    const points = data.positions[form]
    for (let i = 0; i < data.groups.length; i += 8) {
      const p = i * 3
      const selected = state.choice > 0 && Math.floor(data.groups[i]) === state.choice
      const source = form === FORM.closing && !selected ? data.positions[FORM.invention] : points
      const orbit = form === FORM.models && data.groups[i] % 1 > 0.1 ? state.model : 0
      const x = source[p] * Math.cos(orbit) - source[p + 2] * Math.sin(orbit)
      const depth = source[p] * Math.sin(orbit) + source[p + 2] * Math.cos(orbit)
      const scale = d.scale * 6 / (6 - depth)
      const tone = Math.round(lerp(103, 217, Math.max(0, Math.min(1, 0.5 + depth * 0.24))))
      let material = `rgb(${tone} ${tone - 4} ${tone - 13} / 0.76)`
      if (form === FORM.research) material = colors.graph[data.diagramMarks[i * 2 + 1]]
      if (form === FORM.founder) material = colors.founder[data.diagramMarks[i * 2]]
      context.fillStyle = selected ? colors.choices[state.choice - 1] : material
      context.fillRect(d.width / 2 + d.x + x * scale, d.height / 2 - d.y - source[p + 1] * scale, selected ? 1.6 : 1, 1)
    }
  }
}

function graphLabels(track: HTMLElement) {
  const labels = track.querySelector<HTMLElement>('.cycle-labels')
  const nodes = labels ? Array.from(labels.children) as HTMLElement[] : []
  let rendered = ''
  return (frame: Frame) => {
    if (!labels) return
    const d = frame.display
    const visible = frame.graph > 0.995
    const key = visible ? [d.width, d.height, d.x, d.y, d.scale].join(',') : 'hidden'
    if (key === rendered) return
    rendered = key
    labels.hidden = !visible
    if (!visible) return
    nodes.forEach((node, index) => {
      const [x, y] = cycleVertices[index]
      const below = index === 0 || index === 3 || index === 6 || index === 7
      node.style.left = `${d.width / 2 + d.x + x * d.scale}px`
      node.style.top = `${d.height / 2 - d.y - y * d.scale + (below ? 17 : -17)}px`
    })
  }
}

export function mountParticleScene(
  canvas: HTMLCanvasElement,
  fallback: HTMLCanvasElement,
  track: HTMLElement,
  getState: () => VisualState,
  onScene: (index: number) => void,
  onModelCue: (index: number) => void,
) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const finePointer = matchMedia('(pointer: fine)')
  const sections = [...track.querySelectorAll<HTMLElement>('[data-scene]')]
  const invention = sections[3]
  const ownership = sections[6]
  const data = buildFormations(PARTICLES)
  const colors = particleColors()
  const positionGraphLabels = graphLabels(track)
  let renderer: ReturnType<typeof makeRenderer> = null
  const staticDraw = makeFallback(fallback, data, colors)
  const display = { width: 0, height: 0, dpr: 1, x: 0, y: 0, scale: 0 }
  const aim = [0, 0], pointer = [0, 0]
  let model = getState().model, anchor: number[] = [], raf = 0, previous = 0
  let duration = 0, frames = 0, tier = 0, current = -1, lastStatic = ''
  let currentModelCue = 0
  let compact = false, inView = true, lost = false
  let lastReveal = '', lastOwnership = ''
  const counts = [PARTICLES, 31_000, 20_000, 12_000]

  function initialize() {
    try { renderer = makeRenderer(canvas, data, colors) } catch { renderer = null }
  }
  function resize() {
    display.width = window.innerWidth
    display.height = document.documentElement.clientHeight
    compact = display.width < 760
    anchor = sections.map((s, i) => {
      const b = s.getBoundingClientRect()
      return i === 0 ? 0 : window.scrollY + b.top + (b.height - display.height) * 0.5
    })
    lastStatic = ''
    schedule()
  }
  function pointerMove(event: PointerEvent) {
    if (!finePointer.matches) return
    aim[0] = event.clientX / display.width * 2 - 1
    aim[1] = 1 - event.clientY / display.height * 2
  }
  function resetPointer() { aim.fill(0) }
  function findProgress() {
    const y = window.scrollY
    for (let i = 1; i < anchor.length; i++) {
      if (y <= anchor[i]) return i - 1 + Math.max(0, (y - anchor[i - 1]) / Math.max(1, anchor[i] - anchor[i - 1]))
    }
    return anchor.length - 1
  }
  function schedule() {
    if (!raf && !document.hidden && inView) raf = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    raf = 0
    const progress = findProgress()
    const index = Math.round(progress)
    if (index !== current) { current = index; onScene(index) }
    const modelCue = progress < 3.94 ? 0 : progress < 4.17 ? 1 : 2
    if (modelCue !== currentModelCue) { currentModelCue = modelCue; onModelCue(modelCue) }

    const state = getState()
    const still = motion.matches || !renderer || lost
    const reveal = (still ? 1 : ease((progress - 2.73) / 0.26)).toFixed(3)
    const own = (still ? 1 : ease((progress - 5.70) / 0.29)).toFixed(3)
    if (reveal !== lastReveal) { invention.style.setProperty('--reveal', reveal); lastReveal = reveal }
    if (own !== lastOwnership) { ownership.style.setProperty('--reveal', own); lastOwnership = own }
    const dt = previous ? now - previous : 16.7
    previous = now
    if (!still) {
      duration += Math.min(dt, 100)
      if (++frames >= 85) {
        const average = duration / frames
        if (average > 22 && tier < counts.length - 1) tier++
        frames = 0
        duration = 0
      }
    }
    display.dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.42 : 1.7) * (1 - tier * 0.10)
    const frame = resolveFrame(still ? index : progress, state, display, compact)
    positionGraphLabels(frame)
    fallback.hidden = !still
    canvas.hidden = still
    canvas.parentElement!.dataset.render = still ? 'static' : 'webgl'
    if (still) {
      const key = [index, state.choice, state.model, state.action].join(',')
      if (key !== lastStatic) { staticDraw(frame, state); lastStatic = key }
      return
    }
    const damping = 1 - Math.exp(-Math.min(dt, 40) / 145)
    pointer[0] = lerp(pointer[0], aim[0], damping)
    pointer[1] = lerp(pointer[1], aim[1], damping)
    model = lerp(model, state.model, damping)
    renderer!.draw(frame, { ...state, model }, pointer, now / 1000, counts[Math.max(tier, compact ? 2 : 0)], false)
    schedule()
  }
  const visibility = () => { previous = 0; schedule() }
  const contextLost = (event: Event) => { event.preventDefault(); lost = true; lastStatic = ''; schedule() }
  const contextRestored = () => { lost = false; initialize(); schedule() }
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    canvas.parentElement!.classList.toggle('outside', !inView)
    if (inView) { previous = 0; schedule() }
  })
  observer.observe(track)
  const sizes = new ResizeObserver(resize)
  sizes.observe(track)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', pointerMove, { passive: true })
  document.addEventListener('pointerleave', resetPointer)
  document.addEventListener('visibilitychange', visibility)
  motion.addEventListener('change', schedule)
  initialize()
  resize()

  return {
    invalidate: schedule,
    dispose() {
      cancelAnimationFrame(raf)
      renderer?.dispose()
      observer.disconnect()
      sizes.disconnect()
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', pointerMove)
      document.removeEventListener('pointerleave', resetPointer)
      document.removeEventListener('visibilitychange', visibility)
      motion.removeEventListener('change', schedule)
    },
  }
}

import { COUNT, HERO_ANCHORS, makeBrain, type Point } from './formations'
import { fragmentShader, vertexShader } from './shaders'
import { brainPalette, sources } from '../knowledge'

type Cloud = ReturnType<typeof makeBrain>
type Camera = { width: number; height: number; scale: number; yaw: number; pitch: number; dpr: number }

function project(point: Point, camera: Camera) {
  const [x, y, z] = point
  const cy = Math.cos(camera.yaw),
    sy = Math.sin(camera.yaw)
  const cp = Math.cos(camera.pitch),
    sp = Math.sin(camera.pitch)
  const depth = -sy * x + cy * z
  const k = (camera.scale * 6.5) / (6.5 - sp * y - cp * depth)
  return [camera.width / 2 + (cy * x + sy * z) * k, camera.height / 2 - (cp * y - sp * depth) * k]
}

function gpu(canvas: HTMLCanvasElement, cloud: Cloud) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || 'Particle shader compilation failed')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) || 'Particle shader link failed')
  gl.useProgram(program)
  const buffers = [cloud.points, cloud.traits].map((data, index) => {
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, index ? 'aTraits' : 'aPoint')
    gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0)
    gl.enableVertexAttribArray(at)
    return buffer
  })
  const uniforms = Object.fromEntries(
    ['Size', 'Scale', 'Rotation', 'Dpr', 'Time', 'Colors[0]'].map((key) => [
      key,
      gl.getUniformLocation(program, 'u' + key),
    ]),
  )
  gl.uniform3fv(
    uniforms['Colors[0]'],
    brainPalette.flatMap((color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)),
  )
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    draw(v: Camera, time: number, count: number) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(uniforms.Size, v.width, v.height)
      gl.uniform1f(uniforms.Scale, v.scale)
      gl.uniform4f(uniforms.Rotation, Math.cos(v.yaw), Math.sin(v.yaw), Math.cos(v.pitch), Math.sin(v.pitch))
      gl.uniform1f(uniforms.Dpr, v.dpr)
      gl.uniform1f(uniforms.Time, time)
      gl.drawArrays(gl.POINTS, 0, count)
    },
    dispose() {
      buffers.forEach((buffer) => gl.deleteBuffer(buffer))
      gl.deleteProgram(program)
    },
  }
}

function renderStill(canvas: HTMLCanvasElement, cloud: Cloud, v: Camera) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0)
  ctx.clearRect(0, 0, v.width, v.height)
  for (let i = 0; i < COUNT; i += 3) {
    const j = i * 3
    const point: Point = [cloud.points[j], cloud.points[j + 1], cloud.points[j + 2]]
    const [x, y] = project(point, v)
    const mark = cloud.traits[j + 1]
    const radius = 0.5 + 0.65 * mark ** 4 + 2.6 * mark ** 68
    ctx.fillStyle = brainPalette[cloud.traits[j]]
    ctx.globalAlpha = Math.max(0.25, Math.min(0.92, 0.55 + point[2] * 0.22))
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

export function mountBrain(root: HTMLElement) {
  const [canvas, still] = root.querySelectorAll('canvas')
  const lines = [...root.querySelectorAll<SVGPathElement>('.leader')]
  const joins = [...root.querySelectorAll<SVGPathElement>('.join')]
  const labels = [...root.querySelectorAll<HTMLElement>('.source-label')]
  const prefs = matchMedia('(prefers-reduced-motion: reduce)')
  const cloud = makeBrain()
  let renderer: ReturnType<typeof gpu> = null
  function start() {
    try {
      renderer = gpu(canvas, cloud)
    } catch {
      renderer = null
    }
  }
  start()
  let width = 1,
    height = 1,
    raf = 0,
    visible = true,
    last = 0,
    yaw = 0,
    pointer = 0,
    scroll = 0
  let tier = 0,
    samples = 0,
    cost = 0,
    fast = 0,
    fastCadence = false,
    healthy = 0
  let stillSize = ''
  let ends: number[][] = []
  const budgets = [COUNT, 38000, 27000, 18000, 12000]
  const schedule = () => {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw)
  }
  function measure() {
    const box = root.getBoundingClientRect()
    width = box.width
    height = box.height
    ends = labels.map((label, i) => {
      const r = label.getBoundingClientRect()
      return [
        (sources[i].left ? r.left : r.right) - box.left,
        r.bottom - box.top + 3,
        (sources[i].left ? r.right : r.left) - box.left,
      ]
    })
    stillSize = ''
    updateScroll()
  }
  function updateScroll() {
    if (!visible) return
    const hero = root.closest('section')!
    scroll = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / (hero.offsetHeight * 0.45)))
    root.style.setProperty('--join', String(prefs.matches ? 1 : scroll))
    schedule()
  }
  function draw(now: number) {
    raf = 0
    if (!visible || document.hidden || width < 2 || height < 2) return
    const animated = !!renderer && !prefs.matches
    if (last && animated) {
      const delta = Math.min(90, now - last)
      cost += delta
      samples++
      if (delta < 21) fast++
      if (samples === 45) {
        fastCadence ||= fast >= 15
        if (cost / samples > (fastCadence ? 24 : 38)) {
          tier = Math.min(tier + 1, budgets.length - 1)
          healthy = 0
        } else if (cost / samples < (fastCadence ? 19 : 35) && ++healthy >= 4) {
          tier = Math.max(0, tier - 1)
          healthy = 0
        }
        samples = 0
        cost = 0
        fast = 0
      }
    }
    last = now
    yaw += (pointer * 0.09 - yaw) * 0.075
    const v: Camera = {
      width,
      height,
      scale: Math.min(width * 0.153, height * 0.34) * (1 + (animated ? scroll * 0.08 : 0)),
      pitch: 0.3,
      yaw: animated ? yaw + Math.sin(now * 0.00045) * 0.061 + scroll * 0.18 : 0,
      dpr: Math.min(
        devicePixelRatio || 1,
        width < 500 ? 1.75 : 2,
        Math.max(1, Math.sqrt(3000000 / (width * height))),
      ),
    }
    const active = renderer ? canvas : still
    canvas.hidden = !renderer
    still.hidden = !!renderer
    const w = Math.round(width * v.dpr),
      h = Math.round(height * v.dpr)
    if (active.width !== w || active.height !== h) {
      active.width = w
      active.height = h
    }
    if (renderer) renderer.draw(v, animated ? now / 1000 : 0, budgets[Math.max(tier, width < 500 ? 1 : 0)])
    else if (stillSize !== w + 'x' + h) {
      renderStill(still, cloud, v)
      stillSize = w + 'x' + h
    }
    sources.forEach(({ color }, i) => {
      if (!ends[i]) return
      const [x, y] = project(HERO_ANCHORS[color], v)
      const [tip, baseline, knee] = ends[i]
      lines[i].setAttribute(
        'd',
        'M' + tip + ' ' + baseline + ' H' + knee + ' L' + x.toFixed(1) + ' ' + y.toFixed(1),
      )
      joins[i].setAttribute(
        'd',
        'M' + x.toFixed(1) + ' ' + y.toFixed(1) + ' L' + width / 2 + ' ' + height / 2,
      )
    })
    if (animated) schedule()
  }
  function move(e: PointerEvent) {
    if (e.pointerType === 'mouse') pointer = ((e.clientX - root.getBoundingClientRect().left) / width) * 2 - 1
  }
  function reset() {
    last = 0
    samples = 0
    cost = 0
    fast = 0
    updateScroll()
  }
  function loss(e: Event) {
    e.preventDefault()
    renderer = null
    stillSize = ''
    schedule()
  }
  function restore() {
    start()
    schedule()
  }
  const size = new ResizeObserver(measure)
  size.observe(root)
  labels.forEach((label) => size.observe(label))
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible) reset()
  })
  seen.observe(root)
  root.addEventListener('pointermove', move)
  addEventListener('scroll', updateScroll, { passive: true })
  prefs.addEventListener('change', reset)
  document.addEventListener('visibilitychange', reset)
  canvas.addEventListener('webglcontextlost', loss)
  canvas.addEventListener('webglcontextrestored', restore)
  measure()
  return () => {
    cancelAnimationFrame(raf)
    size.disconnect()
    seen.disconnect()
    renderer?.dispose()
    root.removeEventListener('pointermove', move)
    removeEventListener('scroll', updateScroll)
    prefs.removeEventListener('change', reset)
    document.removeEventListener('visibilitychange', reset)
    canvas.removeEventListener('webglcontextlost', loss)
    canvas.removeEventListener('webglcontextrestored', restore)
  }
}

import { clamp, ease, lerp, ramp } from './choreography'
import { orbLighting, orbBeads } from './orb-material'
import { memoryGrains, MEMORY_GRAIN_COUNT as sampleCount, MEMORY_GRAIN_STRIDE as stride, MEMORY_ORB_RADIUS } from './memory-grains'

export { MEMORY_ORB_RADIUS } from './memory-grains'

const knot = { x: -184, y: -164, width: 368, height: 278 }
const sphere = { x: -100, y: -100, width: 200, height: 200 }
const palette = ['#ee823d', '#c82e76', '#b25cc9', '#4fbbc6']

type Renderer = {
  draw(progress: number, time: number, density: number): HTMLCanvasElement | undefined
  dispose(): void
}

const range = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 aOrb;
layout(location=1) in vec3 aKnot;
layout(location=2) in vec4 aTraits;
layout(location=3) in vec4 aShape;
layout(location=4) in float aAlpha;
uniform float uProgress, uTime, uDensity;
out vec3 vColor;
out float vAlpha;
flat out int vProfile;
const vec3 pigment[4] = vec3[4](vec3(238,130,61)/255.0,vec3(200,46,118)/255.0,vec3(178,92,201)/255.0,vec3(79,187,198)/255.0);
const vec3 mineral[4] = vec3[4](vec3(1,.71,.36),vec3(1,.53,.49),vec3(.59,.61,.93),vec3(.32,.78,.92));

${orbLighting}
void main() {
  float unfolding = smoothstep(0.0,1.0,uProgress);
  float swing = sin(3.14159265 * unfolding);
  float twist = .53 * swing;
  float stretch = .14 * swing;
  float yaw = sin(uTime * .51) * .12 * (1.0 - unfolding);
  float pitch = sin(uTime * .37) * .085 * (1.0 - unfolding);
  float turnX = aOrb.x * cos(yaw) + aOrb.z * sin(yaw);
  float turnZ = aOrb.z * cos(yaw) - aOrb.x * sin(yaw);
  float turnY = aOrb.y * cos(pitch) - turnZ * sin(pitch);
  float depth = turnZ * cos(pitch) + aOrb.y * sin(pitch);
  vec2 orb = ${MEMORY_ORB_RADIUS}.0 * vec2((turnX * cos(twist) - turnY * sin(twist)) * (1.0 + stretch),
    (turnX * sin(twist) + turnY * cos(twist)) * (1.0 - stretch * .29));
  float step = smoothstep(aShape.x,1.0,uProgress);
  vec2 position = mix(orb,aKnot.xy,step);
  vec2 ndc = (position - vec2(${knot.x}.0,${knot.y}.0)) / vec2(${knot.width}.0,${knot.height}.0) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x,-ndc.y,-.6 * clamp(mix(depth,aKnot.z,step),-1.0,1.0),1.0);

  vec4 surface = orbSurface(vec3(turnX,-turnY,depth),aTraits.y,aTraits.w,aShape.y);
  float size = mix(surface.z,aShape.y,step);
  int source = int(aTraits.x);
  vColor = orbPigment(pigment[source],mineral[source],mix(surface.x,aShape.z,step),mix(surface.y,aShape.w,step));
  vAlpha = mix(surface.w,aAlpha,step);
  vProfile = orbProfile(aTraits.z,depth,size);
  gl_PointSize = size * uDensity;
}
`

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec3 vColor;
in float vAlpha;
flat in int vProfile;
out vec4 color;
${orbBeads}

void main() {
  vec2 pt = gl_PointCoord * 2.0 - 1.0;
  float rim = dot(pt,pt);
  if (rim >= 1.0) discard;
  vec3 normal = vec3(pt.x,-pt.y,sqrt(1.0 - rim));
  vec3 key = normalize(vec3(-.48,.65,.66));
  vec3 halfVector = normalize(key + vec3(0.0,0.0,1.0));
  float diffuse = max(0.0,dot(normal,key));
  float specular = pow(max(0.0,dot(normal,halfVector)),18.0);
  float shade = mix(.93,.25 + .91 * diffuse,shape[vProfile]);
  vec3 lit = clamp(vColor * shade + vec3(1.0,.95,.86) * specular * highlights[vProfile],0.0,1.0);
  float alpha = (1.0 - smoothstep(rimStart[vProfile],1.0,rim)) * vAlpha;
  color = vec4(lit * alpha,alpha);
}
`

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  gl.deleteShader(shader)
  return null
}

function createLiveRenderer(): Renderer | null {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    alpha: true, antialias: false, stencil: false, preserveDrawingBuffer: true,
    powerPreference: 'low-power', failIfMajorPerformanceCaveat: true,
  })
  if (!context) return null
  const gl = context
  const releaseContext = () => gl.getExtension('WEBGL_lose_context')?.loseContext()
  const vertexShader = compile(gl, gl.VERTEX_SHADER, vertex)
  const fragmentShader = compile(gl, gl.FRAGMENT_SHADER, fragment)
  const program = gl.createProgram()
  if (!vertexShader || !fragmentShader || !program) { releaseContext(); return null }
  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  gl.deleteShader(vertexShader)
  gl.deleteShader(fragmentShader)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { releaseContext(); return null }
  const buffer = gl.createBuffer()
  if (!buffer) { releaseContext(); return null }

  const grains = memoryGrains()
  // Draw the back first at rest. The depth test preserves the front as the form unfolds.
  const depthOrder = Array.from({ length: sampleCount }, (_, index) => stride * index).sort((a, b) => grains[a + 2] - grains[b + 2])
  const upload = new Float32Array(grains.length)
  depthOrder.forEach((offset, index) => upload.set(grains.subarray(offset, offset + stride), index * stride))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, upload, gl.STATIC_DRAW)
  let offset = 0
  ;[3, 3, 4, 4, 1].forEach((size, attribute) => {
    gl.enableVertexAttribArray(attribute)
    gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, stride * 4, offset * 4)
    offset += size
  })
  const progressUniform = gl.getUniformLocation(program, 'uProgress')
  const timeUniform = gl.getUniformLocation(program, 'uTime')
  const densityUniform = gl.getUniformLocation(program, 'uDensity')
  gl.enable(gl.BLEND)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0, 0, 0, 0)
  let lastProgress = -1, lastDensity = 0, lastTime = -1
  let lost = false
  canvas.addEventListener('webglcontextlost', () => { lost = true }, { once: true })

  return {
    draw(progress, time, density) {
      if (lost || gl.isContextLost()) return undefined
      if (progress === lastProgress && time === lastTime && density === lastDensity) return canvas
      if (density !== lastDensity) {
        canvas.width = knot.width * density
        canvas.height = knot.height * density
        gl.viewport(0, 0, canvas.width, canvas.height)
      }
      gl.uniform1f(progressUniform, progress)
      gl.uniform1f(timeUniform, time)
      gl.uniform1f(densityUniform, density)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, sampleCount)
      lastProgress = progress
      lastDensity = density
      lastTime = time
      return canvas
    },
    dispose() {
      if (lost) return
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      releaseContext()
    },
  }
}

function createRasterFallback(): Renderer | null {
  const canvas = document.createElement('canvas')
  canvas.width = knot.width
  canvas.height = knot.height
  const context = canvas.getContext('2d')
  if (!context) return null
  const ctx = context
  const grains = memoryGrains()
  const depthBands = Array.from({ length: 8 }, () => [] as number[])
  const positions = new Float32Array(Math.ceil(sampleCount / 3) * 3)
  const colors = palette.map(color => [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16)))
  const image = ctx.createImageData(knot.width, knot.height)
  const pixels = image.data
  let lastProgress = -1

  return {
    draw(rawProgress) {
      const progress = Math.round(rawProgress * 100) / 100
      if (progress === lastProgress) return canvas
      lastProgress = progress
      pixels.fill(0)
      for (const band of depthBands) band.length = 0
      const swing = Math.sin(Math.PI * ease(progress))
      const twist = .53 * swing
      const stretch = .14 * swing
      const cosine = Math.cos(twist), sine = Math.sin(twist)
      // Use every third original grain. Rasterize only when the scroll phase changes.
      for (let i = 0; i < grains.length; i += stride * 3) {
        const amount = ramp(progress, grains[i + 10], 1)
        const depth = lerp(grains[i + 2], grains[i + 5], amount)
        const orbX = MEMORY_ORB_RADIUS * (grains[i] * cosine - grains[i + 1] * sine) * (1 + stretch)
        const orbY = MEMORY_ORB_RADIUS * (grains[i] * sine + grains[i + 1] * cosine) * (1 - stretch * .29)
        const offset = i / stride
        positions[offset] = lerp(orbX, grains[i + 3], amount) - knot.x
        positions[offset + 1] = lerp(orbY, grains[i + 4], amount) - knot.y
        positions[offset + 2] = grains[i + 11] * lerp(.52, .62, clamp((depth + 1) / 2))
        const band = Math.floor(range((depth + 1) * .5 * depthBands.length, 0, depthBands.length - 1))
        depthBands[band].push(i)
      }
      for (let band = 0; band < depthBands.length; band++) {
        const opacity = .26 + band * .084
        for (const i of depthBands[band]) {
          const offset = i / stride
          const x = positions[offset], y = positions[offset + 1], radius = positions[offset + 2]
          const [red, green, blue] = colors[grains[i + 6]]
          const extent = radius + .42
          for (let py = Math.max(0, Math.floor(y - extent)); py < Math.min(canvas.height, Math.ceil(y + extent)); py++) {
            for (let px = Math.max(0, Math.floor(x - extent)); px < Math.min(canvas.width, Math.ceil(x + extent)); px++) {
              const dx = px + .5 - x, dy = py + .5 - y
              const coverage = clamp(extent - Math.hypot(dx, dy))
              if (coverage === 0) continue
              const at = (py * canvas.width + px) * 4
              const alpha = opacity * coverage
              const previous = pixels[at + 3] / 255 * (1 - alpha)
              const combined = alpha + previous
              const lit = radius > 1.1 ? range(.89 + (-dx - dy) / radius * .17, .58, 1.19) : 1
              pixels[at] = (red * lit * alpha + pixels[at] * previous) / combined
              pixels[at + 1] = (green * lit * alpha + pixels[at + 1] * previous) / combined
              pixels[at + 2] = (blue * lit * alpha + pixels[at + 2] * previous) / combined
              pixels[at + 3] = combined * 255
            }
          }
        }
      }
      ctx.putImageData(image, 0, 0)
      return canvas
    },
    dispose() { canvas.width = 0; canvas.height = 0 },
  }
}

function texture(url: string) {
  const image = new Image()
  image.decoding = 'async'
  image.src = url
  return image
}

export function createMemoryOrb() {
  const opening = texture('/images/brainoid-memory-orb.webp')
  const ready = opening.decode()
  let endpoint: HTMLImageElement | undefined
  let live: Renderer | null | undefined
  let fallback: Renderer | null | undefined
  const available = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0

  return {
    ready,
    draw(ctx: CanvasRenderingContext2D, progress: number, x: number, y: number, scale: number, timeSeconds = 0): boolean {
      if (!(scale > 0) || !Number.isFinite(progress)) return false
      const phase = clamp(progress)
      // The Connected handoff uses only the sphere at phase zero.
      if (phase > 0 && !endpoint) endpoint = texture('/brainoid-memory-field.webp')
      const startReady = available(opening), endReady = endpoint !== undefined && available(endpoint)
      let startMix = startReady && (timeSeconds === 0 || live === null) ? 1 - ramp(phase, .012, .09) : 0
      let endMix = endReady ? ramp(phase, .94, 1) : 0
      let frame: HTMLCanvasElement | undefined
      if (startMix < 1 && endMix < 1) {
        if (live === undefined) live = createLiveRenderer()
        const matrix = ctx.getTransform()
        const pixelScale = scale * Math.hypot(matrix.a, matrix.b)
        const density = pixelScale > 1.75 ? 2 : pixelScale > 1.12 ? 1.5 : 1
        frame = live?.draw(phase, timeSeconds, density)
        if (!frame) {
          live?.dispose()
          live = null
          if (startReady) startMix = 1 - ramp(phase, .012, .09)
          if (startMix < 1) {
            if (fallback === undefined) fallback = createRasterFallback()
            frame = fallback?.draw(phase, timeSeconds, 1)
          }
        }
        if (!frame && startMix < 1) {
          startMix = startReady ? (endReady ? 1 - ease(phase) : 1) : 0
          endMix = endReady ? (startReady ? ease(phase) : 1) : 0
        }
      }
      if (startMix === 0 && endMix === 0 && !frame) return false
      const opacity = ctx.globalAlpha
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)
      if (startMix > 0) {
        ctx.globalAlpha = opacity * startMix
        ctx.drawImage(opening, sphere.x, sphere.y, sphere.width, sphere.height)
      }
      if (frame) {
        ctx.globalAlpha = opacity * (1 - startMix - endMix)
        ctx.drawImage(frame, knot.x, knot.y, knot.width, knot.height)
      }
      if (endMix > 0 && endpoint) {
        ctx.globalAlpha = opacity * endMix
        ctx.drawImage(endpoint, knot.x, knot.y, knot.width, knot.height)
      }
      ctx.restore()
      return true
    },
    dispose() { live?.dispose(); fallback?.dispose() },
  }
}

type Contact = 'light'|'snap'|'lock'
type Tick = readonly [delay: number, contact: Contact, level: number, pan: number]
type Pattern = readonly Tick[]

export const score = [
  [45, 52, 60, 64, 71], [43, 50, 57, 62, 69],
  [41, 48, 55, 60, 67], [45, 52, 59, 64, 67],
] as const

export const ambiences = [
  [.67, .55], [.63, .72], [.71, .60], [.45, .46],
  [.80, .52], [.68, .49], [.54, .47], [.61, .52], [.63, .56], [.56, .44],
  [.58, .48], [.66, .49], [.55, .37], [.51, .42], [.61, .47], [.74, .49],
] as const

export const awaken: Pattern = [[0,'light',.34,-.12],[.079,'snap',.44,.12]]

export const chapters: readonly (Pattern|null)[] = [
  null,
  [[0,'light',.40,-.43],[.059,'light',.43,-.20],[.122,'snap',.47,.14],[.203,'lock',.51,.42]],
  [[0,'light',.38,-.30],[.085,'snap',.50,.29]],
  [[0,'snap',.49,-.10],[.141,'lock',.47,.10]],
  [[0,'light',.39,-.25],[.065,'light',.40,.22],[.182,'lock',.61,0]],
  [[0,'light',.39,-.16],[.108,'snap',.49,.20]],
  [[0,'light',.41,-.28],[.067,'snap',.48,.12]],
  null,
  null,
  [[0,'snap',.46,-.13],[.137,'lock',.57,.27]],
  null,
  null,
  [[0,'lock',.51,0]],
  [[0,'light',.38,-.10],[.108,'snap',.46,.16]],
  [[0,'light',.37,.23],[.065,'light',.41,0],[.141,'snap',.48,-.22]],
  [[0,'snap',.48,-.19],[.134,'lock',.53,.14]],
]

export const categories: readonly Pattern[] = [
  [[0,'light',.38,-.41],[.055,'snap',.49,-.27]],
  [[0,'snap',.47,.32],[.106,'light',.39,.43]],
  [[0,'light',.42,-.12],[.048,'light',.40,.07],[.112,'snap',.51,.18]],
  [[0,'snap',.47,-.34],[.138,'snap',.43,-.19]],
  [[0,'light',.38,.36],[.062,'light',.41,.24],[.154,'lock',.54,.15]],
]

export const models: readonly Pattern[] = [
  [[0,'snap',.48,-.27],[.073,'lock',.53,-.14]],
  [[0,'light',.40,.22],[.046,'snap',.47,.32],[.123,'lock',.50,.13]],
  [[0,'snap',.46,-.08],[.135,'lock',.59,0]],
  [[0,'light',.38,-.17],[.078,'snap',.50,.23],[.143,'lock',.51,.32]],
]

export const retrievals: readonly Pattern[] = [
  [[0,'light',.40,-.39],[.071,'light',.43,-.12],[.142,'snap',.48,.18]],
  [[0,'light',.38,-.30],[.056,'light',.42,-.12],[.167,'light',.40,.13],[.228,'snap',.48,.31]],
  [[0,'light',.37,-.38],[.058,'light',.39,-.19],[.116,'light',.41,0],[.174,'light',.43,.20],[.232,'snap',.52,.37]],
]

export const results: readonly Pattern[] = [
  [[0,'snap',.46,-.12],[.092,'lock',.62,.10]],
  [[0,'snap',.43,-.16],[.130,'lock',.62,.16]],
  [[0,'light',.43,-.15],[.062,'snap',.48,.04],[.149,'lock',.64,.12]],
]
export const memoryUpdate: Pattern = [[0,'snap',.50,-.15],[.072,'light',.43,.18],[.169,'lock',.57,0]]
export const feedbackRetained: Pattern = [[0,'light',.40,.31],[.069,'snap',.48,.05],[.159,'lock',.60,-.28]]

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const inaudible = .0001

function mechanicalTick(ctx: AudioContext, seconds: number, bodyHz: number, edge: number, decay: number) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let fast = 0, slow = 0, peak = 0, seed = Math.round(bodyHz * 31)
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    fast += (seed / 2147483648 - 1 - fast) * .39
    slow += (fast - slow) * .09
    const contact = (fast - slow) * edge * Math.exp(-t / .0036)
    const body = (Math.sin(2 * Math.PI * bodyHz * t) + .43 * Math.sin(2 * Math.PI * bodyHz * 2.137 * t))
      * (1 - edge * .56) * Math.exp(-t / decay)
    const envelope = Math.min(1, t / .00054, (seconds - t) / .004)
    data[i] = (contact + body) * envelope
    peak = Math.max(peak, Math.abs(data[i]))
  }
  for (let i = 0; i < data.length; i++) data[i] *= .72 / peak
  return buffer
}

export function createPalette(ctx: AudioContext, output: AudioNode) {
  function wave(partials: number[]) {
    return ctx.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials))
  }
  const pad = wave([.72, .38, .11, .094, .041, .019])
  const ticks = {
    light: mechanicalTick(ctx, .025, 1390, .86, .0038),
    snap: mechanicalTick(ctx, .034, 1020, .72, .0052),
    lock: mechanicalTick(ctx, .049, 580, .60, .0076),
  }
  function noise(seconds: number, room: boolean) {
    const audio = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = audio.getChannelData(channel)
      let previous = 0, seed = 4139 + channel * 13421 + Number(room) * 211
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        previous = previous * .77 + (seed / 2147483648 - 1) * .23
        const t = i / data.length
        data[i] = previous * (room ? Math.min(1, t * 53) * (1 - t) ** 3.4 : 1)
      }
    }
    return audio
  }
  const air = noise(3.1, false)
  const backgroundBus = ctx.createGain(), actionBus = ctx.createGain()
  actionBus.gain.value = 1.36
  backgroundBus.connect(output)
  actionBus.connect(output)
  const body = ctx.createBiquadFilter()
  body.type = 'highpass'
  body.frequency.value = 80
  body.Q.value = .45
  body.connect(backgroundBus)
  const room = ctx.createConvolver(), roomReturn = ctx.createGain()
  room.buffer = noise(1.85, true)
  roomReturn.gain.value = .42
  room.connect(roomReturn)
  roomReturn.connect(body)
  const scoreBus = ctx.createGain()
  scoreBus.connect(body)
  scoreBus.connect(room)
  const airSource = ctx.createBufferSource(), airFilter = ctx.createBiquadFilter(), airGain = ctx.createGain()
  airSource.buffer = air
  airSource.loop = true
  airFilter.type = 'bandpass'
  airFilter.frequency.value = 480
  airFilter.Q.value = .52
  airGain.gain.value = 0
  airSource.connect(airFilter)
  airFilter.connect(airGain)
  airGain.connect(body)
  airSource.start()

  function place(node: AudioNode, pan: number, to: AudioNode) {
    if (typeof ctx.createStereoPanner !== 'function') {
      node.connect(to)
      return null
    }
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    node.connect(panner)
    panner.connect(to)
    return panner
  }

  function sustain(note: number, at: number, life: number, level: number, pan: number) {
    const osc = ctx.createOscillator(), amp = ctx.createGain()
    osc.setPeriodicWave(pad)
    osc.frequency.setValueAtTime(hz(note), at)
    amp.gain.setValueAtTime(inaudible, at)
    amp.gain.linearRampToValueAtTime(level, at + life * .22)
    amp.gain.linearRampToValueAtTime(level * .72, at + life * .66)
    amp.gain.linearRampToValueAtTime(inaudible, at + life)
    osc.connect(amp)
    const panner = place(amp, pan, scoreBus)
    osc.start(at)
    osc.stop(at + life + .012)
    osc.addEventListener('ended', () => { amp.disconnect(); panner?.disconnect() }, {once:true})
  }

  let releaseAt = 0
  function play(pattern: Pattern, level: number) {
    const now = ctx.currentTime, at = now + .012
    let lastHitEnd = at
    for (const [delay, contact, gain, pan] of pattern) {
      const source = ctx.createBufferSource(), amp = ctx.createGain()
      const tick = ticks[contact]
      source.buffer = tick
      amp.gain.value = gain * level
      source.connect(amp)
      // Keep the mechanical attacks dry so the score's room tail cannot blur their rhythm.
      const panner = place(amp, pan, actionBus)
      source.start(at + delay)
      lastHitEnd = Math.max(lastHitEnd, at + delay + tick.duration)
      source.addEventListener('ended', () => { amp.disconnect(); panner?.disconnect() }, {once:true})
    }
    // Overlapping patterns share one dip, with recovery after the last scheduled tick.
    releaseAt = Math.max(releaseAt, lastHitEnd + .036)
    const bed = backgroundBus.gain
    if (typeof bed.cancelAndHoldAtTime === 'function') bed.cancelAndHoldAtTime(now)
    else bed.cancelScheduledValues(now)
    bed.setTargetAtTime(.74, now, .010)
    bed.setTargetAtTime(1, releaseAt, .12)
  }

  return {
    play,
    chord(notes: readonly number[], at: number, first: boolean) {
      const pans = [0, -.43, .41, -.24, .27]
      const gains = [.108, .077, .060, .053, .037]
      notes.forEach((note, i) => sustain(note + (i % 2 ? .026 : -.018), at + i * (first ? .12 : .28),
        10.4 + i * .31, gains[i], pans[i]))
    },
    mix(padLevel: number, airLevel: number, velocity: number, ramp: number) {
      scoreBus.gain.setTargetAtTime(padLevel, ctx.currentTime, ramp)
      airGain.gain.setTargetAtTime(.10 + .28 * airLevel + .34 * velocity, ctx.currentTime, ramp)
      airFilter.frequency.setTargetAtTime(350 + 330 * airLevel + 850 * velocity, ctx.currentTime, ramp)
    },
  }
}

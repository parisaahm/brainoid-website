import { useEffect, useRef, useState } from 'react'
import { SCENE } from './content'
import type { Frame } from './particles/choreography'
import type { StoryView } from './particles/engine'
import { ambiences, awaken, categories, chapters, createPalette, feedbackRetained, memoryUpdate, models, results, retrievals, score } from './sound-palette'

const preferenceKey = 'brainoid-sound-v1'

function createScape(ctx: AudioContext, onInterrupted: () => void) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const palette = createPalette(ctx, master)
  let frame: Frame|null = null
  let frameTime = 0, motion = 0
  let on = false, chord = 0, nextChord = 0
  let chapter = 0, lastTransition = -Infinity, lastAction = -Infinity
  let clock: ReturnType<typeof setInterval>|undefined
  let suspendTimer: ReturnType<typeof setTimeout>|undefined

  function mix(ramp: number) {
    const from = ambiences[frame?.chapter ?? 0], to = ambiences[frame?.next ?? 0]
    const progress = frame?.mix ?? 0
    const movement = motion * Math.exp(-(ctx.currentTime - frameTime) / .25)
    palette.mix(from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress, movement, ramp)
  }

  function pump() {
    const now = ctx.currentTime
    if (!on || ctx.state !== 'running') return
    mix(.19)
    if (nextChord > now + .24) return
    const at = Math.max(nextChord, now + .025)
    palette.chord(score[chord % score.length], at, chord === 0)
    chord++
    nextChord = at + 7.4
  }

  function track(next: Frame) {
    if (!on || ctx.state !== 'running') return
    const now = ctx.currentTime, time = Math.max(.016, now - frameTime)
    const displacement = Math.abs(next.timeline - (frame?.timeline ?? next.timeline))
    motion = Math.max(motion * Math.exp(-time / .19), Math.min(1, displacement / time * .41))
    frame = next
    frameTime = now

    // Hysteresis keeps an effect from retriggering while the visitor rests on a boundary.
    const crossing = chapter === next.next ? .13 : .31
    const reached = next.mix > crossing ? next.next : next.chapter
    if (reached === chapter) return
    chapter = reached
    const effect = chapters[reached]
    if (effect && now - lastTransition > .49 && now - lastAction > .16) {
      palette.play(effect, .73)
      lastTransition = now
    }
  }

  function observe(next: StoryView['demo'], previous: StoryView['demo']) {
    if (!on || ctx.state !== 'running' || !next) return
    const changed = next.chapter !== previous?.chapter || next.option !== previous.option
    const settled = next.ready && (changed || !previous?.ready)
    const completed = settled && ((next.chapter===SCENE.action&&next.option===2)
      || (next.chapter===SCENE.practice&&next.option>=2) || (next.chapter===SCENE.memory&&next.option>0))
    if (!changed && !completed) return
    const now = ctx.currentTime
    if (now - lastAction < .125 && !completed) return
    lastAction = now
    let effect = retrievals[next.option % retrievals.length]
    if(next.chapter===SCENE.connected) effect = categories[next.option]
    if(next.chapter===SCENE.models||next.chapter===SCENE.ownership) effect = models[next.option]
    if(completed) effect = next.chapter===SCENE.memory ? memoryUpdate
      : next.chapter===SCENE.practice&&next.option===2 ? feedbackRetained : results[2]
    palette.play(effect, next.manual ? 1 : .80)
  }

  function stateChanged() {
    if (on && ctx.state !== 'running') {
      on = false
      clearInterval(clock)
      onInterrupted()
    }
  }
  ctx.addEventListener('statechange', stateChanged)

  return {
    async enable(next: Frame|null) {
      clearTimeout(suspendTimer)
      await ctx.resume()
      on = ctx.state === 'running'
      if (!on) return false
      frame = next
      frameTime = ctx.currentTime
      chapter = next ? (next.mix > .31 ? next.next : next.chapter) : 0
      motion = 0
      mix(.14)
      master.gain.setTargetAtTime(.64, ctx.currentTime, .065)
      palette.play(awaken, .92)
      pump()
      clock = setInterval(pump, 120)
      return true
    },
    mute() {
      on = false
      clearInterval(clock)
      master.gain.setTargetAtTime(0, ctx.currentTime, .067)
      suspendTimer = setTimeout(() => {
        if (!on && ctx.state === 'running') void ctx.suspend().catch(() => {})
      }, 390)
    },
    track,
    observe,
    dispose() {
      clearInterval(clock)
      clearTimeout(suspendTimer)
      ctx.removeEventListener('statechange', stateChanged)
      void ctx.close().catch(() => {})
    },
  }
}

export function useSound() {
  const Context = window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
  const [on, setOn] = useState(false)
  const [saved, setSaved] = useState(() => {
    try { return localStorage.getItem(preferenceKey) === 'on' } catch { return false }
  })
  const [available, setAvailable] = useState(Boolean(Context))
  const sound = useRef<ReturnType<typeof createScape>|null>(null)
  const lastFrame = useRef<Frame|null>(null)
  const lastDemo = useRef<StoryView['demo']>(null)
  const busy = useRef(false)
  useEffect(() => () => { sound.current?.dispose() }, [])

  function track(frame: Frame) {
    lastFrame.current = frame
    sound.current?.track(frame)
  }
  function observe(view: StoryView) {
    sound.current?.observe(view.demo, lastDemo.current)
    lastDemo.current = view.demo
  }
  async function toggle() {
    if (!Context || busy.current) return
    if (on) {
      sound.current?.mute()
      setOn(false)
      setSaved(false)
    } else {
      busy.current = true
      try {
        if (!sound.current) {
          let ctx: AudioContext|undefined
          try {
            ctx = new Context()
            sound.current = createScape(ctx, () => setOn(false))
          } catch {
            if (ctx) void ctx.close().catch(() => {})
            setAvailable(false)
            return
          }
        }
        if (!await sound.current.enable(lastFrame.current)) return
        setOn(true)
        setSaved(true)
      } catch { return } finally { busy.current = false }
    }
    try { localStorage.setItem(preferenceKey, on ? 'off' : 'on') } catch {}
  }
  return { on, saved, available, toggle, track, observe }
}

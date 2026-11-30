import { useEffect, useRef, useState } from 'react'
import { awaken, createPalette, score } from './sound-palette'

export function useSound() {
  const Context =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  const [on, setOn] = useState(false)
  const [available, setAvailable] = useState(Boolean(Context))
  const audio = useRef<AudioContext | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const busy = useRef(false)
  function stop() {
    clearInterval(timer.current)
    const ctx = audio.current
    audio.current = null
    if (ctx) void ctx.close().catch(() => {})
  }
  useEffect(() => stop, [])
  async function toggle() {
    if (busy.current || !Context) return
    if (on) {
      stop()
      setOn(false)
      return
    }
    busy.current = true
    try {
      const ctx = new Context()
      audio.current = ctx
      await ctx.resume()
      if (audio.current !== ctx) return
      const gain = ctx.createGain()
      gain.gain.value = 0.58
      gain.connect(ctx.destination)
      const palette = createPalette(ctx, gain)
      palette.mix(0.67, 0.55, 0, 0.16)
      palette.play(awaken, 0.9)
      let chord = 0
      const play = () => {
        palette.chord(score[chord % score.length], ctx.currentTime + 0.025, chord === 0)
        chord++
      }
      play()
      timer.current = setInterval(play, 7400)
      ctx.onstatechange = () => {
        if (audio.current === ctx && ctx.state !== 'running') {
          stop()
          setOn(false)
        }
      }
      setOn(true)
    } catch {
      stop()
      setAvailable(false)
    } finally {
      busy.current = false
    }
  }
  return { on, available, toggle }
}

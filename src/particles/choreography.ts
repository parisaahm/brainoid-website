import { SCENE } from '../content'
import { AUTONOMY, SOURCES, EMPLOYEES, LIBRARY, MEMORY, PRACTICE, PROCESSING, REACTIVE, TOOLS } from '../knowledge'

export const clamp = (t: number) => Math.min(1, Math.max(0, t))
export const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ramp = (t: number, start: number, end: number) => ease((t - start) / (end - start))

export const connectionTiming = {
  linkStart: .015, linkEnd: .36, routeDelay: .033,
  departure: .14, departureSpread: .44, flight: .28,
}

export function connectionReveal(t:number, route:number){
  const {linkStart,linkEnd,routeDelay}=connectionTiming
  return ramp(t-route*routeDelay,linkStart,linkEnd)
}

// X, desktop Y, desktop lens, mobile Y, mobile lens, pitch.
const shots = [
  [.50,.617,.117,.515,.150,.30], [.725,.48,.097,.32,.137,-.045], [.727,.48,.101,.32,.137,-.045],
  [.73,.49,.106,.30,.141,-.12], [.26,.50,.100,.29,.142,.12],
  [.74,.50,.103,.30,.144,-.05], [.74,.50,.105,.30,.142,.04], [.73,.49,.103,.30,.145,-.08],
  [.74,.50,.104,.30,.143,.10], [.26,.50,.107,.30,.147,-.09], [.73,.50,.100,.30,.143,.08],
  [.74,.49,.102,.30,.136,0], [.73,.53,.105,.32,.137,-.09], [.74,.54,.097,.35,.137,.34],
  [.50,.641,.118,.59,.164,.30],
] as const

const demoLengths = {
  [SCENE.connected]: SOURCES.length,
  [SCENE.library]: LIBRARY.length,
  [SCENE.tools]: TOOLS.length,
  [SCENE.memory]: MEMORY.length,
  [SCENE.models]: PROCESSING.length,
  [SCENE.action]: REACTIVE.length,
  [SCENE.employees]: EMPLOYEES.length,
  [SCENE.practice]: PRACTICE.length,
  [SCENE.autonomy]: AUTONOMY.length,
  [SCENE.ownership]: PROCESSING.length,
}
export type DemoChapter = keyof typeof demoLengths

export type Frame = {
  chapter: number; next: number; t: number; mix: number; timeline: number
  x: number; y: number; lens: number; pitch: number; alpha: number
}

export function sceneFrame(chapter: number, t: number, crossing: number, compact: boolean): Frame {
  const next = Math.min(SCENE.connected, chapter + 1)
  const mix = ease(crossing)
  const a = shots[chapter], b = shots[next]
  return {
    chapter, next, t, mix, timeline:chapter + t*.65 + crossing*.35,
    x: compact ? .5 : lerp(a[0], b[0], mix),
    y: lerp(a[compact ? 3 : 1], b[compact ? 3 : 1], mix),
    lens: lerp(a[compact ? 4 : 2], b[compact ? 4 : 2], mix),
    pitch: lerp(a[5], b[5], mix),
    alpha: 1-ease(crossing*2),
  }
}

export function scrollDemo({chapter, t}: Frame) {
  if (!(chapter in demoLengths)) return null
  const id = chapter as DemoChapter
  const count = demoLengths[id]
  const position = t * count
  const step = Math.min(count - 1, Math.floor(position))
  return { chapter:id, step, progress:position - step, last:step === count-1 }
}

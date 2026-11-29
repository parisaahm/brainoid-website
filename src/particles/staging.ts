import { SCENE } from '../content'
import { SOURCE_IDS } from '../knowledge'
import { ramp, type Frame } from './choreography'
import {
  ANSWER_SLOT, CHAT, CURATED, DEVICE_MODEL, EMPLOYEE, MEMORY_ITEM, MODELS,
  SOURCE_STACK, WORKFLOW, libraryTilePoint, type Point,
} from './formations'

export type Stream = { category: number; from: Point; to: Point; amount: number; fade?: number; lines?: boolean }
export const NO_STREAMS: Stream[] = []
const MEMORY_ORIGIN: Point = [-.43,.30,.18]
const EXTERNAL: Point = [1.73,.17,.20]
const AGENDA: Point = [1.40,-.44,.23]
const UPDATED_AGENDA: Point = [1.40,.44,.23]
const FEEDBACK: Point = [-.24,-.79,.37]

export function streams(f: Frame, option: number, progress: number, modelBlend: Float32Array, hasMotion: boolean): Stream[] {
  const arrive = hasMotion ? ramp(progress,.10,.68) : 1
  const strength = (1-f.mix)*arrive
  const send = (category: number, from: Point, to: Point, amount = strength, fade?: number): Stream =>
    ({ category, from, to, amount, fade })
  const fromSource = (category: number, to: Point) => send(category,SOURCE_STACK[category],to)
  switch (f.chapter) {
    case SCENE.library: {
      const category = SOURCE_IDS[option]
      return [send(category,libraryTilePoint(option,-.79,-.10),libraryTilePoint(option,-.30,-.10))]
    }
    case SCENE.tools:
      return [fromSource(SOURCE_IDS[option],CURATED)]
    case SCENE.memory:
      if (option === 0) return [send(2,MEMORY_ITEM,[1.52,.51,.24])]
      if (option === 1) return [fromSource(1,CURATED)]
      if (option === 2) return [fromSource(0,CURATED),send(2,MEMORY_ITEM,[1.49,-.37,.18])]
      return [send(2,MEMORY_ITEM,[1.79,-.84,.13],strength,ramp(strength,.40,.89))]
    case SCENE.models: {
      let open = 0
      for (let i=0; i<modelBlend.length; i++) if (modelBlend[i]>modelBlend[open]) open=i
      return [send(2,MEMORY_ORIGIN,MODELS[open],modelBlend[open]*(1-f.mix))]
    }
    case SCENE.action:
      if (option === 1) return [fromSource(0,CHAT),fromSource(1,CHAT)]
      if (option === 2) return [{...send(2,CHAT,ANSWER_SLOT),lines:true}]
      return NO_STREAMS
    case SCENE.employees:
      return [send([0,1,3,2][option],MEMORY_ORIGIN,EMPLOYEE)]
    case SCENE.practice:
      if (option === 0) return [send(0,MEMORY_ORIGIN,EMPLOYEE)]
      if (option === 1) return [{...send(2,EMPLOYEE,AGENDA),lines:true}]
      if (option === 2) return [send(4,AGENDA,FEEDBACK)]
      return [send(4,FEEDBACK,UPDATED_AGENDA),{...send(2,EMPLOYEE,UPDATED_AGENDA),lines:true}]
    case SCENE.autonomy:
      return [send([0,3,4][option],option===0?MEMORY_ORIGIN:WORKFLOW[option-1],WORKFLOW[option])]
    case SCENE.ownership:
      return [send(2,MEMORY_ORIGIN,option===0?DEVICE_MODEL:EXTERNAL)]
    default:
      return NO_STREAMS
  }
}

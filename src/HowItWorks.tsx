import { useEffect, useRef, useState } from 'react'
import { HowItWorksMap, HOW_IT_WORKS_STEPS } from './HowItWorksMap'
import { mountScrollSteps, type DocumentScrollReading } from './scrollSteps'

const historyKey = 'brainoidMapReading'

function savedMapReading(): DocumentScrollReading | null {
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (navigation?.type !== 'back_forward') return null
  const saved = history.state?.[historyKey]
  if (saved?.hash !== location.hash || !Number.isFinite(saved.beat) || saved.beat < 0 || saved.beat >= HOW_IT_WORKS_STEPS.length) return null
  const flowFraction = saved.flowFraction
  if (flowFraction !== undefined && (!Number.isFinite(flowFraction) || flowFraction < 0 || flowFraction > 1)) return null
  return { beat: saved.beat, flowFraction }
}

export function hasMapHistoryReading() { return savedMapReading() !== null }

export function HowItWorks() {
  const section = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof mountScrollSteps> | null>(null)
  const [step, setStep] = useState(0)
  const [visible, setVisible] = useState(false)
  const [natural, setNatural] = useState(false)
  useEffect(() => {
    const steps = mountScrollSteps(section.current!, panel.current!, HOW_IT_WORKS_STEPS.length, setStep, {
      input: 'document',
      nextSection: document.getElementById('brainoid'),
      onVisibility: setVisible,
      onPinnedChange: pinned => setNatural(!pinned),
    })
    controller.current = steps
    const saved = savedMapReading()
    if (saved) steps.restoreReading(saved)
    function rememberReading() {
      const reading = steps.getReading()
      if (!reading && !history.state?.[historyKey]) return
      const state = { ...history.state }
      if (reading) state[historyKey] = { ...reading, hash: location.hash }
      else delete state[historyKey]
      history.replaceState(state, '')
    }
    window.addEventListener('pagehide', rememberReading)
    return () => {
      window.removeEventListener('pagehide', rememberReading)
      controller.current = null
      steps.dispose()
    }
  }, [])
  return <section id="how-it-works" ref={section} className="how-chapter" data-step={step + 1}
    aria-labelledby="how-it-works-title" tabIndex={0} aria-keyshortcuts="ArrowUp ArrowDown">
    <div className="how-panel" ref={panel}>
      <HowItWorksMap step={step} active={visible} natural={natural} onSelect={index => controller.current?.navigate(index)} />
    </div>
  </section>
}

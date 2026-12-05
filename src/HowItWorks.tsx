import { useEffect, useRef, useState } from 'react'
import { HowItWorksMap, HOW_IT_WORKS_STEPS } from './HowItWorksMap'
import { mountScrollSteps } from './scrollSteps'

export function HowItWorks() {
  const section = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof mountScrollSteps> | null>(null)
  const [step, setStep] = useState(0)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const steps = mountScrollSteps(section.current!, panel.current!, HOW_IT_WORKS_STEPS.length, setStep, {
      input: 'document',
      nextSection: document.getElementById('brainoid'),
      onVisibility: setVisible,
    })
    controller.current = steps
    return () => { controller.current = null; steps.dispose() }
  }, [])
  return <section id="how-it-works" ref={section} className="how-chapter" data-step={step + 1}
    aria-labelledby="how-it-works-title" tabIndex={0} aria-keyshortcuts="ArrowUp ArrowDown">
    <div className="how-panel" ref={panel}>
      <HowItWorksMap step={step} active={visible} onSelect={index => controller.current?.navigate(index)} />
    </div>
  </section>
}

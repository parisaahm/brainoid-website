import { useEffect, useRef, useState } from 'react'
import { HowItWorksMap, HOW_IT_WORKS_CAPTIONS } from './HowItWorksMap'
import { mountScrollSteps } from './scrollSteps'

export function HowItWorks() {
  const section = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [{ step, direction }, setPosition] = useState<{ step: number; direction: 1 | -1 }>({ step: 0, direction: 1 })
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const progressLine = panel.current!.querySelector<HTMLElement>('.how-reading-progress')!
    const steps = mountScrollSteps(section.current!, panel.current!, HOW_IT_WORKS_CAPTIONS.length, next => {
      setPosition(previous => previous.step === next ? previous : {
        step: next, direction: next > previous.step ? 1 : -1,
      })
    }, {
      input: 'document',
      nextSection: document.getElementById('brainoid'),
      onVisibility: setVisible,
      onProgress: fraction => { progressLine.style.transform = `scaleX(${fraction})` },
    })
    return steps.dispose
  }, [])

  return <section id="how-it-works" ref={section} className="how-chapter" data-step={step + 1}
    aria-labelledby="how-it-works-title" tabIndex={0} aria-keyshortcuts="ArrowUp ArrowDown">
    <div className="how-panel" ref={panel}>
      <HowItWorksMap step={step} direction={direction} active={visible}/>
    </div>
  </section>
}

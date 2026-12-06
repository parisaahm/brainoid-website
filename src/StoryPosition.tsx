import { useEffect, useState, type CSSProperties, type RefObject } from 'react'
import { SCENE } from './content'

const sections = [
  ['living', 'Private AI workspace'],
  ['discover', 'Your knowledge cloud'],
  ['anatomy', 'Scattered sources'],
  ['connected', 'Connected sources', 'connections'],
  ['how-it-works', 'How it works'],
  ['brainoid', 'Memory history'],
  ['memory', 'Follow the source'],
  ['practice', 'Teach an AI Employee'],
  ['ownership', 'Model choice and privacy'],
  ['meeting-layers', 'Five layers'],
  ['compare', 'Compare by layer'],
  ['closing', 'Alpha access'],
] as const

type Section = (typeof sections)[number][0]

export function StoryPosition({ track, scene, heroAwake }: {
  track: RefObject<HTMLDivElement | null>; scene: number; heroAwake?: boolean;
}) {
  const [section, setSection] = useState<Section | null>('living')

  useEffect(() => {
    const story = track.current
    if (!story) return
    const targets = sections.map(([id]) => story.querySelector<HTMLElement>(`#${id}`))
    let frame = 0

    const update = () => {
      frame = 0
      const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const available = innerHeight - header
      const readingLine = header + Math.min(108, available * .18)
      if (story.getBoundingClientRect().bottom < innerHeight - available * .35) {
        setSection(null)
        return
      }
      let current: Section = 'living'
      for (const [index, [id]] of sections.entries()) {
        const target = targets[index]
        if (!target) continue
        if (target.getBoundingClientRect().top > readingLine) break
        current = id
      }
      setSection(current)
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    const observer = new ResizeObserver(schedule)
    observer.observe(story)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('hashchange', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('hashchange', schedule)
    }
  }, [track])

  let current = section
  if (heroAwake !== undefined && (section === 'living' || section === 'discover' || section === 'anatomy' || section === 'connected')) {
    if (scene === SCENE.living) current = heroAwake ? 'discover' : 'living'
    if (scene === SCENE.anatomy) current = 'anatomy'
    if (scene === SCENE.connected) current = 'connected'
  }
  return <nav className="story-position" aria-label="Homepage sections" hidden={!current}
    style={{ '--story-stop-count': sections.length } as CSSProperties}>
    <ol role="list">
      {sections.map(([id, name, destination]) => <li key={id}>
        <a href={'#' + (destination ?? id)} aria-label={name} aria-current={id === current ? 'location' : undefined}>
          <span aria-hidden="true">{name}</span>
        </a>
      </li>)}
    </ol>
  </nav>
}

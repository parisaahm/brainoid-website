import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Arrow, ButtonLink } from './components'
import { chapters, links, SCENE } from './content'
import { FieldworkStory } from './FieldworkStory'
import { StoryPosition } from './StoryPosition'
import type { StoryView, mountScene } from './particles/engine'

function Chapter({ index, children }: { index: number; children: ReactNode }) {
  const [id] = chapters[index]
  return <section id={id} className={`chapter chapter-${id} layout-knowledge`} data-chapter={index} aria-labelledby={`chapter-title-${index}`}>
    {index === SCENE.connected && <span id="connections" className="connection-reveal" aria-hidden="true"/>}
    <div className="chapter-panel">
      <div className="chapter-copy">{children}</div>
      <div className="knowledge-plot-window" aria-hidden="true"/>
    </div>
  </section>
}

function Title({ index, children }: { index: number; children: ReactNode }) {
  return <h2 id={`chapter-title-${index}`}>{children}</h2>
}

function PlotOverlay() {
  return <div className="plot-overlay" aria-hidden="true">
    <canvas className="grain-connections" hidden/>
    <canvas className="grain-flow" hidden/>
    <svg>
      <g>{Array.from({ length: 24 }, (_, i) => <path key={i}/>)}</g>
      <g className="plot-leaders">{Array.from({ length: 7 }, (_, i) => <polyline key={i}/>)}</g>
      <g>{Array.from({ length: 7 }, (_, i) => <circle key={i} className="anchor-pin" r="2"/>)}</g>
    </svg>
    {Array.from({ length: 7 }, (_, i) => <span key={i} className="plot-note" hidden/>)}
  </div>
}

export function Home({ interactive }: { interactive: boolean }) {
  const [view,setView] = useState<StoryView>({chapter:0,cycle:{visited:0,closed:false},demo:null})
  const scene = useRef<ReturnType<typeof mountScene> | null>(null)
  const track = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), staticCanvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!interactive) return
    let cancelled = false
    import('./particles/engine').then(({mountScene})=>{
      if(cancelled||!track.current||!canvas.current||!staticCanvas.current)return
      scene.current=mountScene(canvas.current,staticCanvas.current,track.current,setView)
    }).catch(()=>{
      if(!cancelled&&track.current)track.current.classList.add('scene-unavailable')
    })
    return ()=>{cancelled=true;scene.current?.dispose();scene.current=null}
  }, [interactive])

  return <main id="main">
    <div className="experience" ref={track}>
      {interactive && <StoryPosition track={track} scene={view.chapter} heroAwake={view.heroAwake}/>}
      {interactive && <div className="world" aria-hidden="true" data-scene={view.chapter}>
        <canvas ref={canvas}/><canvas ref={staticCanvas} hidden/><PlotOverlay/>
      </div>}

      <section id="living" className="chapter chapter-living" data-chapter={SCENE.living} aria-label="Your knowledge cloud">
        {interactive && <span id="discover" className="scroll-start" aria-hidden="true"/>}
        <div className="chapter-panel hero-panel">
          <div className="hero-story">
            <div className="hero-question">
              <h1>A private AI workspace for your knowledge.</h1>
              <p>Use local AI on your Mac to work with your notes, meeting recordings, and conversations.</p>
              <div className="hero-actions" inert={view.heroAwake}>
                <ButtonLink href={links.alpha}>Request alpha access</ButtonLink>
              </div>
              <p className="hero-platform readout">Limited alpha for Apple silicon Macs with macOS 26 or later.</p>
            </div>
          </div>
          <div className="hero-figure" aria-hidden="true"><div className="hero-cloud-space"/></div>
          {interactive && <div className="hero-arrival">
            <div className="hero-alive">
              <h2>This is your knowledge cloud.</h2>
              <p>Each spark represents a piece of your project. Add a note or a recording, and the cloud grows.</p>
            </div>
            <div className="hero-center-space" aria-hidden="true"/>
          </div>}
          <a className="hero-scroll" href="#discover" inert={!interactive || view.heroAwake}>
            <span>Explore the story</span><Arrow down/>
          </a>
        </div>
      </section>

      {interactive && <><Chapter index={SCENE.anatomy}>
        <Title index={SCENE.anatomy}>One project, scattered across tools.</Title>
        <p>You wrote the plan in a note. Your team changed it in a meeting. To ask AI what changed, you first have to bring those pieces together.</p>
      </Chapter>

      <Chapter index={SCENE.connected}>
        <Title index={SCENE.connected}>Brainoid connects <span className="connected-phrase">the pieces.</span></Title>
        <p>Add the note and meeting transcript to one workspace. With memory on, ask “What changed?” and Brainoid can answer using both sources.</p>
      </Chapter>
      <FieldworkStory/></>}
    </div>
  </main>
}

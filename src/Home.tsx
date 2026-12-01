import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Arrow, ButtonLink, SceneIndex } from './components'
import { chapters, links, pitchChapters, SCENE } from './content'
import {
  AUTONOMY, SOURCES, EMPLOYEES, KNOWLEDGE_CLOUD_LABEL, LIBRARY, MEMORY, PRACTICE, PROCESSING, QUESTION, REACTIVE, TOOLS,
  tourAsset, type Stage,
} from './knowledge'
import { useSound } from './sound'
import type { DemoChapter } from './particles/choreography'
import type { StoryView, mountScene } from './particles/engine'
import { cycleVertices } from './particles/research-graph'

function Chapter({ index, layout = 'split', children, scene }: {
  index: number; layout?: 'split' | 'center' | 'reverse' | 'knowledge'; children: ReactNode; scene?: ReactNode
}) {
  const [id] = chapters[index]
  const demo = index > SCENE.library && index <= SCENE.ownership
  return <section id={id} className={`chapter chapter-${id} layout-${layout}${demo?' product-chapter':''}`} data-chapter={index} aria-labelledby={`chapter-title-${index}`}>
    {index === SCENE.living && <span id="discover" className="scroll-start" aria-hidden="true"/>}
    {index === SCENE.connected && <span id="connections" className="connection-reveal" aria-hidden="true"/>}
    <div className="chapter-panel"><div className="chapter-copy">
      <SceneIndex index={index}/>
      {children}
    </div>{scene ?? (layout==='knowledge' && <div className="knowledge-plot-window" aria-hidden="true"/>)}</div>
  </section>
}

function Title({ index, children }: { index: number; children: ReactNode }) {
  return <h2 id={`chapter-title-${index}`}>{children}</h2>
}

function PitchNavigation({ view }: { view: StoryView }) {
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const current = pitchChapters.filter(({index})=>index<=view.chapter).at(-1)?.index
  const next = view.chapter>SCENE.living ? chapters[view.chapter+1] : undefined
  const showReveal = view.chapter===SCENE.connected && (view.demo?.step??0)<3
  return <nav className="pitch-nav" aria-label="Story navigation">
    <details className="pitch-index" ref={menu} onKeyDown={event=>{
      if(event.key==='Escape' && menu.current?.open){
        menu.current.open=false
        trigger.current?.focus()
      }
    }}>
      <summary ref={trigger} className="pitch-control" aria-label="Story chapters">
        <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M2 4h12M2 8h9M2 12h6"/>
        </svg>
        <span>Story</span>
      </summary>
      <ol className="pitch-index-list">
        {pitchChapters.map(({index:chapter,title,detail})=><li key={chapter}>
          <a href={'#'+chapters[chapter][0]} aria-current={current===chapter?'location':undefined}
            onClick={()=>{if(menu.current)menu.current.open=false}}>
            <span>{title}</span><small>{detail}</small>
          </a>
        </li>)}
      </ol>
    </details>
    {next&&<a className="pitch-next pitch-control" href={showReveal?'#connections':'#'+next[0]}>
      <span className="pitch-next-label">Next</span>
      <span className="pitch-next-title">{showReveal?'Watch them connect':next[2]}</span>
      <Arrow down/>
    </a>}
  </nav>
}

function PlotOverlay() {
  return <div className="plot-overlay" aria-hidden="true">
    <svg><line className="hero-cloud-guide"/>
      <g className="cluster-links"/><g>{Array.from({ length: 24 }, (_, i) => <path key={i}/>)}</g>
      <g className="plot-leaders">{Array.from({ length: 7 }, (_, i) => <polyline key={i}/>)}</g>
      <g>{Array.from({ length: 7 }, (_, i) => <circle key={i} className="anchor-pin" r="2"/>)}</g>
    </svg>
    {Array.from({ length: 7 }, (_, i) => <span key={i} className="plot-note" hidden/>)}
  </div>
}

function MachineText({ text, active, delay = 0 }: { text: string; active: boolean; delay?: number }) {
  if(!active)return text
  const interval=Math.min(22,940/text.length)
  let character=0
  return <>
    <span className="visually-hidden">{text}</span>
    <span aria-hidden="true">
      {text.split(/(\s+)/).map((word,index)=>{
        if(!word.trim()){character+=word.length;return word}
        return <span className="machine-word" key={index}>
          {Array.from(word,(letter,i)=><span key={i} className="machine-letter"
            style={{animationDelay:`${delay+character++*interval}ms`}}>{letter}</span>)}
        </span>
      })}
    </span>
  </>
}

type DemoControls = { view: StoryView; choose: (chapter: DemoChapter, option: number) => void }

function WorkspaceChapter({ view, choose }: DemoControls) {
  const demo = view.demo?.chapter===SCENE.library ? view.demo : null
  const option = demo?.option ?? 0
  const exhibit = <figure className="workspace-figure" aria-labelledby="workspace-title">
    <figcaption className="workspace-caption">
      <strong id="workspace-title">Fieldwork</strong>
      <span className="readout">Illustrative project</span>
    </figcaption>
    <div className="knowledge-plot-window workspace-plot">
      <fieldset className="workspace-sources">
        <legend className="visually-hidden">Fieldwork sources</legend>
        {LIBRARY.map(({label},i)=><button type="button" key={label} aria-pressed={option===i}
          style={{'--source-color':SOURCES[i].color} as CSSProperties}
          onClick={()=>choose(SCENE.library,i)}>{label}</button>)}
      </fieldset>
    </div>
    <p className="workspace-detail" aria-live={demo?.manual?'polite':'off'}>
      <MachineText key={option} text={LIBRARY[option].detail} active={Boolean(demo)}/>
    </p>
  </figure>
  return <Chapter index={SCENE.library} layout="knowledge" scene={exhibit}>
    <Title index={SCENE.library}>One project. One workspace.</Title>
    <p>Your project brief, meeting recordings, and AI conversations come together in a Brainoid IO workspace. Your project files live on your Mac.</p>
  </Chapter>
}

function ProductChapter({ view, choose, index, title, summary, stages, label, layout, pending, footer, children }: DemoControls & {
  index: DemoChapter; title:ReactNode; summary:string; stages:readonly Stage[]; label:string
  layout?:'reverse'; pending?:string; footer?:ReactNode; children?:(option:number)=>ReactNode
}) {
  const demo = view.demo?.chapter === index ? view.demo : null
  const option = demo?.option ?? 0
  const stage = stages[option]
  const pendingSignal = demo && !demo.ready ? pending : undefined
  const signal = pendingSignal ?? stage.signal
  const active = view.chapter===index
  const exhibit = <div className="product-stage">
    <div className="product-plot-window" aria-hidden="true"/>
    <div className="product-console">
      <p className="console-summary"><MachineText text={summary} active={active}/></p>
      <fieldset className="selector">
        <legend>{label}</legend>
        <div>{stages.map(({ label },i)=><button type="button" key={label} aria-pressed={option===i}
          onClick={()=>choose(index,i)}>{label}</button>)}</div>
      </fieldset>
      <div className="demo-output" aria-live={demo?.manual?'polite':'off'}>
        <p className="readout"><MachineText key={signal} text={signal} active={active}/></p>
        {children?.(option)}
        {stage.detail && <p className={pendingSignal?'pending-detail':undefined} aria-hidden={pendingSignal?true:undefined}>
          <MachineText key={stage.detail} text={stage.detail} active={active&&!pendingSignal} delay={150}/>
        </p>}
      </div>
      {stage.source && <a className="text-link" href={stage.source}>Official tool guide <Arrow/></a>}
      {footer}
    </div>
  </div>
  return <Chapter index={index} layout={layout} scene={exhibit}><Title index={index}>{title}</Title></Chapter>
}

function EvidenceGraph({ visited, closed }: StoryView['cycle']) {
  return <figure className="evidence-figure" aria-labelledby="evidence-graph-title" aria-describedby="evidence-graph-caption">
    <div className="evidence-figure-header">
      <h3 id="evidence-graph-title">Hamiltonian cycle</h3>
      <span>Illustration</span>
    </div>
    <div className="evidence-plot-window" aria-hidden="true"/>
    <figcaption id="evidence-graph-caption">
      <div className="evidence-graph-key">
        <span className="evidence-cycle-key">Cycle path</span>
        <span>Other edges</span>
        <strong>{closed?'Cycle closed':`${visited} / ${cycleVertices.length} visited`}</strong>
      </div>
      <p>Visit each vertex once and return to the start.</p>
    </figcaption>
  </figure>
}

export function Home() {
  const [view,setView] = useState<StoryView>({chapter:0,cycle:{visited:0,closed:false},demo:null})
  const scene = useRef<ReturnType<typeof mountScene> | null>(null)
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), staticCanvas = useRef<HTMLCanvasElement>(null)
  const sound = useSound()

  useEffect(() => {
    let cancelled = false
    import('./particles/engine').then(({mountScene})=>{
      if(cancelled||!track.current||!canvas.current||!staticCanvas.current)return
      scene.current=mountScene(canvas.current,staticCanvas.current,track.current,next=>{
        sound.observe(next)
        setView(next)
      },sound.track)
    }).catch(()=>{/* The chapter text and controls remain available. */})
    return ()=>{cancelled=true;scene.current?.dispose();scene.current=null}
  }, [])

  function choose(chapter:DemoChapter,option:number){
    if(scene.current)scene.current.choose(chapter,option)
    else setView({...view,demo:{chapter,option,step:0,ready:true,manual:true}})
  }
  const controls = { view, choose }
  const activeModel = view.demo?.chapter===SCENE.models ? view.demo : null
  const chat = view.demo?.chapter===SCENE.action ? view.demo : null

  return <main id="main" className="experience" ref={track}>
    <div className="world" aria-hidden="true" data-scene={view.chapter}>
      <canvas ref={canvas}/><canvas ref={staticCanvas} hidden/><PlotOverlay/>
    </div>
    <PitchNavigation view={view}/>
    <button type="button" className="sound-toggle" aria-label={sound.on?'Turn sound off':sound.saved?'Resume sound':'Turn sound on'}
      aria-pressed={sound.on} disabled={!sound.available} onClick={()=>void sound.toggle()}>
      <span className="sound-icon" aria-hidden="true"><i/><i/><i/></span>
      Sound <span className="sound-divider">/</span> {sound.on?'On':sound.available?'Off':'Unavailable'}
    </button>

    <Chapter index={SCENE.living} layout="center" scene={<>
      <figure className="hero-figure">
        <div className="hero-cloud-space" aria-hidden="true"/>
        <figcaption className="hero-cloud-caption">{KNOWLEDGE_CLOUD_LABEL}</figcaption>
      </figure>
      <a className="hero-scroll" href="#anatomy"><span>See what gets scattered</span><Arrow down/></a>
    </>}>
      <h1 id="chapter-title-0">What if your knowledge was alive?</h1>
      <p>Imagine this is your knowledge cloud, made up of your notes, recordings and AI chats. Brainoid IO connects those pieces. Here’s how it works.</p>
      <p className="hero-platform readout">Available in limited alpha for Apple silicon Macs.</p>
    </Chapter>

    <Chapter index={SCENE.anatomy} layout="knowledge">
      <Title index={SCENE.anatomy}>This is your knowledge, scattered across tools.</Title>
      <p>Each tool holds a piece of your work. When you ask AI what to do next, you have to pull those pieces together yourself.</p>
    </Chapter>

    <Chapter index={SCENE.connected} layout="knowledge">
      <Title index={SCENE.connected}>This is your knowledge, connected.</Title>
      <p>Brainoid IO links the sources you choose. Ask what changed in a project, and your AI can draw on both the original plan in your notes and the decisions from your meeting.</p>
    </Chapter>

    <WorkspaceChapter {...controls}/>

    <ProductChapter {...controls} index={SCENE.tools} layout="reverse" title="One project, four connected tools."
      summary="Write a brief in Notes, transcribe a discussion locally in Speech, and bring that context into Chat. Optional Brainoid Code supports coding and automation."
      stages={TOOLS} label="Fieldwork tools"/>

    <ProductChapter {...controls} index={SCENE.memory} title="See what your AI remembers."
      summary="Auto-Memory updates from the sources you include. Trace a memory back to its sources, revise what has changed, or choose what to forget."
      stages={MEMORY} label="Illustrative memory controls" pending="Auto-Memory / Updating view"
      footer={<a className="text-link" href={tourAsset('memory')}>See the official Fieldwork view <Arrow/></a>}/>

    <ProductChapter {...controls} index={SCENE.models} title={<>Change your AI.<br/>Keep your memory.</>}
      summary="Choose a local or permitted cloud model for the task. Your files and accumulated memory stay in the workspace when you switch."
      stages={PROCESSING} label="Processing routes"
      footer={<p className="readout console-status"><MachineText key={activeModel?.ready ? activeModel.option : 'readying'}
        text={activeModel?.ready&&(activeModel.option>0||activeModel.manual)?'Model / Changed · Memory / Retained':'Memory / Retained'}
        active={Boolean(activeModel)}/></p>}/>

    <ProductChapter {...controls} index={SCENE.action} title="Ask a question. Use what you know."
      summary="With memory enabled, Chat can use the Fieldwork brief and meeting notes to answer a question about the next research meeting. You can review its sources."
      stages={REACTIVE} label="Fieldwork · Illustrative Chat"
      pending={chat?.option===2?'Chat / Preparing response':chat?.option===1?'Chat / Finding relevant context':undefined}
      footer={<a className="text-link" href={tourAsset('chat')}>See the official Chat example <Arrow/></a>}>
      {option=><p className="demo-question"><MachineText text={QUESTION} active={option===0&&Boolean(chat)}/></p>}
    </ProductChapter>

    <ProductChapter {...controls} index={SCENE.employees} title="Put that knowledge to work."
      summary="With a supporting build and setup, an AI Employee uses the active workspace’s knowledge inside an isolated virtual computer, with access to the tools you allow."
      stages={EMPLOYEES} label="Illustrative roles · Setup required"/>

    <ProductChapter {...controls} index={SCENE.practice} layout="reverse" title="Teach it how you work."
      summary="In Fieldwork, you teach an AI Employee to prepare a meeting agenda. Review its attempt and turn your corrections into instructions it can use next time."
      stages={PRACTICE} label="Fieldwork · Illustrative meeting routine"
      footer={<a className="text-link" href={tourAsset('employee')}>See the official teaching example <Arrow/></a>}/>

    <ProductChapter {...controls} index={SCENE.autonomy} title="Delegate as the work proves reliable."
      summary="Timenix reports delegating routine admin, teaching repeatable workflows, and using accumulated research to evaluate product decisions."
      stages={AUTONOMY} label="Timenix · Reported use of experimental builds"/>

    <ProductChapter {...controls} index={SCENE.ownership} title="Your intelligence belongs to you."
      summary="Give each project its own files, memory and AI rules. Use local processing to keep model requests on your Mac, or choose a cloud route your workspace allows."
      stages={PROCESSING} label="Illustrative workspace policy"
      footer={<a href={links.security} className="text-link">Read the processing and access rules <Arrow/></a>}/>

    <Chapter index={SCENE.mind}>
      <Title index={SCENE.mind}>A different way to think about intelligence.</Title>
      <p>In Brainoid’s solver experiment, an AI Employee started with the team’s documentation and expertise. It helped mathematicians and developers plan, design and implement a graph-search algorithm.</p>
      <a className="text-link" href="/founder/">Explore the company vision <Arrow/></a>
    </Chapter>

    <Chapter index={SCENE.evidence} scene={<EvidenceGraph {...view.cycle}/>}>
      <Title index={SCENE.evidence}>From research to real work.</Title>
      <ul className="reference-ledger evidence-ledger">
        <li><span className="readout">Experimental research / Public demo</span><a href="/research/#solver">1,002 vertices · 177,706 reported steps <Arrow/></a><p>Brainoid reports this run on one difficult graph. The diagram illustrates the Hamiltonian cycle problem. Wider benchmark results remain unpublished.</p></li>
        <li><span className="readout">Experimental deployment / Internal estimate</span><a href="/research/#timenix">AI Employees at Timenix <Arrow/></a><p>Timenix used experimental builds in product development and operations. Its team estimates a 10–20× overall productivity gain.</p></li>
      </ul>
      <a className="text-link" href="/investors/">Read the investor brief <Arrow/></a>
    </Chapter>

    <Chapter index={SCENE.closing} layout="center">
      <Title index={SCENE.closing}>Own Your Intelligence.</Title>
      <p>Start with one project. Brainoid IO 0.0.1 is in limited alpha for Apple silicon Macs running macOS 26 or later. Personal use is free. Optional cloud AI costs extra.</p>
      <div className="cta-row">
        <ButtonLink href={links.alpha}>Request alpha access</ButtonLink>
        <ButtonLink href={links.enterprise} secondary>For organisations</ButtonLink>
        <ButtonLink href={links.pricing} secondary>See pricing</ButtonLink>
      </div>
    </Chapter>
  </main>
}

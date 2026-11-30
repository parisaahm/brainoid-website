import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Arrow, ButtonLink, SceneIndex } from './components'
import { chapters, links, SCENE } from './content'
import {
  AUTONOMY, CATEGORIES, EMPLOYEES, LIBRARY, MEMORY, PRACTICE, PROCESSING, QUESTION, REACTIVE, SOURCE_IDS, TOOLS,
  tourAsset, type Stage,
} from './knowledge'
import { useSound } from './sound'
import type { DemoChapter } from './particles/choreography'
import type { StoryView, mountScene } from './particles/engine'
import { cycleVertices } from './particles/research-graph'

function Chapter({ index, layout = 'split', children, scene }: {
  index: number; layout?: 'split' | 'center' | 'reverse'; children: ReactNode; scene?: ReactNode
}) {
  const [id] = chapters[index]
  const demo = index >= SCENE.library && index <= SCENE.ownership
  return <section id={id} className={`chapter chapter-${id} layout-${layout}${demo?' product-chapter':''}`} data-chapter={index} aria-labelledby={`chapter-title-${index}`}>
    {index === SCENE.living && <span id="discover" className="scroll-start" aria-hidden="true"/>}
    <div className="chapter-panel"><div className="chapter-copy">
      <SceneIndex index={index}/>
      {children}
    </div>{scene}</div>
  </section>
}

function Title({ index, children }: { index: number; children: ReactNode }) {
  return <h2 id={`chapter-title-${index}`}>{children}</h2>
}

function PlotOverlay() {
  return <div className="plot-overlay" aria-hidden="true">
    <svg><g className="cluster-links"/><g>{Array.from({ length: 24 }, (_, i) => <path key={i}/>)}</g>
      <g>{Array.from({ length: 7 }, (_, i) => <polyline key={i}/>)}</g>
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
  const library=index===SCENE.library
  const selector=<fieldset className={library?'library-sources':'selector'}>
    <legend className={library?'visually-hidden':undefined}>{label}</legend>
    <div>{stages.map(({ label },i)=><button type="button" key={label} aria-pressed={option===i}
      style={library?{'--source-color':CATEGORIES[SOURCE_IDS[i]].color} as CSSProperties:undefined}
      onClick={()=>choose(index,i)}>{label}</button>)}</div>
  </fieldset>
  const exhibit = <div className="product-stage">
    <div className="product-plot-window" aria-hidden={library?undefined:true}>{library&&selector}</div>
    <div className="product-console">
      <p className="console-summary"><MachineText text={summary} active={active}/></p>
      {library?<p className="readout library-demo-label">{label}</p>:selector}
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

const FIRST_MODEL_STATES = [
  { status: 'Ready to receive', caption: 'Receives only the context you share.' },
  { status: 'Receiving context', caption: 'A selected portion of your knowledge travels here.' },
  { status: 'Context available', caption: 'Model A can use the context you shared.' },
  { status: 'Connection closed', caption: 'The shared context was available to Model A.' },
] as const

function ContextModel({ name, tone, status, caption, state, typing, receiver = false }: {
  name: string; tone: string; status: string; caption: string; state: 'active' | 'waiting' | 'closed'; typing: boolean; receiver?: boolean
}) {
  return <article className="context-model" data-state={state} style={{'--model-tone':tone} as CSSProperties}>
    <h3><span className="context-model-symbol" aria-hidden="true"/>{name}</h3>
    <div className="context-model-slot" data-context-receiver={receiver?'':undefined} aria-hidden="true">
      <i/><i/><i/>
    </div>
    <div className="context-model-details">
      <p className="readout"><MachineText key={status} text={status} active={typing}/></p>
      <p><MachineText key={caption} text={caption} active={typing} delay={150}/></p>
    </div>
  </article>
}

function ContextComparison({ step, typing }: { step: StoryView['problemStep']; typing:boolean }) {
  const changed=step===3
  return <>
    <div className="problem-space" aria-hidden="true"/>
    <div className="context-models">
      <ContextModel name="Model A" tone={CATEGORIES[3].color} {...FIRST_MODEL_STATES[step]} state={changed?'closed':'active'} typing={typing} receiver/>
      <ContextModel name="Model B" tone={CATEGORIES[1].color} state={changed?'active':'waiting'} typing={typing}
        status={changed?'Context gap':'Awaiting switch'}
        caption={changed?'Previous context may be missing. Carryover depends on memory and export features.':'The next service has its own memory and export options.'}/>
    </div>
  </>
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
  const [view,setView] = useState<StoryView>({chapter:0,problemStep:0,cycle:{visited:0,closed:false},demo:null})
  const scene = useRef<ReturnType<typeof mountScene> | null>(null)
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), staticCanvas = useRef<HTMLCanvasElement>(null)
  const sound = useSound()
  const category = view.demo?.chapter===SCENE.connected ? view.demo.option : 0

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
    <nav className="chapter-rail" aria-label="Jump to a chapter">
      {chapters.map(([id,title],i)=><a key={id} href={'#'+id} title={title} aria-label={title}
        aria-current={view.chapter===i?'location':undefined}><span/></a>)}
    </nav>
    <button type="button" className="sound-toggle" aria-label={sound.on?'Turn sound off':sound.saved?'Resume sound':'Turn sound on'}
      aria-pressed={sound.on} disabled={!sound.available} onClick={()=>void sound.toggle()}>
      <span className="sound-icon" aria-hidden="true"><i/><i/><i/></span>
      Sound <span className="sound-divider">/</span> {sound.on?'On':sound.available?'Off':'Unavailable'}
    </button>

    <Chapter index={SCENE.living} layout="center">
      <h1 id="chapter-title-0">What if your knowledge<br className="hero-break"/> was alive?</h1>
      <p>Brainoid IO connects notes, recordings and AI conversations in a private memory on your Mac.</p>
      <a className="hero-scroll" href="#discover"><span>Scroll to discover</span><Arrow down/></a>
    </Chapter>

    <Chapter index={SCENE.anatomy}>
      <Title index={SCENE.anatomy}>Your knowledge is more than information.</Title>
      <p>Ideas, conversations and lessons accumulate across a lifetime.</p>
      <ul className="category-index" aria-label="Knowledge categories">
        {CATEGORIES.map(c=><li key={c.name}><span className="category-dot" style={{backgroundColor:c.color}}/>{c.name}</li>)}
      </ul>
    </Chapter>

    <Chapter index={SCENE.connected}>
      <Title index={SCENE.connected}>Knowledge grows when you connect it.</Title>
      <p>A brief in Notes can meet a discussion recorded in Speech. Both can inform a later AI conversation.</p>
      <div className="category-controls" aria-label="Examples of connected knowledge">
        {CATEGORIES.map((c,i)=><button type="button" key={c.name} aria-pressed={i===category}
          onClick={()=>choose(SCENE.connected,i)}>
          <span className="category-dot" style={{backgroundColor:c.color}}/>{c.name}
        </button>)}
      </div>
      <p className="example-line" aria-live={view.demo?.manual?'polite':'off'}>{CATEGORIES[category].example}</p>
    </Chapter>

    <Chapter index={SCENE.problem} scene={<ContextComparison step={view.chapter<SCENE.problem ? 0 : view.chapter>SCENE.problem ? 3 : view.problemStep} typing={view.chapter===SCENE.problem}/>}>
      <Title index={SCENE.problem}>Your knowledge shouldn’t have to start over.</Title>
    </Chapter>

    <ProductChapter {...controls} index={SCENE.library} title="Meet Brainoid IO."
      summary="Notes, meeting recordings, AI chat and coding history share one workspace on your Mac."
      stages={LIBRARY} label="Fieldwork · Illustrative project"/>

    <ProductChapter {...controls} index={SCENE.tools} layout="reverse" title="One project, four connected tools."
      summary="Follow Fieldwork from its written brief to a recorded discussion and the AI conversations that follow."
      stages={TOOLS} label="Fieldwork tools"/>

    <ProductChapter {...controls} index={SCENE.memory} title="Auto-Memory connects what you learn."
      summary="Project files and memory stay separate. Review what the workspace remembers as sources change."
      stages={MEMORY} label="Illustrative memory controls" pending="Auto-Memory / Updating view"
      footer={<a className="text-link" href={tourAsset('memory')}>See the official Fieldwork view <Arrow/></a>}/>

    <ProductChapter {...controls} index={SCENE.models} title={<>Change your AI.<br/>Keep your memory.</>}
      summary="Switch to a route your workspace allows. Your files and memory stay in the workspace."
      stages={PROCESSING} label="Processing routes"
      footer={<p className="readout console-status"><MachineText key={activeModel?.ready ? activeModel.option : 'readying'}
        text={activeModel?.ready&&(activeModel.option>0||activeModel.manual)?'Model / Changed · Memory / Retained':'Memory / Retained'}
        active={Boolean(activeModel)}/></p>}/>

    <ProductChapter {...controls} index={SCENE.action} title="Ask a question. Use what you know."
      summary="Chat uses the Fieldwork brief and meeting notes to answer a question about the next research meeting."
      stages={REACTIVE} label="Fieldwork · Illustrative Chat"
      pending={chat?.option===2?'Chat / Preparing response':chat?.option===1?'Chat / Finding relevant context':undefined}
      footer={<a className="text-link" href={tourAsset('chat')}>See the official Chat example <Arrow/></a>}>
      {option=><p className="demo-question"><MachineText text={QUESTION} active={option===0&&Boolean(chat)}/></p>}
    </ProductChapter>

    <ProductChapter {...controls} index={SCENE.employees} title="Give knowledge to an AI Employee."
      summary="With a supporting build, an AI Employee works in an isolated virtual computer with the active workspace and the access you grant."
      stages={EMPLOYEES} label="Illustrative roles · Setup required"/>

    <ProductChapter {...controls} index={SCENE.practice} layout="reverse" title="Teach it how you work."
      summary="In Fieldwork, the AI Employee learns to prepare a meeting through instruction, review and practice."
      stages={PRACTICE} label="Fieldwork · Illustrative meeting routine"
      footer={<a className="text-link" href={tourAsset('employee')}>See the official teaching example <Arrow/></a>}/>

    <ProductChapter {...controls} index={SCENE.autonomy} title="Delegate as the work proves reliable."
      summary="Start with routine tasks. Teach repeatable processes, then use what you know to explore and test what comes next."
      stages={AUTONOMY} label="Timenix · Reported use of experimental builds"/>

    <ProductChapter {...controls} index={SCENE.ownership} title="Your intelligence belongs to you."
      summary="Each workspace has its own files, memory and rules. The active workspace’s AI Employee uses only the access you grant."
      stages={PROCESSING} label="Illustrative workspace policy"
      footer={<a href={links.security} className="text-link">Read the processing and access rules <Arrow/></a>}/>

    <Chapter index={SCENE.mind}>
      <Title index={SCENE.mind}>A different way to think about intelligence.</Title>
      <p className="key-statement">Dr Pouya Baniasadi · Founder</p>
      <p>What could AI do with the knowledge people have already built? Brainoid explored that question in a graph-search experiment using a team’s existing documentation and expertise. Brainoid IO brings the idea to everyday projects.</p>
      <a className="text-link" href="/founder/">Explore the company vision <Arrow/></a>
    </Chapter>

    <Chapter index={SCENE.evidence} scene={<EvidenceGraph {...view.cycle}/>}>
      <Title index={SCENE.evidence}>From research to real work.</Title>
      <ul className="reference-ledger evidence-ledger">
        <li><span className="readout">Experimental research / Public demo</span><a href="/research/#solver">1,002 vertices · 177,706 reported steps <Arrow/></a><p>One difficult Hamiltonian cycle instance. Wider benchmark results remain unpublished. The adjacent graph illustrates the problem.</p></li>
        <li><span className="readout">Experimental deployment / Internal estimate</span><a href="/research/#timenix">AI Employees at Timenix <Arrow/></a><p>Timenix reports using experimental builds for product and operations and estimates a 10–20× productivity gain.</p></li>
      </ul>
      <a className="text-link" href="/investors/">Read the investor brief <Arrow/></a>
    </Chapter>

    <Chapter index={SCENE.closing} layout="center">
      <Title index={SCENE.closing}>Own Your Intelligence.</Title>
      <p>Brainoid IO 0.0.1 is in limited alpha for Apple silicon Macs with macOS 26 or later. Personal use is free. Optional cloud processing costs extra.</p>
      <div className="cta-row">
        <ButtonLink href={links.alpha}>Request alpha access</ButtonLink>
        <ButtonLink href={links.enterprise} secondary>For organisations</ButtonLink>
        <ButtonLink href={links.pricing} secondary>See pricing</ButtonLink>
      </div>
    </Chapter>
  </main>
}

import { SCENE } from '../content'
import { SOURCES, SOURCE_IDS, groupColor, TOOLS } from '../knowledge'
import { clamp, connectionReveal, connectionTiming, ease, lerp, ramp, sceneFrame, scrollDemo, type DemoChapter, type Frame } from './choreography'
import {
  ANSWER_SLOT, CHAT, CLUSTER_CENTERS, COUNT, CURATED, DEVICE_MODEL, EMPLOYEE,
  KNOWLEDGE_BEAD_COUNT, KNOWLEDGE_LINKS, MEMORY_ITEM, MODELS, SOURCE_STACK,
  WORKFLOW, WORKSPACE_LINKS, libraryTilePoint, makeCloud, type Point,
} from './formations'
import { fragmentShader, vertexShader } from './shaders'
import { cycleProgress, cycleVertices } from './research-graph'
import { streams, type Stream } from './staging'

export type DemoView = { chapter: DemoChapter; step: number; option: number; ready: boolean; manual: boolean }
export type StoryView = {
  chapter: number; demo: DemoView | null
  cycle: { visited:number; closed:boolean }
}
type ManualChoice = { chapter: DemoChapter; step: number; option: number; previous: number; startedAt: number; scrollY:number }
type View = {
  width:number; height:number; cx:number; cy:number; scale:number; yaw:number; pitch:number; dpr:number; compact:boolean
  graphWeight:number; graphProgress:number; productPlot?:ScreenBox; heroLayout?:HeroLayout
}
type ScreenBox = { x:number; y:number; width:number; height:number }
type HeroLayout = { cloud:ScreenBox; caption:ScreenBox; stacked:boolean }
type Cloud = ReturnType<typeof makeCloud>
const poseWeight = (f:Frame,chapter:number) => f.chapter===chapter ? 1-f.mix : f.next===chapter ? f.mix : 0
const knowledgeWeight = (f:Frame) => poseWeight(f,SCENE.anatomy)+poseWeight(f,SCENE.connected)
const anchorEmphasis = (f:Frame) => {
  const sources=1-poseWeight(f,SCENE.living)
  // The unlabelled core stays in scale with the particles around it.
  return [sources,sources*(1-.74*knowledgeWeight(f))] as const
}
const palette = SOURCES.flatMap(({color})=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255))
const choiceDuration=780
const particleBudgets=[COUNT,38000,27000,18000,12000]
const qualitySampleFrames=45
const heroIntakeDuration=52_000
const blendPoint = (a:Point,b:Point,t:number):Point => [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
const arcPoint = (from:Point,to:Point,t:number,lift:number):Point => {
  const [x,y,z]=blendPoint(from,to,t)
  return [x,y+Math.sin(t*Math.PI)*lift,z]
}

function project([x,y,z]:Point,v:View) {
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw),d=Math.cos(v.pitch),e=Math.sin(v.pitch)
  const x1=c*x+s*z,z1=-s*x+c*z
  const k=6.5/(6.5-(e*y+d*z1))
  return [v.cx+x1*v.scale*k,v.cy-(d*y-e*z1)*v.scale*k] as const
}

function particlePoses({chapter,next,mix}:Frame){
  // Hold the separated formation up to the start of chapter three.
  const building=chapter===SCENE.connected&&mix===0
  return {from:building?SCENE.anatomy:chapter,to:building||chapter===SCENE.anatomy?chapter:next,building}
}

function sampleKnowledgeBeads(samples:Float32Array,clock:number,t:number){
  KNOWLEDGE_LINKS.forEach((route,index)=>{
    const reveal=connectionReveal(t,index)
    route.beadIds.forEach((_,i)=>{
      const phase=((clock+index*.31)*.49+i/route.beadIds.length)%1
      const slot=(index*route.beadIds.length+i)*4
      samples.set(route.at(Math.min(phase,reveal)),slot)
      samples[slot+3]=ease(phase/.13)*ease((1-phase)/.13)*ease((reveal-phase)/.06)
    })
  })
}

function webgl(canvas:HTMLCanvasElement, cloud:Cloud) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:true,powerPreference:'high-performance'})
  if(!gl)return null
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragmentShader]] as const){
    const shader=gl.createShader(type)
    if(!shader)throw new Error('Shader allocation failed')
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)??'Shader failed')
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)??'WebGL program failed')
  gl.useProgram(program)
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  const buffers=[...cloud.poses,cloud.traits,cloud.graph,cloud.librarySources,cloud.knowledgeBeads].map(array=>{
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);return buffer
  })
  const attr=(name:string,buffer:number,size:number)=>{
    const at=gl.getAttribLocation(program,name)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffers[buffer])
    gl.vertexAttribPointer(at,size,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(at)
  }
  attr('aTraits',cloud.poses.length,4)
  attr('aGraph',cloud.poses.length+1,2)
  attr('aLibrarySource',cloud.poses.length+2,1)
  attr('aKnowledgeBead',cloud.poses.length+3,1)
  const uniform=(name:string)=>gl.getUniformLocation(program,'u'+name)
  const size=uniform('Size'),center=uniform('Center'),rotation=uniform('Rotation'),scale=uniform('Scale'),dpr=uniform('Dpr'),category=uniform('Category')
  const blend=uniform('Blend'),time=uniform('Time')
  const flowTargets=uniform('Streams[0]'),flowSources=uniform('Origins[0]'),flowLines=uniform('Lines[0]')
  const targets=new Float32Array(20),sources=new Float32Array(20),formats=new Float32Array(5)
  const graph=uniform('Graph')
  const library=uniform('LibraryWeight')
  const intake=uniform('HeroIntake')
  const connection=uniform('Connection')
  const knowledgeBeads=uniform('KnowledgeBeads[0]')
  const anchors=uniform('AnchorEmphasis')
  const knowledgeSamples=new Float32Array(KNOWLEDGE_BEAD_COUNT*4)
  gl.uniform3fv(uniform('Colors[0]'),palette)
  gl.uniform3fv(uniform('ClusterCenters[0]'),CLUSTER_CENTERS.flat())
  gl.uniform3fv(uniform('KnowledgeCurves[0]'),KNOWLEDGE_LINKS.flatMap(route=>route.controls.flat()))
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  let previousFrom=-1,previousTo=-1
  return {
    draw(f:Frame,v:View,flows:Stream[],n:number,clock:number,selectedCategory:number,heroIntake:number){
      const px=Math.round(v.width*v.dpr),py=Math.round(v.height*v.dpr)
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;gl.viewport(0,0,px,py)}
      const {from,to,building}=particlePoses(f)
      if(previousFrom!==from){attr('aFrom',from,3);previousFrom=from}
      if(previousTo!==to){attr('aTo',to,3);previousTo=to}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size,v.width,v.height);gl.uniform2f(center,v.cx-v.width/2,v.height/2-v.cy)
      gl.uniform4f(rotation,Math.cos(v.yaw),Math.sin(v.yaw),Math.cos(v.pitch),Math.sin(v.pitch))
      gl.uniform1f(scale,v.scale);gl.uniform1f(dpr,v.dpr)
      gl.uniform2f(graph,v.graphWeight,v.graphProgress)
      gl.uniform1f(library,poseWeight(f,SCENE.library))
      gl.uniform2f(intake,heroIntake,poseWeight(f,SCENE.living))
      const clusterWeight=knowledgeWeight(f)
      const connected=f.chapter===SCENE.connected
      gl.uniform3f(connection,connected?f.t:0,connected?1-f.mix:0,Number(building))
      if(connected){
        sampleKnowledgeBeads(knowledgeSamples,clock,f.t)
        gl.uniform4fv(knowledgeBeads,knowledgeSamples)
      }
      gl.uniform2f(anchors,...anchorEmphasis(f))
      gl.uniform2f(category,clusterWeight,selectedCategory)
      gl.uniform1f(blend,f.mix);gl.uniform1f(time,clock)
      targets.fill(0);sources.fill(0);formats.fill(0)
      for(const flow of flows){
        targets.set(flow.to,flow.category*4);targets[flow.category*4+3]=flow.amount
        sources.set(flow.from,flow.category*4);sources[flow.category*4+3]=flow.fade??0
        formats[flow.category]=Number(Boolean(flow.lines))
      }
      gl.uniform4fv(flowTargets,targets);gl.uniform4fv(flowSources,sources);gl.uniform1fv(flowLines,formats)
      gl.drawArrays(gl.POINTS,0,n)
    },
    dispose(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(vao);gl.deleteProgram(program)},
  }
}

function fallback(canvas:HTMLCanvasElement,cloud:Cloud){
  const ctx=canvas.getContext('2d')
  const knowledgeSamples=new Float32Array(KNOWLEDGE_BEAD_COUNT*4)
  return (f:Frame,v:View,flows:Stream[])=>{
    if(!ctx)return
    const px=Math.round(v.width*v.dpr),py=Math.round(v.height*v.dpr)
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
    ctx.setTransform(px/v.width,0,0,py/v.height,0,0)
    ctx.clearRect(0,0,v.width,v.height)
    const {from,to,building}=particlePoses(f)
    const a=cloud.poses[from],b=cloud.poses[to]
    const byColor = new Map(flows.map(flow=>[flow.category,flow]))
    const tileWeight=poseWeight(f,SCENE.library)
    const clusterWeight=knowledgeWeight(f)
    const [sourceMarker,coreMarker]=anchorEmphasis(f)
    const beadWeight=f.chapter===SCENE.connected?ramp(f.t,.015,.14)*(1-f.mix):0
    if(beadWeight>0)sampleKnowledgeBeads(knowledgeSamples,.6,f.t)
    const drawParticle=(i:number)=>{
      const k=i*3,j=i*4,c=cloud.traits[j],mark=cloud.traits[j+1],seed=cloud.traits[j+2]
      let p:Point=[lerp(a[k],b[k],f.mix),lerp(a[k+1],b[k+1],f.mix),lerp(a[k+2],b[k+2],f.mix)]
      const knowledgeSource=Math.floor((seed*23%1)*SOURCES.length)
      let flightOpacity=1
      if(c===2&&building){
        const {departure,departureSpread,routeDelay,flight:duration}=connectionTiming
        const flight=clamp((f.t-departure-seed*departureSpread-knowledgeSource*routeDelay)/duration)
        if(flight>0){
          const travel=ramp(flight,.08,.84), path=KNOWLEDGE_LINKS[knowledgeSource].at(travel)
          const spread=Math.sin(travel*Math.PI)
          const next=blendPoint([path[0],path[1]+(mark-.5)*.11*spread,path[2]+Math.sin(seed*74)*.10*spread],
            [b[k],b[k+1],b[k+2]],ramp(flight,.72,1))
          p=blendPoint(p,next,ramp(flight,0,.29))
          flightOpacity-=.68*ramp(flight,.15,.55)*(1-ramp(flight,.72,1))
        }
      }
      const flow = mark<=.083 ? byColor.get(c) : undefined
      if(flow)p=blendPoint(p,arcPoint(flow.from,flow.to,ramp(flow.amount,seed*.32,.68+seed*.32),.18),ramp(flow.amount,0,.17))
      const beadSlot=(cloud.knowledgeBeads[i]-1)*4
      const bead=beadSlot>=0?beadWeight:0
      if(bead>0)p=blendPoint(p,[knowledgeSamples[beadSlot],knowledgeSamples[beadSlot+1],knowledgeSamples[beadSlot+2]],bead)
      const [x,y]=project(p,v)
      const graphRole=cloud.graph[i*2]
      const onEdge=graphRole>0&&v.graphWeight>.4
      const visitedEdge=graphRole===1&&cloud.graph[i*2+1]<=v.graphProgress
      const sharedSource = c===2 && clusterWeight>0 && clusterWeight>=seed
      const source = sharedSource ? knowledgeSource : tileWeight>0 && tileWeight>=seed ? cloud.librarySources[i] : cloud.traits[j+3]
      const color = SOURCES[source].color
      ctx.fillStyle=onEdge?(visitedEdge?SOURCES[0].color:'#265a60'):color
      const opacity=(.39+.40*clamp(.5+p[2]*.33))*(1-(flow?.fade??0))*flightOpacity
      ctx.globalAlpha=bead>0?lerp(opacity,knowledgeSamples[beadSlot+3],bead):opacity
      const beadEmphasis=mark===1?(c===2?coreMarker:sourceMarker):1
      const grain=.52+beadEmphasis*(.61*mark**3+2.9*mark**34*clamp(v.scale/135))
      const radius=onEdge?(visitedEdge?.72:.53):lerp(grain,2.3+1.2*clamp(v.scale/135),bead)
      ctx.beginPath()
      ctx.arc(x,y,radius,0,Math.PI*2)
      ctx.fill()
    }
    for(let i=0;i<a.length/3;i+=6){
      if(cloud.traits[i*4+1]!==1 && !(beadWeight>0 && cloud.knowledgeBeads[i]>0))drawParticle(i)
    }
    if(beadWeight>0)KNOWLEDGE_LINKS.forEach(route=>route.beadIds.forEach(drawParticle))
    cloud.anchorIds.forEach(drawParticle)
    ctx.globalAlpha=1
  }
}

type Note = { text:string; at:Point; dx:number; dy:number; accent?:string; swatch?:string }
type Trace = { points:Point[]; active?:boolean; color?:string; opacity?:number; weight?:number }
const labelHalfWidth = (text:string,compact:boolean) => text.length*(compact?2.8:3.4)

function clusterConnections(svg:SVGSVGElement){
  const links=svg.querySelector<SVGGElement>('.cluster-links')!
  const create=<K extends keyof SVGElementTagNameMap>(tag:K)=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const defs=create('defs')
  const elements=KNOWLEDGE_LINKS.map((route,i)=>{
    const group=create('g'), gradient=create('linearGradient'), halo=create('path'), line=create('path')
    group.classList.add('cluster-link')
    gradient.id=`cluster-link-color-${i}`
    gradient.setAttribute('gradientUnits','userSpaceOnUse')
    halo.classList.add('cluster-link-halo')
    line.classList.add('cluster-link-line')
    for(const path of [halo,line])path.style.stroke=`url(#${gradient.id})`
    for(const [n,color] of [groupColor(route.source),'#ded8cd'].entries()){
      const stop=create('stop')
      stop.setAttribute('offset',String(n))
      stop.setAttribute('stop-color',color)
      gradient.append(stop)
    }
    defs.append(gradient)
    group.append(halo,line)
    return {route,group,gradient,line,halo}
  })
  links.replaceChildren(defs,...elements.map(e=>e.group))
  return (f:Frame,v:View,selectedCategory:number)=>{
    const visible=f.chapter===SCENE.connected
    links.style.display=visible?'':'none'
    if(!visible)return
    elements.forEach(({route,group,gradient,line,halo},index)=>{
      const progress=connectionReveal(f.t,index)
      group.style.display=progress>0?'':'none'
      if(progress<=0)return
      const visiblePoints=route.points.slice(0,Math.ceil(progress*(route.points.length-1)))
      visiblePoints.push(route.at(progress))
      const points=visiblePoints.map(p=>project(p,v))
      const d='M'+points.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join('L')
      group.classList.toggle('is-active',route.source===selectedCategory)
      line.setAttribute('d',d)
      halo.setAttribute('d',d)
      for(const [j,[x,y]] of [points[0],project(route.points[route.points.length-1],v)].entries()){
        gradient.setAttribute(j?'x2':'x1',String(x))
        gradient.setAttribute(j?'y2':'y1',String(y))
      }
    })
  }
}

function overlay(world:HTMLElement){
  const layer=world.querySelector('.plot-overlay')!
  const svg=layer.querySelector('svg')!
  const labels=Array.from(layer.querySelectorAll<HTMLElement>('.plot-note'))
  const paths=Array.from(svg.querySelectorAll('path'))
  const leaders=Array.from(svg.querySelectorAll<SVGPolylineElement>('.plot-leaders polyline'))
  const pins=Array.from(svg.querySelectorAll<SVGCircleElement>('circle.anchor-pin'))
  const heroGuide=svg.querySelector<SVGLineElement>('.hero-cloud-guide')!
  const drawClusterLinks=clusterConnections(svg)
  const noteKey=Array(labels.length).fill('')
  return (f:Frame,v:View,demo:DemoView|null,cloud:Cloud,modelBlend:Float32Array,flows:Stream[],selectedCategory:number)=>{
    const notes:Note[]=[],traces:Trace[]=[]
    const anchored=(c:number)=>blendPoint(cloud.anchors[f.chapter][c],cloud.anchors[f.next][c],f.mix)
    const mobile=v.compact
    const note=(text:string,at:Point,dx=0,dy=0,accent?:string,swatch?:string)=>notes.push({text,at,dx,dy,accent,swatch})
    const shape=(at:Point,model:number,signal:number,alpha=1,w=.39,h=.23)=>{
      const [x,y,z]=at,cut=[.04,.12,.18,.08][model]
      traces.push({active:signal>.58,opacity:(.50+signal*.39)*alpha,
        points:[[x-w+cut,y+h,z],[x+w-cut,y+h,z],[x+w,y+h-cut,z],[x+w,y-h+cut,z],[x+w-cut,y-h,z],[x-w+cut,y-h,z],[x-w,y-h+cut,z],[x-w,y+h-cut,z],[x-w+cut,y+h,z]]})
    }
    const bounds=(left:number,right:number,bottom:number,top:number,opacity=.68)=>{
      const x=.34,y=.25,z=.09
      traces.push(
        {points:[[left,top-y,z],[left,top,z],[left+x,top,z]],opacity},
        {points:[[right-x,top,z],[right,top,z],[right,top-y,z]],opacity},
        {points:[[left,bottom+y,z],[left,bottom,z],[left+x,bottom,z]],opacity},
        {points:[[right-x,bottom,z],[right,bottom,z],[right,bottom+y,z]],opacity},
      )
    }
    const link=(from:Point,to:Point,amount:number,color='#d7dcde',lift=.18)=>{
      if(amount<.009)return
      traces.push({points:Array.from({length:13},(_,i)=>arcPoint(from,to,i/12*amount,lift)),color,opacity:.38+.49*amount,weight:1.25})
    }
    heroGuide.style.display=v.heroLayout?'inline':'none'
    if(v.heroLayout){
      const {caption,stacked}=v.heroLayout
      heroGuide.setAttribute('x1',String(stacked?caption.x:v.cx))
      heroGuide.setAttribute('y1',String(stacked?v.cy:caption.y))
      heroGuide.setAttribute('x2',String(stacked?caption.x:caption.x-caption.width/2-12))
      heroGuide.setAttribute('y2',String(stacked?caption.y-caption.height/2-8:caption.y))
    }
    if(f.chapter===SCENE.anatomy||f.chapter===SCENE.connected){
      const selected=demo?.chapter===SCENE.connected?demo.option:-1
      SOURCES.forEach(({name,group,color},i)=>{
        const side=i%2===0?-1:1
        const row=i<2?-1:1
        const halfLabel=labelHalfWidth(name,mobile)
        note(name,anchored(group),side*(halfLabel+v.scale*.32),row*v.scale*(mobile?.39:.46),i===selected?color:undefined,color)
      })
    }
    const option=demo?.option??0
    const accent='#e3ded5',gap=mobile?21:31
    if(f.chapter===SCENE.library){
      bounds(-2.24,2.24,-1.47,1.43,.68)
      WORKSPACE_LINKS.forEach(({category,from,to},i)=>{
        traces.push({points:Array.from({length:13},(_,j)=>arcPoint(from,to,j/12,.18)),
          color:groupColor(category),opacity:option===i?.62:.26})
      })
    }
    if(f.chapter===SCENE.tools||f.chapter===SCENE.memory){
      bounds(-2.37,2.15,-1.25,1.25,.48)
      note('FIELDWORK / '+(f.chapter===SCENE.memory?'ORIGINAL SOURCES':'WORKSPACE'),[-1.13,1.26,.15],0,-13)
      SOURCE_IDS.forEach((id,i)=>{
        const [x,y,z]=SOURCE_STACK[id]
        const label=f.chapter===SCENE.tools?TOOLS[i].label:['Project brief','Meeting notes','Project questions','Code history'][i]
        note(label.toUpperCase(),[x,y,z+.48],0,mobile?-8:-10,groupColor(id))
      })
      note(f.chapter===SCENE.memory?'AUTO-MEMORY':'CONNECTED CONTEXT',CURATED,0,-(mobile?42:58),accent)
      if(f.chapter===SCENE.memory){
        const removed=option===3&&demo?.ready
        shape(MEMORY_ITEM,0,removed?.06:.73,removed?.27:.76,.40,.17)
        const itemLabels=['RECALLED PRIORITY','RESEARCH PRIORITY','PRIORITY / REVISED','PRIORITY / REMOVED']
        note(option===3&&!removed?'FORGET / PREVIEW':itemLabels[option],MEMORY_ITEM,0,gap,accent)
        if(option===0)for(const id of [0,1])link(SOURCE_STACK[id],CURATED,.94,groupColor(id),.08)
      }
    }
    if(f.chapter===SCENE.models){
      note('MEMORY / RETAINED',[-.83,.94,.14],0,-gap,accent)
      const names=['LOCAL AI','ZERO-RETENTION','PROPRIETARY','SUBSCRIPTION']
      MODELS.forEach((p,i)=>{
        const signal=modelBlend[i]
        shape(p,i,signal,.44+signal*.50,.44,.20)
        note(names[i],p,0,0,signal>.5?accent:undefined)
        link([-.43,.30,.18],p,signal)
      })
    }
    if(f.chapter===SCENE.action){
      note('PROJECT BRIEF',SOURCE_STACK[0],0,-gap,SOURCES[0].color)
      note('MEETING NOTES',SOURCE_STACK[1],0,gap,SOURCES[1].color)
      shape(CHAT,0,option<2?1:.25,1,.64,.25)
      note('FIELDWORK / CHAT',CHAT,0,-gap,accent)
      if(option===2){
        shape(ANSWER_SLOT,1,demo?.ready?1:.25,1,.64,.25)
        note(demo?.ready?'ANSWER / WITH SOURCES':'ASSEMBLING RESPONSE',ANSWER_SLOT,0,gap,accent)
      }
    }
    if(f.chapter===SCENE.employees||f.chapter===SCENE.practice){
      bounds(-2.30,.01,-1.14,1.13,.61)
      note(f.chapter===SCENE.practice?'RETAINED KNOW-HOW':'ACTIVE WORKSPACE',[-1.04,1.12,.10],0,-14)
      bounds(.53,2.21,-1.00,1.02,.79)
      shape(EMPLOYEE,2,.56,.68,.54,.29)
      note('ISOLATED AI EMPLOYEE',[1.37,1.02,.15],0,-13,accent)
      if(f.chapter===SCENE.practice){
        const agenda:Point=option===3?[1.40,.44,.23]:[1.40,-.44,.23]
        if(option>0)note(option===3?'REVISED AGENDA':'DRAFT AGENDA',agenda,0,option===3?-14:gap)
        if(option>=2)note('FEEDBACK',[-.24,-.79,.37],0,gap,SOURCES[3].color)
      }
    }
    if(f.chapter===SCENE.autonomy){
      note('ACCUMULATED KNOW-HOW',[-1.14,1.05,.12],0,-14)
      WORKFLOW.forEach((p,i)=>{
        shape(p,i,Number(i===option),i<=option?.92:.32,.43,.23)
        note(['ROUTINE','TAUGHT','ITERATE'][i],p,0,-gap,i===option?accent:undefined)
        if(i>0&&i<=option)link(WORKFLOW[i-1],p,1,'#859395',.03)
      })
    }
    if(f.chapter===SCENE.ownership){
      bounds(-2.22,1.08,-1.15,1.16,.93)
      note('WORKSPACE / YOUR MAC',[-.55,1.13,.15],0,-gap,accent)
      shape(DEVICE_MODEL,0,option===0?1:.2,.95,.36,.23)
      note('LOCAL AI',DEVICE_MODEL,0,gap)
      if(option>0){
        shape([1.73,.17,.20],option,1,.94,.46,.30)
        note('EXTERNAL PROCESSING',[1.73,.17,.20],0,gap)
      }
    }
    if(f.chapter===SCENE.mind){
      bounds(-2.13,2.13,-1.17,1.30,.40)
      note('CONTEXT / YOURS TO KEEP',[0,1.30,.20],0,-18,accent)
    }
    if(f.chapter===SCENE.closing)note('KNOWLEDGE / CONNECTED',anchored(2),mobile?10:55,-31)
    if(f.chapter!==SCENE.models)for(const flow of flows){
      link(flow.from,flow.to,flow.amount*(1-(flow.fade??0)*.96),groupColor(flow.category))
    }
    svg.setAttribute('viewBox',`0 0 ${v.width} ${v.height}`)
    ;(layer as HTMLElement).style.opacity=f.chapter===SCENE.anatomy?'1':f.alpha.toFixed(3)
    drawClusterLinks(f,v,selectedCategory)
    labels.forEach((label,i)=>{
      const n=notes[i];label.hidden=!n
      const line=leaders[i],pin=pins[i]
      if(!n){line.style.display='none';pin.style.display='none';return}
      const [x,y]=project(n.at,v)
      const halfLabel=labelHalfWidth(n.text,mobile)
      const callout=!!n.swatch
      const margin=n.swatch ? halfLabel+(mobile?21:26) : 62
      const plot=v.productPlot
      const left=plot?plot.x-plot.width/2+halfLabel+6:margin
      const right=plot?plot.x+plot.width/2-halfLabel-6:v.width-margin
      const top=plot?plot.y-plot.height/2+10:94
      const bottom=plot?plot.y+plot.height/2-10:v.height-55
      const tx=Math.max(Math.min(left,right),Math.min(right,x+n.dx))
      const ty=Math.max(top,Math.min(bottom,y+n.dy))
      label.style.transform=`translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0)`
      if(noteKey[i]!==n.text){
        const span=document.createElement('span');span.textContent=n.text
        span.style.setProperty('--letters',String(n.text.length))
        label.replaceChildren(span);noteKey[i]=n.text
      }
      label.classList.toggle('is-category',!!n.swatch)
      if(n.accent)label.style.setProperty('--note-accent',n.accent)
      else label.style.removeProperty('--note-accent')
      line.classList.toggle('hero-leader',callout)
      line.style.display='';pin.style.display=''
      const side=Math.sign(n.dx),baseline=ty+(mobile?8:9)
      const knee=tx-side*(halfLabel+4),end=tx+side*(halfLabel+2)
      line.setAttribute('points',callout?`${x},${y} ${knee},${baseline} ${end},${baseline}`:`${x},${y} ${tx},${ty}`)
      pin.setAttribute('cx',String(n.swatch?tx-halfLabel-9:x));pin.setAttribute('cy',String(n.swatch?ty:y))
      pin.style.fill=n.swatch??n.accent??''
      pin.setAttribute('r',n.swatch?(mobile?'3':'4'):n.accent?'3':'2')
    })
    paths.forEach((path,i)=>{
      const t=traces[i]
      path.style.display=t?'':'none'
      if(!t)return
      path.setAttribute('d',t.points.map((p,k)=>(k?'L':'M')+project(p,v).join(' ')).join(' '))
      path.style.stroke=t.color??(t.active?'#d7dcde':'#7a8087')
      path.style.opacity=String(t.opacity??(t.active ? .82 : .52))
      path.style.strokeWidth=String(t.weight??1)
    })
  }
}

export function mountScene(canvas:HTMLCanvasElement,stillCanvas:HTMLCanvasElement,track:HTMLElement,onView:(v:StoryView)=>void,onProgress:(f:Frame)=>void){
  const cloud=makeCloud(),world=canvas.parentElement!
  const drawStill=fallback(stillCanvas,cloud),drawOverlay=overlay(world)
  const sections=[...track.querySelectorAll<HTMLElement>('[data-chapter]')]
  const panels=sections.map(section=>section.querySelector<HTMLElement>('.chapter-panel')!)
  const knowledgeWindows=panels.map(panel=>panel.querySelector<HTMLElement>('.knowledge-plot-window'))
  const productWindows=panels.map(panel=>panel.querySelector<HTMLElement>('.product-plot-window'))
  const workspaceButtons=[...track.querySelectorAll<HTMLButtonElement>('.workspace-sources button')]
  const heroCloudSpace=track.querySelector<HTMLElement>('.hero-cloud-space')
  const heroCaption=track.querySelector<HTMLElement>('.hero-cloud-caption')
  const evidenceSpace=track.querySelector<HTMLElement>('.evidence-plot-window')
  const prefers=matchMedia('(prefers-reduced-motion: reduce)')
  const phoneLayout=matchMedia('(max-width:759px)')
  const modelBlend=new Float32Array(4)
  const scrollCue=track.querySelector<HTMLElement>('.hero-scroll')
  let engine:ReturnType<typeof webgl>=null
  let width=1,height=1,raf=0,last=0,born=0,active=true,lost=false
  let heroIntake=0
  let tier=0,frames=0,frameTime=0,fastFrames=0,healthySamples=0,fastCadence=false
  let ranges:{start:number;hold:number;end:number}[]=[]
  let heroLayout:HeroLayout|null=null
  let evidenceLayout:ScreenBox|null=null
  let knowledgeLayouts:(ScreenBox|null)[]=[]
  let productLayouts:(ScreenBox|null)[]=[]
  let state='',renderMode=''
  let demo:DemoView|null=null,manual:ManualChoice|null=null
  let yaw=0,pitch=0,targetX=0,targetY=0
  function start(){try{engine=webgl(canvas,cloud)}catch{engine=null}}
  function schedule(){if(!raf&&active&&!document.hidden)raf=requestAnimationFrame(tick)}
  function resetFrameSample(){
    last=0;frames=0;frameTime=0;fastFrames=0;healthySamples=0;fastCadence=false
  }
  function adjustParticleBudget(dt:number){
    frameTime+=dt
    if(dt<21)fastFrames++
    if(++frames<qualitySampleFrames)return

    // A browser delivering a steady 30 Hz should retain detail.
    // Use a tighter budget after observing a sustained faster frame cadence.
    fastCadence ||= fastFrames>=qualitySampleFrames/3
    const average=frameTime/frames
    if(average>(fastCadence?24:38)){
      tier=Math.min(tier+1,particleBudgets.length-1)
      healthySamples=0
    }else if(average<(fastCadence?19:35)){
      if(++healthySamples>=4){
        tier=Math.max(tier-1,0)
        healthySamples=0
      }
    }else healthySamples=0
    frames=0;frameTime=0;fastFrames=0
  }
  function measure(){
    const nextWidth=document.documentElement.clientWidth,nextHeight=innerHeight
    if(width!==nextWidth||height!==nextHeight)resetFrameSample()
    width=nextWidth;height=nextHeight
    const inset=document.querySelector('header')?.getBoundingClientRect().height??0
    const boxOf=(node:HTMLElement,panel:HTMLElement):ScreenBox=>{
      const {left,top,width,height}=node.getBoundingClientRect()
      return {x:left+width/2,y:inset+top-panel.getBoundingClientRect().top+height/2,width,height}
    }
    const evidencePanel=evidenceSpace?.closest<HTMLElement>('.chapter-panel')
    if(evidencePanel&&evidenceSpace)evidenceLayout=boxOf(evidenceSpace,evidencePanel)
    if(heroCloudSpace&&heroCaption){
      const cloud=boxOf(heroCloudSpace,panels[SCENE.living]),caption=boxOf(heroCaption,panels[SCENE.living])
      heroLayout={cloud,caption,stacked:caption.y>cloud.y+cloud.height/2}
    }
    knowledgeLayouts=knowledgeWindows.map((plot,i)=>plot?boxOf(plot,panels[i]):null)
    productLayouts=productWindows.map((plot,i)=>plot?boxOf(plot,panels[i]):null)
    ranges=sections.map((section,i)=>{
      const r=section.getBoundingClientRect(),start=r.top+scrollY-inset
      const panel=panels[i].offsetHeight
      return {start,hold:start+Math.max(150,r.height-panel),end:start+r.height}
    })
    schedule()
  }
  function tick(now:number){
    raf=0
    if(!active||document.hidden||!ranges.length)return
    if(!born)born=now
    // The browser rounds native fragment destinations to device pixels.
    const scrollPosition=scrollY+1.5
    const found=ranges.findIndex(r=>scrollPosition<r.end)
    const chapter=found<0?SCENE.closing:found, range=ranges[chapter]
    const compact=phoneLayout.matches
    const f=sceneFrame(chapter,clamp((scrollPosition-range.start)/(range.hold-range.start)),chapter===SCENE.closing?0:clamp((scrollPosition-range.hold)/(range.end-range.hold)),compact)
    const staticMode=prefers.matches||!engine||lost
    const mode=staticMode?'static':'webgl'
    if(mode!==renderMode){
      world.dataset.render=mode;canvas.hidden=staticMode;stillCanvas.hidden=!staticMode;renderMode=mode
      resetFrameSample()
    }
    const scroll=scrollDemo(f)
    if(manual){
      if(manual.chapter!==scroll?.chapter)manual=null
      else if(now-manual.startedAt<choiceDuration){
        // Keep the selection while focus scrolling and the longer caption settle.
        manual.step=scroll.step
        manual.scrollY=scrollY
      }else if(manual.step!==scroll.step&&Math.abs(scrollY-manual.scrollY)>30)manual=null
    }
    const progress=manual?clamp((now-manual.startedAt)/choiceDuration):scroll?.progress??0
    const option=manual?.option??scroll?.step??0
    const threshold=chapter===SCENE.models ? .73 : chapter===SCENE.memory&&option===3 ? .81 : .62
    const ready=staticMode||progress>=threshold
    demo=scroll?{chapter:scroll.chapter,step:scroll.step,option,ready,manual:!!manual}:null
    if(scrollCue)scrollCue.style.opacity=chapter===0 ? String(1-ease((f.t-.18)/.38)) : '0'
    if(heroCaption)heroCaption.style.opacity=chapter===SCENE.living?String(f.alpha):'0'
    const dt=last?Math.min(now-last,90):16.7
    if(chapter===SCENE.living)heroIntake=staticMode?1:clamp(heroIntake+dt/heroIntakeDuration)
    else heroIntake=1
    if(!staticMode&&last)adjustParticleBudget(dt)
    last=now
    const easeIn=staticMode?1:1-Math.exp(-dt/85)
    yaw=lerp(yaw,targetX*.13,easeIn);pitch=lerp(pitch,targetY*.09,easeIn)
    modelBlend.fill(0)
    if(chapter===SCENE.models){
      const previous=manual?.previous??Math.max(0,option-1)
      const changed=!staticMode&&previous!==option
      if(changed)modelBlend[previous]=1-ramp(progress,.02,.32)
      modelBlend[option]=changed?ramp(progress,.30,.72):1
    }
    const moving=streams(f,option,progress,modelBlend,!staticMode)
    // Fade out the passing group at the end of a scroll step, then introduce the next group.
    if(!manual&&!staticMode&&chapter!==SCENE.models&&scroll&&!scroll.last){
      const settle=1-ramp(progress,.88,1)
      for(const flow of moving)flow.amount*=settle
    }
    const hero=poseWeight(f,SCENE.living)
    const clock=(now-born)/1000
    const drift=lerp(Math.sin(clock*.22)*.046,Math.sin(clock*.66)*.085,hero)
    const shortAction=compact&&height<=730?lerp(Number(chapter>SCENE.library&&chapter<=SCENE.ownership),Number(f.next>SCENE.library&&f.next<=SCENE.ownership),f.mix):0
    const heightLimit=compact?.102:.181
    const scale=Math.min(width*f.lens,height*heightLimit)*(1-.08*shortAction)
    const graphWeight=chapter===SCENE.evidence ? 1-f.mix : f.next===SCENE.evidence ? f.mix : 0
    const graphProgress=cycleProgress(chapter===SCENE.evidence ? f.t : Number(chapter>SCENE.evidence))
    const v:View={
      width,height,compact,cx:f.x*width,cy:(f.y-.043*shortAction)*height,
      scale,
      yaw:staticMode?0:yaw+drift,pitch:f.pitch+(staticMode?0:pitch),
      dpr:Math.min(devicePixelRatio||1,compact?1.5:2,Math.max(1,Math.sqrt(4_000_000/(width*height)))),
      graphWeight,graphProgress,
    }
    if(heroLayout&&hero>0){
      const {cloud:{x,y,width,height},stacked}=heroLayout
      const lens=Math.min(width*(stacked?.183:.171),height*.32,172)
      v.cx=lerp(v.cx,stacked?x:x+width*.06,hero)
      v.cy=lerp(v.cy,stacked?y+Math.min(height*.035,lens*.14):y,hero)
      v.scale=lerp(v.scale,lens,hero)
      v.heroLayout=heroLayout
    }
    const knowledgeFrom=knowledgeLayouts[chapter],knowledgeTo=knowledgeLayouts[f.next]
    const knowledgePlot=knowledgeFrom??knowledgeTo
    if(knowledgePlot){
      const to=knowledgeTo??knowledgePlot
      const weight=lerp(Number(Boolean(knowledgeFrom)),Number(Boolean(knowledgeTo)),f.mix)
      const x=lerp(knowledgePlot.x,to.x,f.mix),y=lerp(knowledgePlot.y,to.y,f.mix)
      const width=lerp(knowledgePlot.width,to.width,f.mix),height=lerp(knowledgePlot.height,to.height,f.mix)
      const zoom=chapter===SCENE.connected?1+.052*ease(f.t)*(1-f.mix):1
      v.cx=lerp(v.cx,x-(compact?0:width*.018),weight)
      v.cy=lerp(v.cy,y,weight)
      const lens=Math.min(width*(compact?.18:.192),height*lerp(.30,.275,poseWeight(f,SCENE.library)),175)
      v.scale=lerp(v.scale,lens*zoom,weight)
    }
    const productFrom=productLayouts[chapter],productTo=productLayouts[f.next]
    const from=productFrom??productTo
    if(from){
      const to=productTo??from
      const productWeight=lerp(Number(Boolean(productFrom)),Number(Boolean(productTo)),f.mix)
      const box={
        x:lerp(from.x,to.x,f.mix),y:lerp(from.y,to.y,f.mix),
        width:lerp(from.width,to.width,f.mix),height:lerp(from.height,to.height,f.mix),
      }
      v.cx=lerp(v.cx,box.x,productWeight);v.cy=lerp(v.cy,box.y,productWeight)
      v.scale=lerp(v.scale,Math.min(box.width*.205,box.height*(compact?.303:.332),153),productWeight)
      if(productFrom)v.productPlot=box
    }
    if(chapter===SCENE.library&&knowledgeFrom&&f.mix===0){
      const left=knowledgeFrom.x-knowledgeFrom.width/2,top=knowledgeFrom.y-knowledgeFrom.height/2
      workspaceButtons.forEach((button,i)=>{
        const [x,y]=project(libraryTilePoint(i,0,-.43),v)
        button.style.setProperty('--source-x',`${(x-left).toFixed(1)}px`)
        button.style.setProperty('--source-y',`${(y-top+8).toFixed(1)}px`)
      })
    }
    if(evidenceLayout&&graphWeight>0){
      const {x,y,width,height}=evidenceLayout
      v.cx=lerp(v.cx,x,graphWeight);v.cy=lerp(v.cy,y-height*.026,graphWeight)
      v.scale=lerp(v.scale,Math.min(width*.252,height*.276,162),graphWeight)
      v.yaw+=(.54+(staticMode?0:graphProgress*.018))*graphWeight
    }
    const cycle={visited:chapter<SCENE.evidence?0:Math.min(cycleVertices.length,Math.floor(graphProgress)+1),closed:graphProgress===cycleVertices.length}
    const view:StoryView={chapter,cycle,demo}
    const key=`${chapter}:${demo?.step}:${demo?.option}:${demo?.ready}:${demo?.manual}:${cycle.visited}:${cycle.closed}`
    if(key!==state){onView(view);state=key}
    onProgress(f)
    const selectedCategory=demo?.chapter===SCENE.connected?SOURCE_IDS[demo.option]:-1
    drawOverlay(f,v,demo,cloud,modelBlend,moving,selectedCategory)
    if(staticMode){drawStill(f,v,moving);return}
    engine!.draw(f,v,moving,particleBudgets[Math.max(tier,compact?1:0)],clock,selectedCategory,heroIntake)
    schedule()
  }
  function onPointer(event:PointerEvent){if(event.pointerType==='mouse'){targetX=event.clientX/width*2-1;targetY=1-event.clientY/height*2}}
  function onVisibilityChange(){resetFrameSample();schedule()}
  const observer=new IntersectionObserver(([e])=>{
    active=e.isIntersecting;world.classList.toggle('outside',!active)
    if(active)onVisibilityChange()
  })
  const size=new ResizeObserver(measure)
  function loss(e:Event){e.preventDefault();lost=true;schedule()}
  function restore(){lost=false;start();schedule()}
  observer.observe(track);size.observe(track)
  for(const panel of panels)size.observe(panel)
  for(const plot of knowledgeWindows)if(plot)size.observe(plot)
  for(const plot of productWindows)if(plot)size.observe(plot)
  if(heroCloudSpace)size.observe(heroCloudSpace)
  if(heroCaption)size.observe(heroCaption)
  if(evidenceSpace)size.observe(evidenceSpace)
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',measure);addEventListener('pointermove',onPointer,{passive:true})
  prefers.addEventListener('change',schedule);document.addEventListener('visibilitychange',onVisibilityChange)
  canvas.addEventListener('webglcontextlost',loss);canvas.addEventListener('webglcontextrestored',restore)
  start();measure()
  return { choose(chapter:DemoChapter,option:number){
    const step=demo?.chapter===chapter?demo.step:0
    const previous=demo?.chapter===chapter?demo.option:0
    if(chapter===SCENE.models&&previous===option)return
    manual={chapter,step,option,previous,startedAt:performance.now(),scrollY}
    schedule()
  }, dispose(){
    cancelAnimationFrame(raf);engine?.dispose();observer.disconnect();size.disconnect()
    removeEventListener('scroll',schedule);removeEventListener('resize',measure);removeEventListener('pointermove',onPointer)
    prefers.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',onVisibilityChange)
    canvas.removeEventListener('webglcontextlost',loss);canvas.removeEventListener('webglcontextrestored',restore)
  }}
}

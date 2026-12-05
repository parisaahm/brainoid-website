import { SCENE } from '../content'
import { SOURCES, SOURCE_IDS, groupColor, TOOLS } from '../knowledge'
import { restoreScrollAfterLayout } from '../scrollSteps'
import { clamp, connectionReveal, connectionTiming, ease, lerp, ramp, sceneFrame, scrollDemo, type DemoChapter, type Frame } from './choreography'
import {
  ANSWER_SLOT, CHAT, CLUSTER_CENTERS, CONNECTED_ORB_CENTER, CONNECTED_SHELL_BUILD, COUNT, CURATED, DEVICE_MODEL, EMPLOYEE,
  KNOWLEDGE_BEAD_COUNT, KNOWLEDGE_LINKS, MEMORY_ITEM, MODELS, SOURCE_STACK,
  WORKFLOW, WORKSPACE_LINKS, libraryTilePoint, makeCloud, type Point,
} from './formations'
import { fragmentShader, vertexShader } from './shaders'
import { cycleProgress, cycleVertices } from './research-graph'
import { streams, type Stream } from './staging'
import { createFieldworkScroll } from './fieldwork-scroll'
import { createMapHandoff } from './map-handoff'
import { createMeetingBackdrop } from './meeting-camera'

export type DemoView = { chapter: DemoChapter; step: number; option: number; ready: boolean; manual: boolean }
export type StoryView = {
  chapter: number; heroAwake?: boolean; demo: DemoView | null
  cycle: { visited:number; closed:boolean }
}
type ManualChoice = { chapter: DemoChapter; step: number; option: number; previous: number; startedAt: number; scrollY:number }
type ConnectedOrbFrame = { cover: number; progress: number; linkEnds: readonly number[] }
type View = {
  width:number; height:number; cx:number; cy:number; scale:number; yaw:number; pitch:number; dpr:number; compact:boolean
  shellProgress:number
  graphWeight:number; graphProgress:number; productPlot?:ScreenBox
  heroLights:Float32Array
  orb?:ConnectedOrbFrame
}
type ScreenBox = { x:number; y:number; width:number; height:number }
type HeroLayout = { opening:ScreenBox; centered:ScreenBox }
type Cloud = ReturnType<typeof makeCloud>
const poseWeight = (f:Frame,chapter:number) => f.chapter===chapter ? 1-f.mix : f.next===chapter ? f.mix : 0
const knowledgeWeight = (f:Frame) => poseWeight(f,SCENE.anatomy)+poseWeight(f,SCENE.connected)
const anchorEmphasis = (f:Frame) => {
  const sources=1-poseWeight(f,SCENE.living)
  // The unlabelled core stays in scale with the particles around it.
  return [sources,sources*(1-.74*knowledgeWeight(f))] as const
}
const palette = SOURCES.flatMap(({color})=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255))
// The loose ridges have warm coral shadows and cooler lilac and turquoise highlights.
const ridgeColors = [[243,151,74],[106,204,214],[220,88,124],[181,126,213]]
const choiceDuration=780
// The browser rounds native fragment destinations to device pixels.
const fragmentScrollAllowance=1.5
const particleBudgets=[COUNT,38000,27000,18000,12000]
const qualitySampleFrames=45
const fieldworkCameraById: Record<string, {chapter:number;edge:number;yaw:number}> = {
  brainoid: {chapter:SCENE.library,edge:-.48,yaw:.16},
  memory: {chapter:SCENE.memory,edge:.48,yaw:.38},
  practice: {chapter:SCENE.practice,edge:.48,yaw:.82},
  ownership: {chapter:SCENE.ownership,edge:-.48,yaw:.60},
  closing: {chapter:SCENE.closing,edge:0,yaw:1.04},
}
// Stagger the five original cloud anchors from the warm edge across to the cyan shoulder.
const heroIgnitions=[.04,.36,.20,.12,.28]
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

function orbRadius(v: View) { return v.scale * .59 }

function connectedOrbFrame(v: View, progress: number, cover: number): ConnectedOrbFrame {
  const [centerX, centerY] = project(CONNECTED_ORB_CENTER, v)
  const radius = orbRadius(v)
  const linkEnds = KNOWLEDGE_LINKS.map(route => {
    let outside = 0, inside = 1
    // Stop this existing projected curve where it first enters the sphere.
    for (let iteration = 0; iteration < 11; iteration++) {
      const middle = (outside + inside) / 2
      const [x, y] = project(route.at(middle), v)
      if ((x - centerX) ** 2 + (y - centerY) ** 2 > radius ** 2) outside = middle
      else inside = middle
    }
    return (outside + inside) / 2
  })
  return { cover, progress, linkEnds }
}

function particlePoses({chapter,next,mix}:Frame,shellProgress:number){
  const building=chapter===SCENE.connected&&mix===0
  if(chapter===SCENE.anatomy||building){
    // The four surfaces fold on scroll. The grains destined for the orb stay
    // with their source until their individual connection flights begin.
    return {from:SCENE.anatomy,to:SCENE.connected,sourceBlend:shellProgress,sharedBlend:0,building}
  }
  return {from:chapter,to:next,sourceBlend:mix,sharedBlend:mix,building}
}

function sampleKnowledgeBeads(samples:Float32Array,clock:number,t:number,orb?:ConnectedOrbFrame){
  KNOWLEDGE_LINKS.forEach((route,index)=>{
    const end=orb?.linkEnds[index]??1
    const reveal=connectionReveal(orb?.progress??t,index)*end
    route.beadIds.forEach((_,i)=>{
      const phase=((clock+index*.31)*.49+i/route.beadIds.length)%1
      const slot=(index*route.beadIds.length+i)*4
      const position=phase*end
      samples.set(route.at(Math.min(position,reveal)),slot)
      samples[slot+3]=ease(phase/.13)*ease((1-phase)/.13)*ease((reveal-position)/.06)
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
  const buffers=[...cloud.poses,cloud.traits,cloud.graph,cloud.librarySources,cloud.knowledgeBeads,cloud.shellFinish,cloud.anatomyFinish].map(array=>{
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
  attr('aShellFinish',cloud.poses.length+4,1)
  attr('aRidgeFinish',cloud.poses.length+5,1)
  const uniform=(name:string)=>gl.getUniformLocation(program,'u'+name)
  const size=uniform('Size'),center=uniform('Center'),rotation=uniform('Rotation'),scale=uniform('Scale'),dpr=uniform('Dpr'),category=uniform('Category')
  const blend=uniform('Blend'),time=uniform('Time')
  const ridgeDiameter=uniform('RidgeDiameter')
  const flowTargets=uniform('Streams[0]'),flowSources=uniform('Origins[0]'),flowLines=uniform('Lines[0]')
  const targets=new Float32Array(20),sources=new Float32Array(20),formats=new Float32Array(5)
  const graph=uniform('Graph')
  const library=uniform('LibraryWeight')
  const heroLights=uniform('HeroLights[0]'),intake=uniform('HeroIntake')
  const connection=uniform('Connection')
  const orbCover=uniform('OrbCover')
  const knowledgeBeads=uniform('KnowledgeBeads[0]')
  const anchors=uniform('AnchorEmphasis')
  const knowledgeSamples=new Float32Array(KNOWLEDGE_BEAD_COUNT*4)
  gl.uniform3fv(uniform('Colors[0]'),palette)
  gl.uniform3fv(uniform('RidgeColors[0]'),ridgeColors.flat().map(channel=>channel/255))
  gl.uniform3fv(uniform('ClusterCenters[0]'),CLUSTER_CENTERS.flat())
  gl.uniform3fv(uniform('KnowledgeCurves[0]'),KNOWLEDGE_LINKS.flatMap(route=>route.controls.flat()))
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  let previousFrom=-1,previousTo=-1
  return {
    draw(f:Frame,v:View,flows:Stream[],n:number,clock:number,selectedCategory:number,heroIntake:number){
      const px=Math.round(v.width*v.dpr),py=Math.round(v.height*v.dpr)
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;gl.viewport(0,0,px,py)}
      const {from,to,sourceBlend,sharedBlend,building}=particlePoses(f,v.shellProgress)
      if(previousFrom!==from){attr('aFrom',from,3);previousFrom=from}
      if(previousTo!==to){attr('aTo',to,3);previousTo=to}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size,v.width,v.height);gl.uniform2f(center,v.cx-v.width/2,v.height/2-v.cy)
      gl.uniform4f(rotation,Math.cos(v.yaw),Math.sin(v.yaw),Math.cos(v.pitch),Math.sin(v.pitch))
      gl.uniform1f(scale,v.scale);gl.uniform1f(dpr,v.dpr)
      gl.uniform2f(graph,v.graphWeight,v.graphProgress)
      gl.uniform1f(library,poseWeight(f,SCENE.library))
      gl.uniform1fv(heroLights,v.heroLights)
      gl.uniform1f(intake,heroIntake)
      const clusterWeight=knowledgeWeight(f)
      const connected=f.chapter===SCENE.connected
      gl.uniform3f(connection,connected?f.t:0,connected?1-f.mix:0,Number(building))
      gl.uniform1f(orbCover,v.orb?.cover??0)
      if(connected){
        sampleKnowledgeBeads(knowledgeSamples,clock,f.t,v.orb)
        gl.uniform4fv(knowledgeBeads,knowledgeSamples)
      }
      gl.uniform2f(anchors,...anchorEmphasis(f))
      gl.uniform3f(category,clusterWeight,selectedCategory,clusterWeight*(1-v.shellProgress))
      // Keep the ridges legible when the adaptive budget draws fewer grains.
      gl.uniform1f(ridgeDiameter,1.30*Math.min(1.55,Math.sqrt(COUNT/n)))
      gl.uniform2f(blend,sourceBlend,sharedBlend);gl.uniform1f(time,clock)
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
  const rimColors=SOURCES.map(({color})=>`color-mix(in srgb,${color},white 11%)`)
  const ridgeTones=ridgeColors.map(rgb=>Array.from({length:32},(_,i)=>{
    const tone=.30+.99*i/31
    return `rgb(${rgb.map(component=>Math.round(component*tone)).join(' ')})`
  }))
  return (f:Frame,v:View,flows:Stream[])=>{
    if(!ctx)return
    const px=Math.round(v.width*v.dpr),py=Math.round(v.height*v.dpr)
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
    ctx.setTransform(px/v.width,0,0,py/v.height,0,0)
    ctx.clearRect(0,0,v.width,v.height)
    const {from,to,sourceBlend,sharedBlend,building}=particlePoses(f,v.shellProgress)
    const a=cloud.poses[from],b=cloud.poses[to]
    const byColor = new Map(flows.map(flow=>[flow.category,flow]))
    const tileWeight=poseWeight(f,SCENE.library)
    const clusterWeight=knowledgeWeight(f)
    const looseFinish=clusterWeight*(1-v.shellProgress)
    const tones=looseFinish>0 && looseFinish<1 ? ridgeTones.map((row,source)=>row.map((color,index)=>
      `color-mix(in srgb,${index/31*clusterWeight>.72?rimColors[source]:SOURCES[source].color},${color} ${Math.round(looseFinish*100)}%)`
    )) : ridgeTones
    const [sourceMarker,coreMarker]=anchorEmphasis(f)
    const beadWeight=f.chapter===SCENE.connected?ramp(v.orb?.progress??f.t,.015,.14)*(1-f.mix):0
    if(beadWeight>0)sampleKnowledgeBeads(knowledgeSamples,.6,f.t,v.orb)
    const drawParticle=(i:number,coverage=1)=>{
      const k=i*3,j=i*4,c=cloud.traits[j],mark=cloud.traits[j+1],seed=cloud.traits[j+2]
      const coreOpacity=c===2?1-(v.orb?.cover??0):1
      if(coreOpacity===0)return
      const mix=c===2?sharedBlend:sourceBlend
      const shell=c===2?looseFinish:clusterWeight
      const ridgeFinish=cloud.anatomyFinish[i]
      const finish=lerp(cloud.shellFinish[i],ridgeFinish,looseFinish)
      let p:Point=[lerp(a[k],b[k],mix),lerp(a[k+1],b[k+1],mix),lerp(a[k+2],b[k+2],mix)]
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
      ctx.fillStyle=onEdge?(visitedEdge?SOURCES[0].color:'#265a60'):shell*finish>.72?rimColors[source]:color
      if(looseFinish>0)ctx.fillStyle=tones[source][Math.round(clamp(ridgeFinish)*31)]
      const opacity=(.39+.40*clamp(.5+p[2]*.33))*(1-(flow?.fade??0))*flightOpacity*coreOpacity*lerp(1,.40+.60*finish,shell)
      ctx.globalAlpha=bead>0?lerp(opacity,knowledgeSamples[beadSlot+3],bead):opacity
      const beadEmphasis=mark===1?(c===2?coreMarker:sourceMarker):1
      const beadSize=2.9*mark**34*clamp(v.scale/135)*(1-.52*looseFinish)
      const grain=(.52+beadEmphasis*(.61*mark**3+beadSize))*lerp(1,.48+.44*finish,shell)
      const light=mark===1?v.heroLights[c]:0
      if(light>0){
        ctx.fillStyle=`color-mix(in srgb,${color},#fff6dc ${Math.round(light*83)}%)`
        ctx.globalAlpha=lerp(ctx.globalAlpha,1,light)
      }
      const beadRadius=(2.3+1.2*clamp(v.scale/135))*(v.orb?.cover ? .52 : 1)
      const radius=(onEdge?(visitedEdge?.72:.53):lerp(grain,beadRadius,bead))+light*3.6
      ctx.globalAlpha=Math.min(1,ctx.globalAlpha*(1+.22*looseFinish))*coverage
      ctx.beginPath()
      ctx.arc(x,y,radius*(1+.33*looseFinish),0,Math.PI*2)
      ctx.fill()
    }
    for(let i=0;i<a.length/3;i+=6){
      if(cloud.traits[i*4+1]!==1 && !(beadWeight>0 && cloud.knowledgeBeads[i]>0))drawParticle(i)
      const extra=i+3
      if(looseFinish>0 && extra<a.length/3 && cloud.traits[extra*4+1]!==1 && !(beadWeight>0 && cloud.knowledgeBeads[extra]>0))drawParticle(extra,looseFinish)
    }
    if(beadWeight>0)KNOWLEDGE_LINKS.forEach(route=>route.beadIds.forEach(i=>drawParticle(i)))
    cloud.anchorIds.forEach(i=>drawParticle(i))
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
    const sourceColor=groupColor(route.source)
    group.classList.add('cluster-link')
    gradient.id=`cluster-link-color-${i}`
    gradient.setAttribute('gradientUnits','userSpaceOnUse')
    halo.classList.add('cluster-link-halo')
    line.classList.add('cluster-link-line')
    for(const path of [halo,line])path.style.stroke=`url(#${gradient.id})`
    for(const [offset,color,opacity] of [[0,sourceColor,.14],[.19,sourceColor,1],[1,'#ded8cd',1]] as const){
      const stop=create('stop')
      stop.setAttribute('offset',String(offset))
      stop.setAttribute('stop-color',color)
      stop.setAttribute('stop-opacity',String(opacity))
      gradient.append(stop)
    }
    defs.append(gradient)
    group.append(halo,line)
    return {route,group,gradient,line,halo,sourceColor,endStop:gradient.lastElementChild!}
  })
  links.replaceChildren(defs,...elements.map(e=>e.group))
  return (f:Frame,v:View,selectedCategory:number)=>{
    const visible=f.chapter===SCENE.connected
    links.style.display=visible?'':'none'
    if(!visible)return
    elements.forEach(({route,group,gradient,line,halo,sourceColor,endStop},index)=>{
      const end=v.orb?.linkEnds[index]??1
      const progress=connectionReveal(v.orb?.progress??f.t,index)*end
      group.style.display=progress>0?'':'none'
      if(progress<=0)return
      const visiblePoints=route.points.slice(0,Math.ceil(progress*(route.points.length-1)))
      visiblePoints.push(route.at(progress))
      const points=visiblePoints.map(p=>project(p,v))
      const d='M'+points.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join('L')
      group.classList.toggle('is-active',route.source===selectedCategory)
      line.setAttribute('d',d)
      halo.setAttribute('d',d)
      line.style.strokeWidth=v.orb?'1.12':''
      line.style.strokeOpacity=v.orb?'.82':''
      halo.style.display=v.orb?'none':''
      endStop.setAttribute('stop-color',v.orb?sourceColor:'#ded8cd')
      for(const [j,[x,y]] of [points[0],project(route.at(end),v)].entries()){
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
  const contactLayer=document.createElementNS('http://www.w3.org/2000/svg','g')
  contactLayer.classList.add('source-contacts')
  contactLayer.style.display='none'
  const contacts=SOURCES.map(({color})=>{
    const pin=document.createElementNS('http://www.w3.org/2000/svg','circle')
    pin.style.fill=color
    contactLayer.append(pin)
    return pin
  })
  svg.append(contactLayer)
  const drawClusterLinks=clusterConnections(svg)
  const noteKey=Array(labels.length).fill('')
  return (f:Frame,v:View,demo:DemoView|null,cloud:Cloud,modelBlend:Float32Array,flows:Stream[],selectedCategory:number)=>{
    const notes:Note[]=[],traces:Trace[]=[]
    const anchored=(c:number)=>blendPoint(cloud.anchors[f.chapter][c],cloud.anchors[f.next][c],f.mix)
    const mobile=v.compact
    const anatomy=f.chapter===SCENE.anatomy
    const connecting=f.chapter===SCENE.connected
    const shellWeight=v.shellProgress*(connecting?1-f.mix:1)
    const compactLeaderWeight=anatomy?1:connecting?1-f.mix:0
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
    if(anatomy||connecting){
      const selected=demo?.chapter===SCENE.connected?demo.option:-1
      const sourceAnchors=SOURCES.map(({group})=>connecting&&f.mix>0?anchored(group)
        :blendPoint(cloud.anchors[SCENE.anatomy][group],cloud.anchors[SCENE.connected][group],v.shellProgress))
      const lowerPins=sourceAnchors.slice(2).map(anchor=>project(anchor,v)[1])
      const lowerBaseline=Math.max(...lowerPins)
      SOURCES.forEach(({name,color},i)=>{
        const side=i%2===0?-1:1
        const row=i<2?-1:1
        const halfLabel=labelHalfWidth(name,mobile)
        const anatomyClearance=mobile?(row<0?.60:.66):.46
        const connectedClearance=mobile?(row<0?.54:.76):.49
        const clearance=lerp(anatomyClearance,connectedClearance,shellWeight)
        const lowerAlignment=row>0?(lowerBaseline-lowerPins[i-2])*(1-v.shellProgress):0
        note(name,sourceAnchors[i],side*(halfLabel+v.scale*.32),row*v.scale*clearance+lowerAlignment,i===selected?color:undefined,color)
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
    const contactDisplay=anatomy?'':'none'
    if(contactLayer.style.display!==contactDisplay)contactLayer.style.display=contactDisplay
    if(anatomy)contactLayer.style.opacity=String(1-f.mix)
    labels.forEach((label,i)=>{
      const n=notes[i];label.hidden=!n
      const line=leaders[i],pin=pins[i]
      if(!n){line.style.display='none';pin.style.display='none';return}
      const [x,y]=project(n.at,v)
      const halfLabel=labelHalfWidth(n.text,mobile)
      const callout=!!n.swatch
      if(anatomy&&callout){
        const contact=contacts[i]
        contact.setAttribute('cx',x.toFixed(1))
        contact.setAttribute('cy',y.toFixed(1))
        contact.setAttribute('r',mobile?'2.3':'3.7')
      }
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
      const inside=tx-side*(halfLabel+4),outside=tx+side*(halfLabel+2)
      // A compact label can span its own shell. Drop the leg near the pin without crossing the shell to reach the underline.
      const knee=mobile&&callout&&compactLeaderWeight>0
        ?lerp(inside,Math.max(Math.min(inside,outside),Math.min(Math.max(inside,outside),x+side*6)),compactLeaderWeight):inside
      const underline=knee===inside?`${outside},${baseline}`:`${outside},${baseline} ${inside},${baseline}`
      line.setAttribute('points',callout?`${x},${y} ${knee},${baseline} ${underline}`:`${x},${y} ${tx},${ty}`)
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

export function mountScene(canvas:HTMLCanvasElement,stillCanvas:HTMLCanvasElement,track:HTMLElement,onView:(v:StoryView)=>void){
  const cloud=makeCloud(),world=canvas.parentElement!
  const drawStill=fallback(stillCanvas,cloud),drawOverlay=overlay(world)
  const mapHandoff=createMapHandoff(track)
  const mapSection=track.querySelector<HTMLElement>('#how-it-works')
  const sections=[...track.querySelectorAll<HTMLElement>('[data-chapter]')]
  const fieldSections=[...track.querySelectorAll<HTMLElement>('.fieldwork-section')].filter(section=>Object.hasOwn(fieldworkCameraById,section.id))
  const fieldworkShots=fieldSections.map(section=>fieldworkCameraById[section.id])
  const fieldPanels=fieldSections.map(section=>section.querySelector<HTMLElement>('.chapter-panel'))
  const fieldVisuals=fieldSections.map(section=>section.querySelector<HTMLElement>('.fieldwork-figure, .fieldwork-cloud-window'))
  const fieldScroll=createFieldworkScroll(fieldSections)
  const layerSequence=track.querySelector<HTMLElement>('[data-layer-sequence]')
  const meetingBackdrop=layerSequence && createMeetingBackdrop(layerSequence)
  const plotLabels=world.querySelector<HTMLElement>('.plot-overlay')!
  const panels=sections.map(section=>section.querySelector<HTMLElement>('.chapter-panel')!)
  const knowledgeWindows=panels.map(panel=>panel.querySelector<HTMLElement>('.knowledge-plot-window'))
  const productWindows=panels.map(panel=>panel.querySelector<HTMLElement>('.product-plot-window'))
  const workspaceButtons=[...track.querySelectorAll<HTMLButtonElement>('.workspace-sources button')]
  const heroCloudSpace=track.querySelector<HTMLElement>('.hero-cloud-space')
  const heroCenterSpace=track.querySelector<HTMLElement>('.hero-center-space')
  const evidenceSpace=track.querySelector<HTMLElement>('.evidence-plot-window')
  const prefers=matchMedia('(prefers-reduced-motion: reduce)')
  const phoneLayout=matchMedia('(max-width:759px)')
  const modelBlend=new Float32Array(4)
  const heroPanel=panels[SCENE.living]
  const heroLights=new Float32Array(heroIgnitions.length)
  let heroIntake=0
  let engine:ReturnType<typeof webgl>=null
  let width=1,height=1,raf=0,last=0,born=0,active=true,lost=false
  let tier=0,frames=0,frameTime=0,fastFrames=0,healthySamples=0,fastCadence=false
  let ranges:{start:number;hold:number;end:number}[]=[]
  let shellStart=0,shellEnd=1
  let headerHeight=0
  let mapStart=0,drawnScrollY=scrollY,drawnHash=location.hash
  let fieldLayouts:(ScreenBox|null)[]=[]
  let heroLayout:HeroLayout|null=null
  let handoffView:View|null=null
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
    const widthChange=Math.abs(nextWidth-width)
    const rotated=widthChange>=24&&(width>height)!==(nextWidth>nextHeight)
    const inset=document.querySelector('header')?.getBoundingClientRect().height??0
    if(mapSection){
      const nextStart=mapSection.getBoundingClientRect().top+scrollY-inset
      if((rotated||widthChange>=80)&&!prefers.matches&&mapSection.hasAttribute('data-handoff')&&
        Math.abs(scrollY-drawnScrollY)<=1&&location.hash===drawnHash){
        // The flight interval scales with the viewport under the header.
        const remaining=mapStart-scrollY-fragmentScrollAllowance
        if(remaining>0){
          const nextRemaining=remaining*Math.max(1,nextHeight-inset)/Math.max(1,height-headerHeight)
          restoreScrollAfterLayout(mapSection,Math.floor(nextStart-nextRemaining-fragmentScrollAllowance))
          drawnScrollY=scrollY
        }
      }
      mapStart=nextStart
    }
    if(width!==nextWidth||height!==nextHeight)resetFrameSample()
    width=nextWidth;height=nextHeight
    const boxOf=(node:HTMLElement,panel:HTMLElement):ScreenBox=>{
      const {left,top,width,height}=node.getBoundingClientRect()
      return {x:left+width/2,y:inset+top-panel.getBoundingClientRect().top+height/2,width,height}
    }
    headerHeight=inset
    mapHandoff?.measure(inset)
    meetingBackdrop?.measure(inset)
    fieldScroll.measure(inset)
    fieldLayouts=fieldVisuals.map((node,i)=>{
      const panel=fieldPanels[i]
      return node && panel ? boxOf(node,panel) : null
    })
    const evidencePanel=evidenceSpace?.closest<HTMLElement>('.chapter-panel')
    if(evidencePanel&&evidenceSpace)evidenceLayout=boxOf(evidenceSpace,evidencePanel)
    if(heroCloudSpace&&heroCenterSpace){
      heroLayout={opening:boxOf(heroCloudSpace,heroPanel),centered:boxOf(heroCenterSpace,heroPanel)}
    }
    knowledgeLayouts=knowledgeWindows.map((plot,i)=>plot?boxOf(plot,panels[i]):null)
    productLayouts=productWindows.map((plot,i)=>plot?boxOf(plot,panels[i]):null)
    ranges=sections.map((section,i)=>{
      const r=section.getBoundingClientRect(),start=r.top+scrollY-inset
      const panel=panels[i].offsetHeight
      return {start,hold:start+Math.max(150,r.height-panel),end:start+r.height}
    })
    const anatomy=ranges[SCENE.anatomy],connected=ranges[SCENE.connected]
    shellStart=lerp(anatomy.hold,anatomy.end,.36)
    shellEnd=lerp(connected.start,connected.hold,CONNECTED_SHELL_BUILD)
    schedule()
  }
  function tick(now:number){
    raf=0
    if(!active||document.hidden||!ranges.length)return
    if(!born)born=now
    drawnScrollY=scrollY;drawnHash=location.hash
    const scrollPosition=drawnScrollY+fragmentScrollAllowance
    const field=fieldScroll.sample(scrollPosition,height)
    const found=ranges.findIndex(r=>scrollPosition<r.end)
    if(found<0&&!field){
      world.classList.add('outside')
      const view=handoffView
      // The foreground split can settle on the map's first stop after the
      // background world has finished its Connected chapter.
      if(view && mapHandoff?.draw(now,scrollPosition,width,height,headerHeight,true,p=>project(p,view),
        prefers.matches,orbRadius(view)).settling)schedule()
      return
    }
    world.classList.remove('outside')
    // Keep the last connected pose as the physical starting point for Fieldwork.
    const chapter=found<0?SCENE.connected:found, range=ranges[chapter]
    const leaving=chapter===SCENE.connected
    const connected=found===SCENE.connected&&!field
    const compact=phoneLayout.matches
    const f=sceneFrame(chapter,clamp((scrollPosition-range.start)/(range.hold-range.start)),leaving?0:clamp((scrollPosition-range.hold)/(range.end-range.hold)),compact)
    const staticMode=prefers.matches||!engine||lost
    const mode=staticMode?'static':'webgl'
    if(mode!==renderMode){
      world.dataset.render=mode;canvas.hidden=staticMode;stillCanvas.hidden=!staticMode;renderMode=mode
      resetFrameSample()
    }
    const scroll=field&&field.entry>=1?null:scrollDemo(f)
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
    const hero=poseWeight(f,SCENE.living)
    const heroAwake=chapter!==SCENE.living||f.t>=.48
    const question=staticMode?Number(!heroAwake):1-ramp(f.t,.30,.48)
    const alive=staticMode?Number(heroAwake):ramp(f.t,.46,.64)
    if(chapter===SCENE.living){
      heroPanel.style.setProperty('--question-opacity',String(question))
      heroPanel.style.setProperty('--alive-opacity',String(alive*f.alpha))
    }
    for(let i=0;i<heroLights.length;i++){
      const t=f.t-heroIgnitions[i]
      heroLights[i]=hero*(prefers.matches?Number(heroAwake)*.65:ramp(t,0,.095)*(1-.48*ramp(t,.11,.27)))
    }
    const dt=last?Math.min(now-last,90):16.7
    if(chapter===SCENE.living){
      if(!heroAwake)heroIntake=0
      else if(f.t>=.55&&!staticMode)heroIntake=clamp(heroIntake+dt/heroIntakeDuration)
    }
    // Native scrolling drives Fieldwork frames; idle time is not a slow GPU frame.
    if(!staticMode&&last&&(!field||field.entry<1))adjustParticleBudget(dt)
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
    const clock=(now-born)/1000
    const drift=lerp(Math.sin(clock*.22)*.046,Math.sin(clock*.66)*.085,hero)
    // A small orbit reads on a touch screen as well as under a mouse.
    const heroOrbit=hero*lerp(-.10,.16,ramp(f.t,.035,.73))
    const shortAction=compact&&height<=730?lerp(Number(chapter>SCENE.library&&chapter<=SCENE.ownership),Number(f.next>SCENE.library&&f.next<=SCENE.ownership),f.mix):0
    const heightLimit=compact?.102:.181
    const scale=Math.min(width*f.lens,height*heightLimit)*(1-.08*shortAction)
    const graphWeight=chapter===SCENE.evidence ? 1-f.mix : f.next===SCENE.evidence ? f.mix : 0
    const graphProgress=cycleProgress(chapter===SCENE.evidence ? f.t : Number(chapter>SCENE.evidence))
    const v:View={
      shellProgress:prefers.matches?Number(chapter>=SCENE.connected):ramp(scrollPosition,shellStart,shellEnd),
      width,height,compact,cx:f.x*width,cy:(f.y-.043*shortAction)*height,
      scale,
      yaw:staticMode?0:yaw+drift+heroOrbit,pitch:f.pitch+(staticMode?0:pitch),
      dpr:Math.min(devicePixelRatio||1,compact?1.5:2,Math.max(1,Math.sqrt(4_000_000/(width*height)))),
      graphWeight,graphProgress,heroLights,
    }
    if(heroLayout&&hero>0){
      const {opening,centered}=heroLayout
      const travel=staticMode?Number(heroAwake):ramp(f.t,.16,.71)
      const openingScale=Math.min(opening.width*.18,opening.height*.32,172)
      const centeredScale=Math.min(centered.width*.18,centered.height*.33,182)
      v.cx=lerp(v.cx,lerp(opening.x,centered.x,travel),hero)
      v.cy=lerp(v.cy,lerp(opening.y,centered.y,travel),hero)
      v.scale=lerp(v.scale,lerp(openingScale,centeredScale,travel),hero)
    }
    const knowledgeFrom=knowledgeLayouts[chapter],knowledgeTo=knowledgeLayouts[f.next]
    const knowledgePlot=knowledgeFrom??knowledgeTo
    if(knowledgePlot){
      const to=knowledgeTo??knowledgePlot
      const weight=lerp(Number(Boolean(knowledgeFrom)),Number(Boolean(knowledgeTo)),f.mix)
      const x=lerp(knowledgePlot.x,to.x,f.mix),y=lerp(knowledgePlot.y,to.y,f.mix)
      const width=lerp(knowledgePlot.width,to.width,f.mix),height=lerp(knowledgePlot.height,to.height,f.mix)
      const zoom=chapter===SCENE.connected?1+.052*ease(f.t)*(1-f.mix):1
      // The separated sources need room for leaders outside their wide profiles.
      const separated=chapter===SCENE.anatomy||chapter===SCENE.connected?1-v.shellProgress:poseWeight(f,SCENE.anatomy)
      const inset=compact?0:separated
      v.cx=lerp(v.cx,x-(compact?0:width*(.018+.021*inset)),weight)
      v.cy=lerp(v.cy,y,weight)
      const lens=Math.min(width*(compact?.18:.192),height*lerp(.30,.275,poseWeight(f,SCENE.library)),175)
      v.scale=lerp(v.scale,lens*zoom*(1-.075*inset),weight)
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
    const visibleChapter=field && field.entry>=.5 ? fieldworkShots[field.index].chapter : chapter
    const view:StoryView={chapter:visibleChapter,heroAwake,cycle,demo}
    const key=`${visibleChapter}:${heroAwake}:${demo?.step}:${demo?.option}:${demo?.ready}:${demo?.manual}:${cycle.visited}:${cycle.closed}`
    if(key!==state){onView(view);state=key}
    const selectedCategory=demo?.chapter===SCENE.connected?SOURCE_IDS[demo.option]:-1
    const orbProgress=prefers.matches?1:f.t
    if(connected)handoffView=v
    const handoff=mapHandoff?.draw(now,scrollPosition,width,height,headerHeight,connected,p=>project(p,v),
      prefers.matches,orbRadius(v),orbProgress)
    if(connected&&handoff?.replacesCore){
      v.orb=connectedOrbFrame(v,orbProgress,prefers.matches?1:ramp(orbProgress,.04,.30))
    }
    let material=f, opacity=1
    const entry=field ? ease(field.entry) : 0
    if(field){
      const next=Math.min(field.index+1,fieldSections.length-1)
      const currentCamera=fieldworkCamera(field.index,field.progress)
      const nextCamera=fieldworkCamera(next,0)
      const blend=next===field.index?0:ease(field.exit)
      const destination=(key:keyof typeof currentCamera)=>lerp(currentCamera[key],nextCamera[key],blend)
      world.style.setProperty('--fieldwork-mask-edge',destination('textEdge').toFixed(1)+'px')
      world.style.setProperty('--fieldwork-mask-ink',String(1-.96*entry))
      v.cx=lerp(v.cx,destination('x'),entry)
      v.cy=lerp(v.cy,destination('y'),entry)
      v.scale=lerp(v.scale,destination('scale'),entry)
      v.yaw=lerp(v.yaw,destination('yaw')+(staticMode?0:yaw),entry)
      v.pitch=lerp(v.pitch,destination('pitch')+(staticMode?0:pitch),entry)
      opacity=lerp(1,destination('opacity'),entry)*(next===field.index?1-ease(field.exit):1)
      // Reassemble the same particles into the original cloud as the product comes into view.
      material={...f,next:SCENE.living,mix:entry,alpha:1-ramp(entry,0,.65)}
      opacity*=meetingBackdrop?.visibility(scrollY,height) ?? 1
    }
    opacity*=handoff?.opacity ?? 1
    if(handoff?.settling)schedule()
    world.classList.toggle('fieldwork-camera',entry>0)
    const alpha=opacity.toFixed(3)
    if(world.style.opacity!==alpha)world.style.opacity=alpha
    plotLabels.hidden=entry>=.65
    if(opacity===0)return
    if(!plotLabels.hidden)drawOverlay(material,v,demo,cloud,modelBlend,moving,selectedCategory)
    const flows=entry>=1?[]:moving
    if(staticMode){drawStill(material,v,flows);return}
    const budget=Math.max(tier,compact?1:0,entry>=1?2:0)
    engine!.draw(material,v,flows,particleBudgets[budget],clock,selectedCategory,lerp(1,heroIntake,hero))
    // The product views respond to native scroll and pointer movement, then rest for reading.
    if(entry<1||Math.abs(yaw-targetX*.13)+Math.abs(pitch-targetY*.09)>.0006)schedule()
  }
  function fieldworkCamera(index:number,progress:number){
    const compact=phoneLayout.matches, usable=height-headerHeight
    const shot=fieldworkShots[index]
    const openCloud=shot.chapter===SCENE.closing
    const box=fieldLayouts[index] ?? {x:width*(compact?.5:.75),y:headerHeight+usable*.55,width:width*.48,height:usable*.58}
    const t=ease(progress)
    // Screens keep their own pixels; the cloud is visible just beyond their upper or lower edge.
    const vertical=shot.edge
    const outerEdge=openCloud ? 0 : box.width*(shot.chapter===SCENE.ownership ? .38 : .20)
    const x=box.x+outerEdge+(t-.5)*box.width*(compact ? .025 : .06)
    const y=box.y+vertical*box.height+(t-.5)*Math.min(20,usable*.028)
    const scale=openCloud
      ? Math.min(box.width*.19,box.height*.31,172)
      : Math.min(box.width*.24,usable*(compact ? .12 : .16),150)
    const opacity=openCloud ? .88 : (compact ? .38 : .46)
    const textEdge=compact?box.y-box.height/2:box.x-box.width/2
    return {x,y,textEdge,scale:scale*(1+.045*t),yaw:shot.yaw+t*.12,pitch:.13-vertical*.13,opacity}
  }
  function onPointer(event:PointerEvent){
    if(event.pointerType!=='mouse'||prefers.matches)return
    targetX=event.clientX/width*2-1;targetY=1-event.clientY/height*2
    schedule()
  }
  function onVisibilityChange(){resetFrameSample();schedule()}
  const observer=new IntersectionObserver(([e])=>{
    active=e.isIntersecting
    if(active)onVisibilityChange()
    else {world.classList.add('outside');mapHandoff?.reset()}
  })
  const size=new ResizeObserver(measure)
  function loss(e:Event){e.preventDefault();lost=true;schedule()}
  function restore(){lost=false;start();schedule()}
  observer.observe(track);size.observe(track)
  for(const panel of [...panels,...fieldPanels])if(panel)size.observe(panel)
  for(const node of fieldVisuals)if(node)size.observe(node)
  if(layerSequence)size.observe(layerSequence)
  for(const plot of knowledgeWindows)if(plot)size.observe(plot)
  for(const plot of productWindows)if(plot)size.observe(plot)
  if(heroCloudSpace)size.observe(heroCloudSpace)
  if(heroCenterSpace)size.observe(heroCenterSpace)
  if(evidenceSpace)size.observe(evidenceSpace)
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',measure);addEventListener('pointermove',onPointer,{passive:true})
  prefers.addEventListener('change',schedule);document.addEventListener('visibilitychange',onVisibilityChange)
  canvas.addEventListener('webglcontextlost',loss);canvas.addEventListener('webglcontextrestored',restore)
  start();measure()
  void mapHandoff?.ready.then(schedule,()=>{})
  return { choose(chapter:DemoChapter,option:number){
    const step=demo?.chapter===chapter?demo.step:0
    const previous=demo?.chapter===chapter?demo.option:0
    if(chapter===SCENE.models&&previous===option)return
    manual={chapter,step,option,previous,startedAt:performance.now(),scrollY}
    schedule()
  }, dispose(){
    active=false
    cancelAnimationFrame(raf);engine?.dispose();observer.disconnect();size.disconnect()
    mapHandoff?.dispose()
    removeEventListener('scroll',schedule);removeEventListener('resize',measure);removeEventListener('pointermove',onPointer)
    prefers.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',onVisibilityChange)
    canvas.removeEventListener('webglcontextlost',loss);canvas.removeEventListener('webglcontextrestored',restore)
  }}
}

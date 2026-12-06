import { SCENE } from '../content'
import { SOURCES, SOURCE_IDS, groupColor, TOOLS } from '../knowledge'
import { restoreScrollAfterLayout } from '../scrollSteps'
import { clamp, connectionReveal, ease, lerp, openingSpherePitch, ramp, sceneFrame, scrollDemo, type DemoChapter, type Frame } from './choreography'
import {
  ANSWER_SLOT, CHAT, CLUSTER_CENTERS, CONNECTED_ORB_CENTER, COUNT, CURATED, DEVICE_MODEL, EMPLOYEE,
  KNOWLEDGE_LINKS, MEMORY_ITEM, MODELS, SOURCE_STACK,
  WORKFLOW, WORKSPACE_LINKS, libraryTilePoint, makeCloud, type Point,
} from './formations'
import { fragmentShader, vertexShader } from './shaders'
import { cycleProgress, cycleVertices } from './research-graph'
import { streams, type Stream } from './staging'
import { createFieldworkScroll } from './fieldwork-scroll'
import { createMapHandoff } from './map-handoff'
import { createGrainConnections } from './grain-connections'
import { createMeetingBackdrop } from './meeting-camera'
import { peelPosition, separationPhases } from './separation'
import { particlePointer, repelOffset } from './pointer-field'
import { warpParticlePixels } from './warp-particles'
import { MEMORY_ORB_RADIUS, OPENING_SPHERE_RADIUS } from './memory-grains'

export type DemoView = { chapter: DemoChapter; step: number; option: number; ready: boolean; manual: boolean }
export type StoryView = {
  chapter: number; heroAwake?: boolean; demo: DemoView | null
  cycle: { visited:number; closed:boolean }
}
type ManualChoice = { chapter: DemoChapter; step: number; option: number; previous: number; startedAt: number; scrollY:number }
type ConnectedOrbFrame = { progress: number; linkEnds: readonly number[] }
type View = {
  width:number; height:number; cx:number; cy:number; scale:number; yaw:number; pitch:number; dpr:number; compact:boolean
  graphWeight:number; graphProgress:number; productPlot?:ScreenBox
  heroLights:Float32Array; openingWeight:number; fieldSphere?:boolean
  separationPhases?:Float32Array
  orb?:ConnectedOrbFrame
}
type ScreenBox = { x:number; y:number; width:number; height:number }
type HeroLayout = { opening:ScreenBox; centered:ScreenBox }
type Cloud = ReturnType<typeof makeCloud>
const poseWeight = (f:Frame,chapter:number) => f.chapter===chapter ? 1-f.mix : f.next===chapter ? f.mix : 0
const knowledgeWeight = (f:Frame) => poseWeight(f,SCENE.anatomy)+poseWeight(f,SCENE.connected)
function renderedPose(f:Frame,v:View){
  if(v.fieldSphere)return {from:f.chapter,to:'sphere',mix:f.mix} as const
  if(v.openingWeight>0)return {from:'sphere',to:SCENE.living,mix:1-v.openingWeight} as const
  return {from:f.chapter,to:f.next,mix:f.mix}
}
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
const openingSphereYaw = 0
const fieldworkCameraById: Record<string, {chapter:number;edge:number;yaw:number}> = {
  brainoid: {chapter:SCENE.library,edge:-.48,yaw:.16},
  memory: {chapter:SCENE.memory,edge:.48,yaw:.38},
  practice: {chapter:SCENE.practice,edge:.48,yaw:.82},
  ownership: {chapter:SCENE.ownership,edge:-.48,yaw:.60},
  closing: {chapter:SCENE.closing,edge:0,yaw:openingSphereYaw},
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

function connectedOrbFrame(v: View, progress: number): ConnectedOrbFrame {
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
  return { progress, linkEnds }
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
  const buffers=[...cloud.poses,cloud.traits,cloud.graph,cloud.anatomyFinish,cloud.openingMaterial,cloud.openingSphere].map(array=>{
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
  attr('aRidgeFinish',cloud.poses.length+2,1)
  attr('aOpeningGrain',cloud.poses.length+3,4)
  // The central orb draws its translucent grains back to front. Start the morph in the same order.
  const orbOrder=new Uint16Array(COUNT)
  orbOrder.set(cloud.openingIndices)
  let follower=cloud.openingIndices.length
  for(let i=0;i<COUNT;i++)if(cloud.openingMaterial[i*4]<0)orbOrder[follower++]=i
  const orbIndices=gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,orbIndices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,orbOrder,gl.STATIC_DRAW)
  const uniform=(name:string)=>gl.getUniformLocation(program,'u'+name)
  const size=uniform('Size'),center=uniform('Center'),rotation=uniform('Rotation'),scale=uniform('Scale'),dpr=uniform('Dpr'),category=uniform('Category')
  const blend=uniform('Blend'),time=uniform('Time')
  const pointer=uniform('Pointer')
  const separating=uniform('Separating'),peelPhases=uniform('PeelPhases[0]')
  gl.uniform3fv(uniform('SourceTravel[0]'),cloud.separationTravel)
  const ridgeDiameter=uniform('RidgeDiameter')
  const flowTargets=uniform('Streams[0]'),flowSources=uniform('Origins[0]'),flowLines=uniform('Lines[0]')
  const targets=new Float32Array(20),sources=new Float32Array(20),formats=new Float32Array(5)
  const graph=uniform('Graph')
  const heroLights=uniform('HeroLights[0]'),intake=uniform('HeroIntake'),opening=uniform('OpeningWeight')
  const sphereBuffer=buffers.length-1
  const anchors=uniform('AnchorEmphasis')
  gl.uniform3fv(uniform('Colors[0]'),palette)
  gl.uniform3fv(uniform('RidgeColors[0]'),ridgeColors.flat().map(channel=>channel/255))
  gl.uniform3fv(uniform('ClusterCenters[0]'),CLUSTER_CENTERS.flat())
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  let previousFrom=-1,previousTo=-1
  return {
    draw(f:Frame,v:View,flows:Stream[],n:number,clock:number,selectedCategory:number,heroIntake:number){
      const px=Math.round(v.width*v.dpr),py=Math.round(v.height*v.dpr)
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;gl.viewport(0,0,px,py)}
      const pose=renderedPose(f,v)
      const from=pose.from==='sphere'?sphereBuffer:pose.from
      const to=pose.to==='sphere'?sphereBuffer:pose.to
      if(previousFrom!==from){attr('aFrom',from,3);previousFrom=from}
      if(previousTo!==to){attr('aTo',to,3);previousTo=to}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size,v.width,v.height);gl.uniform2f(center,v.cx-v.width/2,v.height/2-v.cy)
      const mouse=particlePointer.sample()
      gl.uniform4f(pointer,mouse.x-v.width/2,v.height/2-mouse.y,mouse.radius,mouse.strength)
      gl.uniform4f(rotation,Math.cos(v.yaw),Math.sin(v.yaw),Math.cos(v.pitch),Math.sin(v.pitch))
      gl.uniform1f(scale,v.scale);gl.uniform1f(dpr,v.dpr)
      gl.uniform2f(graph,v.graphWeight,v.graphProgress)
      gl.uniform1i(separating,Number(Boolean(v.separationPhases)))
      if(v.separationPhases)gl.uniform3fv(peelPhases,v.separationPhases)
      gl.uniform1fv(heroLights,v.heroLights)
      gl.uniform1f(intake,heroIntake)
      gl.uniform1f(opening,v.openingWeight)
      const clusterWeight=knowledgeWeight(f)
      gl.uniform2f(anchors,...anchorEmphasis(f))
      gl.uniform2f(category,clusterWeight,selectedCategory)
      // Keep the ridges legible when the adaptive budget draws fewer grains.
      gl.uniform1f(ridgeDiameter,1.30*Math.min(1.55,Math.sqrt(COUNT/n)))
      gl.uniform1f(blend,pose.mix);gl.uniform1f(time,clock)
      targets.fill(0);sources.fill(0);formats.fill(0)
      for(const flow of flows){
        targets.set(flow.to,flow.category*4);targets[flow.category*4+3]=flow.amount
        sources.set(flow.from,flow.category*4);sources[flow.category*4+3]=flow.fade??0
        formats[flow.category]=Number(Boolean(flow.lines))
      }
      gl.uniform4fv(flowTargets,targets);gl.uniform4fv(flowSources,sources);gl.uniform1fv(flowLines,formats)
      if(v.openingWeight>0){
        const count=v.openingWeight===1?cloud.openingIndices.length:Math.max(n,cloud.openingCount)
        gl.drawElements(gl.POINTS,count,gl.UNSIGNED_SHORT,0)
      }else gl.drawArrays(gl.POINTS,0,n)
    },
    dispose(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteBuffer(orbIndices);gl.deleteVertexArray(vao);gl.deleteProgram(program)},
  }
}

function fallback(canvas:HTMLCanvasElement,cloud:Cloud,orbImage:HTMLImageElement){
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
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
    const opening=v.openingWeight
    const mouse=particlePointer.sample()
    // The static renderer uses the same baked grains as the Connected orb.
    const bakedOrb=opening>0 && orbImage.complete && orbImage.naturalWidth>0
    if(bakedOrb){
      const halfSize=v.scale*OPENING_SPHERE_RADIUS*100/MEMORY_ORB_RADIUS
      ctx.globalAlpha=opening
      ctx.drawImage(orbImage,v.cx-halfSize,v.cy-halfSize,halfSize*2,halfSize*2)
      ctx.globalAlpha=1
      if(mouse.strength>0 && Math.hypot(mouse.x-v.cx,mouse.y-v.cy)<halfSize+mouse.radius){
        const dpr=px/v.width
        warpParticlePixels(ctx,mouse.x*dpr,mouse.y*py/v.height,mouse.radius*dpr,mouse.strength)
      }
      if(opening===1)return
    }
    const {from,to,mix}=renderedPose(f,v)
    const a=from==='sphere'?cloud.openingSphere:cloud.poses[from]
    const b=to==='sphere'?cloud.openingSphere:cloud.poses[to]
    const byColor = new Map(flows.map(flow=>[flow.category,flow]))
    const ridgeWeight=knowledgeWeight(f)
    const tones=ridgeWeight>0 && ridgeWeight<1 ? ridgeTones.map((row,source)=>row.map((color,index)=>
      `color-mix(in srgb,${index/31*ridgeWeight>.72?rimColors[source]:SOURCES[source].color},${color} ${Math.round(ridgeWeight*100)}%)`
    )) : ridgeTones
    const [sourceMarker,coreMarker]=anchorEmphasis(f)
    const drawParticle=(i:number,coverage=1)=>{
      const k=i*3,j=i*4,c=cloud.traits[j],mark=cloud.traits[j+1],seed=cloud.traits[j+2]
      const finish=cloud.anatomyFinish[i]
      let p:Point=v.separationPhases
        ? peelPosition([a[k],a[k+1],a[k+2]],[b[k],b[k+1],b[k+2]],cloud.traits[j+3],seed,v.separationPhases,cloud.separationTravel)
        : [lerp(a[k],b[k],mix),lerp(a[k+1],b[k+1],mix),lerp(a[k+2],b[k+2],mix)]
      const flow = mark<=.083 ? byColor.get(c) : undefined
      if(flow)p=blendPoint(p,arcPoint(flow.from,flow.to,ramp(flow.amount,seed*.32,.68+seed*.32),.18),ramp(flow.amount,0,.17))
      let [x,y]=project(p,v)
      if(mouse.strength>0){
        const depthWeight=lerp(.28,1,ramp(p[2],-1.05,.95))*(mark===1?1-ridgeWeight:1)
        const [dx,dy]=repelOffset(x-mouse.x,y-mouse.y,mouse.radius,mouse.strength*depthWeight,seed)
        x+=dx;y+=dy
      }
      const graphRole=cloud.graph[i*2]
      const onEdge=graphRole>0&&v.graphWeight>.4
      const visitedEdge=graphRole===1&&cloud.graph[i*2+1]<=v.graphProgress
      const source = cloud.traits[j+3]
      const color = SOURCES[source].color
      ctx.fillStyle=onEdge?(visitedEdge?SOURCES[0].color:'#265a60'):ridgeWeight>0?tones[source][Math.round(clamp(finish)*31)]:color
      ctx.globalAlpha=(.39+.40*clamp(.5+p[2]*.33))*(1-(flow?.fade??0))*lerp(1,.40+.60*finish,ridgeWeight)
      if(opening>0)ctx.globalAlpha*=lerp(1,.69+.46*clamp(.48+.23*p[2]+.12*p[1]-.08*p[0]),opening)
      const beadEmphasis=mark===1?(c===2?coreMarker:sourceMarker):1
      const beadSize=2.9*mark**34*clamp(v.scale/135)*(1-.52*ridgeWeight)
      const grain=(.52+beadEmphasis*(.61*mark**3+beadSize))*lerp(1,.48+.44*finish,ridgeWeight)
      const light=mark===1?v.heroLights[c]:0
      if(light>0){
        ctx.fillStyle=`color-mix(in srgb,${color},#fff6dc ${Math.round(light*83)}%)`
        ctx.globalAlpha=lerp(ctx.globalAlpha,1,light)
      }
      const radius=(onEdge?(visitedEdge?.72:.53):grain)+light*3.6
      ctx.globalAlpha=Math.min(1,ctx.globalAlpha*(1+.22*ridgeWeight))*coverage*(bakedOrb?1-opening:1)
      ctx.beginPath()
      ctx.arc(x,y,radius*(1+.33*ridgeWeight),0,Math.PI*2)
      ctx.fill()
    }
    for(let i=0;i<a.length/3;i+=6){
      if(cloud.traits[i*4+1]!==1)drawParticle(i)
      const extra=i+3
      if(ridgeWeight>0 && extra<a.length/3 && cloud.traits[extra*4+1]!==1)drawParticle(extra,ridgeWeight)
    }
    cloud.anchorIds.forEach(i=>drawParticle(i))
    ctx.globalAlpha=1
  }
}

type Note = { text:string; at:Point; dx:number; dy:number; accent?:string; swatch?:string }
type Trace = { points:Point[]; active?:boolean; color?:string; opacity?:number; weight?:number }
const labelHalfWidth = (text:string,compact:boolean) => text.length*(compact?2.8:3.4)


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
  const streamCanvas=layer.querySelector<HTMLCanvasElement>('.grain-connections')!
  const flowCanvas=layer.querySelector<HTMLCanvasElement>('.grain-flow')!
  const streams=createGrainConnections(streamCanvas,KNOWLEDGE_LINKS,flowCanvas)
  const noteKey=Array(labels.length).fill('')
  return (f:Frame,v:View,demo:DemoView|null,cloud:Cloud,modelBlend:Float32Array,flows:Stream[],flowTime:number|undefined)=>{
    const notes:Note[]=[],traces:Trace[]=[]
    const mobile=v.compact
    const anatomy=f.chapter===SCENE.anatomy
    const connecting=f.chapter===SCENE.connected
    const arriving=f.chapter===SCENE.living&&f.next===SCENE.anatomy&&f.crossing>.70
    const sourceLabels=anatomy||connecting||arriving
    const anchored=(group:number)=>{
      const from=cloud.anchors[f.chapter][group],to=cloud.anchors[f.next][group]
      if(!arriving||!v.separationPhases)return blendPoint(from,to,f.mix)
      const trait=cloud.anchorIds[group]*4
      return peelPosition(from,to,cloud.traits[trait+3],cloud.traits[trait+2],v.separationPhases,cloud.separationTravel)
    }
    const compactLeaderWeight=anatomy||arriving?1:connecting?1-f.mix:0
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
    if(sourceLabels){
      const sourceAnchors=SOURCES.map(({group})=>anchored(group))
      const lowerPins=sourceAnchors.slice(2).map(anchor=>project(anchor,v)[1])
      const lowerBaseline=Math.max(...lowerPins)
      SOURCES.forEach(({name,color},i)=>{
        const side=i%2===0?-1:1
        const row=i<2?-1:1
        const halfLabel=labelHalfWidth(name,mobile)
        const clearance=mobile?(row<0?.60:.66):.46
        const lowerAlignment=row>0?(lowerBaseline-lowerPins[i-2])*compactLeaderWeight:0
        note(name,sourceAnchors[i],side*(halfLabel+v.scale*.32),row*v.scale*clearance+lowerAlignment,undefined,color)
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
    const overlayOpacity=arriving?ramp(f.crossing,.70,1):anatomy?1:f.alpha
    ;(layer as HTMLElement).style.opacity=overlayOpacity.toFixed(3)
    if(connecting&&v.orb&&streams){
      streamCanvas.hidden=false
      const { progress,linkEnds }=v.orb
      streams.draw({
        width:v.width, height:v.height, dpr:v.dpr, scale:v.scale, linkEnds, flowTime,
        linkProgress:KNOWLEDGE_LINKS.map((_,i)=>connectionReveal(progress,i)),
        project:p=>project(p,v),
      })
    }else if(!streamCanvas.hidden){
      streams?.clear()
      streamCanvas.hidden=true
    }
    const contactDisplay=sourceLabels?'':'none'
    if(contactLayer.style.display!==contactDisplay)contactLayer.style.display=contactDisplay
    labels.forEach((label,i)=>{
      const n=notes[i];label.hidden=!n
      const line=leaders[i],pin=pins[i]
      if(!n){line.style.display='none';pin.style.display='none';return}
      const [x,y]=project(n.at,v)
      const halfLabel=labelHalfWidth(n.text,mobile)
      const callout=!!n.swatch
      if(callout&&sourceLabels){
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
  const orbImage=new Image()
  orbImage.src='/images/brainoid-memory-orb.webp'
  const drawStill=fallback(stillCanvas,cloud,orbImage),drawOverlay=overlay(world)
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
  const anatomyCopy=panels[SCENE.anatomy].querySelector<HTMLElement>('.chapter-copy')!
  const connectedCopy=panels[SCENE.connected].querySelector<HTMLElement>('.chapter-copy')!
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
  const peelPhases=new Float32Array(12)
  let heroIntake=0
  let engine:ReturnType<typeof webgl>=null
  let width=1,height=1,raf=0,last=0,born=0,active=true,lost=false
  let tier=0,frames=0,frameTime=0,fastFrames=0,healthySamples=0,fastCadence=false
  let ranges:{start:number;hold:number;end:number}[]=[]
  let lastCopyProgress=-1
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
  function positionKnowledgeCopy(y:number){
    const {hold,end}=ranges[SCENE.anatomy]
    const progress=clamp((y-hold)/(end-hold))
    if(progress===lastCopyProgress)return
    lastCopyProgress=progress
    if(progress===0||progress===1){
      for(const copy of [anatomyCopy,connectedCopy]){
        copy.style.removeProperty('translate')
        copy.style.removeProperty('opacity')
      }
      return
    }
    // Keep both captions in their reading area as their section boxes scroll past the fixed plot.
    anatomyCopy.style.translate=`0 ${y-hold}px`
    connectedCopy.style.translate=`0 ${y-end}px`
    anatomyCopy.style.opacity=String(1-ramp(progress,.12,.46))
    connectedCopy.style.opacity=String(ramp(progress,.46,.80))
  }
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
    lastCopyProgress=-1
    schedule()
  }
  function tick(now:number){
    raf=0
    if(!active||document.hidden||!ranges.length)return
    if(!born)born=now
    drawnScrollY=scrollY;drawnHash=location.hash
    positionKnowledgeCopy(drawnScrollY)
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
    const sourceWeight=knowledgeWeight(f)
    const ambientMotion=1-sourceWeight
    // Keep the same visible grains throughout the cloud's separation.
    if(!staticMode&&last&&sourceWeight===0&&(!field||field.entry<1))adjustParticleBudget(dt)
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
    // The shallow source ridges need a little more pointer rotation to reveal their depth.
    // Keeping idle drift out of these scenes also keeps their labels still while reading.
    const pointerGain=prefers.matches ? 0 : lerp(staticMode ? 0 : 1,1.35,sourceWeight)
    // A small orbit reads on a touch screen as well as under a mouse.
    const heroOrbit=hero*lerp(openingSphereYaw,.16,ramp(f.t,.035,.73))
    const shortAction=compact&&height<=730?lerp(Number(chapter>SCENE.library&&chapter<=SCENE.ownership),Number(f.next>SCENE.library&&f.next<=SCENE.ownership),f.mix):0
    const heightLimit=compact?.102:.181
    const scale=Math.min(width*f.lens,height*heightLimit)*(1-.08*shortAction)
    const graphWeight=chapter===SCENE.evidence ? 1-f.mix : f.next===SCENE.evidence ? f.mix : 0
    const graphProgress=cycleProgress(chapter===SCENE.evidence ? f.t : Number(chapter>SCENE.evidence))
    const v:View={
      width,height,compact,cx:f.x*width,cy:(f.y-.043*shortAction)*height,
      scale,
      yaw:yaw*pointerGain+(staticMode?0:(drift+heroOrbit)*ambientMotion),
      pitch:f.pitch+pitch*pointerGain,
      dpr:Math.min(devicePixelRatio||1,compact?1.5:2,Math.max(1,Math.sqrt(4_000_000/(width*height)))),
      graphWeight,graphProgress,heroLights,
      separationPhases:chapter===SCENE.living&&f.crossing>0&&f.crossing<1?separationPhases(f.crossing,peelPhases):undefined,
      openingWeight:chapter===SCENE.living?(staticMode?Number(!heroAwake):1-ramp(f.t,.14,.65)):0,
    }
    if(heroLayout&&hero>0){
      const {opening,centered}=heroLayout
      const travel=staticMode?Number(heroAwake):ramp(f.t,.16,.71)
      const openingScale=Math.min(opening.width*.235,opening.height*(compact?.235:.30),183)
      const centeredScale=Math.min(centered.width*.18,centered.height*.33,182)
      // The knowledge layout below blends this measured camera into the plot exactly once.
      v.cx=lerp(opening.x,centered.x,travel)
      v.cy=lerp(opening.y,centered.y,travel)
      v.scale=lerp(openingScale,centeredScale,travel)
    }
    const knowledgeFrom=knowledgeLayouts[chapter],knowledgeTo=knowledgeLayouts[f.next]
    const knowledgePlot=knowledgeFrom??knowledgeTo
    if(knowledgePlot){
      const to=knowledgeTo??knowledgePlot
      const weight=lerp(Number(Boolean(knowledgeFrom)),Number(Boolean(knowledgeTo)),f.mix)
      const x=lerp(knowledgePlot.x,to.x,f.mix),y=lerp(knowledgePlot.y,to.y,f.mix)
      const width=lerp(knowledgePlot.width,to.width,f.mix),height=lerp(knowledgePlot.height,to.height,f.mix)
      // Reserve the same room for the four source callouts across both chapters.
      const inset=compact?0:1
      v.cx=lerp(v.cx,x-(compact?0:width*(.018+.021*inset)),weight)
      v.cy=lerp(v.cy,y,weight)
      const lens=Math.min(width*(compact?.18:.192),height*lerp(.30,.275,poseWeight(f,SCENE.library)),175)
      v.scale=lerp(v.scale,lens*(1-.075*inset),weight)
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
    if(connected){
      v.orb=connectedOrbFrame(v,orbProgress)
    }
    let material=f, opacity=1, closingReveal=0
    const entry=field ? ease(field.entry) : 0
    if(field){
      const next=Math.min(field.index+1,fieldSections.length-1)
      const currentCamera=fieldworkCamera(field.index,field.progress)
      const nextCamera=fieldworkCamera(next,0)
      const blend=next===field.index?0:ease(field.exit)
      const destination=(key:keyof typeof currentCamera)=>lerp(currentCamera[key],nextCamera[key],blend)
      closingReveal=fieldworkShots[field.index].chapter===SCENE.closing ? 1 :
        fieldworkShots[next].chapter===SCENE.closing ? blend : 0
      world.style.setProperty('--fieldwork-mask-edge',destination('textEdge').toFixed(1)+'px')
      world.style.setProperty('--fieldwork-mask-ink',String(1-.96*entry*(1-closingReveal)))
      v.cx=lerp(v.cx,destination('x'),entry)
      v.cy=lerp(v.cy,destination('y'),entry)
      v.scale=lerp(v.scale,destination('scale'),entry)
      v.yaw=lerp(v.yaw,destination('yaw')+(staticMode?0:yaw),entry)
      v.pitch=lerp(v.pitch,destination('pitch')+(staticMode?0:pitch),entry)
      opacity=lerp(1,destination('opacity'),entry)*(next===field.index?1-ease(field.exit):1)
      // Reassemble the same particles into the opening sphere as the product comes into view.
      v.fieldSphere=true
      v.openingWeight=prefers.matches?1:entry
      material={...f,next:SCENE.living,mix:v.openingWeight,alpha:1-ramp(entry,0,.65)}
      opacity*=meetingBackdrop?.visibility(scrollY,height) ?? 1
    }
    opacity*=handoff?.opacity ?? 1
    if(handoff?.settling)schedule()
    world.classList.toggle('fieldwork-camera',entry>0)
    const alpha=opacity.toFixed(3)
    if(world.style.opacity!==alpha)world.style.opacity=alpha
    plotLabels.hidden=entry>=.65
    if(opacity===0)return
    v.pitch-=openingSpherePitch*v.openingWeight
    if(!plotLabels.hidden)drawOverlay(material,v,demo,cloud,modelBlend,moving,connected&&!staticMode?clock:undefined)
    const flows=entry>=1?[]:moving
    if(staticMode){drawStill(material,v,flows);return}
    const budget=Math.max(tier,compact?1:0)
    const fieldBudget=entry>=1?Math.max(budget,2):budget
    const count=Math.round(lerp(particleBudgets[fieldBudget],particleBudgets[budget],closingReveal))
    engine!.draw(material,v,flows,count,clock,selectedCategory,lerp(1,heroIntake,hero))
    // The product views respond to native scroll and pointer movement, then rest for reading.
    if(entry<1||Math.abs(yaw-targetX*.13)+Math.abs(pitch-targetY*.09)>.0006)schedule()
  }
  function fieldworkCamera(index:number,progress:number){
    const compact=phoneLayout.matches, usable=height-headerHeight
    const shot=fieldworkShots[index]
    const openCloud=shot.chapter===SCENE.closing
    const box=fieldLayouts[index] ?? {x:width*(compact?.5:.75),y:headerHeight+usable*.55,width:width*.48,height:usable*.58}
    const t=ease(progress)
    const textEdge=compact?box.y-box.height/2:box.x-box.width/2
    if(openCloud){
      // The opening pose has a projected radius of roughly twice the camera scale.
      const scale=Math.min(box.width*.225,box.height*.225,183)
      return {x:box.x,y:box.y,textEdge,scale,yaw:shot.yaw+(prefers.matches?0:t*.055),pitch:openingSpherePitch,opacity:1}
    }
    // Screens keep their own pixels; the cloud is visible just beyond their upper or lower edge.
    const vertical=shot.edge
    const outerEdge=box.width*(shot.chapter===SCENE.ownership ? .38 : .20)
    const x=box.x+outerEdge+(t-.5)*box.width*(compact ? .025 : .06)
    const y=box.y+vertical*box.height+(t-.5)*Math.min(20,usable*.028)
    const scale=Math.min(box.width*.24,usable*(compact ? .12 : .16),150)
    const opacity=compact ? .38 : .46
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
  const releasePointer=particlePointer.subscribe(schedule)
  prefers.addEventListener('change',schedule);document.addEventListener('visibilitychange',onVisibilityChange)
  canvas.addEventListener('webglcontextlost',loss);canvas.addEventListener('webglcontextrestored',restore)
  start();measure()
  void mapHandoff?.ready.then(schedule,()=>{})
  void orbImage.decode().then(schedule,()=>{})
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
    releasePointer()
    removeEventListener('scroll',schedule);removeEventListener('resize',measure);removeEventListener('pointermove',onPointer)
    prefers.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',onVisibilityChange)
    canvas.removeEventListener('webglcontextlost',loss);canvas.removeEventListener('webglcontextrestored',restore)
  }}
}

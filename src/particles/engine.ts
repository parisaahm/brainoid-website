import { SCENE } from '../content'
import { CATEGORIES, SOURCE_IDS, TOOLS } from '../knowledge'
import { clamp, ease, lerp, ramp, sceneFrame, scrollDemo, type DemoChapter, type Frame } from './choreography'
import {
  ANSWER_SLOT, CHAT, CLUSTER_CENTERS, CLUSTER_LINKS, COPY_COUNT, COPY_ORIGIN, COUNT,
  CURATED, DEVICE_MODEL, EMPLOYEE, LIBRARY_FRAME, MEMORY_ITEM, MODELS, SOURCE_STACK,
  WORKFLOW, libraryTilePoint, makeCloud, type Point,
} from './formations'
import { fragmentShader, vertexShader } from './shaders'
import { cycleProgress, cycleVertices } from './research-graph'
import { streams, type Stream } from './staging'

export type DemoView = { chapter: DemoChapter; step: number; option: number; ready: boolean; manual: boolean }
export type StoryView = {
  chapter: number; problemStep: 0 | 1 | 2 | 3; demo: DemoView | null
  cycle: { visited:number; closed:boolean }
}
type ManualChoice = { chapter: DemoChapter; step: number; option: number; previous: number; startedAt: number; scrollY:number }
type View = {
  width:number; height:number; cx:number; cy:number; scale:number; yaw:number; pitch:number; dpr:number; compact:boolean
  graphWeight:number; graphProgress:number; productPlot?:ScreenBox
}
type ScreenBox = { x:number; y:number; width:number; height:number }
type Receiver = { point:Point; scale:number }
type Cloud = ReturnType<typeof makeCloud>
const palette = CATEGORIES.flatMap(({color})=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255))
const choiceDuration=1080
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

function receiverAt(box:ScreenBox,v:View):Receiver {
  // Keep the landing point in the slot as the camera moves around the cloud.
  const depth=.20
  const factor=v.scale*6.5/(6.5-depth)
  const x=(box.x-v.cx)/factor,y=(v.cy-box.y)/factor
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw),d=Math.cos(v.pitch),e=Math.sin(v.pitch)
  const z1=d*depth-e*y
  return {point:[c*x-s*z1,d*y+e*depth,s*x+c*z1],scale:Math.min(box.width*.61,box.height*2.6)/factor}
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
  const buffers=[...cloud.poses,cloud.traits,cloud.graph].map(array=>{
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
  const uniform=(name:string)=>gl.getUniformLocation(program,'u'+name)
  const size=uniform('Size'),center=uniform('Center'),angles=uniform('Angles'),scale=uniform('Scale'),dpr=uniform('Dpr'),category=uniform('Category')
  const blend=uniform('Blend'),time=uniform('Time'),copy=uniform('Copy'),copyAlpha=uniform('CopyAlpha'),copyEnd=uniform('CopyReceiver'),detail=uniform('Detail')
  const flowTargets=uniform('Streams[0]'),flowSources=uniform('Origins[0]'),flowLines=uniform('Lines[0]')
  const targets=new Float32Array(20),sources=new Float32Array(20),formats=new Float32Array(5)
  const linkIds=uniform('LinkIds'),linkBeads=uniform('LinkBeads[0]')
  const graph=uniform('Graph')
  const linkSamples=new Float32Array(12)
  gl.uniform3fv(uniform('Colors[0]'),palette)
  gl.uniform3fv(uniform('ClusterCenters[0]'),CLUSTER_CENTERS.flat())
  gl.uniform3fv(uniform('CopyOrigin'),COPY_ORIGIN)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  let prev=-1
  return {
    draw(f:Frame,v:View,flows:Stream[],n:number,clock:number,selectedCategory:number,activeLink:number,receiver:Receiver|null){
      const px=Math.round(v.width*v.dpr),py=Math.round(v.height*v.dpr)
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;gl.viewport(0,0,px,py)}
      if(prev!==f.chapter){attr('aFrom',f.chapter,3);attr('aTo',f.next,3);prev=f.chapter}
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size,v.width,v.height);gl.uniform2f(center,v.cx-v.width/2,v.height/2-v.cy)
      gl.uniform2f(angles,v.yaw,v.pitch);gl.uniform1f(scale,v.scale);gl.uniform1f(dpr,v.dpr)
      gl.uniform2f(graph,v.graphWeight,v.graphProgress)
      gl.uniform2f(category,lerp(Number(f.chapter===1||f.chapter===2),Number(f.next===1||f.next===2),f.mix),selectedCategory)
      const route=CLUSTER_LINKS[activeLink]
      if(route){
        const forward=route.from===selectedCategory
        route.beadIds.forEach((_,i)=>{
          const phase=(clock*.49+i/3)%1
          const opacity=ease(phase/.13)*ease((1-phase)/.13)
          linkSamples.set(route.at(forward?phase:1-phase),i*4)
          linkSamples[i*4+3]=opacity
        })
        gl.uniform3i(linkIds,route.beadIds[0],route.beadIds[1],route.beadIds[2])
        gl.uniform4fv(linkBeads,linkSamples)
      }else gl.uniform3i(linkIds,-1,-1,-1)
      gl.uniform1f(blend,f.mix);gl.uniform1f(time,clock);gl.uniform1f(copy,f.copy);gl.uniform1f(copyAlpha,f.copyAlpha)
      targets.fill(0);sources.fill(0);formats.fill(0)
      for(const flow of flows){
        targets.set(flow.to,flow.category*4);targets[flow.category*4+3]=flow.amount
        sources.set(flow.from,flow.category*4);sources[flow.category*4+3]=flow.fade??0
        formats[flow.category]=Number(Boolean(flow.lines))
      }
      gl.uniform4fv(flowTargets,targets);gl.uniform4fv(flowSources,sources);gl.uniform1fv(flowLines,formats)
      gl.uniform1f(detail,n<30000?1.14:1)
      gl.drawArrays(gl.POINTS,0,n)
      if(f.copyAlpha>.009&&receiver){
        gl.uniform4f(copyEnd,...receiver.point,receiver.scale)
        gl.drawArrays(gl.POINTS,COUNT,COPY_COUNT)
      }
    },
    dispose(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(vao);gl.deleteProgram(program)},
  }
}

function fallback(canvas:HTMLCanvasElement,cloud:Cloud){
  const ctx=canvas.getContext('2d')
  return (f:Frame,v:View,flows:Stream[],receiver:Receiver|null)=>{
    if(!ctx)return
    canvas.width=v.width;canvas.height=v.height
    const a=cloud.poses[f.chapter],b=cloud.poses[f.next]
    const byColor = new Map(flows.map(flow=>[flow.category,flow]))
    const drawParticle=(i:number)=>{
      const k=i*3,j=i*4,c=cloud.traits[j],mark=cloud.traits[j+1],seed=cloud.traits[j+2],isCopy=i>=COUNT
      if(isCopy&&(!receiver||f.copyAlpha<.02))return
      let p:Point=[lerp(a[k],b[k],f.mix),lerp(a[k+1],b[k+1],f.mix),lerp(a[k+2],b[k+2],f.mix)]
      const flow = mark<=.083&&!isCopy ? byColor.get(c) : undefined
      if(isCopy&&receiver){
        const {point,scale}=receiver
        const end:Point=[point[0]+b[k]*scale,point[1]+b[k+1]*scale,point[2]+b[k+2]*scale]
        p=arcPoint(COPY_ORIGIN,end,ease((f.copy-seed*.45)/.53),.22)
      }
      else if(flow)p=blendPoint(p,arcPoint(flow.from,flow.to,ramp(flow.amount,seed*.32,.68+seed*.32),.18),ramp(flow.amount,0,.17))
      const [x,y]=project(p,v)
      const graphRole=cloud.graph[i*2]
      const onEdge=graphRole>0&&v.graphWeight>.4
      const visitedEdge=graphRole===1&&cloud.graph[i*2+1]<=v.graphProgress
      ctx.fillStyle=onEdge?(visitedEdge?'#e8ba79':'#465063'):CATEGORIES[c].color
      ctx.globalAlpha=(.39+.40*clamp(.5+p[2]*.33))*(isCopy?f.copyAlpha:1-(flow?.fade??0))
      const radius=onEdge?(visitedEdge?.72:.53):.52+.61*mark**3+2.9*mark**34*clamp(v.scale/135)
      ctx.beginPath()
      ctx.arc(x,y,radius,0,Math.PI*2)
      ctx.fill()
    }
    for(let i=0;i<a.length/3;i+=6)if(cloud.traits[i*4+1]!==1)drawParticle(i)
    cloud.anchorIds.forEach(drawParticle)
    ctx.globalAlpha=1
  }
}

type Note = { text:string; at:Point; dx:number; dy:number; accent?:string; swatch?:string; lowerSide?:-1|1 }
type Trace = { points:Point[]; active?:boolean; color?:string; opacity?:number; weight?:number }
const categoryLinks = [1,0,3,2,2]
function activeClusterLink(category:number){
  const other=categoryLinks[category]
  return CLUSTER_LINKS.findIndex(({from,to})=>from===category&&to===other||to===category&&from===other)
}
const heroLabelOffsets = [
  [-129,-76], [136,-72], [134,-69],
]
const compactHeroLabelOffsets = [
  [-51,-62], [57,-73], [63,-54],
]
const clusterLabelOffsets = [[-109,-66],[107,-62],[111,-9],[-114,55],[103,54]]
const compactClusterLabelOffsets = [[-51,-41],[44,-40],[65,-1],[-44,38],[47,37]]

function lowerHeroLeader(x:number,y:number,side:-1|1,halfLabel:number,v:View,mobile:boolean){
  const inset=mobile?12:24
  const available=(side<0?x:v.width-x)-inset
  const lesson=side===1
  const maxDrop=lesson?(mobile?55:77):(mobile?69:98)
  const maxTail=lesson?(mobile?60:73):(mobile?86:123)
  const drop=Math.max(0,Math.min(maxDrop,v.height-(mobile?60:53)-y))
  const run=Math.min(drop*.51,Math.max(7,available-2*halfLabel-6))
  const knee=x+side*run
  const end=knee+side*Math.max(0,Math.min(maxTail,available-run))
  const baseline=y+drop
  return {tx:end-side*(halfLabel+2),ty:baseline-(mobile?8:9),knee,end,baseline}
}

function clusterConnections(svg:SVGSVGElement){
  const links=svg.querySelector<SVGGElement>('.cluster-links')!
  const create=<K extends keyof SVGElementTagNameMap>(tag:K)=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const defs=create('defs')
  const elements=CLUSTER_LINKS.map(({from,to},i)=>{
    const group=create('g'), gradient=create('linearGradient'), halo=create('path'), line=create('path')
    group.classList.add('cluster-link')
    gradient.id=`cluster-link-color-${i}`
    gradient.setAttribute('gradientUnits','userSpaceOnUse')
    halo.classList.add('cluster-link-halo')
    line.classList.add('cluster-link-line')
    for(const path of [halo,line])path.style.stroke=`url(#${gradient.id})`
    const ports=[from,to].map((category,n)=>{
      const color=CATEGORIES[category].color,stop=create('stop'),dot=create('circle')
      stop.setAttribute('offset',String(n))
      stop.setAttribute('stop-color',color)
      gradient.append(stop)
      dot.classList.add('cluster-link-port')
      dot.style.stroke=color
      return dot
    })
    defs.append(gradient)
    group.append(halo,line,...ports)
    return {group,gradient,line,halo,ports}
  })
  links.replaceChildren(defs,...elements.map(e=>e.group))
  return (f:Frame,v:View,activeLink:number)=>{
    const appear=f.chapter===1?.50*ease((f.t-.34)/.60):f.chapter===2?lerp(.50,1,ease(f.t/.12)):0
    links.style.display=appear>0?'':'none'
    if(appear<=0)return
    links.style.opacity=String(appear)
    elements.forEach(({group,gradient,line,halo,ports},i)=>{
      const points=CLUSTER_LINKS[i].points.map(p=>project(p,v))
      const d='M'+points.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join('L')
      const active=i===activeLink
      group.classList.toggle('is-active',active)
      line.setAttribute('d',d)
      if(active)halo.setAttribute('d',d)
      for(const [j,[x,y]] of [points[0],points[points.length-1]].entries()){
        gradient.setAttribute(j?'x2':'x1',String(x))
        gradient.setAttribute(j?'y2':'y1',String(y))
        ports[j].setAttribute('cx',String(x))
        ports[j].setAttribute('cy',String(y))
        ports[j].setAttribute('r',active?'3.4':'2.4')
      }
    })
  }
}

function overlay(world:HTMLElement){
  const layer=world.querySelector('.plot-overlay')!
  const svg=layer.querySelector('svg')!
  const labels=Array.from(layer.querySelectorAll<HTMLElement>('.plot-note'))
  const paths=Array.from(svg.querySelectorAll('path'))
  const leaders=Array.from(svg.querySelectorAll('polyline'))
  const pins=Array.from(svg.querySelectorAll<SVGCircleElement>('circle.anchor-pin'))
  const drawClusterLinks=clusterConnections(svg)
  const noteKey=Array(labels.length).fill('')
  return (f:Frame,v:View,demo:DemoView|null,cloud:Cloud,age:number,modelBlend:Float32Array,flows:Stream[],activeLink:number,receiver:Receiver|null)=>{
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
    if(f.chapter===0){
      const offsets=mobile?compactHeroLabelOffsets:heroLabelOffsets
      CATEGORIES.forEach((category,i)=>{
        if(age<=.36+.25*i)return
        const [dx,dy]=offsets[i]??[0,0]
        const rise=category.short==='DISCOVERY' ? Math.max(dy,-v.height*(mobile?.075:.10)) : dy
        const lowerSide=category.short==='CONVERSATION'?-1:category.short==='LESSON'?1:undefined
        notes.push({text:category.short,at:anchored(i),dx,dy:rise,lowerSide})
      })
    }
    if(f.chapter===1||f.chapter===2){
      const offsets=mobile?compactClusterLabelOffsets:clusterLabelOffsets
      const selected=demo?.chapter===2?demo.option:-1
      CATEGORIES.forEach((c,i)=>note(c.name.toUpperCase(),anchored(i),offsets[i][0],offsets[i][1],i===selected?c.color:undefined,c.color))
    }
    const option=demo?.option??0
    const accent='#e3ded5',gap=mobile?21:31
    if(f.chapter===SCENE.problem){
      note('ORIGINAL KNOWLEDGE',[-.11,1.04,.23],0,-gap,accent)
      if(receiver)link(COPY_ORIGIN,receiver.point,f.copy*(1-ramp(f.t,.56,.73)),CATEGORIES[3].color,.24)
    }
    if(f.chapter===SCENE.library){
      SOURCE_IDS.forEach((id,i)=>{
        const selected=option===i, color=CATEGORIES[id].color
        traces.push({points:LIBRARY_FRAME.map(([u,y])=>libraryTilePoint(i,u,y)),
          color,opacity:selected?.68:.32,weight:selected?1.5:1})
        traces.push({points:LIBRARY_FRAME.slice(0,3).map(([u,y])=>libraryTilePoint(i,u,y-.047,-.10)),
          color,opacity:selected?.43:.24})
      })
    }
    if(f.chapter===SCENE.tools||f.chapter===SCENE.memory){
      bounds(-2.37,2.15,-1.25,1.25,.48)
      note('FIELDWORK / '+(f.chapter===SCENE.memory?'ORIGINAL SOURCES':'WORKSPACE'),[-1.13,1.26,.15],0,-13)
      SOURCE_IDS.forEach((id,i)=>{
        const [x,y,z]=SOURCE_STACK[id]
        const label=f.chapter===SCENE.tools?TOOLS[i].label:['Project brief','Meeting notes','Project questions','Code history'][i]
        note(label.toUpperCase(),[x,y,z+.48],0,mobile?-8:-10,CATEGORIES[id].color)
      })
      note(f.chapter===SCENE.memory?'AUTO-MEMORY':'CONNECTED CONTEXT',CURATED,0,-(mobile?42:58),accent)
      if(f.chapter===SCENE.memory){
        const removed=option===3&&demo?.ready
        shape(MEMORY_ITEM,0,removed?.06:.73,removed?.27:.76,.40,.17)
        const itemLabels=['RECALLED PRIORITY','RESEARCH PRIORITY','PRIORITY / REVISED','PRIORITY / REMOVED']
        note(option===3&&!removed?'FORGET / PREVIEW':itemLabels[option],MEMORY_ITEM,0,gap,accent)
        if(option===0)for(const id of [0,1])link(SOURCE_STACK[id],CURATED,.94,CATEGORIES[id].color,.08)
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
      note('PROJECT BRIEF',SOURCE_STACK[0],0,-gap,CATEGORIES[0].color)
      note('MEETING NOTES',SOURCE_STACK[1],0,gap,CATEGORIES[1].color)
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
        if(option>=2)note('FEEDBACK',[-.24,-.79,.37],0,gap,CATEGORIES[4].color)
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
      link(flow.from,flow.to,flow.amount*(1-(flow.fade??0)*.96),CATEGORIES[flow.category].color)
    }
    svg.setAttribute('viewBox',`0 0 ${v.width} ${v.height}`)
    ;(layer as HTMLElement).style.opacity=f.alpha.toFixed(3)
    drawClusterLinks(f,v,activeLink)
    const hero=f.chapter===0
    labels.forEach((label,i)=>{
      const n=notes[i];label.hidden=!n
      const line=leaders[i],pin=pins[i]
      if(!n){line.style.display='none';pin.style.display='none';return}
      const [x,y]=project(n.at,v)
      const halfLabel=n.text.length*(mobile?2.8:3.4)
      const callout=hero||!!n.swatch
      const margin=n.swatch ? halfLabel+(mobile?21:26) : hero&&mobile ? halfLabel+14 : 62
      const lower=n.lowerSide===undefined?null:lowerHeroLeader(x,y,n.lowerSide,halfLabel,v,mobile)
      const plot=v.productPlot
      const left=plot?plot.x-plot.width/2+halfLabel+6:margin
      const right=plot?plot.x+plot.width/2-halfLabel-6:v.width-margin
      const top=plot?plot.y-plot.height/2+10:94
      const bottom=plot?plot.y+plot.height/2-10:v.height-55
      const tx=Math.max(Math.min(left,right),Math.min(right,lower?.tx??x+n.dx))
      const ty=Math.max(top,Math.min(bottom,lower?.ty??y+n.dy))
      label.style.transform=`translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0)`
      if(noteKey[i]!==n.text){
        const span=document.createElement('span');span.textContent=n.text
        span.style.setProperty('--letters',String(n.text.length))
        label.replaceChildren(span);noteKey[i]=n.text
      }
      label.classList.toggle('is-hero',hero)
      label.classList.toggle('is-category',!!n.swatch)
      if(n.accent)label.style.setProperty('--note-accent',n.accent)
      else label.style.removeProperty('--note-accent')
      line.classList.toggle('hero-leader',callout)
      line.style.display='';pin.style.display=hero?'none':''
      const side=Math.sign(n.dx),baseline=lower?.baseline??ty+(mobile?8:9)
      const knee=lower?.knee??tx-side*(halfLabel+4),end=lower?.end??tx+side*(halfLabel+2)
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
  const productWindows=panels.map(panel=>panel.querySelector<HTMLElement>('.product-plot-window'))
  const libraryButtons=[...track.querySelectorAll<HTMLButtonElement>('.library-sources button')]
  const problemSpace=track.querySelector<HTMLElement>('.problem-space')
  const receiverSlot=track.querySelector<HTMLElement>('[data-context-receiver]')
  const evidenceSpace=track.querySelector<HTMLElement>('.evidence-plot-window')
  const prefers=matchMedia('(prefers-reduced-motion: reduce)')
  const phoneLayout=matchMedia('(max-width:759px)')
  const budget=[COUNT,38000,27000,18000]
  const modelBlend=new Float32Array(4)
  const scrollCue=track.querySelector<HTMLElement>('.hero-scroll')
  let engine:ReturnType<typeof webgl>=null
  let width=1,height=1,raf=0,last=0,tier=0,frames=0,frameTime=0,born=0,active=true,lost=false
  let ranges:{start:number;hold:number;end:number}[]=[]
  let problemLayout:{cloud:ScreenBox;slot:ScreenBox}|null=null
  let evidenceLayout:ScreenBox|null=null
  let productLayouts:(ScreenBox|null)[]=[]
  let state='',renderMode=''
  let demo:DemoView|null=null,manual:ManualChoice|null=null
  let yaw=0,pitch=0,targetX=0,targetY=0
  function start(){try{engine=webgl(canvas,cloud)}catch{engine=null}}
  function schedule(){if(!raf&&active&&!document.hidden)raf=requestAnimationFrame(tick)}
  function measure(){
    width=document.documentElement.clientWidth;height=innerHeight
    const inset=document.querySelector('header')?.getBoundingClientRect().height??0
    const boxOf=(node:HTMLElement,panel:HTMLElement):ScreenBox=>{
      const {left,top,width,height}=node.getBoundingClientRect()
      return {x:left+width/2,y:inset+top-panel.getBoundingClientRect().top+height/2,width,height}
    }
    const panel=problemSpace?.parentElement
    if(panel&&problemSpace&&receiverSlot){
      problemLayout={cloud:boxOf(problemSpace,panel),slot:boxOf(receiverSlot,panel)}
    }
    const evidencePanel=evidenceSpace?.closest<HTMLElement>('.chapter-panel')
    if(evidencePanel&&evidenceSpace)evidenceLayout=boxOf(evidenceSpace,evidencePanel)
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
    if(!ranges.length)return
    if(!born)born=now
    // The browser rounds native fragment destinations to device pixels.
    const scrollPosition=scrollY+1.5
    const found=ranges.findIndex(r=>scrollPosition<r.end)
    const chapter=found<0?SCENE.closing:found, range=ranges[chapter]
    const compact=phoneLayout.matches
    const f=sceneFrame(chapter,clamp((scrollPosition-range.start)/(range.hold-range.start)),chapter===SCENE.closing?0:clamp((scrollPosition-range.hold)/(range.end-range.hold)),compact)
    const staticMode=prefers.matches||!engine||lost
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
    const dt=last?Math.min(now-last,90):16.7;last=now
    if(!staticMode&&++frames<=90)frameTime+=dt
    if(frames===90){if(frameTime/90>24&&tier<3)tier++;frames=0;frameTime=0}
    const easeIn=staticMode?1:1-Math.exp(-dt/184)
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
    const hero=chapter===0 ? 1-f.mix : 0
    const shortHero=(width>height ? clamp((570-height)/180) : 0)*hero
    const portraitClearance=compact?(Math.max(0,780-height)*.26+clamp((378-width)/58)*20)*hero:0
    const shortAction=compact&&height<=730?lerp(Number(chapter>=SCENE.library&&chapter<=SCENE.ownership),Number(f.next>=SCENE.library&&f.next<=SCENE.ownership),f.mix):0
    const shortClusters=compact&&height<=730?lerp(Number(chapter===1||chapter===2),Number(f.next===1||f.next===2),f.mix):0
    const heightLimit=compact?.102:lerp(.181,.161,hero)-.032*shortHero
    const scale=Math.min(width*f.lens,height*heightLimit)*(1-.08*shortAction)
    const graphWeight=chapter===SCENE.evidence ? 1-f.mix : f.next===SCENE.evidence ? f.mix : 0
    const graphProgress=cycleProgress(chapter===SCENE.evidence ? f.t : Number(chapter>SCENE.evidence))
    const v:View={
      width,height,compact,cx:f.x*width,cy:(f.y+.048*shortHero-.043*shortAction-.016*shortClusters)*height+portraitClearance,
      scale,
      yaw:staticMode?0:yaw+Math.sin(now*.00022)*.046,pitch:f.pitch+(staticMode?0:pitch),
      dpr:Math.min(devicePixelRatio||1,compact?1.35:1.65)*(1-tier*.09),
      graphWeight,graphProgress,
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
      const library=chapter===SCENE.library||f.next===SCENE.library
      v.scale=lerp(v.scale,Math.min(box.width*(library?.216:.205),box.height*(compact?.303:.332),153),productWeight)
      if(productFrom)v.productPlot=box
    }
    if(chapter===SCENE.library&&productFrom&&f.mix===0){
      const left=productFrom.x-productFrom.width/2,top=productFrom.y-productFrom.height/2
      libraryButtons.forEach((button,i)=>{
        const [x,y]=project(libraryTilePoint(i,0,-.33),v)
        button.style.setProperty('--source-x',`${(x-left).toFixed(1)}px`)
        button.style.setProperty('--source-y',`${(y-top+28).toFixed(1)}px`)
      })
    }
    const problemWeight=chapter===SCENE.problem ? 1-f.mix : f.next===SCENE.problem ? f.mix : 0
    if(problemLayout&&problemWeight>0){
      const {x,y,width,height}=problemLayout.cloud
      v.cx=lerp(v.cx,x,problemWeight);v.cy=lerp(v.cy,y,problemWeight)
      v.scale=lerp(v.scale,Math.min(width*.31,height*.40,175),problemWeight)
    }
    if(evidenceLayout&&graphWeight>0){
      const {x,y,width,height}=evidenceLayout
      v.cx=lerp(v.cx,x,graphWeight);v.cy=lerp(v.cy,y-height*.026,graphWeight)
      v.scale=lerp(v.scale,Math.min(width*.252,height*.276,162),graphWeight)
      v.yaw+=(.54+(staticMode?0:graphProgress*.018))*graphWeight
    }
    const receiver=chapter===SCENE.problem&&problemLayout ? receiverAt(problemLayout.slot,v) : null
    const mode=staticMode?'static':'webgl'
    if(mode!==renderMode){world.dataset.render=mode;canvas.hidden=staticMode;stillCanvas.hidden=!staticMode;renderMode=mode}
    const problemStep=chapter===SCENE.problem ? f.t<.13?0:f.t<.48?1:f.t<.73?2:3 : 0
    const cycle={visited:chapter<SCENE.evidence?0:Math.min(cycleVertices.length,Math.floor(graphProgress)+1),closed:graphProgress===cycleVertices.length}
    const view:StoryView={chapter,problemStep,cycle,demo}
    const key=`${chapter}:${problemStep}:${demo?.step}:${demo?.option}:${demo?.ready}:${demo?.manual}:${cycle.visited}:${cycle.closed}`
    if(key!==state){onView(view);state=key}
    onProgress(f)
    const selectedCategory=demo?.chapter===2?demo.option:-1
    const activeLink=activeClusterLink(selectedCategory)
    drawOverlay(f,v,demo,cloud,staticMode?10:(now-born)/1000,modelBlend,moving,activeLink,receiver)
    if(staticMode){drawStill(f,v,moving,receiver);return}
    engine!.draw(f,v,moving,budget[Math.max(tier,compact?1:0)],now/1000,selectedCategory,activeLink,receiver)
    schedule()
  }
  function onPointer(event:PointerEvent){if(event.pointerType==='mouse'){targetX=event.clientX/width*2-1;targetY=1-event.clientY/height*2}}
  const observer=new IntersectionObserver(([e])=>{active=e.isIntersecting;world.classList.toggle('outside',!active);if(active){last=0;schedule()}})
  const size=new ResizeObserver(measure)
  function loss(e:Event){e.preventDefault();lost=true;schedule()}
  function restore(){lost=false;start();schedule()}
  observer.observe(track);size.observe(track)
  for(const panel of panels)size.observe(panel)
  for(const plot of productWindows)if(plot)size.observe(plot)
  if(problemSpace)size.observe(problemSpace)
  if(receiverSlot)size.observe(receiverSlot)
  if(evidenceSpace)size.observe(evidenceSpace)
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',measure);addEventListener('pointermove',onPointer,{passive:true})
  prefers.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule)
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
    prefers.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',schedule)
    canvas.removeEventListener('webglcontextlost',loss);canvas.removeEventListener('webglcontextrestored',restore)
  }}
}

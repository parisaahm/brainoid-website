import { useEffect, useRef } from 'react'
import { particlePointer, repelOffset } from './particles/pointer-field'

export type InkDot = readonly [number, number]
const mark = (x:number, y:number) => `M${x.toFixed(2)} ${y.toFixed(2)}h.01`

export function inkStroke(points:readonly InkDot[], width:number, color:string, opacity=1) {
  const marks=points.map(([x,y])=>mark(x,y))
  return {points,width,color,opacity,marks,path:marks.join('')}
}
type Ink = readonly ReturnType<typeof inkStroke>[]

// Convert screen-space displacement back through the plate or card's current affine transform.
export function inkPainter(group:SVGGElement, strokes:Ink) {
  const paths=Array.from(group.children)
  const points=strokes.flatMap(stroke=>stroke.points)
  const xs=points.map(([x])=>x), ys=points.map(([,y])=>y)
  const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...ys), bottom=Math.max(...ys)
  const cx=(left+right)/2, cy=(top+bottom)/2
  // A flying card may have been cloned while its original grains were displaced.
  const rendered=paths.map(path=>path.getAttribute('d'))
  function setPath(index:number, path:string) {
    if(rendered[index]===path)return
    paths[index].setAttribute('d',path)
    rendered[index]=path
  }
  function restore(){strokes.forEach((stroke,i)=>setPath(i,stroke.path))}
  function draw() {
    const pointer=particlePointer.sample()
    if(!pointer.strength){restore();return}
    const m=group.getScreenCTM()
    if(!m)return
    const det=m.a*m.d-m.b*m.c
    if(Math.abs(det)<1e-8){restore();return}
    // Use the resting bounds so pushing edge grains cannot enlarge their own interaction radius.
    const width=Math.abs(m.a)*(right-left)+Math.abs(m.c)*(bottom-top)
    const height=Math.abs(m.b)*(right-left)+Math.abs(m.d)*(bottom-top)
    const radius=Math.min(pointer.radius,Math.min(width,height)*.37)
    if(Math.abs(pointer.x-(m.a*cx+m.c*cy+m.e))>width/2+radius ||
      Math.abs(pointer.y-(m.b*cx+m.d*cy+m.f))>height/2+radius){restore();return}
    for(const [i,stroke] of strokes.entries()){
      let changed=false
      const parts=stroke.points.map(([x,y],j)=>{
        const dx=m.a*x+m.c*y+m.e-pointer.x, dy=m.b*x+m.d*y+m.f-pointer.y
        if(dx*dx+dy*dy>=radius*radius)return stroke.marks[j]
        const [sx,sy]=repelOffset(dx,dy,radius,pointer.strength,(j*.618034)%1)
        changed=true
        return mark(x+(m.d*sx-m.c*sy)/det,y+(m.a*sy-m.b*sx)/det)
      })
      setPath(i,changed?parts.join(''):stroke.path)
    }
  }
  return {draw,restore}
}

export function ParticleInk({strokes,className}:{strokes:Ink;className?:string}) {
  const ref=useRef<SVGGElement>(null)
  useEffect(()=>{
    const group=ref.current
    if(!group)return
    const painter=inkPainter(group,strokes)
    let unsubscribe:(()=>void)|undefined
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){
        unsubscribe??=particlePointer.subscribe(painter.draw)
        painter.draw()
      }else{
        unsubscribe?.();unsubscribe=undefined;painter.restore()
      }
    })
    observer.observe(group)
    return ()=>{observer.disconnect();unsubscribe?.();painter.restore()}
  },[strokes])
  return <g ref={ref} className={className} data-particle-ink="" fill="none" strokeLinecap="round">
    {strokes.map((stroke,i)=><path key={i} d={stroke.path} strokeWidth={stroke.width} stroke={stroke.color} opacity={stroke.opacity}/>)}
  </g>
}

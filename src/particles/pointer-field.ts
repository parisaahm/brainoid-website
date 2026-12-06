export type ParticlePointer = { x:number; y:number; radius:number; strength:number }

const field:ParticlePointer={x:0,y:0,radius:40,strength:0}
const subscribers=new Set<()=>void>()
let targetX=0,targetY=0,inside=false,frame=0,last=0
let reduced:MediaQueryList|undefined

function update(now:number) {
  frame=0
  const dt=last?Math.min(now-last,70):16
  last=now
  const target=inside?1:0
  const follow=1-Math.exp(-dt/45)
  field.x+=(targetX-field.x)*follow
  field.y+=(targetY-field.y)*follow
  field.strength+=(target-field.strength)*(1-Math.exp(-dt/(inside?65:95)))
  const settled=Math.abs(target-field.strength)<.005 && Math.abs(targetX-field.x)+Math.abs(targetY-field.y)<.15
  if(settled){field.x=targetX;field.y=targetY;field.strength=target}
  for(const invalidate of subscribers)invalidate()
  if(!settled)schedule()
}
function schedule() {
  if(!frame&&!document.hidden)frame=requestAnimationFrame(update)
}
function leave() {
  if(!inside)return
  inside=false
  // Release grains around the last on-screen point.
  targetX=field.x;targetY=field.y
  schedule()
}
function move(event:PointerEvent) {
  if(event.pointerType!=='mouse'||reduced?.matches){leave();return}
  targetX=event.clientX;targetY=event.clientY
  if(!field.strength){field.x=targetX;field.y=targetY}
  inside=true
  schedule()
}
function out(event:PointerEvent) {
  if(event.relatedTarget===null)leave()
}
function reset() {
  inside=false;field.strength=0;last=0
  cancelAnimationFrame(frame);frame=0
  for(const invalidate of subscribers)invalidate()
}
function layout() { if(field.strength>0)schedule() }

export const particlePointer={
  sample:():Readonly<ParticlePointer>=>field,
  subscribe(invalidate:()=>void) {
    if(!subscribers.size){
      reduced=matchMedia('(prefers-reduced-motion: reduce)')
      window.addEventListener('pointermove',move,{passive:true,capture:true})
      window.addEventListener('pointerout',out,true)
      window.addEventListener('pointercancel',leave,true)
      window.addEventListener('blur',leave)
      window.addEventListener('scroll',layout,{passive:true,capture:true})
      window.addEventListener('resize',layout)
      document.addEventListener('visibilitychange',reset)
      reduced.addEventListener('change',reset)
    }
    subscribers.add(invalidate)
    return ()=>{
      subscribers.delete(invalidate)
      if(subscribers.size)return
      window.removeEventListener('pointermove',move,true)
      window.removeEventListener('pointerout',out,true)
      window.removeEventListener('pointercancel',leave,true)
      window.removeEventListener('blur',leave)
      window.removeEventListener('scroll',layout,true)
      window.removeEventListener('resize',layout)
      document.removeEventListener('visibilitychange',reset)
      reduced?.removeEventListener('change',reset)
      reset()
    }
  },
}

const noOffset:readonly [number,number]=[0,0]
export function repelOffset(dx:number,dy:number,radius:number,strength:number,seed=0):readonly [number,number] {
  const squared=dx*dx+dy*dy
  if(strength<=0||radius<=0||squared>=radius*radius)return noOffset
  const distance=Math.sqrt(squared), t=distance/radius
  const push=.55*radius*strength*(1-t)*(1-t)*(1+2*t)
  if(distance<.001)return [Math.cos(seed*6.2831853)*push,Math.sin(seed*6.2831853)*push]
  return [dx/distance*push,dy/distance*push]
}

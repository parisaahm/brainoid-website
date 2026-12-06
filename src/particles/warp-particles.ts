import { particlePointer, repelOffset, type ParticlePointer } from './pointer-field'

// The map SVG and its foreignObject canvases use a uniform scale, including in a panned dialog.
export function pointerInPlane(left:number, top:number, scale:number):ParticlePointer | undefined {
  const p=particlePointer.sample()
  if (!p.strength || scale<=0) return undefined
  return { x:(p.x-left)/scale, y:(p.y-top)/scale, radius:p.radius/scale, strength:p.strength }
}

// Invert the same radial displacement used by live grains for an already painted particle texture.
// Only the pointer-sized region is read. The rest of the image remains at native resolution.
export function warpParticlePixels(ctx:CanvasRenderingContext2D,x:number,y:number,radius:number,strength:number) {
  if(strength<=0 || radius<1)return
  const left=Math.max(0,Math.floor(x-radius-1)), top=Math.max(0,Math.floor(y-radius-1))
  const width=Math.min(ctx.canvas.width,Math.ceil(x+radius+1))-left
  const height=Math.min(ctx.canvas.height,Math.ceil(y+radius+1))-top
  if(width<=0 || height<=0)return
  const image=ctx.getImageData(left,top,width,height)
  const original=new Uint8ClampedArray(image.data), pixels=image.data
  const steps=Math.ceil(radius*2)
  const sourceStep=radius/steps
  const inverse=new Float32Array(steps+1)
  let source=0, previous=0, next=repelOffset(0,0,radius,strength)[0]
  const hole=next
  for(let i=0;i<=steps;i++){
    const target=i*sourceStep
    while(next<target && source<steps){
      previous=next
      source++
      const distance=source*sourceStep
      next=distance+repelOffset(distance,0,radius,strength)[0]
    }
    inverse[i]=Math.max(0,source-1+(target-previous)/Math.max(.0001,next-previous))*sourceStep
  }
  for(let py=0;py<height;py++)for(let px=0;px<width;px++){
    const dx=px+left+.5-x,dy=py+top+.5-y,dist=Math.hypot(dx,dy)
    if(dist>=radius)continue
    const at=(py*width+px)*4
    if(dist<=hole){pixels[at+3]=0;continue}
    const index=dist/sourceStep, start=Math.floor(index)
    const ratio=(inverse[start]+(inverse[start+1]-inverse[start])*(index-start))/dist
    const sx=Math.max(0,Math.min(width-1,x-left+dx*ratio-.5))
    const sy=Math.max(0,Math.min(height-1,y-top+dy*ratio-.5))
    const x0=Math.floor(sx),y0=Math.floor(sy),wx=sx-x0,wy=sy-y0
    const a=(y0*width+x0)*4, b=a+(x0+1<width?4:0)
    const c=a+(y0+1<height?width*4:0), d=c+b-a
    const wa=(1-wx)*(1-wy)*original[a+3],wb=wx*(1-wy)*original[b+3]
    const wc=(1-wx)*wy*original[c+3],wd=wx*wy*original[d+3],alpha=wa+wb+wc+wd
    if(alpha>0)for(let ch=0;ch<3;ch++)
      pixels[at+ch]=(original[a+ch]*wa+original[b+ch]*wb+original[c+ch]*wc+original[d+ch]*wd)/alpha
    pixels[at+3]=alpha
  }
  ctx.putImageData(image,left,top)
}

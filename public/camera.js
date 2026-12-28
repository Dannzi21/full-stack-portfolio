// The projection is shared by the GPU, software rasterizer, mini-map and DOM pins.
export const clampScene=(v,l=0,h=1)=>Math.max(l,Math.min(h,v))
const sceneMix=(a,b,t)=>a+(b-a)*t
const sceneEase=t=>t*t*(3-2*t)
const routeKeys=[
  // stop, eye x/y/z, bearing, pitch
  [2,0,1.67,14.18,0,-.05],[2.33,0,1.63,7.27,0,.018],
  [2.55,-.07,1.6,4.14,-.16,.034],[2.8,-1.29,1.57,2.36,-1.06,.057],
  [3,-2.23,1.53,1.86,-Math.PI/2,.041],
  [3.51,-1.56,1.57,.14,-.68,.052],[4,-.27,1.61,-.19,0,-.025],
  [4.49,.54,1.59,1.63,.78,.058],[5,1.75,1.58,2,Math.PI/2,.038],
  [5.48,2.12,1.59,2.87,.89,.10],[6,2.591,1.54,2.75,0,.106]
]
function marketPath(p){
  let n=1
  while(n<routeKeys.length-1&&routeKeys[n][0]<p)n++
  const a=routeKeys[n-1],b=routeKeys[n],c=routeKeys[n-2]||a,d=routeKeys[n+1]||b
  const dt=b[0]-a[0],t=clampScene((p-a[0])/dt)
  return a.slice(1).map((v,j)=>{
    const k=j+1
    return sceneMix(v,b[k],sceneEase(t))+t*(1-t)*dt*((1-t)*(b[k]-c[k])/(b[0]-c[0])-t*(d[k]-v)/(d[0]-a[0]))
  })
}
export function marketCamera(p,w,h,look=0,lean=0,bob=0){
  const mobile=w<=820,short=h<530,iso=clampScene(p),walk=sceneEase(clampScene(p-1))
  const mx=mobile&&!short?.5:.58
  const my=mobile&&!short?.55:.483
  const scale=Math.min(w*(mobile&&!short?.915:.719)/(13.46+iso*3.6),h*(mobile&&!short?.54:.766)/(12.69+iso*.57))
  const fWalk=Math.min(h*.835,w*(mobile?.723:.79))
  let [x,y,z,a,b]=marketPath(Math.max(2,p))
  let cx=sceneMix(mx,.5,walk)*w,cy=sceneMix(my,mobile&&!short?.545:.5,walk)*h
  let f=fWalk
  if(p<2){
    a=-.53*iso*(1-walk)+lean*.144*(1-walk)
    b=sceneMix(Math.PI/2,.651,iso)*(1-walk)+walk*b+bob*(1-walk)*.065
    const radius=sceneMix(sceneMix(67,38,iso),13.34,walk)
    f=sceneMix(scale*radius,fWalk,walk)
    x=-Math.sin(a)*Math.cos(b)*radius
    y=sceneMix(1,2.337,walk)+Math.sin(b)*radius
    z=.84+Math.cos(a)*Math.cos(b)*radius
  }
  a+=(look*1.92+lean*.022)*walk
  b+=bob*.016*walk
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
  const right=[ca,0,sa],up=[sa*sb,cb,-ca*sb],dir=[sa*cb,-sb,-ca*cb]
  const project=(X,Y,Z)=>{
    const i=X-x,j=Y-y,k=Z-z,d=i*dir[0]+j*dir[1]+k*dir[2]
    return [cx+f*(i*right[0]+k*right[2])/d,cy-f*(i*up[0]+j*up[1]+k*up[2])/d,d]
  }
  return {p,w,h,cx,cy,f,eye:[x,y,z],a,right,up,dir,project}
}
export function marketBatches(model,p,switches,stocks){
  const [lights,neon,lamps,goods,shutter]=switches
  const lid=sceneEase(clampScene((p-1.32)/.41))
  const front=sceneEase(clampScene((p-1.35)/.43))
  const out=[]
  for(const group of model.groups){
    const key=group.name
    let dy=0,power=lights,alpha=1
    if(key==='road'){
      if(front<=0)continue
      alpha=front;power=.55+.45*lamps
    }else if(key==='city'){
      if(front<=0)continue
      dy=(front-1)*11
      power=.62+.38*lamps
    }else if(key==='roof'||key==='ceiling'){
      if(lid<=0)continue
      dy=7.5*(1-lid)
      alpha=clampScene(lid*4)
      if(key==='ceiling')power=lights*1.4
    }else if(key==='side'){
      if(!front)continue
      dy=(front-1)*4.1
    }else if(key==='base')power=.44*lights+.56*lamps
    else if(key==='lamps'){power=1.2;alpha=lamps}
    else if(key==='lights'){power=1.2;alpha=lights}
    else if(key==='neon'){power=1.13;alpha=neon}
    else if(key==='shutter'){
      if(shutter>=.999)continue
      dy=2.68*shutter
      power=.5+.5*lamps
    }else if(key.startsWith('stock')){
      if(!stocks[Number(key.slice(-1))])continue
      alpha=goods
    }
    if(alpha<.005)continue
    const tint=[.335+.665*power,.423+.577*power,.538+.462*power]
    // Only slats still below the shutter cassette remain visible.
    let count=group.vertices.length/8
    if(key==='shutter'&&shutter>.001)count=Math.floor(32*(1-shutter))*36
    out.push({group,dy,tint,alpha,count})
  }
  return out
}
function paintMarketSigns(signs){
  const t=document.createElement('canvas')
  t.width=t.height=2048
  const ctx=t.getContext('2d',{willReadFrequently:true})
  signs.forEach(({text,bg,fg,pad},i)=>{
    const x=i%4*512,y=Math.floor(i/4)*128
    ctx.fillStyle='#'+bg.toString(16).padStart(6,'0')
    ctx.fillRect(x,y,512,128)
    ctx.save()
    ctx.fillStyle='#'+fg.toString(16).padStart(6,'0')
    ctx.font='900 100px "Arial Black", Arial, sans-serif'
    const m=ctx.measureText(text)
    ctx.translate(x+256,y+64)
    ctx.scale((512-512*pad*1.4)/m.width,(128-256*pad)/((m.actualBoundingBoxAscent||73)+(m.actualBoundingBoxDescent||0)))
    ctx.fillText(text,-m.width/2,((m.actualBoundingBoxAscent||73)-(m.actualBoundingBoxDescent||0))/2)
    ctx.restore()
  })
  return t
}
function marketGL(gl,model,atlas){
  const shader=(type,src)=>{
    const s=gl.createShader(type)
    gl.shaderSource(s,src);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    return s
  }
  const pg=gl.createProgram()
  gl.attachShader(pg,shader(gl.VERTEX_SHADER,`
    attribute vec3 point,paint;
    attribute vec2 coord;
    uniform vec3 eye,side,forward,up,tint;
    uniform vec4 lens;
    uniform float offset;
    varying vec3 color,world;
    varying vec2 uv;
    void main(){
      world=point+vec3(0.,offset,0.);
      vec3 v=world-eye;
      float d=dot(v,forward);
      vec2 xy=vec2(dot(v,side),dot(v,up))*lens.xy+lens.zw*d;
      gl_Position=vec4(xy,1.0005*d-.06001,d);
      color=paint*tint; uv=coord;
    }`))
  gl.attachShader(pg,shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D atlas;
    uniform float opacity,signLight,lampLight,indoor;
    varying vec3 color,world;
    varying vec2 uv;
    void main(){
      vec3 col=color;
      if(uv.x>=0.)col*=texture2D(atlas,uv).rgb;
      vec2 p=world.xz;
      float light=exp(-2.2*abs(world.z-5.4)-abs(world.y-2.65));
      col+=signLight*vec3(.11,.085,.035)*light;
      col+=signLight*vec3(.22,.087,.016)*exp(-2.7*length(world-vec3(-.3,2.04,-4.4)));
      col+=lampLight*vec3(.29,.16,.032)*exp(-1.7*length(vec3(abs(world.x)-5.59,world.y-3.12,world.z-6.26)));
      if(world.y<.008){
        vec2 d=abs(p-vec2(0.,6.05));
        float glow=exp(-1.8*length(vec2(d.x-5.6,d.y)));
        col+=lampLight*vec3(.36,.22,.08)*glow;
        if(abs(p.x)<6. && abs(p.y)<5.){
          col+=indoor*vec3(.07,.063,.04)*pow(abs(cos(p.y*1.13)),12.);
          col+=indoor*vec3(.01,.09,.14)*exp(-1.9*abs(p.x+4.7));
        }
      }
      float grain=fract(sin(dot(mod(gl_FragCoord.xy,vec2(167.,113.)),vec2(12.9898,78.233)))*43758.545);
      col+=(grain-.5)*.018;
      gl_FragColor=vec4(col,opacity);
    }`))
  gl.linkProgram(pg)
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg))
  gl.useProgram(pg)
  const vars={}
  for(const n of ['eye','side','forward','up','tint','offset','opacity','lens','signLight','lampLight','indoor'])vars[n]=gl.getUniformLocation(pg,n)
  const ptr=['point','paint','coord'].map(n=>gl.getAttribLocation(pg,n))
  for(const n of ptr)gl.enableVertexAttribArray(n)
  for(const batch of model.groups){
    batch.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer)
    gl.bufferData(gl.ARRAY_BUFFER,batch.vertices,gl.STATIC_DRAW)
  }
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  return (c,draw,sw)=>{
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform3fv(vars.eye,c.eye);gl.uniform3fv(vars.side,c.right)
    gl.uniform3fv(vars.up,c.up);gl.uniform3fv(vars.forward,c.dir)
    gl.uniform4f(vars.lens,2*c.f/c.w,2*c.f/c.h,2*c.cx/c.w-1,1-2*c.cy/c.h)
    gl.uniform1f(vars.signLight,sw[1]);gl.uniform1f(vars.lampLight,sw[2]);gl.uniform1f(vars.indoor,sw[0])
    for(const {group,dy,tint,alpha,count} of draw){
      gl.bindBuffer(gl.ARRAY_BUFFER,group.buffer)
      for(let i=0;i<3;i++)gl.vertexAttribPointer(ptr[i],i===2?2:3,gl.FLOAT,false,32,i*12)
      gl.uniform3fv(vars.tint,tint);gl.uniform1f(vars.offset,dy);gl.uniform1f(vars.opacity,alpha)
      gl.drawArrays(gl.TRIANGLES,0,count)
    }
  }
}

// Offline rasterizer for browsers with GPU acceleration disabled. Draw the
// same mesh with reciprocal depth and perspective-correct sign coordinates.
export function marketRaster(w,h,atlas){
  const pixels=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h)
  function drawTri(a,b,c,col,alpha){
    const l=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),r=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])))
    if(r<l)return
    const t=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),f=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])))
    if(f<t)return
    const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],det=ux*vy-uy*vx
    if(Math.abs(det)<.001)return
    const qa=1/a[2],qb=1/b[2],qc=1/c[2],paint=atlas&&a[3]>=0
    for(let y=t;y<=f;y++){
      const base=y*w
      for(let x=l;x<=r;x++){
        const m=((x-a[0])*vy-(y-a[1])*vx)/det
        if(m<0||m>1)continue
        const n=((y-a[1])*ux-(x-a[0])*uy)/det
        if(n<0||m+n>1.00001)continue
        const k=base+x,one=(1-m-n)*qa,two=m*qb,three=n*qc,z=one+two+three
        if(depth[k]>z)continue
        depth[k]=z
        const shade=(one*a[5]+two*b[5]+three*c[5])/z
        let u=col[0]*shade,v=col[1]*shade,s=col[2]*shade
        if(paint){
          const tx=(one*a[3]+two*b[3]+three*c[3])/z*2048|0
          const ty=(one*a[4]+two*b[4]+three*c[4])/z*2048|0
          const fi=(ty*2048+tx)*4
          u*=atlas[fi]/255;v*=atlas[fi+1]/255;s*=atlas[fi+2]/255
        }
        const idx=4*k
        pixels[idx]=u*alpha+pixels[idx]*(1-alpha);pixels[idx+1]=v*alpha+pixels[idx+1]*(1-alpha)
        pixels[idx+2]=s*alpha+pixels[idx+2]*(1-alpha);pixels[idx+3]=255
      }
    }
  }
  return (cam,batches)=>{
    pixels.fill(0);depth.fill(0)
    const sx=w/cam.w,sy=h/cam.h
    for(const {group,dy,tint,alpha,count} of batches){
      const v=group.vertices
      for(let i=0;i<count*8;i+=24){
        const points=[]
        // A face has one paint color with a different light level at each corner.
        const base=v[i+3]+v[i+4]+v[i+5]||1
        for(let j=i;j<i+24;j+=8){
          const proj=cam.project(v[j],v[j+1]+dy,v[j+2])
          const shade=(v[j+3]+v[j+4]+v[j+5])/base
          points.push([proj[0]*sx,proj[1]*sy,proj[2],v[j+6],v[j+7],shade])
        }
        const col=[v[i+3]*255*tint[0],v[i+4]*255*tint[1],v[i+5]*255*tint[2]]
        if(points.every(q=>q[2]>.03)){drawTri(...points,col,alpha);continue}
        const clipped=[]
        for(let k=0;k<3;k++){
          const a=points[k],b=points[(k+1)%3]
          if(a[2]>.03)clipped.push(a)
          if((a[2]>.03)!==(b[2]>.03)){
            const p=(.03-a[2])/(b[2]-a[2])
            clipped.push([sceneMix(a[0]*a[2],b[0]*b[2],p)/.03,sceneMix(a[1]*a[2],b[1]*b[2],p)/.03,
              .03,sceneMix(a[3],b[3],p),sceneMix(a[4],b[4],p),sceneMix(a[5],b[5],p)])
          }
        }
        if(clipped.length>=3)drawTri(clipped[0],clipped[1],clipped[2],col,alpha)
        if(clipped.length===4)drawTri(clipped[0],clipped[2],clipped[3],col,alpha)
      }
    }
    return pixels
  }
}
export function marketRenderer(canvas,model,redraw){
  const atlas=paintMarketSigns(model.signs)
  let gl=null,renderGPU=null,software=null,texels=null,raster=null
  try{
    gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true})
    if(gl)renderGPU=marketGL(gl,model,atlas)
  }catch{renderGPU=null}
  if(!renderGPU){
    if(gl){
      const clone=canvas.cloneNode(false)
      canvas.replaceWith(clone);canvas=clone
    }
    software=canvas.getContext('2d')
    texels=atlas.getContext('2d').getImageData(0,0,2048,2048).data
  }else{
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
    canvas.addEventListener('webglcontextrestored',()=>{renderGPU=marketGL(gl,model,atlas);redraw()})
  }
  return {canvas,draw(c,sw,stocks,moving){
    const ratio=renderGPU?Math.min(window.devicePixelRatio||1,c.w<=820?2:1.5):Math.min(1,(moving?770:1460)/c.w)
    const w=Math.round(c.w*ratio),h=Math.round(c.h*ratio)
    if(canvas.width!==w||canvas.height!==h||(!renderGPU&&!raster)){
      canvas.width=w;canvas.height=h
      if(!renderGPU)raster=marketRaster(w,h,texels)
    }
    const draws=marketBatches(model,c.p,sw,stocks)
    if(renderGPU)renderGPU(c,draws,sw)
    else software.putImageData(new ImageData(raster(c,draws),w,h),0,0)
  }}
}

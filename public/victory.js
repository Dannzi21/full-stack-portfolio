import {winner} from './core.js'

// The scoreboard and the replay always use the same seed order.
export const teamColor=['#ff593f','#12ceff','#ff39e3','#c7f934','#b3d4ff','#507cff','#19f5ed','#ffaf30']
export const roundLabel=id=>id===6?'Grand final':id<4?'Quarterfinal':'Semifinal'
export const seedClass=(cup,name)=>'squad'+cup.teams.indexOf(name)

let victorySession
function releaseVictory(session){
  if(!session||session!==victorySession)return
  victorySession=null
  clearTimeout(session.timer)
  if(session.frame)cancelAnimationFrame(session.frame)
  session.layer.replaceChildren()
}
export function endVictory(){
  const current=victorySession
  if(!current)return
  if(current.layer.open)current.layer.close()
  releaseVictory(current)
}
function stagePart(tag,cls,text){
  const part=document.createElement(tag)
  part.setAttribute('class',cls)
  if(text!=null)part.textContent=String(text)
  return part
}
function victoryBadge(cup,name){
  const badge=stagePart('span','teamEmblem '+seedClass(cup,name))
  badge.setAttribute('aria-hidden','true')
  return badge
}
function scoreSide(cup,name,points,reverse){
  const side=stagePart('div','vSide'+(points===3?' takesMatch':''))
  const title=stagePart('span','vClub',name)
  const number=stagePart('b','vPoints',points)
  const crest=victoryBadge(cup,name)
  if(reverse)side.append(number,crest,title)
  else side.append(title,crest,number)
  return side
}

// Project a burst of light trails and two confetti cannons from arena space.
// Positions are computed from elapsed time, so lower frame rates do not slow the burst.
function burstParticles(champion,color){
  const palette=champion?['#ffd047','#fff4b3',color,'#ff9a23','#fff','#75eaff']:[color,'#b597ff','#61f6ff','#fff']
  const bits=[],random=Math.random
  for(let i=0;i<(champion?165:100);i++){
    const angle=random()*Math.PI*2
    bits.push({angle,speed:random()*1.3+.32,depth:random()*.72-.35,
      at:.22+random()*.18,life:.55+random()*1.08,
      hue:palette[i%palette.length],width:random()*2+.45})
  }
  const paper=Array.from({length:champion?220:38},(_,i)=>({
    side:i%2?1:-1,vx:.22+random()*.42,vy:1.24+random()*.8,
    z:random()*.6-.3,spin:(random()-.5)*13,phase:random()*6.28,
    at:.49+random()*(champion?2.05:.42),size:4+random()*8,hue:palette[i%palette.length]
  }))
  return {bits,paper}
}
function runBurst(session,canvas,color,champion){
  const ctx=canvas.getContext?.('2d')
  if(!ctx||typeof requestAnimationFrame!=='function')return
  const {bits,paper}=burstParticles(champion,color)
  const start=performance.now()
  let w,h
  function draw(stamp){
    if(session!==victorySession)return
    if(document.body.dataset.motion==='off'){ctx.clearRect(0,0,w||0,h||0);return}
    if(w!==canvas.clientWidth||h!==canvas.clientHeight){
      w=canvas.clientWidth;h=canvas.clientHeight
      const dpr=Math.min(window.devicePixelRatio||1,1.65)
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
      ctx.setTransform(dpr,0,0,dpr,0,0)
    }
    const t=Math.max(0,(stamp-start)/1000)
    const cx=w*.5,cy=h*.36
    ctx.clearRect(0,0,w,h)
    ctx.globalCompositeOperation='lighter'
    for(const p of bits){
      const a=(t-p.at)/p.life
      if(a<0||a>1)continue
      const z=1/(1-a*p.depth)
      const radius=(.045+(1-Math.pow(1-a,3))*.72*p.speed)*z
      const x=Math.cos(p.angle)*w,y=Math.sin(p.angle)*h
      const tail=radius-.065*(1-a)*p.speed
      ctx.beginPath()
      ctx.moveTo(cx+x*tail,cy+y*tail)
      ctx.lineTo(cx+x*radius,cy+y*radius)
      ctx.globalAlpha=(1-a)*.9
      ctx.lineWidth=p.width*z
      ctx.strokeStyle=p.hue
      ctx.stroke()
    }
    ctx.globalCompositeOperation='source-over'
    for(const p of paper){
      const age=t-p.at
      if(age<0||age>3.5)continue
      const z=1/(1+p.z)
      const x=cx+p.side*w*(.51-p.vx*(1-Math.exp(-age*1.12)))+Math.sin(age*5+p.phase)*17
      const y=h*(.95-p.vy*age+.8*age*age)
      if(y>h+24||y< -24)continue
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(p.phase+age*p.spin)
      ctx.globalAlpha=Math.min(1,Math.max(0,2.9-age))
      ctx.fillStyle=p.hue
      const size=p.size*z
      ctx.fillRect(-size/2,-size*.2,size,size*.45*Math.cos(age*9+p.phase))
      ctx.restore()
    }
    ctx.globalAlpha=1
    if(t<(champion?5.7:3.25))session.frame=requestAnimationFrame(draw)
    else ctx.clearRect(0,0,w,h)
  }
  session.frame=requestAnimationFrame(draw)
}
export function showVictory(cup,id){
  const layer=document.getElementById('victory')
  const match=cup.matches[id]
  if(!layer||!match?.score||!winner(match))return
  endVictory()
  const name=winner(match),champion=id===6,team=teamColor[cup.teams.indexOf(name)]
  const session={layer,frame:0,timer:0}
  victorySession=session
  const wrap=stagePart('div','vStage '+seedClass(cup,name)+(champion?' vFinal':''))
  const canvas=stagePart('canvas','vParticles')
  canvas.setAttribute('aria-hidden','true')
  const beams=stagePart('div','vBeams')
  beams.setAttribute('aria-hidden','true')
  for(let i=0;i<6;i++)beams.append(stagePart('i','vBeam beam'+i))
  const main=stagePart('section','vContent')
  const heading=stagePart('div','vRound',cup.name+'  /  '+roundLabel(id))
  const seal=stagePart('div','vSeal')
  seal.setAttribute('aria-hidden','true')
  seal.append(stagePart('i','vRings'),stagePart('i','vPulse'),victoryBadge(cup,name))
  const title=stagePart('h2','vTitle',champion?'Champions':'Victory')
  title.setAttribute('id','victoryTitle')
  const teamName=stagePart('strong','vName',name)
  const score=stagePart('div','vScore')
  score.setAttribute('id','victoryScore')
  score.append(scoreSide(cup,match.a,match.score[0],false),stagePart('span','vDash','—'),scoreSide(cup,match.b,match.score[1],true))
  const sub=stagePart('div','vProgress',champion?'Tournament complete':id<4?'Advances to the semifinals':'Advances to the grand final')
  const dismiss=stagePart('button','vContinue','Continue')
  dismiss.setAttribute('type','button')
  dismiss.addEventListener('click',endVictory)
  main.append(heading,seal,title,teamName,score,sub,dismiss)
  wrap.append(beams,canvas,main)
  layer.replaceChildren(wrap)
  layer.addEventListener('close',()=>releaseVictory(session),{once:true})
  layer.showModal()
  const animated=document.body.dataset.motion==='on'
  if(animated)runBurst(session,canvas,team,champion)
  session.timer=setTimeout(()=>{if(victorySession===session)endVictory()},animated?(champion?6300:4250):3500)
}

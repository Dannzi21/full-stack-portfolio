// Navigation and small feedback effects. Nothing here changes application data.
const motionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)')
let optedOut=false
try{optedOut=localStorage.getItem('dm-reduce-motion')==='1'}catch{}
const running=new Set()
const reduced=()=>optedOut||!!motionPreference?.matches
const syncPreference=()=>{
  document.body.dataset.motion=reduced()?'off':'on'
  if(reduced())stopMotion()
}
export function watchMotion(onChange){
  motionPreference?.addEventListener?.('change',()=>{syncPreference();onChange()})
}
syncPreference()
export function motionLabel(){
  return motionPreference?.matches?'Motion off (system setting)':optedOut?'Enable motion':'Reduce motion'
}
export function toggleMotion(){
  if(motionPreference?.matches)return
  optedOut=!optedOut
  try{localStorage.setItem('dm-reduce-motion',optedOut?'1':'0')}catch{}
  syncPreference()
}
function stopMotion(){
  for(const a of running)a.cancel()
  running.clear()
  document.getElementById('trail')?.replaceChildren()
}
const curve='cubic-bezier(.18,.79,.17,1)'
function play(el,frames,ms,delay=0,easing=curve){
  if(reduced()||!el?.animate)return
  const anim=el.animate(frames,{duration:ms,delay,easing,fill:'backwards'})
  running.add(anim)
  anim.onfinish=anim.oncancel=()=>{
    running.delete(anim)
    if(el.parentNode?.id==='trail')el.remove()
  }
  return anim
}
const all=(selector,fn)=>document.querySelectorAll(selector).forEach(fn)
function spark(){
  const star=document.createElement('div')
  star.className='glider'
  const wink=document.createElement('span')
  wink.className='wink'
  star.append(wink)
  return star
}
function popTab(dir){
  const active=document.querySelector('.navbar .tabs .active')
  const layer=document.getElementById('trail')
  if(!layer?.animate||!active?.getBoundingClientRect)return
  const bounds=active.getBoundingClientRect()
  if(!bounds.width)return
  const pop=document.createElement('div')
  pop.className='tabPop'
  pop.style.left=(dir===1?bounds.right-7:bounds.left+7)+'px'
  pop.style.top=(bounds.top+2)+'px'
  pop.append(spark())
  layer.append(pop)
  play(pop,[
    {opacity:0,transform:'translate('+(-dir*18)+'px,10px) scale(.3) rotate(-24deg)'},
    {opacity:1,transform:'translateY(-6px) rotate(16deg) scale(1.14)',offset:.28},
    {opacity:1,transform:'translateY(-3px) rotate(-5deg) scale(1)',offset:.68},
    {opacity:0,transform:'translate('+dir*10+'px,-14px) scale(.45)'}
  ],505,0,'ease-out')
}
function sweep(dir){
  const layer=document.getElementById('trail')
  if(!layer||!layer.animate)return
  // Keep the trail outside the router so that a re-render cannot restart it.
  const streak=document.createElement('div')
  streak.className='streak'
  const star=spark()
  const halo=document.createElement('div')
  halo.className='comet'
  halo.append(streak,star)
  layer.append(halo)
  const frame=(x,y,r,scale,opacity,offset)=>({
    transform:'translate3d('+dir*x+'vw,'+y+'vh,0) scaleX('+dir+') rotate('+r+'deg) scale('+scale+')',opacity,offset
  })
  play(halo,[frame(-64,10,-14,.6,0,0),frame(-35,3,-11,1,1,.17),
    frame(-4,-3,-5,1.18,1,.42),frame(19,-4,4,.97,1,.67),
    frame(53,1,10,.7,.95,.92),frame(64,3,12,.4,0,1)],560,0,'linear')
  play(star,[{rotate:'-24deg'},{rotate:'21deg',offset:.61},{rotate:'-12deg'}],560,0,'linear')
  for(let i=0;i<12;i++){
    const flake=document.createElement('i')
    flake.className='glint'
    const x=(i-5.5)*7.4
    const y=-3.5+Math.pow((x-10)/20,2)
    const size=6+(i*13)%12
    Object.assign(flake.style,{left:(50+dir*x)+'%',top:(50+y)+'%',width:size+'px',height:size+'px'})
    layer.append(flake)
    play(flake,[{transform:'scale(0)',opacity:0},{transform:'scale(1.25)',opacity:1,offset:.32},
      {transform:'translate('+(-dir*24)+'px,'+((i%2===0?-1:1)*(15+i*4))+'px) rotate(130deg) scale(.08)',opacity:0}],
      335,68+i*32,'ease-out')
  }
}
const entrances={
  shift:'.sHeader, .analytics, .sCounter, .inventoryPanel, .retail > .panel',
  bracket:'.arenaBanner, .aFixtures, .aResults, .aStats, .aCaption, .tree, .standings, .register',
  relay:'.rNav, .rInbox, .rPane'
}
function rise(target,i,dir,amount=24){
  play(target,[
    {opacity:.08,transform:'translate3d('+dir*amount+'px,15px,0) scale(.966)'},
    {opacity:1,transform:'translate3d('+dir*(-2)+'px,-2px,0) scale(1.003)',offset:.76},
    {opacity:1,transform:'none'}
  ],395,Math.min(i,5)*33)
}
export function transition(kind,key,dir=1){
  if(reduced())return
  stopMotion()
  const one=s=>document.querySelector(s)
  if(kind==='project'||kind==='intro'){
    if(kind==='project'){
      sweep(dir)
      play(one('main'),[
        {clipPath:dir>0?'polygon(0 0,0 0,0 100%,0 100%)':'polygon(100% 0,100% 0,100% 100%,100% 100%)',transform:'translateX('+dir*24+'px) scale(.965)'},
        {clipPath:dir>0?'polygon(0 0,82% 0,61% 100%,0 100%)':'polygon(18% 0,100% 0,100% 100%,39% 100%)',transform:'translateX('+(-dir*4)+'px) scale(1.004)',offset:.62},
        {clipPath:'polygon(0 0,100% 0,100% 100%,0 100%)',transform:'none'}
      ],378,0,'cubic-bezier(.22,.55,.19,1)')
      play(one('.switcher [aria-current]'),[{transform:'scale(.88)'},{transform:'scale(1.04)',offset:.6},{transform:'scale(1)'}],305)
    }
    all(entrances[key],(node,i)=>rise(node,i,dir))
  }else if(kind==='page'){
    all(entrances[key],(node,i)=>rise(node,i,dir,40))
    all('.resultLine,.round,.arenaApp .standings tr,.retail > .products .product,.retail > .panel tr',
      (node,i)=>rise(node,i,dir,14))
    play(one(key==='bracket'?'.aNav .active':'.tabs .active'),[{transform:'scale(.92)'},{transform:'scale(1.045)',offset:.6},{transform:'none'}],250)
  }else if(kind==='ticket'||kind==='filter'||kind==='relayTab'){
    const slide=(node,i)=>play(node,[{opacity:.15,transform:'translateY(5px)'},{opacity:1,transform:'none'}],175,Math.min(5,i)*17)
    if(kind==='filter')all('.rCase',slide)
    if(kind==='ticket')slide(one('.rThreadHeader'),0)
    all('.rEntry,.rResponse,.rEvent',slide)
    if(kind==='relayTab')play(one('.rTabs .active'),[{translate:-dir*8+'px 0',opacity:.55},{translate:'0 0',opacity:1}],210)
  }else if(kind==='composer'){
    play(one('.rCompose'),[{transform:'scale(.982)',opacity:.68},{transform:'none',opacity:1}],200)
  }
  if(kind==='page'&&key==='shift')popTab(dir)
  if(['page','project','intro'].includes(kind)){
    all('.pipe',(node,i)=>play(node,[{transform:'scaleY(.1)',opacity:.3},{transform:'none',opacity:1}],320,30+15*i))
    play(one('.radar polygon'),[{transform:'scale(.22)',opacity:.2},{transform:'scale(1.04)',opacity:1,offset:.8},{transform:'scale(1)',opacity:1}],545,82)
  }
}
export function accent(action){
  if(reduced())return
  const target={sell:'.revenue',restock:'.stockBar',score:'.match.ready,.resultLine',reply:'.rEntry:last-child',note:'.rEntry:last-child',resolve:'.rClosed',reopen:'.rThreadHeader',create:'.rCase.selected',register:'.seed'}[action]
  if(target)play(document.querySelector(target),[{transform:'translateY(5px)',opacity:.44},{transform:'none',opacity:1}],240)
}
export function openMotion(el){
  play(el,[{transform:'translateY(12px) scale(.94)',opacity:0},{transform:'translateY(-2px) scale(1.006)',opacity:1,offset:.76},{transform:'none',opacity:1}],250)
}

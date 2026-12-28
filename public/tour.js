import {buildStore} from './store.js'
import {marketCamera,marketRenderer,clampScene} from './camera.js'
import {state,commit,pick} from './ui.js'
import {motionLabel,toggleMotion} from './motion.js'
import {totals} from './core.js'

// The tour lives alongside the register so React and the portable renderer
// can both update the ledger without replacing a camera mid-flight.
let marketVisit=null,marketActive=true
export function exploreMarket(){
  marketActive=true
  syncMarket()
}
export function syncMarket(){
  const el=document.getElementById('marketTour')
  if(!el)return
  const show=state.key==='shift'&&state.loaded&&marketActive
  if(show&&!marketVisit)marketVisit=mountMarket(el)
  el.hidden=!show
  document.getElementById('app').hidden=show
  document.body.toggleAttribute('data-touring',show)
  if(show)marketVisit.resume()
  else marketVisit?.pause()
}
export const tourStops=[
  ['The plan','Pick a stop on the floor plan to step inside.',[]],
  ['Harbor Market','Explore the store, flip a switch or pick a stop to walk in.',[0,1,2,3,4]],
  ['Street','Step through the shutter and start at the drinks fridge.',[0,1,2,4]],
  ['Drinks','Tap a dot to add a chilled drink to your basket.',[0,3]],
  ['Coffee bar','Small-batch cold brew and an oat bar for the road.',[0,1,3]],
  ['Bakery','Baked this morning. Pick something from the counter.',[0,3]],
  ['Checkout','Review your basket or open the register to manage the shift.',[0,1]]
]
export const tourPins=[
  // Label or product, followed by an anchor in store coordinates.
  [[2,0,0,6.15],[3,-4.47,1,1.76],[4,-.25,1.42,-3.37],[5,4.81,1.26,2.4],[6,2.46,1.72,-.2]],
  [[2,-.44,.37,6.24],[3,-4.57,2.16,1.43],[4,-.08,1.72,-3.4],[5,5.51,1.2,2.7],[6,2.42,2.11,-.38]],
  [[3,0,1.32,5.1],['hours',-2.27,2,5.2],['bench',3.43,.67,5.8]],
  [['p1',-4.88,1.42,3.36],['p5',-4.88,1.73,1.86],['p0',-4.88,1.15,.36]],
  [['p0',-1.22,1.31,-3.13],['p3',.86,1.39,-3.13],['roast',-.3,2.05,-4.44]],
  [['p2',4.89,1.29,1.09],['p4',4.89,1.285,2.94]],
  [['pay',2.51,1.595,.04],['report',1.88,1.36,.05],['drawer',3.26,1.26,.27]]
]
const tourDescriptions=[
  'Steeped overnight, bottled here and served cold.',
  'Still spring water. A chilled half-litre bottle.',
  'Flaky butter croissant from the morning batch.',
  'Toasted oats and dark chocolate in a pocket-size bar.',
  'A toasted club with tomato, lettuce and cheese.',
  'Freshly pressed oranges, chilled and ready to go.'
]
const circuitLabels=['Store lights','Neon signs','Street lamps','Stocked shelves','Shutter']
const storePrice=n=>'₪'+(n/100).toFixed(2)
export function mountMarket(root){
  root.innerHTML=`
    <div class="mtScene"><div class="mtShadow"></div><canvas class="mtWorld" aria-label="Harbor Market store. Use the room buttons or move with W and S."></canvas></div>
    <div class="mtPins"></div>
    <div class="mtBrand"><button class="mtD mtLogo" aria-label="Shiftboard, return to 3D view">Shiftboard</button>
      <button class="mtMore" aria-label="Projects and settings" aria-expanded="false" title="Projects and settings">•••</button></div>
    <div class="mtMenu mtCard" hidden><button data-desk="Overview">Register ↗</button><button data-desk="Inventory">Inventory</button><button data-desk="Shifts">Shift history</button><a href="#bracket">Bracket ↗</a><a href="#relay">Relay ↗</a><button class="mtMotion"></button></div>
    <nav class="mtViews mtPill" aria-label="Store view">
      <button data-stop="1">3D view</button><button data-stop="2">Walk</button><button data-stop="0">Plan</button>
    </nav>
    <div class="mtTop"><button class="mtDesk" data-desk="Overview">Register <span aria-hidden="true">↗</span></button>
      <button class="mtBag" aria-expanded="false" aria-controls="mtBasket">Basket <b aria-live="polite">0</b></button></div>
    <div class="mtHeading" aria-live="polite"><h1 class="mtD"></h1><p></p></div>
    <section class="mtSwitches mtCard" aria-label="Store controls"></section>
    <nav class="mtRooms mtPill" aria-label="Walk to a stop"></nav>
    <div class="mtHint" hidden><kbd>WASD</kbd><span>to walk. Drag to look around.</span></div>
    <button class="mtMap" title="Open floor plan" aria-label="Open floor plan" hidden>
      <canvas width="600" height="400"></canvas>
      <svg viewBox="0 0 300 200" aria-hidden="true"><g><path d="M0 0 L-26 -46 A53 53 0 0 1 26 -46Z" fill="#f5f4ee" opacity=".82"/><circle r="8.5" fill="#18191b" stroke="#d8f23c" stroke-width="3.5"/></g></svg>
    </button>
    <div class="mtPop mtCard" hidden></div>
    <section class="mtCart mtCard" id="mtBasket" aria-label="Basket" hidden></section>
    <div class="mtLoader" aria-hidden="true"><div class="mtD">Shiftboard</div></div>`
  const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)]
  const pinLayer=$('.mtPins'),switches=$('.mtSwitches'),cart=$('.mtCart'),bag=$('.mtBag'),menu=$('.mtMenu')
  const pop=$('.mtPop'),hint=$('.mtHint'),heading=$('.mtHeading'),map=$('.mtMap'),scene=$('.mtScene')
  const reduced=()=>document.body.dataset.motion==='off'
  const model=buildStore(),shop=()=>state.data.shift,products=()=>shop().products,shift=()=>shop().shifts.at(-1)
  const target=[1,1,1,1,1],sw=target.slice(),held=new Set(),basket=new Map()
  let pos=1,lastRoom=2,node=-1,selected=null,go=null,frame=0,prevTime=0,vel=0,look=0,aim=0,lean=0,bob=0,mouseX=0,mouseY=0
  let pointer=null,hints=0,currentCam,started=false,mapCam,flight=false
  let payment='card',saved=null,busy=false,error='',visible=false,cartShift=null
  function request(){
    if(!frame&&visible)frame=requestAnimationFrame(tick)
  }
  const engine=marketRenderer($('.mtWorld'),model,request)
  const canvas=engine.canvas
  const makeButton=(text,cls,click)=>{
    const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.onclick=click
    return b
  }
  const totalQty=()=>Array.from(basket.values()).reduce((s,q)=>s+q,0)
  const totalValue=()=>Array.from(basket).reduce((s,[i,q])=>s+products()[i].price*q,0)
  const closeButton=fn=>{
    const b=makeButton('×','mtX',fn)
    b.setAttribute('aria-label','Close');return b
  }
  function toDesk(page='Overview'){
    dismiss();marketActive=false;pick({shiftPage:page})
    document.querySelector('.storeEntry')?.focus({preventScroll:true})
  }
  function closePop(){
    if(selected)selected.el.setAttribute('aria-expanded','false')
    pop.hidden=true;selected=null
  }
  function dismiss(){
    closePop()
    cart.hidden=menu.hidden=true
    bag.setAttribute('aria-expanded','false');$('.mtMore').setAttribute('aria-expanded','false')
  }
  function badgeCount(add=false){
    const badge=bag.querySelector('b')
    badge.textContent=totalQty()
    if(add&&!reduced())badge.animate?.([{transform:'scale(1)'},{transform:'scale(1.35)'},{transform:'scale(1)'}],450)
  }
  function availability(i){
    if(!target[3])return 'Shelves empty'
    if(shift().closed)return 'Shift closed'
    if(!products()[i].stock)return 'Sold out'
    if((basket.get(i)||0)>=Math.min(products()[i].stock,99))return 'At limit'
    return ''
  }
  function amount(i,delta){
    if(busy||delta>0&&availability(i))return
    if(delta>0&&basket.size&&cartShift!==shift().id){if(cart.hidden)toggleCart();return}
    const n=(basket.get(i)||0)+delta
    if(n>0)basket.set(i,n)
    else basket.delete(i)
    if(!basket.size)cartShift=null
    else if(cartShift===null)cartShift=shift().id
    saved=null;error=''
    badgeCount(delta>0)
    if(!cart.hidden)drawCart()
  }
  async function checkout(){
    if(busy||!basket.size||shift().closed||!target[3]||cartShift!==shift().id)return
    busy=true;error=''
    const items=Array.from(basket,([item,qty])=>({item,qty}))
    const receipt={sum:totalValue(),qty:totalQty(),method:payment,id:cartShift}
    drawCart()
    try{
      await commit({action:'basket',items,method:payment,shiftId:cartShift})
      saved=receipt;basket.clear();cartShift=null;badgeCount()
    }catch(e){error=e.message}
    finally{busy=false;drawCart();request()}
  }
  function drawCart(){
    cart.replaceChildren(closeButton(()=>{dismiss();bag.focus()}))
    const heading=document.createElement('h2')
    heading.className='mtD';cart.append(heading)
    const paragraph=t=>{const p=document.createElement('p');p.textContent=t;cart.append(p)}
    if(saved){
      heading.textContent='Sale recorded'
      paragraph('Shift #'+saved.id+' · '+saved.qty+(saved.qty===1?' item':' items')+' · '+storePrice(saved.sum)+' by '+saved.method+'.')
      paragraph('Stock and sales updated in the demo. No payment was taken.')
      cart.append(makeButton('View register ↗','mtAction',()=>toDesk()))
      return
    }
    if(!basket.size){
      heading.textContent='Still empty.'
      paragraph('Head to the drinks fridge and tap a dot on a bottle to add it here.')
      cart.append(makeButton('Go to drinks','mtAction',()=>travel(3)))
      return
    }
    heading.textContent='Your basket'
    for(const [i,q] of basket){
      const p=products()[i],row=document.createElement('div')
      row.className='mtItem'
      const name=document.createElement('span'),value=document.createElement('b'),qty=document.createElement('span')
      name.textContent=p.name;value.textContent=storePrice(p.price*q);qty.textContent=q
      const control=delta=>{
        const title=(delta>0?'Add one ':'Remove one ')+p.name
        const b=makeButton(delta>0?'+':'−','',()=>{
          amount(i,delta)
          const btn=all('.mtItem button').find(a=>a.getAttribute('aria-label')===title&&!a.disabled)
          ;(btn||$('.mtCart .mtX')).focus({preventScroll:true})
        })
        b.setAttribute('aria-label',title)
        b.disabled=busy||delta>0&&!!availability(i)
        return b
      }
      row.append(name,control(-1),qty,control(1),value);cart.append(row)
    }
    const total=document.createElement('div')
    total.className='mtTotal';total.textContent='Total'
    const sum=document.createElement('b');sum.textContent=storePrice(totalValue());total.append(sum);cart.append(total)
    const method=document.createElement('div')
    method.className='mtMethod'
    for(const key of ['card','cash']){
      const btn=makeButton(key==='card'?'Card':'Cash','',()=>{
        payment=key;drawCart();$('.mtMethod [aria-pressed=true]').focus({preventScroll:true})
      })
      btn.setAttribute('aria-pressed',String(payment===key));btn.disabled=busy;method.append(btn)
    }
    cart.append(method)
    const reason=shift().closed?'Open a shift in the register to sell.':cartShift!==shift().id?'This shift has changed. Clear the basket to start again.':
      !target[3]?'Switch on Stocked shelves to sell.':Array.from(basket).some(([i,q])=>q>products()[i].stock)?'Lower quantities to match available stock.':''
    if(reason||error)paragraph(reason||error)
    const confirm=makeButton(busy?'Saving…':'Record demo sale','mtAction',checkout)
    confirm.disabled=busy||!!reason
    const clear=makeButton('Clear basket','mtClear',()=>{basket.clear();cartShift=null;error='';badgeCount();drawCart()})
    clear.disabled=busy
    cart.append(confirm,clear)
  }
  function toggleCart(){
    const open=cart.hidden
    dismiss()
    if(!open)return
    drawCart();cart.hidden=false;bag.setAttribute('aria-expanded','true')
    $('.mtCart .mtX').focus({preventScroll:true})
  }
  function productPopup(){
    const {type}=selected
    const data={
      hours:['Market hours','Open every day, 06:00–22:00. The coffee bar closes at 21:30.'],
      bench:['Take a break','There’s a seat outside. Grab a drink from the fridge first.','Go to drinks',()=>travel(3)],
      roast:['House blend','Roasted twice a week. Our cold brew steeps overnight for a softer finish.'],
      pay:['Checkout',totalQty()?totalQty()+' in your basket · '+storePrice(totalValue()):'Choose products around the store, then record a demo sale.','View basket',toggleCart],
      report:['Shift #'+shift().id,'Gross sales '+storePrice(totals(shift()).revenue)+' · '+(shift().closed?'Closed':'Active'),'Shift history ↗',()=>toDesk('Shifts')],
      drawer:['Cash drawer','Expected cash '+storePrice(totals(shift()).expected)+'. See the register to reconcile the drawer.','Register ↗',()=>toDesk()]
    }
    const item=/^p\d$/.test(type)?Number(type[1]):-1,p=products()[item]
    const [title,copy,label,act]=p?[p.name,tourDescriptions[item]+' '+p.stock+' left.',availability(item)||'Add to basket']:data[type]
    pop.replaceChildren(closeButton(()=>{const a=selected.el;closePop();a.focus()}))
    const head=document.createElement('h2'),text=document.createElement('p')
    head.className='mtD';head.textContent=title;text.textContent=copy
    pop.append(head,text)
    if(label){
      const row=document.createElement('div')
      row.className='mtBuy'
      if(p){const price=document.createElement('strong');price.textContent=storePrice(p.price);row.append(price)}
      const b=makeButton(label,'mtAction',act||(()=>{
        if(availability(item))return
        if(basket.size&&cartShift!==shift().id){toggleCart();return}
        amount(item,1);b.textContent='Added';b.disabled=true
        setTimeout(()=>{if(b.isConnected){b.textContent=availability(item)||'Add to basket';b.disabled=!!availability(item)}},900)
      }))
      if(p)b.disabled=!!availability(item)||busy
      row.append(b);pop.append(row)
    }
    pop.hidden=false
  }
  function positionPopup(){
    if(!selected||!currentCam)return
    const {w,h}=currentCam,{px:x,py:y}=selected
    const pw=pop.offsetWidth,ph=pop.offsetHeight,phone=w<=820
    const left=phone?(w-pw)/2:clampScene(x+(x>w*.62?-pw-14:14),10,w-pw-10)
    const down=phone?y<ph+84:y<h*.36
    const top=clampScene(down?y+20:y-ph-19,8,h-ph-8)
    pop.style.left=left+'px';pop.style.top=top+'px'
    pop.style.transformOrigin=(x-left)+'px '+(y-top)+'px'
  }
  function makePin([type,...pt]){
    const room=typeof type==='number'
    const b=makeButton(room?tourStops[type][0]:'',room?'mtTag':'mtDot',()=>{
      if(room)return travel(type)
      const old=selected
      dismiss()
      if(old===pin)return
      selected=pin;b.setAttribute('aria-expanded','true')
      if(currentCam.w<=820){
        const [x,,z]=pt,[X,,Z]=currentCam.eye
        const angle=Math.atan2(x-X,Z-z)
        aim=clampScene(Math.atan2(Math.sin(angle-currentCam.a),Math.cos(angle-currentCam.a))/1.92+look,-.55,.55)
        request()
      }
      productPopup();positionPopup()
      ;(pop.querySelector('.mtAction:not(:disabled)')||pop.querySelector('.mtX')).focus({preventScroll:true})
    })
    const pin={type,pt,el:b}
    if(!room){
      const text={hours:'Opening hours',bench:'Bench',roast:'House blend',pay:'Payment terminal',report:'Shift report',drawer:'Cash drawer'}
      b.setAttribute('aria-label',text[type]||products()[Number(type[1])]?.name)
      b.setAttribute('aria-expanded','false')
    }
    pinLayer.append(b)
    return pin
  }
  let pins=[]
  function placePins(c){
    for(const pin of pins){
      const [x,py,d]=c.project(...pin.pt)
      // Leave space between the coffee and checkout labels on narrow screens.
      const y=py+(c.w<=430&&pin.type===6?12:0)
      pin.px=x;pin.py=y
      pin.el.hidden=d<.03||x<12||y<14||x>c.w-12||y>c.h-14
      pin.el.style.left=x+'px';pin.el.style.top=y+'px'
    }
    positionPopup()
  }
  function setCircuit(i,value){
    target[i]=Number(value)
    const b=switches.children[i]
    b.setAttribute('aria-checked',String(!!value))
    if(selected&&i===3){productPopup();positionPopup()}
    request()
  }
  circuitLabels.forEach((name,i)=>{
    const b=makeButton(name,'mtSwitch',()=>setCircuit(i,!target[i]))
    b.setAttribute('role','switch');b.setAttribute('aria-checked','true')
    b.append(document.createElement('i'));switches.append(b)
  })
  function changePlace(to){
    if(node===to)return
    node=to
    const [title,desc,circuits]=tourStops[to]
    heading.querySelector('h1').textContent=title
    heading.querySelector('p').textContent=desc
    if(!reduced()){
      for(const [i,el] of [...heading.children].entries()){
        el.animate?.([{opacity:0,translate:'0 .35em',filter:'blur(6px)'},{opacity:1,translate:'0 0',filter:'blur(0)'}],
          {duration:600,delay:i*70,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'})
      }
    }
    all('.mtSwitch').forEach((el,i)=>{
      el.hidden=!circuits.includes(i)
      el.classList.toggle('mtFirst',circuits[0]===i)
    })
    root.style.setProperty('--mtRows',circuits.length)
    switches.hidden=!circuits.length
    pinLayer.replaceChildren()
    pins=tourPins[to].map(makePin)
    for(const el of all('.mtRooms button')){
      if(+el.dataset.stop===to){
        el.setAttribute('aria-current','location')
        const rooms=el.parentNode
        rooms.scrollTo({left:el.offsetLeft+el.offsetWidth/2-rooms.clientWidth/2,behavior:reduced()?'instant':'smooth'})
      }else el.removeAttribute('aria-current')
    }
    all('.mtViews button').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.stop===Math.min(to,2))))
    if(to>=2)lastRoom=to
  }
  function updateMap(c){
    const [x,,z]=c.eye,[mx,my]=mapCam.project(clampScene(x,-5.75,5.75),0,clampScene(z,-4.5,6.78))
    map.querySelector('g').setAttribute('transform','translate('+mx/2+' '+my/2+') rotate('+c.a*180/Math.PI+')')
  }
  function buildMap(){
    mapCam=marketCamera(0,600,400)
    Object.assign(mapCam,{cx:300,cy:200,f:1920})
    // Use the same camera projection for the map image and its position marker.
    mapCam.project=(x,y,z)=>[300+1920*x/(68-y),200+1920*(z-.84)/(68-y)]
    engine.draw(mapCam,[1,1,1,1,1],products().map(p=>p.stock),false)
    map.querySelector('canvas').getContext('2d').drawImage(canvas,0,0,600,400)
  }
  function paint(){
    const w=root.clientWidth,h=root.clientHeight
    if(!w||!h)return
    const c=currentCam=marketCamera(pos,w,h,look,lean,bob)
    const onFoot=pos>1.3
    root.classList.toggle('mtWalk',onFoot)
    root.classList.toggle('mtMoving',flight)
    map.hidden=!onFoot
    if(onFoot)updateMap(c)
    hint.hidden=!onFoot||hints>=3||flight||!!selected
    hint.querySelector('span').textContent=w<=820?'Drag to look around':'to walk. Drag to look around.'
    const sky=clampScene((pos-1.23)/.53)
    scene.style.backgroundColor='rgb('+[232-(190-63*sw[2])*sky,229-(179-86*sw[2])*sky,219-(158-92*sw[2])*sky].join(',')+')'
    const shadow=$('.mtShadow')
    if(pos<1.95){
      const edge=[[-6.4,-5.2],[6.4,-5.2],[6.4,7],[-6.4,7]].map(([a,b])=>{
        const [x,y]=c.project(a,-.66,b)
        return x+'px '+y+'px'
      })
      shadow.style.setProperty('--shape','polygon('+edge.join(',')+')')
    }
    shadow.style.opacity=clampScene(1-(pos-1.15)*2)
    engine.draw(c,sw,products().map(p=>p.stock),flight||!!pointer||Math.abs(look-aim)>.003)
    pinLayer.hidden=flight
    if(!flight)placePins(c)
    if(!started){
      started=true
      const loader=$('.mtLoader')
      loader.classList.add('mtReady')
      setTimeout(()=>loader.remove(),reduced()?0:1100)
    }
  }
  function moveTo(value){
    if(Math.min(pos,value)<2.54&&Math.max(pos,value)>2.02&&!target[4])setCircuit(4,true)
    pos=clampScene(value,0,6)
  }
  function travel(at){
    dismiss()
    held.clear();vel=0;aim=0;pointer=null
    const steps=Math.abs(at-pos)
    if(at>=3&&pos<2.5||pos>=2.5&&at<=2)setCircuit(4,true)
    if(reduced()||steps<.001){
      go=null;flight=false;moveTo(at);look=0;sw[4]=target[4];changePlace(at)
      request();return
    }
    go={from:pos,to:at,elapsed:0,wait:Math.min(.45,Math.abs(look)*1.3),duration:steps<=1?Math.max(.42,3.5*steps):Math.min(6.5,2.1*steps+.9)}
    flight=true;request()
  }
  function tick(now){
    frame=0
    if(!visible)return
    const dt=prevTime?clampScene((now-prevTime)/1000,.001,.08):.016
    prevTime=now
    const cut=reduced()
    const pressed=(a,b)=>Number(held.has(a)||held.has(b))
    const forward=pressed('w','arrowup')-pressed('s','arrowdown')
    const pan=pressed('d','arrowright')-pressed('a','arrowleft')
    if(go){
      go.elapsed+=dt
      const t=cut?1:clampScene((go.elapsed-go.wait)/go.duration)
      const ease=(t<.5?2*t*t:1-2*(1-t)*(1-t))*.45+t*t*(3-2*t)*.55
      moveTo(go.from+(go.to-go.from)*ease)
      if(t===1){moveTo(go.to);go=null;vel=0}
    }else if(forward||Math.abs(vel)>.008){
      if(forward)vel+=((forward*.34)-vel)*(1-Math.exp(-10*dt))
      else vel*=Math.exp(-5*dt)
      moveTo(pos+vel*dt)
      if(pos===0||pos===6)vel=0
    }else{
      vel=0
      const dest=Math.round(pos)
      if(Math.abs(dest-pos)<.002||cut)moveTo(dest)
      else moveTo(pos+(dest-pos)*(1-Math.exp(-dt*(Math.abs(dest-pos)<.16?6:3.6))))
    }
    flight=!!go||Math.abs(vel)>.008||Math.abs(pos-Math.round(pos))>.00001
    if(flight)aim=0
    if(!flight&&pos>=2&&pan)aim=clampScene(aim+pan*.42*dt,-.55,.55)
    if(cut)mouseX=mouseY=0
    const towards=(v,t,rate)=>Math.abs(v-t)<.001||cut?t:v+(t-v)*(1-Math.exp(-dt*rate))
    look=towards(look,aim,7);lean=towards(lean,mouseX,8);bob=towards(bob,mouseY,8)
    for(let i=0;i<5;i++)sw[i]=towards(sw[i],target[i],target[i]?9:7)
    changePlace(Math.round(pos))
    paint()
    if(flight||held.size||aim!==look||lean!==mouseX||bob!==mouseY||sw.some((x,i)=>x!==target[i]))request()
    else prevTime=0
  }
  for(let i=2;i<7;i++){
    const b=makeButton(tourStops[i][0],'',()=>travel(i));b.dataset.stop=i;$('.mtRooms').append(b)
  }
  for(const b of all('.mtViews button'))b.onclick=()=>travel(+b.dataset.stop===2?lastRoom:+b.dataset.stop)
  for(const b of all('[data-desk]'))b.onclick=()=>toDesk(b.dataset.desk)
  $('.mtLogo').onclick=()=>travel(1)
  $('.mtMore').onclick=()=>{
    const open=menu.hidden;dismiss();menu.hidden=!open
    $('.mtMore').setAttribute('aria-expanded',String(open))
    $('.mtMotion').textContent=motionLabel()
  }
  $('.mtMotion').onclick=()=>{toggleMotion();dismiss();pick({})}
  map.onclick=()=>travel(0)
  bag.onclick=toggleCart
  function participate(){hints++;if(hints>=3)hint.hidden=true}
  function stopInput(){held.clear();pointer=null;mouseX=mouseY=0;canvas.classList.remove('dragging');request()}
  const isDialog=()=>document.querySelector('dialog[open]')
  let keyStart=1
  window.addEventListener('keydown',e=>{
    if(!visible||isDialog()||e.metaKey||e.ctrlKey||e.altKey)return
    const key=e.key.toLowerCase()
    if(key==='escape'){
      if(!cart.hidden||!menu.hidden||selected)dismiss()
      else travel(1)
      return
    }
    if(!['w','s','a','d','arrowup','arrowdown','arrowright','arrowleft'].includes(key)||!cart.hidden||!menu.hidden)return
    e.preventDefault()
    if(e.repeat)return
    participate();closePop()
    if(['w','s','arrowup','arrowdown'].includes(key)){
      go=null
      const dir=['w','arrowup'].includes(key)?1:-1
      if(reduced()){travel(clampScene(Math.round(pos)+dir,0,6));return}
      keyStart=pos;vel=dir*.23
    }
    held.add(key);request()
  })
  window.addEventListener('keyup',e=>{
    if(!visible)return
    const key=e.key.toLowerCase()
    if(!held.delete(key))return
    if(['w','s','arrowup','arrowdown'].includes(key)&&Math.abs(vel)>.05){
      if(Math.abs(pos-keyStart)<.25){
        const goal=clampScene(Math.round(keyStart)+Math.sign(vel),0,6)
        if(goal!==pos)go={from:pos,to:goal,elapsed:0,wait:0,duration:1.75}
      }
    }
    request()
  })
  window.addEventListener('blur',stopInput)
  window.addEventListener('resize',()=>{if(visible)request()})
  let lastWheel=-Infinity
  root.addEventListener('wheel',e=>{
    if(e.target.closest('.mtCart,.mtMenu,.mtRooms,.mtSwitches')||!e.deltaY||e.ctrlKey)return
    e.preventDefault()
    const now=performance.now(),dir=Math.sign(e.deltaY)
    participate();dismiss()
    // A trackpad flick emits a burst. Advance one stop per gesture and allow reversal.
    if(now-lastWheel>225||go&&Math.sign(go.to-go.from)!==dir){
      const base=go&&Math.sign(go.to-go.from)===dir?go.to:pos
      const at=clampScene(dir>0?Math.floor(base+.001)+1:Math.ceil(base-.001)-1,0,6)
      travel(at)
      if(go)go.duration=Math.min(go.duration,1.65*Math.abs(go.to-go.from)+.15)
    }
    lastWheel=now
  },{passive:false})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    dismiss();canvas.setPointerCapture(e.pointerId)
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,aim,used:false}
    canvas.classList.add('dragging')
  })
  canvas.addEventListener('pointermove',e=>{
    const w=root.clientWidth,h=root.clientHeight
    if(flight)return
    if(pointer&&pointer.id===e.pointerId){
      const dx=(e.clientX-pointer.x)/w,dy=(e.clientY-pointer.y)/h
      if(!pointer.used&&Math.abs(dx)+Math.abs(dy)>.012){participate();pointer.used=true}
      if(pos>=2)aim=clampScene(pointer.aim-dx*1.15,-.55,.55)
      else{mouseX=clampScene(-dx*4,-1,1);mouseY=clampScene(dy*4,-1,1)}
    }else if(e.pointerType==='mouse'){
      mouseX=(e.clientX/w-.5)*(pos>=2?1.1:.21);mouseY=(e.clientY/h-.5)*(pos>=2?1:.24)
    }
    request()
  })
  canvas.addEventListener('lostpointercapture',stopInput)
  canvas.addEventListener('pointerleave',()=>{if(!pointer){mouseX=mouseY=0;request()}})
  root.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.mtMenu,.mtMore')){menu.hidden=true;$('.mtMore').setAttribute('aria-expanded','false')}
    if(!e.target.closest('.mtCart,.mtBag')){cart.hidden=true;bag.setAttribute('aria-expanded','false')}
  })
  return {
    resume(){
      visible=true
      if(!mapCam)buildMap()
      if(selected)productPopup()
      if(!cart.hidden)drawCart()
      badgeCount();request()
    },
    pause(){
      visible=false;dismiss();stopInput();go=null;vel=0;prevTime=0
      if(frame)cancelAnimationFrame(frame)
      frame=0
    }
  }
}

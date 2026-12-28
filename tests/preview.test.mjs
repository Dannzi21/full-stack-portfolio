import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {seed,change} from '../src/core.ts'
import {tourElement} from './tour-dom.mjs'
import {buildStore} from '../public/store.js'
import {marketBatches,marketCamera,marketRaster} from '../public/camera.js'

test('store circuits produce valid geometry and the shutter clears the door',()=>{
  const model=buildStore()
  for(let bits=0;bits<32;bits++){
    const sw=Array.from({length:5},(_,i)=>(bits>>i)&1)
    const batches=marketBatches(model,2,sw,[1,0,1,1,1,1])
    const visible=name=>batches.some(b=>b.group.name===name)
    assert.equal(visible('shutter'),!sw[4])
    assert.equal(visible('stock1'),false)
    assert.equal(visible('neon'),!!sw[1])
    assert.equal(visible('lamps'),!!sw[2])
    for(const {group,count} of batches){
      assert.ok(count>0 && count%3===0 && count*8<=group.vertices.length)
    }
  }
})

test('the software renderer can draw every store stop including the roof transition',()=>{
  const model=buildStore(),draw=marketRaster(144,81)
  const interior=[1,1,1,1,1],stock=[1,1,1,1,1,1]
  for(const p of [0,1,1.6,2,3,4,5,6]){
    const cam=marketCamera(p,1440,810)
    const pixels=draw(cam,marketBatches(model,p,interior,stock))
    let area=0
    const colors=new Set()
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]){
      area++
      colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2])
    }
    assert.ok(area>144*81*.075&&colors.size>60,'empty or obstructed view at '+p)
  }
})

// A tiny test double for the DOM adapter. These are component tests, not layout tests.
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.style={};this.dataset={}}
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k]}
  append(...nodes){this.children.push(...nodes)}
  prepend(...nodes){this.children.unshift(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  addEventListener(event,fn){this.handlers[event]=fn}
  showModal(){this.open=true}
  querySelector(selector){
    return this.nodes.find(n=>{
      if(selector.startsWith('.'))return (n.attrs.class||'').split(' ').includes(selector.slice(1))
      if(selector==='[role=alert]')return n.attrs.role==='alert'
      if(selector==='button[type=submit]')return n.tag==='button'&&n.attrs.type==='submit'
      return n.tag===selector
    })
  }
  close(){this.open=false;this.handlers.close?.()}
  get text(){return this.children.map(n=>n instanceof Element?n.text:n).join(' ')}
  get nodes(){return [this,...this.children.filter(n=>n instanceof Element).flatMap(n=>n.nodes)]}
}
const root=fileURLToPath(new URL('../',import.meta.url))
execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root})
const code=readFileSync(new URL('../dist/Portfolio-Preview.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
function openDemo(route,{motion=false,system=false,live=null,sessionOnly=false,tour=false}={}){
  const app=new Element('div'),dialog=new Element('dialog'),storage=new Map()
  const listeners={},animations=[],frames=new Map(),timers=new Map()
  let frameId=0,timerId=0
  const paint={trails:0,paper:0,clears:0}
  const ctx={
    setTransform(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},translate(){},rotate(){},
    clearRect(){paint.clears++},stroke(){paint.trails++},fillRect(){paint.paper++}
  }
  function draw(stamp){
    const queued=Array.from(frames.values())
    frames.clear()
    for(const fn of queued)fn(stamp)
  }
  const preference={matches:system,addEventListener(event,fn){listeners[event]=fn}}
  function make(tag){
    const node=new Element(tag)
    if(tag==='canvas')Object.assign(node,{getContext:()=>ctx,clientWidth:1366,clientHeight:768})
    if(motion){
      node.animate=(frames,options)=>{
        const animation={node,frames,options,cancel(){this.cancelled=true;this.oncancel?.()}}
        animations.push(animation)
        return animation
      }
      node.getBoundingClientRect=()=>({width:100,left:10,right:110,top:45})
    }
    return node
  }
  const trail=make('div'),toast=make('div'),victory=make('dialog'),recap=make('dialog')
  toast.classList={add(){},remove(){}}
  const has=(n,c)=>(n.attrs.class||'').split(' ').includes(c)
  const one=q=>{
    if(q==='#app')return app
    if(q==='#dialog')return dialog
    if(q==='main')return app.nodes.find(n=>n.tag==='main')
    if(q==='.switcher [aria-current]')return app.nodes.find(n=>n.attrs['aria-current'])
    if(q==='.radar polygon')return app.nodes.find(n=>n.tag==='polygon')
    return app.nodes.find(n=>has(n,q.split('.').at(-1)))
  }
  const context={
    window:{scrollTo(){},matchMedia:()=>preference},location:{hash:'#'+route},Node:Element,structuredClone,
    FormData:class {
      constructor(form){this.form=form}
      *[Symbol.iterator](){for(const n of this.form.nodes)if(n.attrs.name&&(n.attrs.type!=='radio'||n.checked))yield [n.attrs.name,n.value??n.attrs.value]}
    },
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{if(sessionOnly)throw new Error();storage.set(k,v)}},
    addEventListener(k,fn){listeners[k]=fn},setInterval(){},setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId},clearTimeout(id){timers.delete(id)},
    performance:{now:()=>0},requestAnimationFrame(fn){frames.set(++frameId,fn);return frameId},
    cancelAnimationFrame(id){frames.delete(id)},
    document:{body:new Element('body'),querySelector:one,
      querySelectorAll:q=>q==='[data-scroll]'?[]:app.nodes.filter(n=>q.split(',').some(s=>has(n,s.split('.').at(-1)))),
      getElementById:id=>({trail,toast,victory,recap})[id]||null,createElement:make,createElementNS:(_,t)=>make(t)}
  }
  if(tour){
    const {root,makeElement,draws}=tourElement(Element)
    const original=context.document.getElementById
    context.document.getElementById=id=>id==='marketTour'?root:id==='app'?app:original(id)
    context.document.body.toggleAttribute=()=>{}
    context.document.createElement=makeElement
    context.window.addEventListener=context.addEventListener
    context.tourRoot=root;context.draws=draws
  }
  if(live){
    context.EventSource=class {constructor(){live.events=this}}
    context.fetch=async url=>({ok:true,json:async()=>({version:live.version,data:live.data[url.slice(5)]})})
  }
  runInNewContext(live?code.replace('window.portable=true','window.portable=false'):code,context)
  const click=label=>{
    const node=app.nodes.find(n=>n.tag==='button'&&(n.text.trim()===label||n.attrs['aria-label']===label))
    assert.ok(node,'Missing button '+label)
    return node.handlers.click()
  }
  const navigate=route=>{context.location.hash='#'+route;listeners.hashchange()}
  return {app,dialog,click,storage,navigate,trail,toast,victory,recap,paint,frames,draw,timers,animations,preference,listeners,body:context.document.body,market:context.tourRoot,draws:context.draws}
}
test('the offline tour opens, disables unstocked products, rings up a basket and returns to the dashboard',async()=>{
  const {market:m,draw,app,navigate,click,storage}=openDemo('shift',{tour:true,system:true})
  const get=q=>m.querySelector(q),tap=q=>get(q).onclick()
  draw(16)
  assert.equal(get('h1').textContent,'Harbor Market')
  assert.equal(get('.mtPins').children.length,5)
  assert.equal(get('.mtSwitches').children.length,5)
  get('.mtSwitches').children[3].onclick()
  get('.mtRooms').children[1].onclick();draw(32)
  assert.equal(get('h1').textContent,'Drinks')
  get('.mtPins').children[0].onclick()
  assert.equal(get('.mtPop .mtAction').disabled,true)
  get('.mtSwitches').children[3].onclick();draw(48)
  tap('.mtPop .mtAction')
  get('.mtRooms').children[3].onclick();draw(64)
  get('.mtPins').children[0].onclick();tap('.mtPop .mtAction')
  tap('.mtBag')
  assert.equal(get('.mtTotal b').textContent,'₪21.50')
  await tap('.mtCart .mtAction')
  assert.equal(get('.mtCart h2').textContent,'Sale recorded')
  const rows=JSON.parse(storage.get('dm-work-2')).shift.shifts.at(-1).sales.slice(-2)
  assert.equal(rows[0].receipt,rows[1].receipt)
  tap('.mtCart .mtAction')
  assert.ok(m.hidden&&!app.hidden&&app.text.includes('2 products'))
  click('Store tour');draw(80)
  assert.ok(!m.hidden&&app.hidden)
  navigate('relay')
  assert.ok(m.hidden&&!app.hidden)
})
test('wheel and key taps advance one stop and the entrance reopens for a walk',()=>{
  const {market:m,draw,draws,listeners}=openDemo('shift',{tour:true})
  let stamp=0
  const advance=n=>{for(let i=0;i<n;i++)draw(stamp+=80)}
  advance(2)
  m.querySelector('.mtSwitches').children[4].onclick()
  m.handlers.wheel({target:{closest:()=>null},deltaY:120,preventDefault(){}})
  advance(35)
  assert.equal(m.querySelector('h1').textContent,'Street')
  listeners.keydown({key:'w',preventDefault(){}});advance(1);listeners.keyup({key:'w'})
  advance(35)
  assert.equal(m.querySelector('h1').textContent,'Drinks')
  assert.equal(m.querySelector('.mtSwitches').children[4].attrs['aria-checked'],'true')
  assert.ok(draws.length>30)
  assert.ok(!m.querySelector('.mtPins').hidden)
})
test('offline retail component renders prices, sale form, stock and history',()=>{
  const {app,dialog,click}=openDemo('shift')
  assert.ok(app.text.includes('₪1,155.00'))
  click('New sale')
  assert.ok(dialog.open&&dialog.text.includes('Confirm sale'))
  dialog.close()
  click('Inventory')
  assert.ok(app.text.includes('Restock'))
  click('Shifts')
  assert.ok(app.text.includes('Export CSV'))
})
test('Shiftboard plots both payment series from the same eight buckets as the sales bars',()=>{
  const {app}=openDemo('shift')
  const trend=app.querySelector('.salesTrend')
  assert.equal(trend.children.length,2)
  const pipes=app.nodes.filter(node=>node.attrs.class==='pipe')
  assert.equal(pipes.length,8)
  for(const [index,line] of trend.children.entries()){
    assert.equal(line.attrs.class,index?'cashLine':'cardLine')
    const coordinates=line.attrs.points.split(' ')
    assert.equal(coordinates.length,8)
    pipes.forEach((pipe,i)=>{
      const height=parseFloat(pipe.children[index].style.height)
      assert.equal(coordinates[i],i*40+','+(41-38*height/100).toFixed(2))
    })
  }
})
test('analytics render all eight transaction intervals and both payment totals',()=>{
  const {app}=openDemo('shift')
  assert.equal(app.nodes.filter(n=>n.attrs.class==='interval').length,8)
  const mix=app.querySelector('.sTrack')
  assert.equal(mix.attrs['aria-label'],'Cash represents 49% of sales.')
  assert.equal(mix.children.length,2)
  assert.equal(app.querySelector('.bars').nodes.filter(n=>n.tag==='button').length,8)
  assert.ok(app.text.includes('Transactions')&&app.text.includes('Avg. sale'))
  assert.ok(app.text.includes('₪565.00')&&app.text.includes('₪590.00'))
})
test('the embedded artwork matches the server assets and every product opens the correct form',()=>{
  const html=readFileSync(root+'dist/Portfolio-Preview.html','utf8')
  const images=[...html.matchAll(/data:image\/webp;base64,([a-z0-9+/=]+)/ig)].map(m=>m[1])
  assert.equal(images.length,2)
  for(const file of ['arena','teams'])assert.ok(images.includes(readFileSync(root+'public/'+file+'.webp','base64')))
  const {app,dialog,click}=openDemo('shift')
  const buttons=app.nodes.filter(n=>n.attrs.class?.startsWith('quickPick '))
  assert.equal(buttons.length,6)
  const arts=['coffee','drop','bread','bar','sandwich','orange']
  for(const [i,button] of buttons.entries()){
    const name='art-'+arts[i]
    assert.ok(button.querySelector('.'+name))
    click(button.attrs['aria-label'])
    assert.ok(dialog.querySelector('.'+name))
    assert.equal(Number(dialog.nodes.find(n=>n.attrs.name==='item').value),i)
    dialog.close()
  }
  click('Inventory')
  assert.equal(app.nodes.filter(n=>n.attrs.class?.includes('sticker art-')).length,6)
})
test('switching the product in a sale updates its picture and price, then records the selected product',async()=>{
  const {app,dialog,click,storage,toast}=openDemo('shift')
  click('Sell Cold brew')
  const form=dialog.querySelector('form')
  const namedItem=name=>form.nodes.find(n=>n.attrs.name===name)
  form.elements={namedItem}
  const select=namedItem('item')
  select.value='1'
  select.form=form
  namedItem('qty').value='2'
  select.handlers.change({currentTarget:select})
  assert.equal(form.querySelector('.sticker').className,'sticker art-drop')
  assert.equal(form.querySelector('b').textContent,'Mineral water')
  assert.match(form.querySelector('output').textContent,/16\.00/)
  await form.handlers.submit({preventDefault(){},currentTarget:form})
  assert.ok(!dialog.open)
  assert.ok(app.text.includes('1,171.00'))
  const state=JSON.parse(storage.get('dm-work-2'))
  assert.equal(state.shift.shifts.at(-1).sales.at(-1).item,1)
  assert.equal(toast.attrs['data-effect'],'receipt')
  assert.ok(toast.textContent.includes(state.shift.products[1].stock+' left'))
})
test('Relay switches from the arena to a waveform mark and confirms the active ticket',async()=>{
  const {app,navigate,click,recap}=openDemo('bracket')
  assert.ok(app.querySelector('.arenaBanner'))
  click('Bracket')
  assert.ok(app.querySelector('.champion'))
  navigate('relay')
  assert.ok(app.querySelector('.rMark'))
  assert.equal(app.querySelector('.sticker'),undefined)
  await click('Resolve')
  assert.ok(!recap.open)
  click('View summary')
  assert.match(recap.text,/2486.*Ticket resolved/)
  recap.close()
})
test('Relay opens its inbox with working search, priority, order and back controls',()=>{
  const {app,click,body}=openDemo('relay')
  assert.equal(body.dataset.key,'relay')
  const rows=()=>app.nodes.filter(n=>n.attrs.class?.split(' ').includes('rCase'))
  assert.equal(rows().length,6)
  const order=app.nodes.find(n=>n.attrs['aria-label']==='Sort tickets')
  order.handlers.change({currentTarget:{value:'oldest'}})
  assert.match(rows()[0].text,/Yara Shah/)
  click('Filter by High')
  assert.equal(rows().length,2)
  const search=q=>app.nodes.find(n=>n.attrs.id==='search').handlers.input({currentTarget:{value:q}})
  search('#2485')
  assert.equal(rows().length,1)
  click('Open ticket 2485 from Omer Cohen')
  assert.ok(app.querySelector('.reading'))
  click('Activity')
  assert.match(app.querySelector('.rActivity').text,/overdue/)
  click('Back to inbox')
  assert.ok(!app.querySelector('.reading'))
  search('does not exist')
  assert.ok(!app.querySelector('.rPane'))
  click('Clear filters')
  assert.equal(rows().length,6)
})
test('Relay separates drafts across tickets and modes, records a reply and updates the history',async()=>{
  const {app,click,storage}=openDemo('relay')
  const input=()=>app.querySelector('textarea')
  const type=value=>input().handlers.input({currentTarget:{value}})
  type('Please check the pairing code.')
  click('Internal note')
  assert.equal(input().value,'')
  type('For the team only')
  click('Open ticket 2485 from Omer Cohen')
  assert.equal(input().value,'')
  click('Open ticket 2486 from Maya Levi')
  assert.equal(input().value,'Please check the pairing code.')
  click('Activity')
  click('Conversation')
  assert.equal(input().value,'Please check the pairing code.')
  await input().handlers.keydown({ctrlKey:true,key:'Enter',preventDefault(){}})
  const updated=JSON.parse(storage.get('dm-work-2')).relay.tickets[0]
  assert.equal(updated.status,'Waiting')
  assert.equal(updated.messages.at(-1).text,'Please check the pairing code.')
  click('Internal note')
  assert.equal(input().value,'For the team only')
  await click('Save note')
  click('Activity')
  assert.match(app.querySelector('.sideCounts').text,/1 Replies.*2 Notes/)
  assert.match(app.querySelector('.rActivity').text,/Internal note added.*Reply recorded/)
})
test('editing a filtered priority keeps the right customer visible',async()=>{
  const {app,click}=openDemo('relay')
  click('Filter by Urgent')
  const selector=app.nodes.find(n=>n.attrs['aria-label']==='Ticket priority')
  await selector.handlers.change({currentTarget:{value:'Normal'}})
  assert.match(app.querySelector('.rPane').text,/2486.*Normal/)
  click('Activity')
  assert.match(app.querySelector('.rActivity').text,/Priority changed to Normal/)
})
test('the dashboard shows current numbers and opens the scoring form from Up next',()=>{
  const {app,dialog,click}=openDemo('bracket')
  assert.equal(app.querySelector('.aSky').children.length,16)
  assert.equal(app.nodes.find(n=>n.attrs.class==='radarTicks').children.length,72)
  assert.ok(app.text.includes('3 of 7 matches'))
  assert.ok(app.text.includes('2 ready'))
  assert.ok(app.nodes.some(n=>n.tag==='polygon'))
  click('Report result for 4 Drift vs Solstice')
  assert.ok(dialog.text.includes('Save result'))
})
test('the customer overview derives reply and note counts from ticket history',()=>{
  const {app,click}=openDemo('relay')
  const totals=()=>app.nodes.find(n=>n.attrs.class==='sideCounts').text
  click('Activity')
  assert.match(totals(),/0 Replies.*1 Notes/)
  click('Waiting')
  click('Activity')
  assert.match(totals(),/1 Replies.*0 Notes/)
})
test('the tournament exposes only valid matches and computes standings',()=>{
  const {app,dialog,click}=openDemo('bracket')
  assert.ok(app.text.includes('Orbit Invitational'))
  assert.ok(app.text.includes('Match results')&&app.text.includes('Up next'))
  click('Bracket')
  assert.equal(app.nodes.filter(n=>n.attrs.class==='match ready').length,2)
  click('Report result for 4 Drift vs Solstice')
  assert.ok(dialog.text.includes('Save result'))
  dialog.close()
  click('Standings')
  assert.ok(app.text.includes('Round diff.'))
})
test('support ticket can be resolved, reopened and filtered with local persistence',async()=>{
  const {app,click,storage,recap}=openDemo('relay')
  assert.ok(app.text.includes('Maya Levi'))
  await click('Resolve')
  recap.close()
  assert.ok(app.text.includes('Reopen'))
  assert.equal(JSON.parse(storage.get('dm-work-2')).relay.tickets[0].status,'Resolved')
  await click('Reopen')
  click('Waiting')
  assert.ok(app.text.includes('Replied on time'))
  click('Internal note')
  assert.ok(app.text.includes('Save note'))
  click('Resolved')
  assert.ok(app.text.includes('Refund status confirmed'))
})
test('project cuts respect direction and cancel any interrupted animation',()=>{
  const {navigate,animations,trail,click,app}=openDemo('shift',{motion:true})
  assert.ok(animations.some(a=>a.node.attrs.class==='pipe'))
  assert.equal(trail.children.length,0)
  navigate('bracket')
  const comet=()=>animations.filter(a=>a.node.className==='comet').at(-1)
  const first=comet()
  assert.match(first.frames[0].transform,/translate3d\(-64vw/)
  assert.equal(trail.children.filter(n=>n.className==='glint').length,12)
  assert.ok(animations.some(a=>a.node.tag==='main'&&a.frames[0].clipPath))
  navigate('shift')
  assert.ok(first.cancelled)
  assert.match(comet().frames[0].transform,/translate3d\(64vw/)
  assert.equal(trail.children.length,13)
  click('Inventory')
  assert.ok(app.text.includes('Restock'))
  assert.equal(trail.children.length,1)
  assert.equal(trail.children[0].className,'tabPop')
  assert.ok(animations.every(a=>a.options.duration<=700))
})
test('the local toggle stops an active project change and persists the choice',()=>{
  const {navigate,animations,click,trail,storage,body}=openDemo('shift',{motion:true})
  navigate('bracket')
  click('Reduce motion')
  assert.equal(body.dataset.motion,'off')
  assert.equal(storage.get('dm-reduce-motion'),'1')
  assert.equal(trail.children.length,0)
  assert.ok(animations.every(a=>a.cancelled))
  const count=animations.length
  navigate('relay')
  click('Waiting')
  assert.equal(animations.length,count)
  click('Enable motion')
  click('Internal note')
  assert.ok(animations.length>count)
  assert.equal(trail.children.length,0)
  assert.ok(animations.at(-1).node.attrs.class.includes('rCompose'))
})
test('system preference wins and can change without a reload',()=>{
  const {navigate,animations,preference,listeners,body,trail}=openDemo('shift',{motion:true,system:true})
  navigate('relay')
  assert.equal(animations.length,0)
  preference.matches=false
  listeners.change()
  navigate('bracket')
  assert.equal(body.dataset.motion,'on')
  assert.ok(animations.length)
  preference.matches=true
  listeners.change()
  assert.equal(body.dataset.motion,'off')
  assert.equal(trail.children.length,0)
})

test('Bracket replays winners without modifying storage',()=>{
  const {app,body,click,victory,storage,frames,paint,draw,navigate}=openDemo('bracket',{motion:true})
  assert.equal(body.dataset.key,'bracket')
  assert.ok(app.querySelector('.arenaBanner'))
  const before=[...storage]
  click('Replay win')
  assert.ok(victory.open)
  assert.equal(victory.querySelector('.vName').textContent,'Onyx')
  assert.ok(victory.querySelector('.vStage').querySelector('.vSeal').querySelector('.squad4'))
  assert.equal(victory.querySelector('.vTitle').textContent,'Victory')
  draw(430)
  assert.equal(paint.trails,100)
  draw(980)
  assert.ok(paint.paper>0)
  victory.querySelector('.vContinue').handlers.click()
  assert.equal(frames.size,0)
  assert.ok(!victory.open)
  click('Replay match 2 Glitch vs Volt Crew')
  assert.equal(victory.querySelector('.vName').textContent,'Volt Crew')
  assert.equal(victory.querySelector('.takesMatch').querySelector('.vClub').textContent,'Volt Crew')
  assert.equal(victory.querySelector('.takesMatch').querySelector('.vPoints').textContent,'3')
  victory.close()
  assert.equal(frames.size,0)
  assert.equal(victory.children.length,0)
  click('Bracket')
  click('Replay match 1 Neon Fox vs Apex Club')
  assert.equal(victory.querySelector('.vName').textContent,'Neon Fox')
  navigate('relay')
  assert.ok(!victory.open)
  assert.equal(frames.size,0)
  assert.deepEqual([...storage],before)
})
async function submitScore(dialog,pair){
  const f=dialog.querySelector('form')
  const options=f.nodes.filter(n=>n.attrs.type==='radio')
  assert.deepEqual(options.map(o=>o.attrs.value),['3,0','3,1','3,2','0,3','1,3','2,3'])
  options.find(o=>o.attrs.value===pair).checked=true
  await f.handlers.submit({preventDefault(){},currentTarget:f})
}
test('saving a result advances the winning team and only the grand final has the gold celebration',async()=>{
  const {app,dialog,click,victory,storage,paint,draw,frames,timers}=openDemo('bracket',{motion:true})
  const play=async(label,pair,winner,final=false)=>{
    click('Report result for '+label)
    assert.ok(dialog.open&&!victory.open)
    await submitScore(dialog,pair)
    assert.ok(!dialog.open&&victory.open)
    assert.equal(victory.querySelector('.vName').textContent,winner)
    assert.equal(!!victory.querySelector('.vFinal'),final)
    assert.equal(victory.querySelector('.vTitle').textContent,final?'Champions':'Victory')
    assert.deepEqual(JSON.parse(storage.get('dm-work-2')).bracket.matches[Number(label[0])-1].score,pair.split(',').map(Number))
    const timer=[...timers.values()].find(t=>t.ms===(final?6300:4250))
    assert.ok(timer)
    if(final){
      draw(435)
      assert.equal(paint.trails,165)
      for(let i=600;i<5600;i+=150)draw(i)
      assert.ok(paint.paper>220)
      draw(5850)
      assert.equal(frames.size,0)
    }
    timer.fn()
    assert.ok(!victory.open&&frames.size===0)
  }
  await play('4 Drift vs Solstice','0,3','Solstice')
  await play('5 Neon Fox vs Volt Crew','3,1','Neon Fox')
  await play('6 Onyx vs Solstice','2,3','Solstice')
  await play('7 Neon Fox vs Solstice','3,2','Neon Fox',true)
  assert.ok(app.querySelector('.aCrowned').text.includes('Neon Fox'))
  assert.equal(app.nodes.filter(n=>n.attrs.class==='resultLine').length,7)
  assert.ok(!app.querySelector('.aDuel'))
  const before=storage.get('dm-work-2')
  click('Replay final')
  assert.ok(victory.querySelector('.vFinal'))
  assert.equal(storage.get('dm-work-2'),before)
})
test('a rejected score never triggers a victory',async()=>{
  const {dialog,victory,click,storage}=openDemo('bracket')
  click('Report result for 4 Drift vs Solstice')
  const form=dialog.querySelector('form')
  const option=form.querySelector('input')
  option.value='3,3'
  option.checked=true
  await form.handlers.submit({preventDefault(){},currentTarget:form})
  assert.ok(dialog.open&&!victory.open)
  assert.ok(form.querySelector('[role=alert]').textContent.includes('Best of five'))
  assert.ok(!storage.has('dm-work-2'))
})
test('a reduced-motion victory keeps the name and score without animating',()=>{
  const {click,frames,timers,victory}=openDemo('bracket',{motion:true,system:true})
  click('Replay win')
  assert.ok(victory.open)
  assert.equal(victory.querySelector('.vName').textContent,'Onyx')
  assert.equal(victory.querySelector('.vPoints').textContent,'3')
  assert.equal(frames.size,0)
  assert.ok([...timers.values()].some(t=>t.ms===3500))
})

test('live spectators see a new result once and score entry stays uninterrupted',async()=>{
  const live={data:seed(),version:0}
  const {victory,click,dialog,app,navigate}=openDemo('bracket',{motion:true,live})
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(app.querySelector('.arenaBanner')&&!victory.open)
  const deliver=matchId=>live.events.onmessage({data:JSON.stringify({key:'bracket',version:live.version,matchId})})
  async function score(id){
    live.data=change(live.data,'bracket',{action:'score',id,x:3,y:0})
    live.version++
    await deliver(id)
  }
  await score(3)
  assert.ok(victory.open)
  assert.equal(victory.querySelector('.vName').textContent,'Drift')
  victory.close()
  await deliver(3)
  assert.ok(!victory.open)
  click('Report result for 5 Neon Fox vs Volt Crew')
  await score(5)
  assert.ok(dialog.open&&!victory.open)
  assert.ok(app.text.includes('5 of 7 matches'))
  dialog.close()
  navigate('relay')
  await score(4)
  assert.ok(!victory.open)
  navigate('bracket')
  await score(6)
  assert.ok(victory.querySelector('.vFinal'))
})

async function submitDialog(dialog,values={}){
  const form=dialog.querySelector('form')
  assert.ok(dialog.open&&form)
  for(const [name,value] of Object.entries(values)){
    const input=form.nodes.find(n=>n.attrs.name===name)
    assert.ok(input,'Missing form field '+name)
    input.value=value
  }
  await form.handlers.submit({preventDefault(){},currentTarget:form})
}
test('Harbor Market opens by default, prints a saved receipt and records incoming stock',async()=>{
  const {body,app,click,toast,storage,dialog}=openDemo('')
  assert.equal(body.dataset.key,'shift')
  assert.ok(app.querySelector('.sCounter'))
  click('Sell Cold brew')
  await submitDialog(dialog,{qty:'2',method:'cash'})
  assert.equal(toast.attrs['data-effect'],'receipt')
  assert.match(toast.textContent,/Cold brew.*32\.00\nCash/)
  assert.match(app.querySelector('.revenue').text,/1,187\.00/)
  const saved=JSON.parse(storage.get('dm-work-2')).shift
  const left=saved.products[0].stock
  assert.ok(toast.textContent.includes(left+' left'))
  click('Inventory')
  click('Restock')
  await submitDialog(dialog,{qty:'18'})
  assert.equal(toast.attrs['data-effect'],'stock')
  assert.match(toast.textContent,/Cold brew/)
  assert.equal(JSON.parse(storage.get('dm-work-2')).shift.products[0].stock,left+18)
})
test('balanced closing stamps a statement, history can replay it, and opening a new shift resets totals',async()=>{
  const {click,storage,recap,app,dialog,toast}=openDemo('shift')
  click('Close shift')
  await submitDialog(dialog,{note:''})
  assert.ok(!dialog.open&&recap.open)
  assert.equal(recap.querySelector('.sSeal').text.trim(),'Balanced')
  assert.match(recap.text,/Drawer balanced.*1,155\.00.*1,065\.00/)
  const before=storage.get('dm-work-2')
  recap.querySelector('button').handlers.click()
  click('Shifts')
  click('View summary')
  assert.match(recap.text,/Drawer balanced/)
  assert.equal(storage.get('dm-work-2'),before)
  recap.close()
  click('Open shift')
  await submitDialog(dialog,{float:'500.00',name:'Daniel M.'})
  assert.equal(toast.attrs['data-effect'],'open')
  click('Overview')
  assert.match(app.querySelector('.revenue').text,/0\.00/)
})
test('a rejected close stays editable and a short or over drawer is flagged for review',async()=>{
  for(const [cash,label] of [['1060','short'],['1070','over']]){
    const {click,dialog,recap}=openDemo('shift')
    click('Close shift')
    await submitDialog(dialog,{counted:cash,note:''})
    assert.ok(!recap.open&&dialog.open)
    assert.match(dialog.querySelector('[role=alert]').textContent,/cash discrepancy/)
    await submitDialog(dialog,{note:'Second count checked.'})
    assert.ok(recap.querySelector('.flagged')&&recap.querySelector('.sSeal').text.includes('Review'))
    assert.ok(recap.text.includes('5.00 '+label))
    assert.ok(recap.text.includes('Second count checked.'))
  }
})
test('Relay uses customer initials and keeps resolution details available without interrupting work',async()=>{
  const {click,app,recap,toast,storage,navigate}=openDemo('relay',{motion:true})
  assert.equal(app.querySelector('.rList').querySelector('.rAvatar').text,'ML')
  assert.equal(app.querySelector('.rTranscript').querySelector('.rAvatar').text,'ML')
  app.querySelector('textarea').handlers.input({currentTarget:{value:'The reader is connected again.'}})
  await click('Record reply')
  assert.equal(toast.attrs['data-effect'],'saved')
  await click('Resolve')
  assert.equal(toast.attrs['data-effect'],'resolved')
  assert.ok(!recap.open&&app.querySelector('.rClosed'))
  const before=storage.get('dm-work-2')
  click('View summary')
  assert.ok(recap.open&&recap.querySelector('.rCheck'))
  assert.match(recap.text,/2486.*Ticket resolved.*1.*Replied on time/)
  assert.equal(storage.get('dm-work-2'),before)
  navigate('bracket')
  assert.ok(!recap.open&&!recap.children.length&&app.querySelector('.arenaBanner'))
})
test('reduced motion preserves the summary and no-reply outcome without a signal animation',async()=>{
  const {click,animations,recap,body}=openDemo('relay',{motion:true,system:true})
  await click('Resolve')
  click('View summary')
  assert.equal(body.dataset.motion,'off')
  assert.equal(animations.length,0)
  assert.match(recap.text,/Ticket resolved.*No reply/)
})
test('the preview explains temporary storage and still shows both effects when browser writes are blocked',async()=>{
  const {app,storage,dialog,click,recap,toast,navigate}=openDemo('',{sessionOnly:true})
  click('Sell Orange juice')
  await submitDialog(dialog,{qty:'1',method:'card'})
  assert.ok(app.querySelector('.sessionNotice'))
  assert.equal(toast.attrs['data-effect'],'receipt')
  assert.ok(app.text.includes('1,169.50'))
  navigate('relay')
  await click('Resolve')
  assert.ok(!recap.open&&app.querySelector('.rClosed'))
  assert.equal(storage.size,0)
})
test('sales breakdowns and the full transaction list read the same ledger without writing',()=>{
  const {app,dialog,click,storage}=openDemo('shift')
  let gross=0
  for(const interval of app.querySelector('.bars').children){
    interval.handlers.click()
    assert.ok(dialog.open)
    assert.match(dialog.text,/Cash.*Card.*Total/)
    gross+=Math.round(Number(dialog.querySelector('.amount').text.replace(/[^0-9.]/g,''))*100)
    dialog.close()
  }
  assert.equal(gross,115500)
  click('View all')
  assert.equal(dialog.querySelector('.sList').children.length,56)
  assert.equal(storage.size,0)
})

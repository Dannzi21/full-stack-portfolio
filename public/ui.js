import {paths} from './icons.js'
import {seed,change,projects} from './core.js'
import {transition,openMotion,accent} from './motion.js'
import {showVictory,endVictory} from './victory.js'

export const portable=!!window.portable
export const state={key:'shift',data:seed(),version:{shift:0,bracket:0,relay:0},
  shiftPage:'Overview',cupPage:'Overview',filter:'All',selected:2486,query:'',note:false,
  draft:{},openThread:false,relayTab:'Conversation',priorityFilter:'',ticketOrder:'latest',
  busy:false,online:false,loaded:portable,sessionOnly:false}

const app=document.querySelector('#app'),dialog=document.querySelector('#dialog')
const recap=document.getElementById('recap')
const usingReact=!!(window.React && window.ReactDOM)
const roots=usingReact?[ReactDOM.createRoot(app),ReactDOM.createRoot(dialog),ReactDOM.createRoot(recap)]:[]
let view,modalView,noticeTimer,recapTimer,afterSave
// React is used with installed dependencies. The portable file reuses the same
// component functions with a small native DOM adapter to work without downloads.
export function h(tag,props,...children){
  const attrs=props||{}
  const kids=children.flat(Infinity).filter(x=>x!==false&&x!=null)
  if(usingReact)return React.createElement(tag,attrs,...kids)
  const svg=['svg','path','line','polyline','rect','circle','text','g','polygon','ellipse'].includes(tag)
  const el=svg?document.createElementNS('http://www.w3.org/2000/svg',tag):document.createElement(tag)
  for(const [key,val] of Object.entries(attrs)){
    if(key==='key'||val===false||val==null)continue
    if(key==='style')Object.assign(el.style,val)
    else if(key.startsWith('on'))el.addEventListener(key.slice(2).toLowerCase(),val)
    else if(key==='className')el.setAttribute('class',val)
    else if(key==='defaultValue')continue
    else if(key==='htmlFor')el.setAttribute('for',val)
    else el.setAttribute(svg&&!['viewBox','preserveAspectRatio'].includes(key)?key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()):key,val===true?'':val)
  }
  el.append(...kids.map(k=>k instanceof Node?k:String(k)))
  if(attrs.defaultValue!=null)el.value=attrs.defaultValue
  return el
}
export const box=(cls,...kids)=>h('div',{className:cls},...kids)
export const span=(cls,...kids)=>h('span',{className:cls},...kids)
export const icon=(name,size=18)=>h('svg',{viewBox:'0 0 24 24',width:size,height:size,fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':'true'},h('path',{d:paths[name]}))
export const btn=(cls,callback,...kids)=>h('button',{type:'button',className:cls,onClick:callback},...kids)
export const ibtn=(name,title,fn)=>h('button',{type:'button',title,'aria-label':title,className:'iconbtn',onClick:fn},icon(name))
export const field=(label,name,opt={})=>h('label',{className:'field'},span('',label),h('input',{name,required:true,autoComplete:'off',...opt}))
export const area=(label,name,opt={})=>h('label',{className:'field'},span('',label),h('textarea',{name,rows:3,maxLength:1600,required:true,...opt}))
export const select=(label,name,options,value,onChange)=>h('label',{className:'field'},span('',label),h('select',{name,defaultValue:value,onChange},options.map(([v,l])=>h('option',{value:v},l))))
export const hourText=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
export const initials=name=>name.split(/\s+/).map(n=>n[0]).slice(0,2).join('').toUpperCase()
export const badge=(label,c='')=>span('badge '+c,span('dot'),label)
export const about=(title,description,rows)=>modal(title,'',null,h('p',{className:'summary'},description),rows.map(([heading,detail])=>box('explainer',h('strong',null,heading),h('p',null,detail))))
export function notify(message,kind='') {
  const toast=document.getElementById('toast')
  clearTimeout(noticeTimer)
  toast.removeAttribute?.('data-effect')
  if(kind){
    // Restart the print even when two identical sales arrive in succession.
    void toast.offsetWidth
    toast.setAttribute('data-effect',kind)
  }
  toast.textContent=message
  toast.classList.add('visible')
  noticeTimer=setTimeout(()=>toast.classList.remove('visible'),3000)
}
export function endRecap(){
  clearTimeout(recapTimer)
  if(recap?.open)recap.close()
}
recap?.addEventListener('close',()=>{
  if(recap.open)return
  clearTimeout(recapTimer)
  if(usingReact)roots[2].render(null)
  else recap.replaceChildren()
})
export function showRecap(content,duration=0){
  if(!recap)return
  endRecap()
  document.getElementById('toast').classList.remove('visible')
  if(usingReact)ReactDOM.flushSync(()=>roots[2].render(content))
  else recap.replaceChildren(content)
  recap.showModal()
  if(duration)recapTimer=setTimeout(endRecap,duration)
}
let postRender
export function render(){
  const active=document.activeElement
  const id=active?.id, start=active?.selectionStart, end=active?.selectionEnd
  const saved=[...document.querySelectorAll('[data-scroll]')].map(el=>[el.id,el.scrollTop,el.scrollLeft])
  if(usingReact)ReactDOM.flushSync(()=>roots[0].render(h(view)))
  else app.replaceChildren(view())
  postRender?.()
  for(const [k,y,x] of saved)document.getElementById(k)?.scrollTo(x,y)
  const next=id&&document.getElementById(id)
  if(next&&next!==active){
    next.focus({preventScroll:true})
    if(start!=null)next.setSelectionRange(start,end)
  }
}
export function pick(next){
  // Only intentional navigation triggers an entrance. Typing and server sync stay still.
  let kind='',dir=1
  const sections={shiftPage:['Overview','Inventory','Shifts'],cupPage:['Overview','Bracket','Standings'],filter:['All','Open','Waiting','Resolved']}
  for(const [field,order] of Object.entries(sections)){
    if(field in next&&next[field]!==state[field]){
      kind=field==='filter'?'filter':'page'
      dir=order.indexOf(next[field])>order.indexOf(state[field])?1:-1
    }
  }
  if(!kind&&(('priorityFilter' in next&&next.priorityFilter!==state.priorityFilter)||
    ('ticketOrder' in next&&next.ticketOrder!==state.ticketOrder)))kind='filter'
  if(!kind&&'relayTab' in next&&next.relayTab!==state.relayTab){
    kind='relayTab';dir=next.relayTab==='Activity'?1:-1
  }
  if(!kind&&(('selected' in next&&next.selected!==state.selected)||('openThread' in next&&next.openThread!==state.openThread))){
    kind='ticket'
    dir=next.openThread?1:-1
  }
  if(!kind&&'note' in next&&next.note!==state.note){kind='composer';dir=next.note?1:-1}
  Object.assign(state,next)
  render()
  if(kind)transition(kind,state.key,dir)
}
export function hide(){dialog.close()}
dialog.addEventListener('close',()=>{if(usingReact)roots[1].render(null);else dialog.replaceChildren()})
dialog.addEventListener('click',e=>{if(e.target===dialog)hide()})
export function modal(title,cta,submit,...body){
  const onSubmit=async e=>{
    e.preventDefault()
    const f=e.currentTarget
    const error=f.querySelector('[role=alert]')
    const button=f.querySelector('button[type=submit]')
    if(state.busy||!submit)return
    button.disabled=true
    error.textContent=''
    try{
      const action=submit(Object.fromEntries(new FormData(f)))
      if(action)await commit(action,hide)
      else hide()
    }catch(ex){error.textContent=ex.message}
    finally{button.disabled=false}
  }
  modalView=()=>h('form',{onSubmit,className:'modalBody'},
    box('row between',h('h2',{id:'dlgTitle'},title),ibtn('close','Close window',hide)),
    ...body,box('formError',h('div',{role:'alert'})),
    cta&&box('row end',btn('btn ghost',hide,'Cancel'),h('button',{className:'btn primary',type:'submit'},cta)))
  if(usingReact)ReactDOM.flushSync(()=>roots[1].render(h(modalView)))
  else dialog.replaceChildren(modalView())
  dialog.showModal()
  openMotion(dialog)
  dialog.querySelector('input,textarea,select')?.focus()
}

export async function refresh(key){
  const res=await fetch('/api/'+key)
  if(!res.ok)throw new Error('Unable to read the workspace.')
  const {version,data}=await res.json()
  const changed=version>state.version[key]
  if(version>=state.version[key]){state.version[key]=version;state.data[key]=data}
  return changed
}
export async function commit(command,onCommitted){
  if(state.busy)throw new Error('Please wait while the previous change saves.')
  const key=state.key
  state.busy=true
  try{
    if(portable){
      const next=change(state.data,key,command)
      try{
        localStorage.setItem('dm-work-2',JSON.stringify(next))
        state.sessionOnly=false
      }catch{state.sessionOnly=true}
      state.data=next
    }else{
      const res=await fetch('/api/'+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:state.version[key],command})})
      const payload=await res.json()
      if(res.status===409){await refresh(key);render()}
      if(!res.ok)throw new Error(payload.error)
      if(payload.version>=state.version[key]){state.version[key]=payload.version;state.data[key]=payload.data}
    }
    if(command.action==='reset'){
      if(key==='shift')state.shiftPage='Overview'
      if(key==='bracket')state.cupPage='Overview'
      if(key==='relay')Object.assign(state,{query:'',filter:'All',selected:2486,draft:{},openThread:false,note:false,relayTab:'Conversation',priorityFilter:'',ticketOrder:'latest'})
    }
    if(command.action==='create')Object.assign(state,{query:'',selected:state.data.relay.tickets[0].id,filter:'All',note:false,openThread:true,relayTab:'Conversation',priorityFilter:'',ticketOrder:'latest'})
    if(command.action==='priority'&&state.priorityFilter!==command.priority)state.priorityFilter=''
    if(key==='relay'&&command.id!=null)state.selected=command.id
    if(command.action==='new'||command.action==='start')state.cupPage='Bracket'
    if(['resolve','reopen','reply','note'].includes(command.action))state.filter='All'
    if(['reply','note'].includes(command.action))delete state.draft[command.id+'-'+command.action]
    render()
    onCommitted?.()
    if(state.key===key){
      if(['new','start','reset'].includes(command.action))transition('page',key)
      else accent(command.action)
      if(command.action==='score'&&key==='bracket')showVictory(state.data.bracket,command.id)
      afterSave?.(key,command)
    }
  }finally{state.busy=false}
}
export const run=c=>commit(c).catch(e=>notify(e.message))
export function boot(component,feedback,afterRender){
  postRender=afterRender
  afterSave=feedback
  view=component
  let initial=true
  const route=()=>{
    const previous=state.key
    const hash=location.hash.slice(1)
    endVictory()
    endRecap()
    document.getElementById('toast').classList.remove('visible')
    state.key=projects.includes(hash)?hash:'shift'
    document.body.dataset.key=state.key
    document.title=({shift:'Shiftboard',bracket:'Bracket',relay:'Relay'})[state.key]+' · Daniel Marchevski'
    if(dialog.open)hide()
    render();window.scrollTo(0,0)
    if(state.loaded&&(initial||state.key!==previous))transition(initial?'intro':'project',state.key,projects.indexOf(state.key)>=projects.indexOf(previous)?1:-1)
    initial=false
  }
  if(portable){
    try{const saved=JSON.parse(localStorage.getItem('dm-work-2'));if(saved&&projects.every(k=>saved[k]))state.data=saved}catch{}
  }else{
    const init=()=>Promise.all(projects.map(refresh)).then(()=>pick({loaded:true})).catch(()=>notify('Unable to connect. Reload to retry.'))
    const events=new EventSource('/api/events')
    const watching=()=>state.key==='bracket'&&state.loaded&&!document.hidden&&
      !state.busy&&!dialog.open&&!document.getElementById('victory').open
    events.onopen=()=>{state.online=true;init()}
    events.onerror=()=>pick({online:false})
    events.onmessage=async e=>{
      const {key,version,matchId}=JSON.parse(e.data)
      if(version>state.version[key]){
        // The score submitter has its own reveal. Only show this one to idle spectators.
        const spectator=key==='bracket'&&Number.isInteger(matchId)&&watching()
        try{
          const changed=await refresh(key)
          render()
          if(spectator&&changed&&watching()&&state.version.bracket===version)showVictory(state.data.bracket,matchId)
        }catch{notify('Sync interrupted. Reload to retry.')}
      }
    }
    init()
  }
  addEventListener('hashchange',route)
  route()
  setInterval(()=>{
    if(state.key==='relay'&&state.loaded&&!dialog.open&&!document.hidden&&
       !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))render()
  },30000)
}

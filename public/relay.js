import {state,h,box,span,btn,icon,modal,pick,field,select,area,hourText,initials,run,notify,showRecap,endRecap} from './ui.js'
import {due,targets} from './core.js'

const priorities=['Urgent','High','Normal']
const folders=[['All','inbox'],['Open','relay'],['Waiting','clock'],['Resolved','done']]
const lastTime=t=>t.messages.at(-1).time
const relayDate=time=>new Date(time).toLocaleDateString('en-US',{month:'short',day:'numeric'})
const timeSpan=mins=>{
  const m=Math.abs(mins)
  if(m>=1440)return Math.floor(m/1440)+'d '+Math.floor(m%1440/60)+'h'
  return m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'')
}
function newTicket(){
  modal('New ticket','Create ticket',v=>({action:'create',...v}),
    field('Customer name','name',{maxLength:48}),field('Subject','title',{maxLength:90}),
    select('Priority','priority',priorities.map(p=>[p,p]),'Normal'),area('Customer message','text'))
}
function relayMark(){
  return h('svg',{className:'rMark',width:33,height:33,viewBox:'0 0 34 34','aria-hidden':'true'},
    [8,17,25,17,10].map((l,i)=>h('rect',{x:i*6.3+2,y:(34-l)/2,width:4.4,height:l,rx:2.2,fill:i<3?'#acc5ff':'#6c8cff'})))
}
function person(t){
  return h('span',{className:'rAvatar tone'+t.id%6,'aria-hidden':'true'},initials(t.name).toUpperCase())
}
function urgency(t,now){
  const mins=due(t,now)
  const answered=t.messages.some(m=>m.kind==='reply')
  const paused=!answered&&t.status==='Resolved'
  const tone=paused?'quiet':answered?(mins>=0?'good':'late'):mins<=0?'late':mins<=30?'soon':'good'
  const label=paused?'Closed without reply':answered?(mins<0?'Replied late':'Replied on time'):
    mins===0?'Due now':timeSpan(mins)+(mins<0?' overdue':' left')
  return {mins,answered,paused,label,tone}
}
const priorityIcon=p=>span('rStrength '+p,...[1,2,3].map(()=>h('i')))
function switchQueue(next){
  pick({openThread:false,note:false,relayTab:'Conversation',...next})
  for(const id of ['caseList','msgThread']){const el=document.getElementById(id);if(el)el.scrollTop=0}
}
function chooseTicket(t){
  pick({selected:t.id,openThread:true,note:false,relayTab:'Conversation'})
  const el=document.getElementById('msgThread')
  if(el)el.scrollTop=0
}
function queueChart(tickets,now){
  // Equal rolling intervals. A ticket is counted once, at creation.
  const bins=Array(16).fill(0)
  for(const t of tickets){
    const index=15-Math.floor((now-t.messages[0].time)/1800000)
    if(index>=0&&index<16)bins[index]++
  }
  const total=bins.reduce((n,x)=>n+x,0),max=Math.max(...bins,1)
  return box('rVolume',box('rSpread',span('','Last 8 hours'),h('b',null,total+' new')),
    h('svg',{viewBox:'0 0 160 44',role:'img','aria-label':total+' tickets received in the last eight hours'},
      bins.map((n,i)=>{
        const height=n?8+32*n/max:3
        return h('rect',{x:i*10+1,y:42-height,width:6,height,rx:2,fill:!n?'#38415c':i>11?'#a9bfff':'#748bcd'})
      })))
}
function navigation(tickets,now){
  const filterByPriority=p=>switchQueue({priorityFilter:p})
  return h('aside',{className:'rNav','aria-label':'Relay navigation'},
    box('rBrand',relayMark(),'Relay'),
    btn('rNew',newTicket,icon('plus',17),'New ticket'),
    box('rFolders',h('h3',null,'Inbox'),
      folders.map(([name,symbol])=>h('button',{type:'button',id:'folder-'+name,'aria-label':name,
        'aria-pressed':String(state.filter===name),onClick:()=>switchQueue({filter:name,query:'',priorityFilter:''})},
        icon(symbol,17),name,span('rCount',tickets.filter(t=>name==='All'||t.status===name).length)))),
    box('rLevels',h('h3',null,'Priority'),
      priorities.map(name=>h('button',{type:'button',id:'filter-'+name,'aria-label':'Filter by '+name,
        'aria-pressed':String(state.priorityFilter===name),onClick:()=>filterByPriority(state.priorityFilter===name?'':name)},
        priorityIcon(name),name))),
    box('rCompactPriority',icon('filter',16),
      h('select',{key:state.priorityFilter,'aria-label':'Filter by priority',defaultValue:state.priorityFilter,onChange:e=>filterByPriority(e.currentTarget.value)},
        h('option',{value:''},'All priorities'),priorities.map(p=>h('option',{value:p},p)))),
    queueChart(tickets,now),
    box('rAgent',span('rAvatar agent','DM'),box('',h('b',null,'Daniel M.'),span('','Support team'))))
}
function ticketRow(t,current){
  return h('button',{className:'rCase'+(current?' selected':''),id:'case-'+t.id,type:'button',
    'aria-label':'Open ticket '+t.id+' from '+t.name,'aria-current':current?'true':undefined,onClick:()=>chooseTicket(t)},
    person(t),span('rSummary',span('rSpread',h('b',null,t.name),h('time',null,hourText(lastTime(t)))),
      span('rSubject',t.title),
      span('rMini',priorityIcon(t.priority),t.priority,span('rPin '+t.status),t.status)))
}
function inbox(list,t){
  const order=state.ticketOrder
  const title=state.filter==='All'?'All tickets':state.filter
  return h('section',{className:'rInbox','aria-label':'Ticket list'},
    box('rInboxHead',box('rSpread',h('h1',null,title,span('',list.length)),
      box('rOrder',icon('sort',15),span('',{latest:'Latest',oldest:'Oldest',priority:'Priority'}[order]),
        h('select',{'aria-label':'Sort tickets',defaultValue:order,onChange:e=>switchQueue({ticketOrder:e.currentTarget.value})},
          h('option',{value:'latest'},'Latest activity'),h('option',{value:'oldest'},'Oldest activity'),h('option',{value:'priority'},'Highest priority')))),
      box('rSearch',icon('search',16),h('input',{key:state.query?'typing':'empty',type:'search',id:'search',defaultValue:state.query,
        'aria-label':'Search tickets',placeholder:'Search name, subject or ID',onInput:e=>switchQueue({query:e.currentTarget.value})})),
      state.priorityFilter&&btn('rChip',()=>switchQueue({priorityFilter:''}),state.priorityFilter,icon('close',13))),
    h('div',{className:'rList',id:'caseList','data-scroll':'1'},list.length?list.map(row=>ticketRow(row,t===row)):
      box('rEmpty',icon('search',23),'No matching tickets',btn('rLink',()=>switchQueue({filter:'All',query:'',priorityFilter:''}),'Clear filters'))))
}
function relayHeader(t,timer){
  const resolved=t.status==='Resolved'
  return box('rThreadHeader',
    box('rHeading',
      box('rAddress',
        h('button',{className:'rBack',type:'button','aria-label':'Back to inbox',onClick:()=>pick({openThread:false})},icon('arrowLeft',18)),
        span('rId','#'+t.id),span('rStatus',span('rPin '+t.status),t.status)),
      box('rActions',
        box('rPriority',priorityIcon(t.priority),span('',t.priority),icon('down',12),
          h('select',{key:t.id+'-'+t.priority,'aria-label':'Ticket priority',defaultValue:t.priority,
            onChange:e=>run({action:'priority',id:t.id,priority:e.currentTarget.value})},
            priorities.map(p=>h('option',{value:p},p)))),
        btn('rResolve',()=>run({action:resolved?'reopen':'resolve',id:t.id}),icon(resolved?'reset':'check',15),resolved?'Reopen':'Resolve'))),
    h('h2',null,t.title),
    box('rTabs',['Conversation','Activity'].map(name=>h('button',{type:'button',id:'tab-'+name,
      className:name===state.relayTab?'active':'','aria-pressed':String(name===state.relayTab),
      onClick:()=>pick({relayTab:name})},icon(name==='Conversation'?'relay':'live',15),name)),
      span('rTimer '+timer.tone,icon(timer.answered?'done':'clock',14),timer.label)))
}
function ticketActivity(t,timer){
  const replies=t.messages.filter(m=>m.kind==='reply').length
  const notes=t.messages.filter(m=>m.kind==='note').length
  const limit=targets[t.priority]
  const ratio=timer.paused?0:Math.max(0,Math.min(1,(limit-timer.mins)/limit))
  const events={customer:'Ticket received',reply:'Reply recorded',note:'Internal note added'}
  return h('div',{className:'rActivity',id:'activity-'+t.id,'data-scroll':'1'},
    box('rResponse '+timer.tone,
      h('svg',{viewBox:'0 0 96 96','aria-hidden':'true'},
        h('circle',{cx:48,cy:48,r:39,stroke:'#e4e8f0',strokeWidth:7,fill:'none'}),
        h('circle',{cx:48,cy:48,r:39,stroke:'currentColor',strokeWidth:7,fill:'none',
          strokeLinecap:'round',strokeDasharray:ratio*78*Math.PI+' 246',transform:'rotate(-90 48 48)'}),
        h('text',{x:48,y:53,fontWeight:650,fontSize:16,fill:'currentColor',textAnchor:'middle'},timer.paused?'—':Math.round(100*ratio)+'%')),
      box('',h('small',null,'First response'),h('b',null,timer.label),
        span('',timer.paused?'No first response':timeSpan(limit-timer.mins)+' of '+timeSpan(limit)+' target used'))),
    box('sideCounts',span('',icon('send',15),h('b',null,replies),'Replies'),span('',icon('lock',15),h('b',null,notes),'Notes')),
    h('h3',null,'Ticket history'),
    [...t.messages].reverse().map(m=>box('rEvent',span('rNode'),h('b',null,events[m.kind]||m.text),h('time',null,relayDate(m.time)+' · '+hourText(m.time)))))
}
function relayEntry(t,m){
  if(m.kind==='event')return box('rUpdate',m.text,' · ',hourText(m.time))
  const note=m.kind==='note',customer=m.kind==='customer'
  return box('rEntry '+m.kind,
    customer?person(t):note?null:span('rAvatar agent','DM'),
    box('rBubble',box('rMeta',note&&icon('lock',14),h('b',null,customer?t.name:note?'Internal note':'Daniel M.'),h('time',null,hourText(m.time))),
      h('p',{dir:'auto'},m.text)))
}
function composer(t){
  if(t.status==='Resolved')return box('rClosed',icon('done'), 'Resolved',btn('rLink',()=>resolution(t),'View summary',icon('arrow',13)))
  const kind=state.note?'note':'reply',draftKey=t.id+'-'+kind
  function add(){
    if(!(state.draft[draftKey]||'').trim())return document.getElementById('composer')?.focus()
    return run({action:kind,id:t.id,text:state.draft[draftKey]}).then(()=>{
      const el=document.getElementById('msgThread')
      if(el&&+el.dataset.ticket===t.id)el.scrollTop=el.scrollHeight
    })
  }
  return box('rCompose '+kind,
    box('rModes',[false,true].map(n=>h('button',{type:'button',className:n===state.note?'active':'','aria-pressed':String(n===state.note),
      onClick:()=>{pick({note:n});document.getElementById('composer')?.focus()}},icon(n?'lock':'relay',14),n?'Internal note':'Reply'))),
    h('textarea',{key:draftKey+'-'+t.messages.length,id:'composer','aria-label':'Message',dir:'auto',maxLength:1600,
      placeholder:state.note?'Write a note for your team…':'Write a reply to '+t.name.split(' ')[0]+'…',
      defaultValue:state.draft[draftKey]||'',onInput:e=>{state.draft[draftKey]=e.currentTarget.value},
      onKeyDown:e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.isComposing){e.preventDefault();return add()}}}),
    box('rSpread',span('rHint',icon(state.note?'lock':'info',13),state.note?'Team only':'Demo · No email sent'),
      btn('rSend',add,state.note?'Save note':'Record reply',icon(state.note?'note':'send',15))))
}
function ticketPane(t,now){
  const timer=urgency(t,now)
  return h('section',{className:'rPane','aria-label':'Ticket '+t.id},relayHeader(t,timer),
    state.relayTab==='Activity'?ticketActivity(t,timer):[
      h('div',{className:'rTranscript',key:t.id,id:'msgThread','data-ticket':t.id,'data-scroll':'1'},
        t.messages.map((m,i)=>[(!i||new Date(m.time).toDateString()!==new Date(t.messages[i-1].time).toDateString())&&box('rDate',relayDate(m.time)),relayEntry(t,m)])),
      composer(t)])
}
function resolution(t){
  const replies=t.messages.filter(m=>m.kind==='reply').length
  const response=urgency(t,Date.now())
  const end=t.messages.findLast(m=>m.kind==='event'&&m.text==='Ticket resolved')?.time
  const elapsed=end==null?'N/A':timeSpan(Math.max(0,Math.round((end-t.messages[0].time)/60000)))
  const metric=(caption,value)=>box('',span('',caption),h('b',null,value))
  showRecap(box('rSuccess',
    span('rCheck',icon('check',21)),
    span('rDetailId','Ticket #'+t.id),
    h('h2',{id:'recapTitle'},'Ticket resolved'),
    h('p',{id:'recapDetails'},t.title),
    box('rReport',metric('Replies',replies),metric('First response',response.answered?response.label:'No reply'),metric('Elapsed',elapsed)),
    btn('rSend',endRecap,'Done')))
}
export function relayFeedback(data,c){
  const ticket=data.tickets.find(t=>t.id===c.id)
  if(c.action==='resolve'&&ticket)notify('Ticket #'+ticket.id+' resolved','resolved')
  else if(c.action==='reply')notify('Reply recorded · #'+c.id,'saved')
  else if(c.action==='note')notify('Private note saved · #'+c.id,'note')
  else if(c.action==='reopen')notify('Ticket #'+c.id+' reopened','saved')
  else if(c.action==='create')notify('Ticket #'+data.tickets[0].id+' created','saved')
}
export function Relay(){
  const tickets=state.data.relay.tickets,now=Date.now()
  const query=state.query.trim().toLowerCase()
  const list=tickets.filter(t=>(!state.priorityFilter||state.priorityFilter===t.priority)&&
    (state.filter==='All'||state.filter===t.status)&&[t.name,t.title,'#'+t.id].join(' ').toLowerCase().includes(query))
  list.sort((a,b)=>{
    if(state.ticketOrder==='oldest')return lastTime(a)-lastTime(b)
    if(state.ticketOrder==='priority'&&a.priority!==b.priority)return priorities.indexOf(a.priority)-priorities.indexOf(b.priority)
    return lastTime(b)-lastTime(a)
  })
  const t=list.find(t=>t.id===state.selected)||list[0]
  return box('relayDesk'+(state.openThread&&t?' reading':''),
    navigation(tickets,now),inbox(list,t),t?ticketPane(t,now):box('rNone',icon('inbox',32),'Select a ticket to see its conversation.'))
}

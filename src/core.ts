// Shared by the Node API and the portable, offline demo.
// The only source of authority in server mode is the server's transaction.
export type Project = 'shift' | 'bracket' | 'relay'
export const projects: Project[] = ['shift','bracket','relay']
export type Command = { action: string; [field:string]: unknown }
export type Sale = { item:number; qty:number; cash:boolean; time:number; price:number; receipt?:number }
export type Product = { name:string; price:number; stock:number; initial:number; icon:string }
export type Shift = { id:number; operator:string; opened:number; float:number; sales:Sale[]; closed?:number; counted?:number; note?:string }
export type Store = { products:Product[]; shifts:Shift[] }
export type Match = { a:string; b:string; score?:[number,number] }
export type Cup = { name:string; teams:string[]; matches:Match[] }
export type Priority = 'Urgent'|'High'|'Normal'
export type Status = 'Open'|'Waiting'|'Resolved'
export type Message = {kind:'customer'|'reply'|'note'|'event';text:string;time:number}
export type Ticket = {id:number; name:string; title:string; priority:Priority; status:Status; messages:Message[]}
export type Inbox = {tickets:Ticket[]}
export type Data = {shift:Store;bracket:Cup;relay:Inbox}

export function valid(condition:unknown,message:string):asserts condition {
  if (!condition) throw new Error(message)
}
function int(value:unknown,min:number,max:number):number {
  valid(typeof value==='number' && Number.isSafeInteger(value) && value>=min && value<=max,
        'Enter a whole number from '+min+' to '+max+'.')
  return value
}
function str(v:unknown,limit:number,optional=false):string {
  valid(typeof v==='string' && (optional || v.trim().length) && v.trim().length<=limit,
        'Enter '+(optional?'up to ':'1 to ')+limit+' characters.')
  return v.trim()
}
export function cents(v:unknown) {
  valid(typeof v==='string' && /^\d{1,7}(?:\.\d{1,2})?$/.test(v),'Use a positive amount with up to two decimals.')
  const [whole,part='']=v.split('.')
  return Number(whole)*100+Number(part.padEnd(2,'0'))
}
const hour=3600000
export const targets={Urgent:30,High:120,Normal:480}
export function due(t:Ticket,now:number) {
  const end=t.messages.find(m=>m.kind==='reply')?.time ?? now
  return Math.ceil((t.messages[0].time+targets[t.priority]*60000-end)/60000)
}
export function totals(s:Shift) {
  let revenue=0,cash=0,units=0
  for(const sale of s.sales) {
    revenue+=sale.price*sale.qty
    if(sale.cash) cash+=sale.price*sale.qty
    units+=sale.qty
  }
  const expected=s.float+cash
  return {revenue,cash,card:revenue-cash,expected,units,diff:(s.counted??expected)-expected}
}
export function receipts(s:Shift){
  const result:{time:number;cash:boolean;lines:Sale[];amount:number}[]=[]
  for(const row of s.sales){
    const last=result.at(-1)
    if(row.receipt===undefined||!last||last.lines[0].receipt!==row.receipt)
      result.push({time:row.time,cash:row.cash,lines:[],amount:0})
    const current=result.at(-1)!
    current.lines.push(row)
    current.amount+=row.qty*row.price
  }
  return result
}
function retail(now:number):Store {
  const items:[string,number,number,string][]=[
    ['Cold brew',1600,52,'coffee'],['Mineral water',800,64,'drop'],['Croissant',1350,36,'bread'],
    ['Energy bar',1100,30,'bar'],['Club sandwich',2800,28,'sandwich'],['Orange juice',1450,52,'orange']
  ]
  const products=items.map(([name,price,stock,icon])=>({name,price,stock,initial:stock,icon}))
  const shifts:Shift[]=[]
  const shape=[2,6,9,4,8,12,10,5]
  for(let day=2;day>=0;day--){
    const s:Shift={id:1048-day,operator:['Daniel M.','Lia S.','Ido R.'][day],opened:now-(7.9+day*24)*hour,float:50000,sales:[]}
    shape.forEach((visits,h)=>{
      for(let i=0;i<visits-day;i++){
        const item=(i+3*h+day+Math.floor(i/3))%6
        const qty=1+((i+h)%3===0?1:0)
        if(!day) products[item].stock-=qty
        s.sales.push({item,qty,cash:(i+2*h)%5<2,time:s.opened+Math.round((h+(i+.2)/visits*.92)*hour),price:products[item].price})
      }
    })
    if(day){s.closed=s.opened+8*hour;s.counted=totals(s).expected-(day===1?0:600);s.note=day===1?'':'Recounted twice. Flagged for review.'}
    shifts.push(s)
  }
  return {products,shifts}
}
export const pair=(a:string,b:string):Match=>({a,b})
export function winner(m:Match) {return m.score ? (m.score[0]>m.score[1]?m.a:m.b) : ''}
export function advance(c:Cup,id:number,x:number,y:number) {
  const m=c.matches[id]
  valid(m?.a && m.b && !m.score,'Choose a match that is ready to play.')
  valid(Math.max(x,y)===3 && Math.min(x,y)<3,'Best of five. One team must win 3 rounds, the other 0–2.')
  m.score=[x,y]
  if(id<6)c.matches[4+Math.floor(id/2)][id%2?'b':'a']=winner(m)
}
function start(c:Cup) {
  valid(c.teams.length===8 && !c.matches.length,'Register exactly eight teams to start.')
  c.matches=Array.from({length:7},(_,i)=>i<4?pair(c.teams[i*2],c.teams[i*2+1]):pair('',''))
}
function league():Cup {
  const c:Cup={name:'Orbit Invitational',teams:['Neon Fox','Apex Club','Glitch','Volt Crew','Onyx','Arc Nine','Drift','Solstice'],matches:[]}
  start(c);advance(c,0,3,1);advance(c,1,2,3);advance(c,2,3,0)
  return c
}
function desk(now:number):Inbox {
  const rows:[string,string,Priority,number,string][]=[
    ['Maya Levi','Card reader won’t reconnect','Urgent',22,'The reader at register 02 lost its connection after a restart. It shows “Looking for terminal”. Can you help before the lunch rush?'],
    ['Omer Cohen','Delivery missing from dashboard','High',143,'Shipment 4821 arrived this morning but our inventory is still unchanged. Could you check the sync?'],
    ['Dana Rosen','Exporting weekly sales','Normal',155,'Can I export a full week of sales instead of one shift at a time?'],
    ['Nina Park','Add another store manager','Normal',250,'Can we give our new manager access to just the downtown branch?'],
    ['Amir Ben','Receipt printer cuts off totals','High',280,'The last line gets cut off on the 58 mm printer.'],
    ['Yara Shah','Refund status confirmed','Normal',420,'Are refunds visible on the daily sales report?']
  ]
  const tickets:Ticket[]=rows.map(([name,title,priority,minutes,text],i)=>({id:2486-i,name,title,priority,status:'Open',
    messages:[{kind:'customer',text,time:now-minutes*60000}]}))
  tickets[0].messages.push({kind:'note',text:'Branch 04 · Register 02. Check pairing before recommending a replacement.',time:now-11*60000})
  for(const i of [4,5]){
    const t=tickets[i]
    t.messages.push({kind:'reply',text:i===4?'Could you send the paper width from your printer settings?':'Yes, choose Reports → Sales and enable the refunds column.',time:t.messages[0].time+12*60000})
    t.status=i===4?'Waiting':'Resolved'
  }
  return {tickets}
}
export function seed(now=Date.now()):Data{return {shift:retail(now),bracket:league(),relay:desk(now)}}
function updateShift(shop:Store,c:Command,now:number){
  if(c.action==='restock'){
    const p=shop.products[int(c.item,0,shop.products.length-1)]
    const add=int(c.qty,1,1000)
    valid(p.stock+add<=100000,'Stock limit reached.')
    p.stock+=add
    return
  }
  const s=shop.shifts.at(-1)!
  if(c.action==='open'){
    valid(s.closed,'Close the current shift first.')
    shop.shifts.push({id:s.id+1,opened:now,operator:str(c.name,36),float:cents(c.float),sales:[]})
    return
  }
  valid(!s.closed,'This shift is closed.')
  if(c.action==='sell'||c.action==='basket'){
    if(c.action==='basket')valid(c.shiftId===s.id,'The active shift changed. Start a new basket.')
    const items=c.action==='sell'?[c]:c.items
    valid(Array.isArray(items)&&items.length>0&&items.length<=shop.products.length,'Check the basket contents.')
    const receipt=s.sales.length
    const seen=new Set<number>()
    const rows=items.map(line=>{
      valid(line&&typeof line==='object','Check the basket contents.')
      const item=int(line.item,0,shop.products.length-1),p=shop.products[item]
      valid(!seen.has(item),'Combine duplicate products.')
      seen.add(item)
      const qty=int(line.qty,1,99)
      valid(qty<=p.stock,'Only '+p.stock+' left in stock.')
      return {item,qty,time:now,price:p.price,cash:c.method==='cash',receipt}
    })
    valid(['card','cash'].includes(String(c.method)) && typeof c.method==='string','Select a payment method.')
    for(const row of rows)shop.products[row.item].stock-=row.qty
    s.sales.push(...rows)
  }else if(c.action==='close'){
    const counted=cents(c.counted),note=str(c.note,300,true)
    valid(counted===totals(s).expected||note.length>=3,'Add an explanation for the cash discrepancy.')
    Object.assign(s,{closed:now,counted,note})
  }else throw new Error('Unknown store command.')
}
function updateCup(cup:Cup,c:Command){
  if(c.action==='new'){cup.name=str(c.name,38);cup.teams=[];cup.matches=[]}
  else if(c.action==='register'){
    const name=str(c.name,18)
    valid(!cup.matches.length && cup.teams.length<8,'Registration is closed.')
    valid(!cup.teams.some(t=>t.toLowerCase()===name.toLowerCase()),'This team is already registered.')
    cup.teams.push(name)
  }else if(c.action==='remove'){
    valid(!cup.matches.length,'Registration is closed.')
    cup.teams.splice(int(c.id,0,cup.teams.length-1),1)
  }else if(c.action==='start')start(cup)
  else if(c.action==='score') advance(cup,int(c.id,0,6),int(c.x,0,3),int(c.y,0,3))
  else throw new Error('Unknown cup command.')
}
function updateDesk(desk:Inbox,c:Command,time:number){
  const pri=()=>{valid(c.priority==='Normal'||c.priority==='High'||c.priority==='Urgent','Choose a priority.');return c.priority as Priority}
  if(c.action==='create'){
    desk.tickets.unshift({id:desk.tickets[0].id+1,name:str(c.name,48),title:str(c.title,90),priority:pri(),status:'Open',
      messages:[{kind:'customer',text:str(c.text,1600),time}]})
    return
  }
  const t=desk.tickets.find(t=>t.id===c.id)
  valid(t,'Ticket not found.')
  if(c.action==='priority'){
    const value=pri()
    if(t.priority!==value)t.messages.push({kind:'event',text:'Priority changed to '+value,time})
    t.priority=value
  }else if(c.action==='resolve'||c.action==='reopen'){
    valid((c.action==='resolve')===(t.status!=='Resolved'),'Ticket status has already changed.')
    t.status=c.action==='resolve'?'Resolved':'Open'
    t.messages.push({kind:'event',text:t.status==='Resolved'?'Ticket resolved':'Ticket reopened',time})
  }else if(c.action==='note'||c.action==='reply'){
    valid(t.status!=='Resolved','Reopen this ticket before responding.')
    const text=str(c.text,1600)
    t.messages.push({kind:c.action,text,time})
    if(c.action==='reply')t.status='Waiting'
  }else throw new Error('Unknown desk command.')
}
export function change(data:Data,key:Project,command:Command,now=Date.now()):Data {
  valid(projects.includes(key),'Unknown workspace.')
  const copy={...data,[key]:structuredClone(data[key])}
  if(command.action==='reset')Object.assign(copy,{[key]:seed(now)[key]})
  else if(key==='shift')updateShift(copy.shift,command,now)
  else if(key==='bracket')updateCup(copy.bracket,command)
  else updateDesk(copy.relay,command,now)
  return copy
}

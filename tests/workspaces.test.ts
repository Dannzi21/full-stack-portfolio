import test from 'node:test'
import {strict as assert} from 'node:assert'
import {seed,change,cents,due,totals,receipts,winner,type Command} from '../src/core.ts'
import {PortfolioStore,Conflict} from '../src/database.ts'
import {application} from '../src/server.ts'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'

const sale={action:'sell',item:0,qty:2,method:'cash'}
test('exact currency parser rejects fractions of a cent, non-finite values and negatives',()=>{
  assert.equal(cents('12.5'),1250)
  assert.equal(cents('0.07'),7)
  for(const v of ['1.123','-3','Infinity','1e2',' 2','1.0.0',null])assert.throws(()=>cents(v))
})
test('cash and card have distinct effects, and price is determined by the server',()=>{
  const d=seed(),s=d.shift.shifts.at(-1)!
  for(const method of ['cash','card']){
    const out=change(d,'shift',{...sale,price:1,method})
    const next=totals(out.shift.shifts.at(-1)!)
    assert.equal(next.revenue-totals(s).revenue,3200)
    assert.equal(next.expected-totals(s).expected,method==='cash'?3200:0)
    assert.equal(out.shift.products[0].stock,d.shift.products[0].stock-2)
  }
})
test('a mixed basket records one correctly priced receipt, changing both stock counts',()=>{
  const before=seed(),s=before.shift.shifts.at(-1)!
  for(const method of ['card','cash']){
    const next=change(before,'shift',{action:'basket',shiftId:s.id,method,items:[{item:1,qty:2,price:0},{item:2,qty:1}]})
    const after=next.shift.shifts.at(-1)!
    assert.equal(receipts(after).length,receipts(s).length+1)
    assert.equal(receipts(after).at(-1)?.amount,2950)
    assert.equal(totals(after).expected-totals(s).expected,method==='cash'?2950:0)
    assert.equal(totals(after).units-totals(s).units,3)
    assert.deepEqual(next.shift.products.map(p=>p.stock),before.shift.products.map((p,i)=>p.stock-[0,2,1,0,0,0][i]))
  }
})
test('stale, duplicate and partially unavailable baskets leave the entire store unchanged',()=>{
  const store=seed(),previous=structuredClone(store),s=store.shift.shifts.at(-1)!
  const basket={action:'basket',shiftId:s.id,method:'card',items:[{item:0,qty:1}]}
  for(const fields of [{shiftId:s.id-1},{method:'other'},{items:[]},{items:[...basket.items,{item:2,qty:99}]},{items:[...basket.items,...basket.items]}]){
    assert.throws(()=>change(store,'shift',{...basket,...fields}))
    assert.deepEqual(store,previous)
  }
  const closed=change(store,'shift',{action:'close',counted:(totals(s).expected/100).toFixed(2),note:''})
  assert.throws(()=>change(closed,'shift',basket),/closed/)
})
test('overselling, bad SKU and fractional restock fail without side effects',()=>{
  const d=seed(), before=structuredClone(d)
  for(const fields of [{qty:99},{qty:-1},{item:-2},{method:'other'},{action:'restock',qty:0.2}]){
    assert.throws(()=>change(d,'shift',{...sale,...fields}))
  }
  assert.deepEqual(d,before)
})
test('close requires discrepancy notes, locks sales and allows the next opening',()=>{
  const d=seed()
  const close={action:'close',counted:'1000.00',note:''}
  assert.throws(()=>change(d,'shift',close),/explanation/)
  assert.throws(()=>change(d,'shift',{action:'open'}))
  const out=change(d,'shift',{...close,note:'Variance reported'})
  assert.equal(totals(out.shift.shifts.at(-1)!).diff,-6500)
  assert.throws(()=>change(out,'shift',sale),/closed/)
  const next=change(out,'shift',{action:'open',name:'R',float:'150'})
  assert.equal(totals(next.shift.shifts.at(-1)!).expected,15000)
})
test('registration requires unique teams and a full bracket',()=>{
  let d=change(seed(),'bracket',{action:'new',name:'Summer'})
  d=change(d,'bracket',{action:'register',name:'Blue'})
  assert.throws(()=>change(d,'bracket',{action:'register',name:' Blue '}))
  assert.throws(()=>change(d,'bracket',{action:'start'}))
  for(let i=1;i<=7;i++)d=change(d,'bracket',{action:'register',name:'Team '+i})
  d=change(d,'bracket',{action:'start'})
  assert.equal(d.bracket.matches.length,7)
  assert.throws(()=>change(d,'bracket',{action:'remove',id:0}))
})
test('all 128 knockout paths advance exactly one champion',()=>{
  let base=change(seed(),'bracket',{action:'new',name:'Cup'})
  for(let i=0;i<8;i++)base=change(base,'bracket',{action:'register',name:'Team '+i})
  base=change(base,'bracket',{action:'start'})
  const tally=new Map<string,number>()
  for(let mask=0;mask<128;mask++){
    let d=base
    for(let i=0;i<7;i++){
      const right=(mask>>i)&1
      d=change(d,'bracket',{action:'score',id:i,x:right?0:3,y:right?3:0})
    }
    const champion=winner(d.bracket.matches[6])
    assert.equal(d.bracket.matches.filter(m=>winner(m)===champion).length,3)
    tally.set(champion,(tally.get(champion)||0)+1)
  }
  assert.equal(tally.size,8)
  assert.ok([...tally.values()].every(n=>n===16))
})
test('a duplicate, tied, premature or malformed result never advances a team',()=>{
  const d=seed()
  for(const fields of [{x:3,y:3},{x:2,y:1},{id:6},{id:0},{x:4},{x:'3'}]){
    assert.throws(()=>change(d,'bracket',{action:'score',id:3,x:3,y:2,...fields}))
  }
})
test('an internal note does not meet a first-response target',()=>{
  const now=Date.now(),d=seed(now)
  const note=change(d,'relay',{action:'note',text:'check',id:2486},now)
  assert.equal(due(note.relay.tickets[0],now+9*60000),-1)
  const replied=change(note,'relay',{action:'reply',text:'Let us check.',id:2486},now)
  assert.equal(due(replied.relay.tickets[0],now+9*60000),8)
  assert.equal(replied.relay.tickets[0].status,'Waiting')
})
test('resolution freezes responses until reopening and rejects invalid priorities',()=>{
  const d=change(seed(),'relay',{action:'resolve',id:2486})
  assert.throws(()=>change(d,'relay',{action:'reply',text:'Hello',id:2486}))
  const again=change(d,'relay',{action:'reopen',id:2486})
  assert.equal(again.relay.tickets[0].status,'Open')
  assert.throws(()=>change(again,'relay',{action:'priority',id:2486,priority:'unknown'}))
  assert.throws(()=>change(again,'relay',{action:'note',id:2486,text:'  '}))
})
test('commits survive a database reopen, stale clients cannot overwrite and failed writes roll back',()=>{
  const folder=mkdtempSync(join(tmpdir(),'workspaces-'))
  const path=join(folder,'test.sqlite')
  const first=new PortfolioStore(path)
  try{
    const saved=first.write('shift',0,sale)
    assert.throws(()=>first.write('shift',0,sale),Conflict)
    assert.throws(()=>first.write('shift',1,{...sale,qty:99}))
    assert.equal(first.read('relay').version,0)
    const second=new PortfolioStore(path)
    try{assert.deepEqual(second.read('shift'),saved);assert.equal(second.db.prepare('SELECT COUNT(*) AS n FROM activity').get()!.n,1)}
    finally{second.db.close()}
  }finally{first.db.close();rmSync(folder,{recursive:true,force:true})}
})
test('HTTP handlers reject invalid JSON, wrong origins and stale revisions',async()=>{
  const server=application(':memory:')
  const request=(body:unknown,opts:Record<string,string>={})=>new Promise<{code:number,body:string}>(resolve=>{
    const req=Object.assign(Readable.from(body?[Buffer.from(String(body))]:[]),{
      method:body?'POST':'GET',headers:{host:'localhost','content-type':'application/json',...opts},url:'/api/shift'})
    const response={
      code:0,setHeader(){},writeHead(c:number){this.code=c;return this},
      end(s:string){resolve({code:this.code,body:s})}}
    server.emit('request',req,response)
  })
  try{
    assert.equal((await request(null)).code,200)
    assert.equal((await request('{')).code,400)
    const send=(command:Command)=>JSON.stringify({command,version:0})
    assert.equal((await request(send(sale),{origin:'https://elsewhere.invalid'})).code,403)
    assert.equal((await request(send(sale),{'content-type':'text/plain'})).code,415)
    assert.equal((await request('x'.repeat(17000))).code,413)
    assert.equal((await request(send({...sale,item:200}))).code,422)
    assert.equal((await request(send(sale))).code,200)
    assert.equal((await request(send(sale))).code,409)
    assert.equal(JSON.parse((await request(null)).body).version,1)
  }finally{server.close()}
})

test('the event stream identifies only committed match wins for live spectators',async()=>{
  const server=application(':memory:')
  const received:string[]=[]
  const headers={host:'localhost','content-type':'application/json'}
  const events=Object.assign(new Readable({read(){}}),{method:'GET',headers,url:'/api/events'})
  const score=(version:number,id:number)=>new Promise<number>(resolve=>{
    const body=JSON.stringify({command:{action:'score',id,x:3,y:2},version})
    const req=Object.assign(Readable.from([Buffer.from(body)]),{method:'POST',headers,url:'/api/bracket'})
    server.emit('request',req,{code:0,setHeader(){},writeHead(c:number){this.code=c;return this},end(){resolve(this.code)}})
  })
  try{
    server.emit('request',events,{setHeader(){},writeHead(){},on:events.on.bind(events),write(s:string){if(s.startsWith('data: '))received.push(s)}})
    assert.equal(await score(0,3),200)
    assert.equal(await score(0,4),409)
    assert.equal(await score(1,3),422)
    assert.deepEqual(received.map(s=>JSON.parse(s.slice(6))),[{key:'bracket',version:1,matchId:3}])
  }finally{events.emit('close');server.close()}
})

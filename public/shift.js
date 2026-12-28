import {state,h,box,span,btn,icon,modal,pick,badge,field,select,area,hourText,initials,notify,showRecap,endRecap} from './ui.js'
import {totals,receipts} from './core.js'
import {exploreMarket} from './tour.js'
import {stockIcon} from './graphics.js'

const money=n=>(n<0?'−':'')+'₪'+(Math.abs(n)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const amount={type:'number',min:'0',step:'0.01',max:'9999999',inputMode:'decimal'}
const count={type:'number',min:'1',step:'1',defaultValue:'1'}
function saleForm(shop,id=0){
  const selected=shop.products[id]
  const update=e=>{
    const f=e.currentTarget.form
    const product=shop.products[Number(f.elements.namedItem('item').value)]
    const picture=f.querySelector('.salePreview')
    if(picture.dataset.item!==product.icon){
      picture.dataset.item=product.icon
      picture.className='salePreview flavor-'+product.icon
      picture.querySelector('.sticker').className='sticker art-'+product.icon
      picture.querySelector('b').textContent=product.name
      picture.querySelector('small').textContent=money(product.price)+' each · '+product.stock+' left'
    }
    f.querySelector('output').textContent=money(product.price*Number(f.elements.namedItem('qty').value))
  }
  modal('Record a sale','Confirm sale',v=>({action:'sell',item:+v.item,qty:+v.qty,method:v.method}),
    h('div',{className:'salePreview flavor-'+selected.icon,'data-item':selected.icon},
      stockIcon(selected.icon,true),box('',h('b',null,selected.name),h('small',null,money(selected.price)+' each · '+selected.stock+' left'))),
    select('Product','item',shop.products.map((p,i)=>[i,p.name+' · '+money(p.price)]),id,update),
    box('twocol',field('Quantity','qty',{...count,max:99,onInput:update}),select('Payment','method',[['card','Card'],['cash','Cash']],'card')),
    box('row between amount',span('','Total'),h('output',null,money(selected.price))))
}
function closing(s){
  const expected=totals(s).expected
  const compute=e=>{
    const diff=Math.round(Number(e.currentTarget.value)*100)-expected
    e.currentTarget.form.querySelector('output').textContent=diff===0?'Balanced':money(diff)
  }
  modal('Close shift #'+s.id,'Close shift',v=>({action:'close',...v}),
    box('row between amount','Expected cash',h('b',null,money(expected))),
    field('Cash counted (₪)','counted',{...amount,defaultValue:(expected/100).toFixed(2),onInput:compute}),
    box('row between','Difference',h('output',null,'Balanced')),
    area('Reason if the drawer is short or over','note',{required:false,maxLength:300,placeholder:'Enter a reason for any discrepancy…'}))
}
function startShift(){
  modal('Open a new shift','Open shift',v=>({action:'open',...v}),field('Shift lead','name',{defaultValue:'Daniel M.',maxLength:36}),field('Opening cash (₪)','float',{...amount,defaultValue:'500.00'}))
}
function restock(p,i){
  modal('Restock '+p.name,'Add stock',v=>({action:'restock',item:i,qty:+v.qty}),
    h('p',{className:'summary'},p.stock+' units on hand.'),field('Units received','qty',{...count,max:1000,defaultValue:10}))
}
function exportCSV(shifts){
  const cell=v=>{let s=String(v); if(typeof v==='string'&&/^[=+@\-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
  const rows=[['Shift','Lead','Opened UTC','Status','Gross ILS','Expected ILS','Counted ILS','Difference ILS','Notes']]
  for(const s of shifts){
    const t=totals(s)
    rows.push([s.id,s.operator,new Date(s.opened).toISOString(),s.closed?'Closed':'Open',t.revenue/100,t.expected/100,s.closed?s.counted/100:'',s.closed?t.diff/100:'',s.note||''])
  }
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='Shiftboard-ledger.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function salesChart(s,t){
  const transactions=receipts(s).length
  const length=Math.max(8,Math.floor(((s.closed||Date.now())-s.opened)/3600000)+1)
  const groups=Array.from({length:8},()=>({card:0,cash:0}))
  for(const r of s.sales){
    const i=Math.min(7,Math.floor((r.time-s.opened)*8/(length*3600000)))
    groups[i][r.cash?'cash':'card']+=r.qty*r.price
  }
  const max=Math.max(100,...groups.map(g=>g.cash+g.card))
  const trend=h('svg',{className:'salesTrend',viewBox:'0 0 280 44',preserveAspectRatio:'none','aria-hidden':'true'},
    ['card','cash'].map(method=>h('polyline',{
      className:method+'Line',fill:'none',stroke:'currentColor',strokeWidth:1.6,
      vectorEffect:'non-scaling-stroke',strokeLinejoin:'round',
      points:groups.map((g,i)=>i*40+','+(41-38*g[method]/max).toFixed(2)).join(' ')
    })))
  const times=groups.map((g,i)=>hourText(s.opened+i*length/8*3600000))
  const pct=t.revenue?Math.round(t.cash/t.revenue*100):0
  const item=(label,value)=>box('sFact',span('',label),h('b',null,value))
  return box('analytics',
    box('sSales',h('h1',null,'Gross sales'),box('revenue',money(t.revenue)),
      box('sNumbers',item('Transactions',transactions),item('Items sold',t.units),
        item('Avg. sale',money(transactions?Math.round(t.revenue/transactions):0))),trend),
    box('sPlot',box('row between',h('h2',null,'Sales by time'),
      span('sTime',hourText(s.opened),' – ',hourText(s.closed||Date.now()))),
      box('bars',groups.map((g,i)=>{
        const sum=g.cash+g.card
        const desc=times[i]+' · '+money(sum)+' · Cash '+money(g.cash)+' · Card '+money(g.card)
        return h('button',{type:'button',className:'interval','aria-label':desc,
          onClick:()=>modal('Sales from '+times[i],'',null,box('row between','Cash',h('b',null,money(g.cash))),
            box('row between','Card',h('b',null,money(g.card))),box('row between amount','Total',h('strong',null,money(sum))))},
          span('sTip',money(sum)),span('pipe',
            ['card','cash'].map(method=>h('i',{className:'capsule '+method,style:{height:g[method]/max*100+'%'}},
              method==='cash'&&g.cash>0&&g.card>0&&span('joint')))),
          span('barClock',times[i]))
      }))),
    box('sPayments',h('h2',null,'Payment mix'),
      h('div',{className:'sTrack',role:'img','aria-label':t.revenue?'Cash represents '+pct+'% of sales.':'No payments yet.'},
        h('i',{className:'cash',style:{width:(t.revenue?t.cash/t.revenue*100:0)+'%'}}),
        h('i',{className:'card',style:{width:(t.revenue?t.card/t.revenue*100:0)+'%'}})),
      [['Cash',t.cash],['Card',t.card]].map(([label,n])=>
        box('sSplit',span('dot '+label.toLowerCase()),label,t.revenue>0&&span('mixShare',(label==='Cash'?pct:100-pct)+'%'),h('b',null,money(n))))))
}
function quickPick(shop,s,p,i){
  const disabled=!!s.closed||p.stock===0
  const stock=p.stock?p.stock+' left':'Sold out'
  const price=money(p.price)
  return h('button',{type:'button','aria-label':'Sell '+p.name,'aria-describedby':'details-'+i,
    className:'quickPick flavor-'+p.icon,disabled,onClick:()=>saleForm(shop,i)},
    span('shelfArt',stockIcon(p.icon)),
    span('tileCopy',h('strong',null,p.name),h('b',null,price)),
    span('stockLabel',stock),
    span('pickAction',icon(disabled?'lock':'plus',18)),
    h('span',{id:'details-'+i,className:'srOnly'},price+' · '+stock+(s.closed?' · Shift closed':'')))
}
function stockList(shop,s,all=false){
  if(!all)return box('panel products quickPanel',
    box('row between paneltitle',h('h2',null,'Quick sale'),
      btn('textlink',()=>pick({shiftPage:'Inventory'}),'Manage stock',icon('arrow',15))),
    box('shelf',shop.products.map((p,i)=>quickPick(shop,s,p,i))))
  return box('panel products inventoryPanel',
    box('row between paneltitle',h('h2',null,'Inventory'),span('muted','Units on hand')),
    shop.products.map((p,i)=>box('product flavor-'+p.icon,stockIcon(p.icon),
      box('grow',h('b',null,p.name),span('muted',money(p.price)+' per item')),
      box('stockBar',h('i',{style:{width:Math.min(100,p.stock/p.initial*100)+'%'}})),
      h('strong',null,p.stock),btn('btn ghost small',()=>restock(p,i),icon('plus',14),'Restock'))))
}
function ledger(shop){
  return box('panel',box('row between paneltitle',h('h2',null,'Shift history'),btn('btn ghost small',()=>exportCSV(shop.shifts),icon('download',15),'Export CSV')),
    box('scroll',h('table',null,h('thead',null,h('tr',null,['Shift','Lead','Sales','Expected','Counted','Variance','Status','Summary'].map(label=>h('th',null,label)))),
      h('tbody',null,[...shop.shifts].reverse().map(s=>{
        const t=totals(s)
        return h('tr',null,h('td',null,'#'+s.id),h('td',null,s.operator),h('td',null,money(t.revenue)),h('td',null,money(t.expected)),h('td',null,s.closed?money(s.counted):'—'),h('td',{className:t.diff?'danger':''},s.closed?money(t.diff):'—'),h('td',null,s.closed?(t.diff?btn('badge amber',()=>modal('Shift #'+s.id,'',null,h('p',{className:'summary'},s.note)),'Review note'):badge('Balanced')):badge('Active')),h('td',null,s.closed?btn('hReplay',()=>shiftSummary(s),icon('ticket',15),'View summary'):'–'))
      })))))
}
function recent(shop,s){
  const sales=receipts(s).reverse()
  const row=(r,detail=false)=>box('tx',span('muted',hourText(r.time)),
    h('b',null,detail||r.lines.length===1?r.lines.map(x=>shop.products[x.item].name+' x '+x.qty).join(', '):r.lines.length+' products'),
    span('tender '+(r.cash?'cash':'card'),r.cash?'Cash':'Card'),h('b',null,money(r.amount)))
  const all=()=>modal('Transactions · #'+s.id,'',null,box('sList',sales.map(r=>row(r,true))))
  return box('recent',box('row between paneltitle',h('h2',null,'Recent sales'),
    sales.length>0&&btn('textlink',all,'View all',icon('arrow',15))),
    sales.length?sales.slice(0,5).map(r=>row(r)):box('empty','Sales will appear here.'))
}
function shiftSummary(s){
  const t=totals(s),balanced=t.diff===0
  const totalRow=(label,value)=>box('row between',span('',label),h('b',null,value))
  showRecap(box('hReceipt'+(balanced?' matched':' flagged'),
    box('sSeal',icon(balanced?'check':'wallet',18),balanced?'Balanced':'Review'),
    span('hStamp','Harbor Market / Shift #'+s.id),
    h('h2',{id:'recapTitle'},balanced?'Drawer balanced':'Cash difference'),
    h('p',{id:'recapDetails'},balanced?'Shift closed with an exact cash count.':
      'Shift closed '+money(Math.abs(t.diff))+(t.diff<0?' short.':' over.')),
    box('hBill',totalRow('Gross sales',money(t.revenue)),totalRow('Transactions',receipts(s).length),
      totalRow('Expected cash',money(t.expected)),totalRow('Counted cash',money(s.counted)),
      totalRow('Difference',money(t.diff))),
    s.note&&h('p',{className:'hNote',dir:'auto'},s.note),
    btn('btn primary',endRecap,'Continue',icon('arrow',16))))
}
export function shiftFeedback(shop,c){
  const s=shop.shifts.at(-1),p=shop.products[c.item]
  if(c.action==='close')shiftSummary(s)
  if(c.action==='open')notify('Shift #'+s.id+' opened · '+money(s.float)+' in the drawer','open')
  if(c.action==='sell'){
    const label=c.method==='cash'?'Cash':'Card'
    notify(c.qty+' × '+p.name+' · '+money(p.price*c.qty)+'\n'+label+' · '+p.stock+' left','receipt')
  }
  if(c.action==='restock')notify(p.name+'  +'+c.qty+'\n'+p.stock+' units on hand','stock')
}
function drawer(s,t){
  return box('drawer',box('row between paneltitle',h('h2',null,'Cash drawer'),icon('wallet',18)),
    box('row between','Opening cash',h('b',null,money(s.float))),
    box('row between','Cash sales',h('b',null,'+ '+money(t.cash))),
    box('row between amount','Expected cash',h('strong',null,money(t.expected))),
    s.closed?box('row between',t.diff?'Difference':'Balanced',h('b',{className:t.diff?'danger':''},money(t.diff))):
      btn('textlink',()=>closing(s),'Reconcile drawer',icon('arrow',15)))
}
export function Shiftboard(){
  const shop=state.data.shift,s=shop.shifts.at(-1),t=totals(s),page=state.shiftPage
  return box('retail',
    box('navbar',box('brand',h('svg',{viewBox:'0 0 34 32',width:32,height:31,'aria-hidden':'true'},
      h('path',{fill:'currentColor',d:'M3 2H33L28 10H10L8 13H29L19 30H0L5 22H15L17 19H0L5 11H0Z'})),'Shiftboard'),
      box('tabs',btn('storeEntry',exploreMarket,icon('box',16),'Store tour'),['Overview','Inventory','Shifts'].map(x=>
        h('button',{type:'button',className:x===page?'active':'','aria-pressed':String(x===page),onClick:()=>pick({shiftPage:x})},
          icon(({Overview:'chart',Inventory:'box',Shifts:'clock'})[x],16),x))),
      box('rightside',span('avatar',initials(s.operator)),box('operator',h('b',null,s.operator),span('','Harbor Market')))),
    box('sHeader',box('sShift',span('sStatus'+(s.closed?' closed':''),span('dot'),s.closed?'Closed':'Active'),
      h('b',null,'Shift #'+s.id),span('sSince',(s.closed?'Closed ':'Opened ')+hourText(s.closed||s.opened))),
      box('row sActions',s.closed?[btn('btn ghost',()=>shiftSummary(s),icon('ticket',16),'Summary'),
        btn('btn primary',startShift,icon('plus'),'Open shift')]:
        [btn('btn ghost',()=>closing(s),'Close shift'),btn('btn primary',()=>saleForm(shop),icon('plus',17),'New sale')])),
    page==='Inventory'?stockList(shop,s,true):page==='Shifts'?ledger(shop):
      [salesChart(s,t),box('sCounter',stockList(shop,s),box('sTape',recent(shop,s),drawer(s,t))),s.closed&&ledger(shop)])
}

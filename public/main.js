import {state,h,box,span,btn,icon,ibtn,modal,about,boot,portable} from './ui.js'
import {Shiftboard,shiftFeedback} from './shift.js'
import {Bracket} from './bracket.js'
import {Relay,relayFeedback} from './relay.js'
import {motionLabel,toggleMotion,watchMotion} from './motion.js'
import {render,notify} from './ui.js'
import {syncMarket} from './tour.js'

const names={shift:'Shiftboard',bracket:'Bracket',relay:'Relay'}
const details={
 shift:['A retail shift, from the first sale to the final cash count.',
 ['01  ·  Ring up a sale','Choose an item, quantity and payment method. Cash affects the drawer balance. Card sales only affect revenue and inventory.'],
 ['02  ·  Reconcile the drawer','Confirm the expected cash to balance the drawer, or enter the actual count and explain any difference. Reopen saved summaries and export a CSV under Shifts.'],
 ['Engineering','Integer cents prevent rounding errors. Stock and the ledger change in one transaction. Closed shifts cannot accept more sales.']],
 bracket:['Run an eight-team, single-elimination tournament.',
 ['01  ·  Report a result','Pick a match under Up next, choose the score under the winning team and save. Select a completed match to replay its victory. Continue or Escape skips the celebration.'],
 ['02  ·  Build your own','Use New cup to register eight teams and launch a new bracket. Open Standings to see the tie-break rules.'],
 ['Engineering','The server derives the next pairing from the match index. Revision checks prevent overwrites and live events refresh other tabs.']],
 relay:['A support inbox for a small team of retail operators.',
 ['01  ·  Triage the queue','Filter by status, search for a customer or change a ticket priority. First-response targets range from 30 minutes to 8 hours.'],
 ['02  ·  Follow through','Save a private note, record a reply and resolve the issue. Select View summary on a resolved ticket to check the response time. Replies stay inside this demo.'],
 ['Engineering','The timeline keeps notes, customer-facing replies and status events separate. Only a reply stops the response clock.']]
}
function Portfolio(){
  const key=state.key,d=details[key]
  return box('shell',
    h('header',{className:'portfolio'},box('wrap row between',
      box('row signature',span('monogram','DM'),box('signatureText',h('b',null,'Daniel Marchevski'),span('sub','Selected work'))),
      h('nav',{'aria-label':'Projects',className:'switcher'},Object.keys(names).map(p=>h('a',{id:'nav-'+p,href:'#'+p,'aria-current':p===key?'page':undefined},icon(p,16),names[p]))),
      box('row tools',span('mode',span('dot'),portable?'Offline demo':state.online?'Live sync':'Reconnecting'),
        ibtn(motionLabel()==='Reduce motion'?'motion':'still',motionLabel(),()=>{
          toggleMotion()
          render()
          notify(motionLabel()==='Reduce motion'?'Motion enabled':motionLabel()==='Enable motion'?'Reduced motion':'Reduced motion · system setting')
        }),
        ibtn('info','Project guide',()=>about(names[key],d[0],d.slice(1))),
        ibtn('reset','Reset demo',()=>modal('Reset '+names[key]+'?','Restore demo',()=>({action:'reset'}),h('p',{className:'summary'},'Restore the sample data for this project. Your changes here will be discarded.')))))),
    state.sessionOnly&&h('div',{className:'wrap sessionNotice',role:'status'},'Storage unavailable. Demo changes last until you reload or close this tab.'),
    h('main',{className:'wrap'},state.loaded?hPage(key):box('loading','Opening workspace…')))
}
const hPage=key=>({shift:Shiftboard,bracket:Bracket,relay:Relay})[key]()
boot(Portfolio,(key,command)=>{
  if(key==='shift')shiftFeedback(state.data.shift,command)
  if(key==='relay')relayFeedback(state.data.relay,command)
},syncMarket)
watchMotion(render)

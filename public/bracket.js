import {state,h,box,span,btn,icon,ibtn,modal,pick,field,run} from './ui.js'
import {winner} from './core.js'
import {radarMarks} from './graphics.js'
import {roundLabel,seedClass,showVictory} from './victory.js'

function crest(c,name){
  if(!name)return span('crest unknown','?')
  return h('span',{className:'teamEmblem '+seedClass(c,name),'aria-hidden':'true'})
}
function newCup(){
  modal('Create a cup','Open registration',v=>({action:'new',name:v.name}),
    h('p',{className:'summary'},'Start an eight-team knockout tournament. This replaces the current tournament and its results.'),
    field('Tournament name','name',{maxLength:38,placeholder:'Friday Night Cup'}))
}
function scoreForm(c,m,i){
  // All six possible best-of-five results are reachable with a single selection.
  const choices=[m.a,m.b].map((name,side)=>box('scoreTeam',
    crest(c,name),h('strong',null,name),
    [0,1,2].map(loss=>{
      const pair=side?[loss,3]:[3,loss]
      return h('label',{className:'scorePick'},
        h('input',{type:'radio',name:'result',required:true,value:pair.join(','),
          'aria-label':name+' wins 3 to '+loss}),
        span('','3',h('i',null,'–'),loss))
    })))
  modal('Report match '+(i+1),'Save result',v=>{
    const [x,y]=v.result.split(',').map(Number)
    return {action:'score',id:i,x,y}
  },h('p',{className:'summary'},roundLabel(i)+' · Select the score under the winning team. Saved results are final.'),
    box('scoreChoices',choices))
}
function match(c,m,id){
  const win=winner(m),ready=!!(m.a&&m.b&&!win)
  return box('matchSlot',h('button',{type:'button',className:'match '+(ready?'ready':win?'played':'locked'),
    disabled:!ready&&!win,onClick:()=>win?showVictory(c,id):scoreForm(c,m,id),
    'aria-label':(ready?'Report result for ':win?'Replay match ':'Match ')+(id+1)+' '+m.a+' vs '+m.b},
    box('row between matchMeta','M0'+(id+1),ready?span('readytag','Report score',icon('up',13)):win?span('aReplay','Replay',icon('play',12)):icon('lock',13)),
    [m.a,m.b].map((team,i)=>box('player '+(win===team&&win?'won':''),crest(c,team),span('grow',team||'TBD'),h('strong',null,m.score?.[i]??'–')))))
}
function tree(c){
  const champ=winner(c.matches[6])
  return box('treeScroll',h('div',{className:'tree',id:'tree','data-scroll':'1'},
    [[0,1,2,3],[4,5],[6]].map((ids,j)=>box('round r'+j,
      box('roundTitle',span('roundno','0'+(j+1)),['Quarterfinals','Semifinals','Grand final'][j]),
      box('roundBody',ids.map(i=>match(c,c.matches[i],i))))),
    box('champion',champ?crest(c,champ):icon('cup',49),box('eyebrow','Champion'),h('b',null,champ||'Undecided'),
      champ&&btn('aReplay',()=>showVictory(c,6),icon('play',14),'Replay final'))))
}
function standings(c){
  const stats=c.teams.map(name=>{
    const games=c.matches.filter(m=>m.score&&(m.a===name||m.b===name))
    const wins=games.filter(m=>winner(m)===name).length
    const diff=games.reduce((tot,m)=>tot+(m.score[0]-m.score[1])*(m.a===name?1:-1),0)
    return {name,wins,losses:games.length-wins,diff}
  }).sort((a,b)=>b.wins-a.wins||b.diff-a.diff||a.name.localeCompare(b.name))
  return box('standings',box('muted','Ordered by match wins, then round difference, then team name.'),
    box('scroll',h('table',null,h('thead',null,h('tr',null,['#','Team','Won','Lost','Round diff.'].map(t=>h('th',null,t)))),
      h('tbody',null,stats.map((r,i)=>h('tr',null,h('td',null,i+1),h('td',null,box('row',crest(c,r.name),r.name)),
        h('td',null,r.wins),h('td',null,r.losses),h('td',null,(r.diff>0?'+':'')+r.diff)))))))
}
function reg(c){
  return box('register',box('row between',h('h2',null,'Registration · '+c.teams.length+'/8'),
    c.teams.length===8?btn('btn primary',()=>run({action:'start'}),'Start cup',icon('arrow')):btn('btn primary',()=>modal('Add team','Register',v=>({action:'register',name:v.name}),field('Team name','name',{maxLength:18,placeholder:'Team name'})),icon('plus'),'Add team')),
    box('teamGrid',Array.from({length:8},(_,i)=>box('seed',span('muted','0'+(i+1)),crest(c,c.teams[i]),h('b',{className:'grow'},c.teams[i]||'Open slot'),c.teams[i]&&ibtn('close','Remove '+c.teams[i],()=>run({action:'remove',id:i}))))),
    box('muted','Adjacent seeds play one another in the first round.'))
}
// Match wins break ties before round difference, as on the standings page.
function featured(c){
  return c.teams.map(team=>{
    const games=c.matches.filter(m=>m.score&&(m.a===team||m.b===team))
    const w=games.filter(m=>winner(m)===team).length
    const diff=games.reduce((n,m)=>n+(m.score[0]-m.score[1])*(m.a===team?1:-1),0)
    return {team,w,l:games.length-w,diff}
  }).sort((a,b)=>b.w-a.w||b.diff-a.diff||a.team.localeCompare(b.team))[0]
}

function tournamentRadar(c){
  const played=c.matches.filter(m=>m.score)
  const total=played.reduce((n,m)=>n+m.score[0]+m.score[1],0)
  const ready=c.matches.filter(m=>m.a&&m.b&&!m.score).length
  const live=8-played.length
  const close=played.filter(m=>m.score[0]+m.score[1]===5).length
  const stats=[['Teams',8,8],['Played',played.length,7],['Rounds',total,35],
    ['Deciders',close,Math.max(1,played.length)],['Still in',live,8],['Ready',ready,4]]
  const polar=(i,r)=>[210+Math.sin(i*Math.PI/3)*r,155-Math.cos(i*Math.PI/3)*r]
  const coords=stats.map(([,v,max],i)=>polar(i,40+70*v/max))
  return box('radar',h('svg',{viewBox:'0 0 420 312',role:'img','aria-label':stats.map(([k,v])=>k+' '+v).join(', ')},
    [40,63,86,110].map(r=>h('circle',{cx:210,cy:155,r,fill:'none',stroke:'#ffffff32',strokeDasharray:'3 5'})),
    radarMarks(),
    h('g',{className:'radarSweep'},h('path',{d:'M210 155L163 56A110 110 0 0 1 210 45Z',fill:'#86fcff12'}),
      h('line',{x1:210,y1:155,x2:210,y2:45,stroke:'#b6faff79'}),
      h('circle',{cx:210,cy:45,r:3.2,fill:'#c3fcff'})),
    stats.map((s,i)=>{const [x,y]=polar(i,110);return h('line',{x1:210,y1:155,x2:x,y2:y,stroke:'#ffffff20'})}),
    h('text',{x:210,y:182,fill:'#ffffff30',fontSize:81,fontWeight:800,textAnchor:'middle'},String(live).padStart(2,'0')),
    h('polygon',{points:coords.map(p=>p.join(',')).join(' '),fill:'#87fcff27',stroke:'#83fbff',strokeLinejoin:'round',strokeWidth:2.6}),
    coords.map(([cx,cy])=>h('circle',{cx,cy,r:4,stroke:'#81faff',fill:'white',strokeWidth:2})),
    stats.map(([label,v],i)=>{
      const [x,y]=polar(i,139)
      const align=i%3===0?'middle':i<3?'start':'end'
      return h('g',{textAnchor:align},h('text',{x,y:y-2,fill:'#f4edff',fontSize:13},label),
        h('text',{x,y:y+16,fontSize:17,fontWeight:700,fill:'white'},v))
    })))
}
function spotlight(c){
  const count=c.matches.filter(m=>m.score).length
  const done=count===7
  const replayIndex=c.matches.findLastIndex(m=>m.score)
  return box('arenaBanner',
    h('div',{className:'aSky','aria-hidden':'true'},
      Array.from({length:16},(_,i)=>h('i',{style:{left:(44+(i*17)%55)+'%',bottom:(8+(i*11)%60)+'%',animationDelay:(-.51*i)+'s',animationDuration:(3+i%4)+'s'}}))),
    box('aHeroCopy',
      box('aStatus',span('dot'),done?'Tournament complete':count?'In progress':'Ready to play'),
      h('h1',{className:c.name.length>23?'longCup':''},c.name),
      box('aMeta',span('',icon('people',16),'8 teams'),span('',icon('bracket',16),'Single elimination'),span('',icon('cup',16),'Best of 5')),
      box('aControls',btn('aPrimary',()=>pick({cupPage:'Bracket'}),'View bracket',icon('arrow',17)),
        count>0&&btn('aGhost',()=>showVictory(c,replayIndex),icon('play',15),done?'Replay final':'Replay win'))),
    box('aTrack',span('',count+' of 7 matches'),box('aMeter',c.matches.map(m=>h('i',{className:m.score?'complete':''})))))
}
function teamPair(c,name){
  return span('aClub '+seedClass(c,name),crest(c,name),h('strong',null,name))
}
function schedule(c){
  const indexed=c.matches.map((m,id)=>({...m,id}))
  const done=indexed.filter(m=>m.score).reverse()
  const available=indexed.filter(m=>m.a&&m.b&&!m.score)
  const champ=winner(c.matches[6])
  return box('aBoard',
    box('aFixtures',
      box('aSectionTitle',h('h2',null,champ?'Champions':'Up next'),!champ&&span('aReady',available.length+' ready')),
      champ?h('button',{type:'button',className:'aCrowned '+seedClass(c,champ),onClick:()=>showVictory(c,6)},
        crest(c,champ),span('',span('aKicker','Tournament winners'),h('strong',null,champ),span('aReplay',icon('play',14),'Replay victory'))):
        box('aDuels',available.map(m=>h('button',{type:'button',className:'aDuel',
          'aria-label':'Report result for '+(m.id+1)+' '+m.a+' vs '+m.b,onClick:()=>scoreForm(c,m,m.id)},
          span('aKicker',roundLabel(m.id),' / M0'+(m.id+1)),
          span('aVersus',teamPair(c,m.a),h('i',null,'VS'),teamPair(c,m.b)),
          span('aReport','Report score',icon('up',15)))))),
    box('aResults',
      box('aSectionTitle',h('h2',null,'Match results'),btn('aLink',()=>pick({cupPage:'Standings'}),'Standings',icon('arrow',14))),
      done.length?box('aScores',done.map(m=>h('button',{type:'button',className:'resultLine',
        'aria-label':'Replay match '+(m.id+1)+' '+m.a+' vs '+m.b,title:roundLabel(m.id)+' · Replay '+winner(m)+' victory',
        onClick:()=>showVictory(c,m.id)},
        span('aResultTeam '+(winner(m)===m.a?'won':''),crest(c,m.a),h('b',null,m.a)),
        span('aNumbers',h('b',{className:winner(m)===m.a?'won':''},m.score[0]),'–',h('b',{className:winner(m)===m.b?'won':''},m.score[1])),
        span('aResultTeam '+(winner(m)===m.b?'won':''),crest(c,m.b),h('b',null,m.b)),
        span('aPlay',icon('play',14))))):box('aBlank','Results and victory replays appear after the first match.')))
}
function eventStats(c){
  const top=c.matches.some(m=>m.score)?featured(c):{team:c.teams[0],w:0,l:0,diff:0}
  const champ=winner(c.matches[6])
  return box('aStats',box('aStatCopy',span('aKicker',champ?'Final standings':top.w?'Current leader':'First seed'),
    teamPair(c,top.team),box('aFacts',[['Wins',top.w],['Losses',top.l],['Win rate',top.w+top.l?Math.round(100*top.w/(top.l+top.w))+'%':'–'],
      ['Round diff.',(top.diff>0?'+':'')+top.diff]].map(([label,value])=>box('',span('',label),h('b',null,value)))),
    btn('aLink',()=>pick({cupPage:'Standings'}),'Full standings',icon('arrow',15))),tournamentRadar(c))
}
export function Bracket(){
  const c=state.data.bracket,view=state.cupPage,started=c.matches.length>0
  return box('arenaApp',
    box('aNav',
      box('aBrand',h('svg',{viewBox:'0 0 48 38',width:39,height:34,'aria-hidden':'true'},
        h('path',{fill:'#af88ff',d:'M11 2H44L36 15L25 18H39L30 34H3L8 26H24L26 23H9L14 15H28L31 10H6Z'}),
        h('path',{fill:'#43ecff',d:'M6 14H11L5 24H0Z'})),'Bracket'),
      started&&box('aTabs',[['Overview','chart'],['Bracket','bracket'],['Standings','cup']].map(([label,ico])=>
        h('button',{type:'button',className:view===label?'active':'','aria-pressed':String(view===label),onClick:()=>pick({cupPage:label})},icon(ico,16),label))),
      btn('aNew',newCup,icon('plus',16),'New cup')),
    started&&view==='Overview'?[spotlight(c),schedule(c),eventStats(c)]:
      [box('aCaption',box('',span('aKicker',started?view:'Registration open'),h('h1',null,c.name)),span('aMeta','8 teams · Best of 5')),
        box('aCompetition',started?(view==='Bracket'?tree(c):standings(c)):reg(c))])
}

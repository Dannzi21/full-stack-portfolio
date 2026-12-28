import {h} from './ui.js'

// Two printing inks and the paper underneath. Each path uses a 96-unit grid.
const goods={
  coffee:[
    ['M31 17H67L72 25 66 82Q50 87 32 82L24 25Z','#fff8de'],
    ['M27 34Q49 39 70 34L67 67Q50 72 30 67Z','#996040'],
    ['M23 19Q47 15 73 19L75 27Q51 31 21 27ZM29 18L31 12Q46 9 67 12L69 18Z','currentColor'],
    ['M37 49C28 61 52 70 59 54C64 40 46 36 37 49Z','#ffe8a3'],
    ['M38 60C42 52 54 53 56 43M34 75Q45 78 68 75M53 10L60 2H75']
  ],
  drop:[
    ['M39 15H57V24Q57 28 66 34Q70 38 68 46L66 49Q70 52 68 61L66 64Q70 68 68 81Q65 88 48 88T28 81Q26 68 30 64L28 61Q26 52 30 49L28 46Q26 38 30 34Q39 28 39 24Z','#eaf8fa'],
    ['M37 8H59V18H37Z','#596ba0'],
    ['M28 42Q48 46 68 42L68 65Q46 68 28 65Z','#87bdd9'],
    ['M30 56L41 47L48 55L53 51L66 61L31 62Z','#fffbee'],
    ['M40 22H56M35 37L41 32M29 72Q47 76 67 72M29 79Q49 83 67 79M43 10V16M49 10V16M55 10V16']
  ],
  bread:[
    ['M11 70Q5 46 29 30Q48 19 67 31Q90 42 85 72Q80 82 71 62Q47 47 26 63Q11 82 11 70Z','#ffc261'],
    ['M14 43Q17 32 30 31Q41 38 39 57L26 65Q21 49 14 43ZM83 43Q79 33 67 31Q56 40 57 57L71 65Q76 50 83 43Z','#f2a843'],
    ['M28 31Q29 20 49 20T68 31L59 58Q47 54 38 58Z','#ffce63'],
    ['M34 32Q33 28 40 26M38 40L42 51M20 43L25 49M61 33L56 50M75 43L71 50M15 56L16 65M81 56L80 63']
  ],
  bar:[
    ['M16 62L52 10Q54 7 56 9L80 26L43 80Z','#9c624b'],
    ['M30 40L37 39L38 44L46 43L47 49L54 49L55 55L62 55L61 61L42 89L12 68Z','#baaccf'],
    ['M34 49L49 56L32 76L22 68Z','#ffedbe'],
    ['M43 25L69 42M51 14L74 30M67 17L47 45M18 64L44 82M32 61L39 57L31 68']
  ],
  sandwich:[
    ['M9 50L45 22L87 44L86 67L48 82L10 66Z','#ffd183'],
    ['M10 54L46 29L86 49L86 57L48 75L12 60Z','#f3966e'],
    ['M10 50Q6 55 13 58T25 60T37 64T49 69T62 65T75 60T87 53L85 44L44 23Z','#98b765'],
    ['M9 43L41 15Q44 13 49 15L88 37V46L48 64L9 51Z','#f8c477'],
    ['M9 43L41 15Q44 13 49 15L88 37L48 56Z','#ffedb9'],
    ['M48 56V64M46 69V80M30 39L45 25M45 43L58 31M59 43L65 37']
  ],
  orange:[
    ['M37 24Q57 20 70 34C86 57 67 83 45 83C10 83 2 37 37 24Z','#ff904a'],
    ['M46 25Q39 4 15 9Q22 29 46 25Z','#82a565'],
    ['M46 26Q46 12 54 7M31 27L37 32M24 36L21 42M27 44L26 46M24 53L25 55M31 55L32 56'],
    ['M39 59A26 26 0 1 0 89 59Z','#fff2b7'],
    ['M45 63A20 20 0 0 0 83 63Z','#ffb456'],
    ['M64 63V78M64 63L51 72M64 63L76 73']
  ]
}
export function stockIcon(name,options=false){
  const choices=options?Object.keys(goods):[name]
  return h('span',{className:'sticker art-'+name,'aria-hidden':'true'},
    choices.map(k=>h('svg',{className:'ink-'+k,viewBox:'0 0 96 96',fill:'none',
      stroke:'currentColor',strokeWidth:2.55,strokeLinecap:'round',strokeLinejoin:'round'},
      goods[k].map(([d,fill])=>h('path',{d,fill:fill||'none'})))))
}

const turn=Math.PI*2
const round2=n=>Math.round(n*100)/100
export function radarMarks(){
  return h('g',{className:'radarTicks'},Array.from({length:72},(_,i)=>{
    const angle=i/72*turn,major=i%6===0
    const from=major?102:107
    const px=r=>round2(210+r*Math.sin(angle)),py=r=>round2(155-r*Math.cos(angle))
    return h('line',{x1:px(from),y1:py(from),x2:px(111),y2:py(111),stroke:major?'#fff':'#ffffff60',strokeWidth:major?2:1})
  }))
}

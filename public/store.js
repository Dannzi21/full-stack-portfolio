// Harbor Market. Metres, Y up, storefront on the positive Z side.
// Each batch has a separate light circuit or moving part. A single atlas
// contains only painted signs and labels. The fixtures are solid geometry.
export function buildStore(){
  const batches=new Map(),signs=[]
  let batch='shop',ox=0,oz=0,ca=1,sa=0,seedValue=715
  const rnd=()=>((seedValue=Math.imul(1664525,seedValue)+1013904223>>>0)/4294967296)
  const rgb=c=>[c>>16,(c>>8)&255,c&255]
  const dark=0x212d2b,steel=0x596361,black=0x161c1d,ivory=0xfff7df,oak=0xd79c62,orange=0xff601c,
    acid=0xd8f23c,pine=0x155449,wall=0xe1daca,blue=0x68cfea
  const place=(x,z,a=0)=>{ox=x;oz=z;ca=Math.cos(a);sa=Math.sin(a)}
  function quad(points,c,light=1,tile=-1){
    let buf=batches.get(batch)
    if(!buf){buf=[];batches.set(batch,buf)}
    const [r,g,b]=rgb(c)
    const us=tile<0?0:(tile%4)*.25,vs=tile<0?0:Math.floor(tile/4)/16
    for(const i of [0,1,2,0,2,3]){
      const [x,y,z,ao=1]=points[i]
      const v=light*ao/255
      buf.push(ox+x*ca+z*sa,y,oz+z*ca-x*sa,r*v,g*v,b*v,
        tile<0?-1:us+(i===1||i===2?.2485:.0015),vs+(i<2?.0615:.001))
    }
  }
  function box3(x,y,z,w,h,d,c,shade=1){
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2,k=z-d/2,f=z+d/2
    const lo=h>.6?.76:.92
    const p=[l,a,f,lo],q=[r,a,f,lo],u=[l,b,f],v=[r,b,f],s=[l,a,k,lo],t=[r,a,k,lo],m=[l,b,k],n=[r,b,k]
    quad([p,q,v,u],c,shade*(.87-.075*sa))
    quad([t,s,m,n],c,shade*(.71+.07*sa))
    quad([q,t,n,v],c,shade*(.68-.13*sa))
    quad([s,p,u,m],c,shade*(.96+.1*sa))
    quad([u,v,n,m],c,shade*1.055)
    quad([s,t,q,p],c,shade*.52)
  }
  function label(x,y,z,w,h,text,bg=dark,fg=ivory,pad=.1){
    let tile=signs.findIndex(o=>o.text===text&&o.bg===bg&&o.fg===fg&&o.pad===pad)
    if(tile<0)tile=signs.push({text,bg,fg,pad})-1
    quad([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],0xffffff,1,tile)
  }
  // Tapered cans, lamp posts, crockery and pot rims.
  function drum(x,y,z,r,h,c,top=r,sides=10,shine=1){
    const ring=(i,rr,yy)=>{const a=i*2*Math.PI/sides;return [x+rr*Math.cos(a),yy,z+rr*Math.sin(a)]}
    for(let j=0;j<sides;j++){
      const t=ring(j,top,y+h),v=ring(j+1,top,y+h)
      quad([ring(j,r,y),ring(j+1,r,y),v,t],c,(.77-.22*Math.cos((j+.5)*2*Math.PI/sides+sa+.55))*shine)
      quad([t,v,[x,y+h,z],[x,y+h,z]],c,shine*1.05)
    }
  }
  function plant(x,z,size,y=0){
    const r=size*.22
    drum(x,y,z,r*.74,size*.39,0xc76d46,r,14)
    drum(x,y+size*.36,z,r*1.06,size*.06,0xf3935f,r*1.07,14)
    drum(x,y+size*.42,z,r*.92,.01,0x45372a)
    for(let j=0;j<28;j++){
      const a=j*2.4,s=Math.sin(a),c=Math.cos(a),d=size*(.04+rnd()*.35),h=size*(.34+rnd()*.53)
      const l=rnd()*.1*size+.035*size,b=y+size*.41
      const v=[x+c*d,b+h,z+s*d],m=[x+c*d*.43,b+h*.55,z+s*d*.43],q=[x,b,z]
      for(let side of [-1,1]){
        const t=[m[0]+s*l*side,m[1]+.03,m[2]-c*l*side]
        quad([q,m,v,t],[0x547338,0x85a950,0x244c32,0x417947,0x337254][j%5],side===1?.88:1.09)
      }
    }
  }
  // Soft contact and window light baked into paving and ceramic floor tiles.
  function floorShade(x,z){
    let e=Math.min(6-Math.abs(x),5-Math.abs(z))
    const near=(x1,x2,z1,z2)=>Math.hypot(Math.max(0,x1-x,x-x2),Math.max(0,z1-z,z-z2))
    e=Math.min(e,near(-6,-4.94,-.6,4.2),near(4.58,6,-.34,4.15),near(-2.7,2,-4.95,-2.88),near(1.55,3.75,-.65,.53))
    return .73+.23*Math.min(1,Math.max(e,0))+.11*Math.cos(z*1.3+x*.5)-.31*Math.exp(-Math.max(e,0)*4)+
      (z>1&&Math.abs(x+z*.45)<1.45?.13:0)
  }
  function tile(x,z,w,d,c,q){
    const pt=(a,b)=>[a,.002,b,floorShade(a,b)]
    quad([pt(x,z+d),pt(x+w,z+d),pt(x+w,z),pt(x,z)],c,q)
  }
  batch='base'
  box3(0,-.24,.91,12.8,.44,12.1,0x928f83)
  box3(0,-.045,0,12.36,.08,10.28,0x888781)
  batch='shop'
  for(let i=0;i<24;i++)for(let j=0;j<20;j++)tile(-6+i*.5,-5+j*.5,.493,.493,0xd9d7c9,.98+.04*rnd())
  box3(0,2,-5,12.35,4,.24,wall)
  box3(-6,2,0,.25,4,10,wall)
  box3(0,3.96,-5,12.45,.14,.38,dark)
  box3(-6,3.96,0,.38,.14,10,dark)
  for(let i=-5;i<=5;i+=2)box3(i,1.95,-4.84,.09,3.9,.08,0xc8c2b4)
  for(const x of [-5.85,-2.94,2.35,5.84]){
    box3(x,1.96,-4.72,.16,3.92,.23,dark)
    box3(x,.23,-4.72,.21,.46,.27,orange)
  }
  box3(0,3.63,-4.71,11.88,.15,.19,steel)
  for(const z of [-2.4,1.45,4.32]){
    box3(-5.81,1.99,z,.16,3.97,.18,dark)
    box3(-5.69,2.97,z,.1,.17,.36,steel)
  }
  // Rear espresso bar, wood batten front, steel worktop, illuminated menu.
  box3(-.3,1.68,-4.69,5.1,3.36,.2,pine)
  for(let i=0;i<29;i++)box3(-2.7+.172*i,2,-4.575,.018,2.69,.04,0x1a6652)
  box3(-.3,1.06,-4.25,4.9,.13,.8,0x272220)
  box3(-.3,.49,-4.25,4.75,.98,.65,oak)
  box3(-.3,.51,-3.4,4.64,1.02,.88,0x704326)
  for(let i=0;i<53;i++)box3(-2.56+i*.087,.54,-2.937,.062,.94,.08,oak,.86+.18*rnd())
  box3(-.3,1.05,-3.39,4.84,.13,1.02,ivory)
  box3(-.3,.072,-2.89,4.67,.13,.04,dark)
  label(-.3,.61,-2.876,1.45,.39,'COFFEE',pine,ivory)
  for(let i=0;i<3;i++){
    const x=-1.93+i*1.62
    box3(x,2.94,-4.55,1.56,.99,.11,black)
    label(x,3.17,-4.48,1.47,.32,['FILTER','ESPRESSO','ICED'][i],black,acid,.18)
    for(let j=0;j<3;j++){
      const s=['HOUSE BLEND    12','BLACK COFFEE    11','SINGLE ORIGIN   16','ESPRESSO        9','FLAT WHITE     14','CAPPUCCINO     15','COLD BREW      16','ICED LATTE     18','ORANGE JUICE   14'][i*3+j]
      label(x,2.91-j*.17,-4.478,1.37,.158,s,black,ivory,.08)
    }
  }
  for(let i=0;i<3;i++){
    const x=-1.92+i*1.6
    drum(x,3.17,-3.27,.014,.83,dark)
    drum(x,2.91,-3.27,.226,.26,orange,.065,18)
    batch='lights';drum(x,2.895,-3.27,.217,.024,0xffedb8,.217,16,1.44);batch='shop'
  }
  box3(-.83,1.41,-4.15,1.3,.5,.46,0xb9bfbb)
  box3(-.83,1.38,-3.91,1.26,.36,.09,0x263231)
  box3(-.83,1.56,-3.81,1.29,.12,.15,0xcbc5af)
  for(let j=0;j<5;j++){
    drum(-1.31+j*.24,1.67,-4.13,.066,.128,ivory,.089)
    box3(-1.32+j*.24,1.47,-3.79,.08,.07,.17,black)
  }
  for(const x of [-2.28,1.72])plant(x,-4.24,.66,1.12)
  batch='neon';label(-.3,2.047,-4.49,2.42,.48,'GOOD MORNING',0x174e40,0xffcf62,.08)
  box3(-.3,1.863,-4.47,2.44,.018,.03,orange,1.85)
  batch='shop'
  function bottle(x,y,z,k){
    const [c,lid,name]=[[0x63371e,0x161919,'COLD'],[0x80c7df,0x3277be,'H2O'],[0xff9f19,0x227a47,'OJ']][k]
    drum(x,y,z,.074,.253,c,.073,8)
    drum(x,y+.253,z,.073,.052,c,.041,8)
    drum(x,y+.305,z,.041,.046,lid,.041,8)
    drum(x,y+.087,z,.076,.114,k===1?ivory:[oak,0,0xffe983][k],.076,8)
    label(x,y+.15,z+.077,.114,.079,name,k===1?ivory:k===2?0xffe983:oak,k===1?0x286aac:dark,.12)
  }
  batch='stock0'
  for(let i=0;i<5;i++)bottle(-1.53+.173*i,1.12,-3.17,0)
  batch='shop'
  box3(.86,1.175,-3.16,1.05,.128,.44,0x5c4234)
  batch='stock3'
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
    const x=.44+.165*i,y=1.26+j*.074
    box3(x,y,-3.13,.148,.069,.27,i%2?0x875acc:0xffb237)
    label(x,y,-2.992,.135,.061,'OAT',i%2?0x875acc:0xffb237,ivory)
  }
  batch='shop'
  // Chillers. The wall runs along the left edge of the plan.
  place(-5.96,1.86,Math.PI/2)
  box3(0,1.42,.38,4.64,2.84,.69,0x263738)
  label(0,2.58,.742,4.52,.45,'COLD  DRINKS',0x154d48,ivory,.14)
  for(let k=0;k<3;k++){
    const x=-1.5+1.5*k
    box3(x,1.29,.731,1.41,2.08,.052,0x9bc4c2)
    for(let j=0;j<5;j++){
      const y=.317+.402*j
      box3(x,y,.894,1.45,.047,.36,steel)
      box3(x,y,.994,1.43,.023,.18,ivory)
      const idx=k===0?1:k===1?5:0
      batch='stock'+idx
      for(let i=0;i<7;i++)bottle(x-.575+.191*i,y+.025,.923,k===0?1:k===1?2:0)
      batch='shop'
      label(x,y,1.081,.24,.064,['WATER  8','JUICE  14.5','COLD  16'][k],ivory,black)
    }
    for(const u of [-.71,.71]){
      box3(x+u,1.25,.947,.04,2.18,.36,black)
      batch='lights';box3(x+u*.95,1.29,1.02,.018,2.06,.02,0xd5fcff,1.35);batch='shop'
    }
    box3(x+.56,1.3,1.147,.037,.62,.045,black)
    for(let j=0;j<4;j++)box3(x,.078+.042*j,1.016,1.32,.021,.025,0x2f3938)
  }
  box3(0,.113,.87,4.62,.22,.24,black)
  box3(0,2.847,.42,4.67,.07,1.21,dark)
  batch='neon'
  box3(0,2.327,1.032,4.52,.039,.045,0x93efff,1.5)
  batch='shop'
  for(const a of [-1,1])plant(a*2.48,1,.81)
  place(0,0)
  // Sunshine-yellow bake case. Low backboard keeps the roofless view open.
  place(5.9,2,-Math.PI/2)
  box3(0,.52,.68,4.02,1.04,1.18,0xf5a832)
  box3(0,.1,.72,4.1,.17,1.2,dark)
  box3(0,1.04,.72,4.18,.1,1.29,ivory)
  box3(0,1.83,.16,4.08,1.55,.09,0xf4c267)
  for(let j=0;j<5;j++)box3(0,1.19+j*.26,.22,4,.015,.01,0xc88c44)
  for(let j=0;j<15;j++)box3(-1.82+j*.26,1.87,.23,.011,1.35,.012,0xc88c44)
  label(0,2.24,.244,3.45,.59,'BAKED DAILY',0xf6bc53,dark,.09)
  for(let j=0;j<2;j++){
    const y=1.12+j*.3,z=1.01-.41*j
    for(let side of [-1,1]){
      box3(.93*side,y,z,1.78,.067,.55,0x8e593a)
      box3(.93*side,y+.034,z,1.66,.026,.51,0xf6d999)
      batch=side<0?'stock2':'stock4'
      for(let i=0;i<5;i++){
        let x=side*.93-.65+i*.324
        if(side<0){
          for(let l=-2;l<=2;l++){
            const t=Math.abs(l)
            drum(x+.053*l,y+.053,z+t*.035,.057,.135-.033*t,[0xffb638,0xd97722,0xf6982a][t],.036,7)
          }
        }else{
          for(const [n,c] of [0xd7893b,0x6ea128,0xf6c544,0xca4433,0xf5b458].entries())
            box3(x,y+.068+n*.031,z,.271,.032,.23,c)
        }
      }
      batch='shop'
      label(side*.93,y,z+.284,.85,.118,side<0?'CROISSANT    13.50':'CLUB SANDWICH    28',dark,ivory)
    }
  }
  for(let i=0;i<23;i++)box3(-1.916+i*.174,.56,1.285,.145,.73,.043,0xf7af49)
  label(0,.62,1.318,1.55,.4,'HARBOR',ivory,0xe9471c)
  for(let i=0;i<18;i++)box3(-1.912+i*.225,2.705,.46,.222,.17,.98,i%2?ivory:orange)
  plant(-2.27,.6,.95)
  place(0,0)
  // Point of sale island, belt, receipt printer, terminal, chip reader.
  box3(2.62,.52,-.05,2.3,1.04,1.09,pine)
  box3(2.62,.087,-.04,2.34,.158,1.12,dark)
  box3(2.62,1.061,-.04,2.47,.125,1.27,0xdac2a0)
  box3(2.62,1.12,-.04,2.38,.041,1.19,black)
  for(let i=0;i<25;i++)box3(1.55+.089*i,.6,.521,.067,.77,.06,0x206655)
  label(2.62,.62,.559,1.72,.35,'CHECKOUT   01',pine,ivory)
  box3(2.52,1.16,.02,.64,.045,.34,steel)
  box3(2.52,1.34,-.052,.14,.38,.146,steel)
  box3(2.52,1.575,0,.84,.519,.07,black)
  label(2.52,1.643,.037,.77,.238,'SHIFTBOARD',dark,acid,.1)
  label(2.52,1.432,.037,.77,.14,'TAP TO PAY',acid,dark,.14)
  box3(1.885,1.24,.06,.3,.204,.26,steel)
  box3(1.885,1.374,.04,.2,.147,.017,ivory)
  for(let i=0;i<4;i++)box3(1.885,1.354+i*.022,.051,.156,.006,.006,steel)
  box3(3.25,1.21,.28,.236,.12,.34,dark)
  box3(3.25,1.271,.22,.182,.009,.126,blue)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)box3(3.194+.056*i,1.276,.338+j*.04,.042,.012,.028,j===2?acid:ivory)
  // Two freestanding racks in the back corners, with stacks of cartons.
  for(let side of [-1,1]){
    const x=side*4.26
    box3(x,1.33,-4.48,2.65,2.66,.6,steel)
    for(let i=0;i<4;i++){
      const y=.17+i*.61
      box3(x,y,-4.08,2.64,.08,.61,orange)
      for(let k=0;k<5;k++){
        const a=x-1.026+.513*k
        const h=.31+rnd()*.21
        box3(a,y+h/2+.04,-4.08,.466,h,.49,[0xaf7341,0xe0aa64,0xc68d56][(k+i)%3])
        box3(a,y+h/2+.04,-3.83,.058,h,.012,0xe8be83)
        box3(a,y+h/2+.04,-3.812,.22,.093,.018,ivory)
      }
    }
    for(let j=-1;j<=1;j++)box3(x+j*1.28,1.35,-3.773,.061,2.7,.09,0x243a3e)
    label(x,2.53,-3.707,2.5,.26,side===1?'PICKUP   /   02':'STOCK   /   01',dark,ivory)
    plant(x+side*.86,-3.13,1.45)
  }
  // Street-facing glazing, low window display, sign and shutter cassette.
  batch='base'
  for(let i=0;i<16;i++)for(let j=0;j<3;j++)box3(-6+.8*i,-.052,5.284+j*.651,.785,.091,.637,0xccc6bb,.94+.05*rnd())
  for(let i=0;i<16;i++)box3(-6+.8*i,-.104,6.901,.79,.191,.211,i%4<2?ivory:0x535a58)
  for(let side of [-1,1]){
    box3(side*3.746,.298,5.02,4.57,.61,.23,0x23483d)
    box3(side*3.746,.619,5.05,4.67,.07,.31,steel)
    for(let k=0;k<4;k++)box3(side*(1.47+1.51*k),1.685,5.01,.105,3.244,.19,dark)
    box3(side*3.74,2.57,5.03,4.62,.088,.177,dark)
    box3(side*1.47,1.378,5.037,.19,2.756,.39,dark)
    box3(side*6.027,1.865,5,.34,3.76,.512,pine)
    box3(side*5.994,2.05,-.04,.23,4.05,.22,dark)
  }
  box3(0,3.183,5.07,12.43,.97,.53,pine)
  box3(0,3.7,5.05,12.5,.07,.59,orange)
  box3(0,3.8,5.05,12.5,.139,.59,ivory)
  box3(0,3.927,5.05,12.55,.103,.65,dark)
  box3(0,2.72,5.12,12.5,.135,.77,0x102b25)
  label(0,3.202,5.345,6.12,.894,'HARBOR MARKET',pine,ivory,.093)
  for(let side of [-1,1]){
    for(let i=0;i<3;i++)box3(side*4.74,3.03+.172*i,5.35,2.8,.116,.023,[acid,0xffbc40,orange][i])
    for(let i=0;i<3;i++)box3(side*4.74,.162+.117*i,5.155,2.8,.071,.023,[acid,0xffbc40,orange][i])
  }
  batch='neon'
  label(0,3.202,5.355,6.12,.894,'HARBOR MARKET',pine,0xfffee8,.093)
  label(-2.27,2.004,5.19,1.09,.5,'OPEN',black,acid,.1)
  box3(0,2.658,5.483,12.23,.037,.026,0xffebad,1.28)
  batch='shutter'
  for(let i=0;i<32;i++)box3(0,.041+i*.083,5.023,2.82,.081,.124,i===0?dark:0x979f98)
  label(0,1.46,5.093,1.88,.52,'CLOSED',orange,ivory)
  batch='base'
  box3(0,.017,4.43,2.466,.02,1.048,0x354341)
  for(let i=0;i<11;i++)box3(0,.031,4.03+i*.08,2.42,.013,.013,0x576158)
  for(let side of [-1,1]){
    const x=5.59*side
    drum(x,0,6.26,.109,.54,dark,.085)
    drum(x,.52,6.26,.045,2.52,dark)
    drum(x,3,6.26,.086,.092,steel,.195)
    drum(x,3.09,6.26,.162,.365,0xb5aa86,.191)
    batch='lamps';drum(x,3.09,6.26,.176,.365,0xffe39c,.201,12,1.65)
    batch='base';drum(x,3.45,6.26,.258,.144,dark,.074)
    plant(4.796*side,5.85,1.47)
  }
  for(let j=0;j<4;j++)box3(3.43,.464,5.557+j*.154,1.87,.104,.14,oak)
  for(let j=0;j<3;j++)box3(3.43,.647+j*.124,5.52,1.87,.101,.103,oak)
  for(let j of [-.71,.71])box3(3.43+j,.236,5.79,.084,.464,.581,dark)
  box3(-2.26,.606,6.011,.747,1.144,.104,oak)
  label(-2.26,.791,6.071,.671,.389,'COFFEE',black,ivory,.1)
  label(-2.26,.424,6.071,.671,.35,'TO GO',black,acid,.15)
  box3(-2.26,.065,6,.74,.125,.47,oak)
  plant(-3.54,5.81,1.02)
  // As the lid descends, the right-side cutaway fills in and the block beyond appears.
  batch='side'
  box3(6,1.996,0,.19,4,10,wall)
  box3(6,3.946,0,.3,.16,10,dark)
  batch='base';box3(6,.19,0,.29,.38,10,steel)
  batch='roof'
  box3(0,4.082,0,12.38,.208,10.26,0x95a6a0)
  for(let i=0;i<32;i++)box3(-6.06+i*.391,4.212,0,.045,.064,10.3,0x65736f)
  for(const z of [-3,-.35,2.38]){
    box3(0,3.806,z,12,.25,.125,steel)
    for(let i=-1;i<=1;i++)box3(i*3.62,3.598,z,2.49,.214,.261,black)
  }
  batch='ceiling'
  for(const z of [-3,-.35,2.38])for(let i=-1;i<=1;i++)box3(i*3.62,3.49,z,2.33,.045,.248,0xfff5d8,1.46)
  batch='road'
  box3(0,-.321,5,62,.18,60,0x656769)
  for(let i=-4;i<=4;i++)box3(3.8*i,-.221,10.41,2.1,.016,.11,0xe9bc5e)
  batch='city'
  for(let i=-2;i<=2;i++){
    const x=i*9.5,h=6+Math.abs(i)*3
    box3(x,h*.5,-11,9.34,h,6,i%2?0xaa7460:0xc5ab8a)
    for(let j=0;j<Math.floor(h/2.7);j++)for(let k=-2;k<=2;k++){
      box3(x+k*1.78,1.73+j*2.63,-7.92,1.21,1.7,.17,0x445963)
      box3(x+k*1.78,.9+j*2.63,-7.85,1.33,.099,.29,ivory)
      box3(x+k*1.78,1.73+j*2.63,-7.82,.057,1.7,.04,0xc8c5b7)
    }
  }
  for(let side of [-1,1]){
    box3(side*9,2.16,0,5.46,4.76,9.89,0xb47d5c)
    for(let j=0;j<8;j++)box3(side*(6.62+j*.612),1.65,4.98,.46,2.29,.159,0x202d34)
    for(let j=0;j<3;j++){
      const x=side*(7.68+j*2.85),z=5.91
      box3(x,.23,z,1.48,.86,1.22,0x847f74)
      box3(x,.68,z,1.56,.1,1.28,0xb4b0a2)
      box3(x,.741,z,1.31,.03,1.02,0x584734)
      drum(x,.74,z,.136,2.91,0x574030,.082)
      for(let n=0;n<17;n++){
        const a=n*2.4,r=rnd()*1.23,u=x+r*Math.cos(a),v=z+r*Math.sin(a)
        const height=3.84+rnd()*.81-r*.6,rad=.39+rnd()*.47
        const color=[0x305542,0x55713e,0x6a8347,0x486739][n%4]
        drum(u,height-rad,v,rad*.34,rad,color,rad,7,.85)
        drum(u,height,v,rad,rad*.79,color,rad*.49,7)
      }
    }
  }
  // A second row of windows finishes the street behind the viewer.
  for(let j=-2;j<=2;j++){
    box3(j*8,3,34.45,7.96,6.7,1.18,0xb3a393)
    for(let n=-2;n<=2;n++)for(let m=0;m<2;m++){
      box3(j*8+n*1.48,1.6+m*2.5,33.79,1.08,1.67,.17,0x28414a)
      box3(j*8+n*1.48,.74+m*2.5,33.69,1.24,.09,.24,0xeeeecc)
    }
  }
  return {signs,groups:[...batches].map(([name,arr])=>({name,vertices:new Float32Array(arr)}))}
}

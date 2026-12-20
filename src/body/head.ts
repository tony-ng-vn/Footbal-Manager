import { blend, clamp, smooth, type Surface, tau, type XYZ } from './surface.ts'

// Cross sections in millimetres from the eye line. Width, face plane, occiput.
// A wider jaw and the small planes either side of the chin keep the head
// readable even when the whole face is only a few pixels tall.
const skull = [
  [-120, 11, 90, 58], [-117, 26, 103, 32], [-109, 43, 108, 8],
  [-97, 54.8, 106, -18], [-88, 60.3, 104.4, -33], [-83, 61.9, 104.5, -40], [-78, 62.6, 105.1, -46],
  [-70, 63.2, 106, -56], [-60, 63.8, 106.2, -64], [-52, 64.6, 106.2, -69.6],
  [-47, 65.3, 106.2, -72.9], [-44, 65.8, 106.2, -74.6], [-41, 66.3, 106.2, -76.3], [-38, 66.8, 106.2, -78],
  [-34, 67.5, 106.2, -79.9], [-29, 68.3, 106.4, -82], [-21, 69.7, 106.8, -85],
  [-13, 70.6, 106, -87.8], [-8, 70.9, 105.2, -89], [-4, 71, 104.9, -89.6], [0, 71.1, 105, -90],
  [6, 71, 106, -91], [13, 72, 109, -92], [20, 72, 110, -93],
  [29, 73, 109, -94], [47, 74, 107, -93], [64, 73, 102, -89],
  [79, 68, 94, -81], [94, 59, 82, -69], [105, 45, 66, -53], [114, 26, 45, -32], [117, 11, 23, -14],
]
const mm = (x: number, y: number, z: number): XYZ => [x*.001, 1.66+y*.001, z*.001]
const bell = (x: number) => Math.exp(-x*x)

function section(y: number) {
  const end = Math.max(1,skull.findIndex(row => row[0] >= y))
  const a = skull[end-1], b = skull[end]
  return a.map((v,i) => v+(b[i]-v)*clamp((y-a[0])/(b[0]-a[0])))
}

// The same cheek surface carries the eyes, mouth and eyebrows through turns.
function face(x: number, h: number, row = section(h)) {
  const [,w,front,back] = row
  const u = Math.abs(x)
  const cheek = bell((u-43)/20)*bell((h+24)/18)
  const orbit = bell((u-33)/18)*bell((h-1)/11)
  const base = (front+back)*.5 + (front-back)*.5*Math.max(0,1-(x/w)**2)**.34
  const bridge = bell((h+24)/24)*bell(x/10.8)*11
  const tip = bell((h+37)/10.7)*bell(x/10.2)*12
  const wing = bell((h+40)/6.1)*bell((u-11)/5.3)*8.4
  const chin = 2.35*bell(u/22)*bell((h+102)/12)
  const plane = 4.25*cheek - 5.3*orbit - 3.4*bell((u-48)/13)*bell((h+64)/24)
    + 3*bell(u/25)*bell((h+70)/14) + chin + bridge + tip + wing
    - 1.3*bell(x/3.5)*bell((h+56)/8)
  return base + plane * (1-(x/w)**2)
}

function ears(g: Surface, s: number) {
  // Helix and folded inner rim, tilted back at the top.
  g.rows([[.4,-10,.65],[.9,-6,.78],[1,-.8,.84],[.88,3,1],[.73,3.8,.96],[.61,2,.63],[.38,1.5,.51],[.22,3,.75],[.08,2.8,.65]],14,
    ([r,d,tint],a) => {
      const h = r*Math.cos(a)*29
      const u = r*Math.sin(a)*18
      return g.vertex(mm(s*(75+.56*u+.13*h+d),h-20,11-.22*h-.94*u+d),
        'Head',[tint,tint*.83,tint*.8])
    }, {flip:s>0,cap:true})
}

function eyes(g: Surface, s: number) {
  g.slot = 'detail'
  const eyelid = (u: number, v: number): XYZ => {
    const x = s*(33+u*16)
    const h = .8+u*1.45+(1-u*u)*(v < 0 ? 3.83 : 4.5)*v
    return mm(x,h,face(x,h)+.3+1.89*(1-u*u)*(1-v*v))
  }
  g.rows([-1,-.43,0,.56,1],15,(v,_,i) =>
    g.vertex(eyelid((i-7)/7.02,v),'Head',v===1?'#a6775b':v===-1?'#d8b69b':'#efe3d4'), {open:true, flip:s<0})
  // Layer the iris along the same convex plane. The lids crop the circles.
  const pupils = g.rows([[6.5,'#251d1b'],[5.5,'#492d20'],[4.7,'#805337'],[3.4,'#29191b'],[2.9,'#1b151a']],
    20, ([r,c],a) => {
      const u = Math.sin(a)*Number(r)/16
      const v = clamp(.5+(Math.cos(a)*Number(r)+.35-u*1.45)/(8.65*(1-u*u)))*2-1
      const p = eyelid(u,v)
      p[2] += .00047
      return g.vertex(p,'Head',String(c))
    },{flip:s>0})
  g.cap(pupils,s>0)
  const glint = eyelid(-s*.125,.46)
  glint[2] += .001
  g.sweep([glint,[glint[0],glint[1],glint[2]+.00025]], .0011,'Head','#fff5df',[0,1,0])
  const lash = Array.from({length:9},(_,i) => eyelid((i-4)/4,1))
  g.sweep(lash,[.00025,.00084,.0011,.0014,.0013,.00122,.00126,.0012,.0003],'Head','#5c3124')
  g.slot = 'skin'
  // Blend the lower lids into the cheeks and set the upper crease just
  // beneath the orbital ridge.
  for (const sign of [-1,1]) {
    g.rows([[0,.1,.58],[1.1,.59,.83],[3,1,.97],[4.4,.66,sign>0?.66:.93],[7,-.4,.95]],17,
      ([d,lift,tint],_,i)=>{
        const u = (i-8)/8.05
        const p = eyelid(u,sign)
        const x = p[0]*1000, h = (p[1]-1.66)*1000+sign*d*(1-u*u)
        const v = 1-(1-tint)*(1-u**4)
        return g.vertex(mm(x,h,face(x,h)+.3+lift*(1-u*u)),'Head',[v,v*.93,v*.88])
      },{open:true,flip:sign*s<0})
  }
  g.slot = 'detail'
  const brow = [[11,13],[14,14],[20,15],[29,16],[39,16.8],[46,16.1],[52,13],[57,10]]
  g.sweep(brow.map(([x,h]) => mm(s*x,h,face(x,h)+.46)),
    [.0007,.0035,.0042,.0043,.004,.0032,.002,.00045],'Head','#432c25',[0,0,1],.42,7)
}

function features(g: Surface) {
  g.slot = 'skin'
  for (const s of [-1,1]) {
    const dark = [6,8,10,12,14].map(x=>{
      const h = -45+(x-10)*.35+.3*bell((x-10)/2)
      return mm(s*x,h,face(x,h)+.28)
    })
    g.sweep(dark,[.00025,.0013,.0016,.0013,.0002],'Head',[.43,.24,.2],[0,-1,1],.88)
  }
  g.rows([[-6,-.55,.8],[-3,1.25,.98],[-.7,1.57,.74],[.6,1.47,.6],[2.5,1.37,.84],[5,-.6,.96]],17,
    ([dy,d,tint],_,i) => {
      const u = (i-8)/8.02, x = 27*u
      const h = -70+dy*(1-u*u)+.48*u*u+(dy>1 ? 1.4*bell((Math.abs(u)-.32)/.2) : 0)
      const c = 1-(1-tint)*(1-u**4)
      return g.vertex(mm(x,h,face(x,h)+d*(1-u*u)+.26),'Head',[c,c*(.78+u*u*.2),c*.8])
    },{open:true})
  g.slot = 'detail'
  g.sweep([-26,-20,-9,0,9,20,26].map(x=>{
    const h=-70+.48*(x/27)**2
    return mm(x,h,face(x,h)+1.96*(1-(x/27)**2)+.2)
  }),[.00038,.00088,.00073,.0009,.00073,.00088,.00038],'Head','#784435')
}

export function head(g: Surface) {
  g.slot = 'skin'
  g.rows([[1.414,.067,0],[1.462,.063,-.003],[1.49,.06,0],[1.515,.059,0],[1.558,.058,.005],
    [1.585,.061,.004],[1.624,.064,.005]],20,([h,r,z],a) =>
    g.vertex([r*Math.sin(a),h,z+.95*r*Math.cos(a)],h<1.51 ? blend('Spine2','Neck',(h-1.446)/.062) : blend('Neck','Head',(h-1.51)/.064),
      .99-.3*bell((h-1.55)/.042)*Math.max(0,Math.cos(a))-.24*bell((h-1.46)/.02)),{cap:true})
  const angles = Array.from({length:48},(_,i)=>i*tau/48)
  for (const s of [-1,1]) for (let j=1;j<12;j++) if (j%4) angles.push((s<0?tau:0)+s*j*tau/192)
  angles.sort((a,b)=>a-b)
  g.rows(skull,angles.length,(row,_,i)=>{
    const a = angles[i]
    const [h,w,front,back] = row
    const x = w*Math.sin(a)
    const z = Math.cos(a)>0 ? face(x,h,row) : (front+back)*.5+(front-back)*.5*Math.cos(a)
    const u = Math.abs(x)
    const shadow = z > 35 ? .36*bell((u-33)/22)*bell((h-4)/14)+.33*bell(x/15)*bell((h+45)/5)
      +.16*bell(x/16)*bell((h+81)/5)+.1*bell((u-16)/5)*bell((h+40)/6) : 0
    const flush = bell((u-44)/17)*bell((h+31)/16)
    const c = 1-shadow-.18*bell((h-74)/19)-.095*bell((h+90)/26)-.09*bell((u-34)/18)*bell((h+8)/6)-.085*bell((u-55)/11)*bell((h+59)/23)
    return g.vertex(mm(x,h,z),'Head',[c,c-.15*flush,c-.17*flush])
  }, {cap:true})
  features(g)
  for (const s of [-1,1]) {
    g.slot = 'skin'
    ears(g,s)
    eyes(g,s)
  }
}

export type Haircut = 'Sweep' | 'Crop'

export function hair(g: Surface, style: Haircut) {
  g.slot = 'hair'
  const sweep = style === 'Sweep'
  // A continuous hairline with temple notches, short sideburns and a low nape.
  const boundary = [[0,70],[.28,73],[.55,72],[.76,65],[.85,51],[.89,32],
    [1.04,23],[1.12,-9],[1.23,-9],[1.29,10],[1.49,14],[1.76,10],[1.86,-16],
    [2.06,-48],[2.26,-66],[2.52,-73],[Math.PI,-73]]
  const angles = [...new Set([...boundary.map(([a])=>a),...Array.from({length:44},(_,i)=>i*Math.PI/44)])].sort((a,b)=>a-b)
  angles.push(...angles.slice(1,-1).reverse().map(a=>tau-a))
  const crown = g.rows([-.02,0,.035,.065,.096,.127,.16,.2,.25,.3,.36,.43,.5,.58,.66,.74,.82,.89,.94,1],angles.length,(v,_,i)=>{
    const a=angles[i], angle = Math.min(a,tau-a)
    const b = Math.max(1,boundary.findIndex(([x])=> x>=angle))
    const [x1,y1]=boundary[b-1], [x2,y2]=boundary[b]
    const start = y1+(y2-y1)*(angle-x1)/(x2-x1)
    const t = Math.max(0,v)
    const scale = Math.cos(t*1.52)
    const h = start + (116-start)*Math.sin(t*1.52)
    const [,w,front,back] = section(h)
    const c = Math.cos(a)
    const arch = smooth((h-52)/43)*Math.max(0,c+.12)
    const part = bell((angle-.79)/.083)*bell((t-.2)/.39)*(Math.sin(a)<0 ? 1:0)
    const sideFlow = 14*a-8*t + 1.4*Math.sin(3*a-2*t)
    const flow = 11*a-23*t + .8*Math.cos(3*a-3*t) + 2*Math.sin(5*a)
    const quiff = smooth((c-.1)/.68)
    const groove = Math.sin(sideFlow)*(1-quiff) + Math.sin(flow)*quiff
    const ridges = sweep ? 1.33*groove - 3.15*Math.max(0,-groove)**4 - 6.4*part : 0
    const volume = v<0 ? -3 : 3+smooth(t*6)*(sweep?7.5+ridges:2)
    const wave = sweep ? arch : 0
    const x = Math.sin(a)*(w+volume*scale) - wave*10*Math.sin(t*3)
    const z = (front+back)/2+(front-back)/2*(c>0?c**.68:c)+c*volume*scale + wave*8*Math.sin(t*3)
    const y = h+(sweep?14:5)*t+wave*(21-3*Math.sin(2*a)+ridges*1.35)*Math.sin(t*3.1)
    return g.vertex(mm(x,y,z),'Head',.72+.2*t+.09*Math.sin(a*7+v*6)+.08*Math.cos(5*a)+ridges*.089)
  })
  g.cap(crown)
}

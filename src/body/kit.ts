import { sides, type Side } from './rig.ts'
import { blend, clamp, smooth, type Surface, tau, type Weight } from './surface.ts'

const { sin, cos, abs, PI } = Math

// A fabric fold has a broad ridge and a narrower shaded valley.
function fold(t: number) {
  return Math.exp(-t*t)-.85*Math.exp(-2*(t+1)*(t+1))
}

function waist(y: number, x: number, z: number): Weight {
  const side = x>0 ? 'Left' : 'Right'
  const front = smooth(z/.09)
  return ['Hips',side+'UpLeg', smooth((.96-y)/.215)*Math.min(1,abs(x)/.16)*(.62+.38*front)]
}

function trunk(y: number, x: number, z: number): Weight {
  if (y<.96) return waist(y,x,z)
  if (y < 1.062) return blend('Hips','Spine',(y-.96)/.102)
  if (y < 1.15) return blend('Spine','Spine1',(y-1.062)/.088)
  if (y < 1.3) return blend('Spine1','Spine2',(y-1.15)/.15)
  return blend('Spine2', (x>0?'Left':'Right')+'Shoulder', (abs(x)-.07)/.13 * smooth((y-1.31)/.1))
}

export function jersey(g: Surface) {
  g.slot = 'shirt'
  // Two open armholes in a continuous shirt. The sleeve shares the whole
  // perimeter, including the armpit, so the deltoid can rotate freely.
  const sections = [
    [.89,.163,.099], [.866,.181,.123], [.861,.188,.129], [.864,.19,.131], [.876,.189,.13],
    [.878,.187,.128], [.88,.188,.13], [.908,.183,.127], [.932,.18,.124],
    [.955,.177,.121], [.978,.174,.119], [1.001,.17,.116], [1.029,.166,.113], [1.058,.162,.11],
    [1.085,.161,.108], [1.115,.16,.108], [1.15,.162,.11], [1.18,.166,.113],
    [1.214,.171,.116], [1.248,.176,.117], [1.277,.18,.119], [1.294,.185,.122],
    [1.316,.193,.125], [1.34,.20,.126], [1.365,.202,.123],
    [1.39,.203,.115], [1.413,.2,.104], [1.433,.192,.093], [1.447,.18,.086],
    [1.462,.144,.078], [1.48,.106,.072], [1.494,.082,.069],
    [1.494,.079,.068], [1.497,.077,.067], [1.503,.072,.065], [1.502,.065,.057],
    [1.48,.062,.055],
  ]
  const n = 48, span = n/6
  const bottom = sections.findIndex(row=>row[0]===1.277), top = bottom+span
  const rows = sections.map(([y,rx,rz],j) => Array.from({length:n},(_,i)=>{
    const a=i*tau/n, c=cos(a), s=sin(a)
    // Fabric gathers at the lower back, loosening toward the untucked hem.
    const crease = smooth((y-.87)/.082)*smooth((1.32-y)/.19)
    const drape = sin(a*7+y*12)+.64*cos(a*13-y*9)
    const diagonal = Math.exp(-(((y-1.02-.095*s*s)/.081)**2))*cos((y-.98-.15*s*s)*54)
    // The fabric pulls diagonally from the underarm towards the waist.
    const side = abs(s)
    const tension = side*fold((y-1.012-.23*side-.041*s)/.031)
      + .88*fold((y-1.002-.115*s*s+.046*s)/.026)
    const gather = crease*(.0042*drape*(.3+s*s)+.005*diagonal*(c<0 ? 1 : .42))
      + .011*tension*smooth((y-.96)/.045)*smooth((1.31-y)/.052)
    const seam = smooth((side-.64)/.32)*smooth((y-1.15)/.18)*smooth((1.44-y)/.1)
    const tuck = .004*seam*cos((a+1.6*y)*12)
    const x = (rx+gather+tuck)*s
    const z = (rz+gather+tuck)*c*(1+.17*s*s) + .009*smooth((y-1.19)/.1)*smooth((1.44-y)/.07)
    const h = y-.033*Math.max(0,c)**2*smooth((y-1.435)/.06)
      +.006*s*s*smooth((.96-y)/.1)+.012*smooth((y-1.444)/.05)*smooth(-c)
    const shade = [0,1,2,5,top+3,top+4,top+7,top+8].includes(j) ? .63 : 1
    // Keep the chest taut above the folds and shade the shoulder seam.
    const chest = smooth((y-1.25)/.048)*smooth((1.42-y)/.05)*c*c
    const tone = .99-.14*s*s-.17*seam+.16*crease*diagonal+31*(gather+tuck)
      + .07*chest - .12*smooth((y-1.386)/.062)*s*s
    // Pack the front below the number. Both halves meet in plain fabric
    // at the sides, leaving space in the outer gutters for the cuffs.
    const u = .5-s*.45
    const v = c<0 ? .24+.76*clamp((y-1.074)/.308) : .19*clamp((y-1.29)/.113)
    // Fade out the side panel below the collar so the two bands of
    // stitching never combine to turn a light shirt black at the neck.
    const panel = 1-.31*smooth((side-.88)/.1)*smooth((1.45-y)/.05)
    const collar = 1-.6*smooth((y-1.488)/.012)-.15*smooth((y-1.44)/.05)*c*c
    return g.vertex([x,h,z],trunk(h,x,z),shade*tone*panel*collar,[u,v])
  }))
  for (let j=1;j<rows.length;j++) {
    for (let i=0;i<n;i++) {
      if (j>bottom && j<=top && i%(n/2)>=span && i%(n/2)<span*2) continue
      const next=(i+1)%n
      g.face(rows[j-1][i],rows[j-1][next],rows[j][next])
      g.face(rows[j-1][i],rows[j][next],rows[j][i])
    }
  }
  for (const side of sides) {
    const s = side==='Left' ? 1 : -1
    const previous = (i:number,j:number) => rows[j][(n+s*i)%n]
    let rim:number[] = []
    for (let i=0;i<span;i++) rim.push(previous(span+i,bottom))
    for (let i=0;i<span;i++) rim.push(previous(span*2,bottom+i))
    for (let i=0;i<span;i++) rim.push(previous(span*2-i,top))
    for (let i=0;i<span;i++) rim.push(previous(span,top-i))
    // Sleeve head to twin-stitched cuff. The underarm has a shorter seam.
    for (const [d, radius, slope, tone] of [
      [.033,.067,.073,.84],[.058,.068,.077,.99],[.081,.065,.073,1],[.112,.062,.059,1],[.134,.06,.041,1],
      [.154,.059,.024,1],[.169,.057,.01,1],[.171,.056,.009,.68],
      [.174,.057,.008,1],[.19,.057,0,.96],[.192,.056,0,.79],[.19,.052,0,.56],[.176,.05,0,.56],[.174,.038,0,.39],
    ]) {
      const ring = rim.map((_,i)=>{
        const a=-PI/4-i*tau/rim.length
        const dist = d-sin(a)*slope*(1-.48*Math.max(0,-sin(a)))
        const curve = smooth((.109-d)/.086)*Math.max(0,sin(a))
        const ripple = .003*cos(7*a+26*d)*smooth((d-.034)/.044)*smooth((.18-d)/.064)
          + .005*fold((d-.083+.056*cos(a))/.023)*smooth(.42-sin(a))
        const r = radius+ripple
        const x = s*(.193+.2*dist+sin(a)*r-.046*curve)
        const y = 1.403-dist+.204*sin(a)*r-.019*curve
        const z = -.064*dist+cos(a)*r*1.13
        const w = blend(side+'Shoulder',side+'Arm',(d-.021)/.11)
        const edge = d>=.174 ? 0 : .05
        return g.vertex([x,y,z],w, tone*(.91+.11*sin(a)+ripple*33), [s>0 ? edge : 1-edge, .7])
      })
      g.bridge(rim,ring,s<0)
      rim=ring
    }
  }
}

export function shorts(g: Surface) {
  g.slot = 'shorts'
  const rim = g.rows([[.793,.197,.127],[.819,.187,.122],[.857,.178,.112],
    [.902,.16,.097],[.933,.147,.085]].reverse(),32,([h,r,d],a) => {
    const x = sin(a)*r, c=cos(a)
    const y = h-.04*c*c*smooth((.85-h)/.06)
    const w = waist(y,x,d*c)
    return g.vertex([x,y,d*c*(1+.21*sin(a)**2)-.006],w,1-.28*smooth((y-.81)/.054))
  },{flip:true})
  const inseam = Array.from({length:7},(_,i)=>{
    const t = (i+1)/8
    return g.vertex([0,.753+.021*sin(t*PI),-.133+.254*t],'Hips',.63)
  })
  for (const side of sides) {
    const s = side==='Left' ? 1 : -1
    let band = [...Array.from({length:17},(_,i)=>rim[(32+s*i)%32]), ...inseam]
    for (const [h,cx,rx,rz,spoke,tone] of [
      [.736,.098,.102,.119,.96,1],[.706,.103,.101,.116,.8,1],[.676,.109,.099,.111,.57,1],[.65,.115,.098,.107,.32,1],[.624,.118,.097,.104,.09,1],
      [.61,.119,.097,.104,0,1],[.608,.119,.096,.103,0,.84],[.605,.119,.097,.104,0,.98],
      [.59,.12,.098,.104,0,.99],[.587,.12,.097,.103,0,.89],[.589,.12,.093,.099,0,.62],
      [.601,.118,.09,.098,0,.48],[.617,.112,.069,.07,0,.33],
      [.623,.106,.047,.047,0,.25],
    ]) {
      const next = band.map((_,i)=>{
        const base=(i-2)*tau/24, a=base-.16*spoke*cos(base), c=cos(a), u=sin(a)
        const x=s*(cx+rx*u)
        const pucker = .006*spoke*cos(a*6+h*17)+.004*spoke*cos(a*8-h*25)*smooth(-u*2)
          +.009*sin(spoke*PI)*fold((h-.67-.085*u)/.04)*c*c
        const y=h+.007*u+.009*spoke*u
        const z=.014-.02*spoke+(rz+pucker)*c
        const w = blend('Hips',side+'UpLeg',(.81-h)/.21+.49*smooth(abs(x)/.195))
        const panel = 1-.26*smooth((u-.9)/.08)
        return g.vertex([x,y,z],w,panel*tone*(.99-.35*smooth(-u)*spoke + pucker*31))
      })
      g.bridge(band,next,s>0)
      band=next
    }
  }
}

export function leg(g: Surface, side: Side, s: number) {
  const shin = side+'Leg', thigh = side+'UpLeg'
  g.slot = 'skin'
  g.rows([[.395,.05,0],[.44,.054,.009],[.463,.054,.017],[.482,.056,.021],
    [.505,.059,.022],[.527,.062,.02],[.547,.063,.016],[.58,.068,.011],
    [.602,.069,.009],[.617,.056,.007],[.624,.037,.006]],18,([h,r,z],a)=>{
    const patella = Math.exp(-(((h-.51)/.032)**2))*Math.max(0,cos(a))**6
    return g.vertex([s*(.102+.01*(.503-h))+r*sin(a),h,z+r*cos(a)*1.06+.009*patella],
      blend(shin,thigh,(h-.443)/.122),.96-.29*smooth((h-.552)/.055)-.18*smooth((.476-h)/.032)-.13*patella*sin(a)**2)
  })
  g.slot='socks'
  g.rows([
    [.065,.039,0,.65],[.114,.038,0,.81],[.135,.036,.002,.94],[.185,.035,.004,1],
    [.192,.037,.004,.87],[.2,.036,.004,1],[.265,.046,0,1],[.32,.057,-.002,1],
    [.355,.061,.001,.99],[.384,.06,.006,1],[.395,.059,.008,.97],
    [.399,.058,.009,.54],[.402,.061,.01,.56],[.408,.061,.011,1],[.446,.059,.015,1],
    [.454,.058,.016,.94],[.455,.055,.016,.74],[.45,.05,.016,.62],
  ],18,([h,r,z,c],a)=>{
    const x = s*(.11-.018*(h-.09))+r*sin(a)
    return g.vertex([x,h+.003*cos(a)*smooth((h-.33)*10),z+r*cos(a)*1.09],
      blend(side+'Foot',shin,(h-.076)/.068),c)
  })
}

export function arm(g: Surface, side: Side, s: number) {
  const upper = side+'Arm', lower = side+'ForeArm', hand = side+'Hand'
  g.slot = 'skin'
  // Palm through the forearm. Several rings around the elbow preserve the
  // changing inner crease and bony point when the arm swings forward.
  const profile = [
    [.796,.288,.084,.013,.034],[.814,.292,.078,.017,.041],[.845,.293,.071,.021,.039],
    [.866,.291,.061,.022,.032],[.883,.288,.055,.023,.028],[.895,.287,.051,.023,.027],
    [.922,.287,.043,.025,.028],[.963,.284,.031,.03,.034],[1.024,.278,.011,.039,.043],
    [1.072,.271,-.006,.041,.046],[1.102,.263,-.013,.039,.042],
    [1.119,.254,-.018,.038,.041],[1.135,.25,-.019,.039,.041],
    [1.151,.246,-.014,.041,.045],[1.179,.241,-.012,.045,.049],
    [1.208,.234,-.008,.046,.052],[1.224,.23,-.007,.04,.043],[1.236,.228,-.006,.026,.031],
  ]
  g.rows(profile,16,([h,x,z,rx,rz],a) => {
    const w = h<1 ? blend(hand,lower,(h-.85)/.074) : blend(lower,upper,(h-1.078)/.104)
    const c = cos(a)
    return g.vertex([s*x+sin(a)*rx,h-.008*c*smooth((.87-h)/.08),z+c*rz],
      w,.98-.38*smooth((h-1.177)/.055)-.13*smooth((.855-h)/.05)-.09*c*c*smooth((h-1.08)/.05)*smooth((1.19-h)/.05))
  },{cap:true})
  for (let i=0;i<4;i++) {
    const length = [.074,.083,.077,.063][i]
    const z = .112-.019*i, radius = [.0102,.0103,.0095,.0086][i]
    const reach = (3-i)*.004
    g.sweep([[s*.289,.821,z-.008],[s*.294,.804,z],[s*.292,.782,z+.005],
      [s*.283,.81-length*.68,z+.004+reach],[s*.273,.81-length*.9,z+.002+reach],
      [s*.257,.81-length,z+.001+reach]],
      [radius,radius*1.06,radius*.94,radius*.9,radius*.82,radius*.55], hand, .94, [s,0,0],1,8)
  }
  g.sweep([[s*.285,.858,.084],[s*.276,.839,.099],[s*.263,.822,.111],
    [s*.254,.794,.12],[s*.25,.78,.125],[s*.248,.775,.126]],
    [.012,.016,.014,.011,.01,.006],hand,.96,[0,0,1],1,9)
}

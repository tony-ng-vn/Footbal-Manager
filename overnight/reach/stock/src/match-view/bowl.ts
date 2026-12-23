import * as THREE from 'three'
import type { Pitch } from './ground.ts'

// Metres from the inner retaining wall. A bay follows either a straight
// tangent or a circular arc, so every level shares the same corners.
export type Bay = {
  steps: number
  length: (offset: number) => number
  point: (u: number, offset: number, height: number) => THREE.Vector3
}

function perimeter(halfX: number, halfZ: number, radius: number, spacing: number, depth: number) {
  const bays: Bay[] = []
  const x = halfX-radius, z = halfZ-radius
  const quarter = Math.PI / 2
  const corners = Math.max(2,Math.round(quarter*(radius+depth/2)/spacing))
  for (let side=0; side<4; side++) {
    const a = side*quarter, c = Math.cos(a), s = Math.sin(a)
    const tangent = side%2 ? z : x
    const normal = side%2 ? x : z
    const straight = Math.max(1,Math.round(2*tangent/spacing))
    const length = 2*tangent/straight
    for (let i=0; i<straight; i++) {
      bays.push({
        steps:1, length:()=>length,
        point(u,d,h) {
          const along = length*(i+u)-tangent, across = normal+radius+d
          return new THREE.Vector3(c*along+s*across,h,s*along-c*across)
        },
      })
    }
    const sweep = quarter/corners
    for (let i=0; i<corners; i++) {
      bays.push({
        steps:Math.ceil(16/corners), length:d=>(radius+d)*sweep,
        point(u,d,h) {
          const angle = a + (i+u)*sweep
          return new THREE.Vector3(c*tangent+s*normal+Math.sin(angle)*(radius+d), h,
            s*tangent-c*normal-Math.cos(angle)*(radius+d))
        },
      })
    }
  }
  return bays
}

export function enclosed(pitch: Pitch) {
  const scale = Math.min(1,pitch.width/68)
  return {
    navy:0x1b3860,
    end:Math.min((pitch.turfWidth-pitch.length)/2-.35, 2.4+4.4*scale),
    side:Math.min((pitch.turfDepth-pitch.width)/2-.35, 2.85+2.75*scale),
    radius:2+8*scale, spacing:6+4*scale,
    sightline:.06, balcony:1.8,
    tiers:[
      { rows:Math.round(2+12*scale), depth:.73+.07*scale, rise:.35 },
      { rows:Math.round(2+12*scale), depth:.73+.07*scale, rise:.43 },
    ],
    suite:1.75+1.25*scale,
    roof:{ coverage:1, glass:.24, rise:1.3+2.1*scale, headroom:1.8+scale },
  }
}

export type Design = Omit<ReturnType<typeof enclosed>, 'roof'> & {
  roof?: ReturnType<typeof enclosed>['roof']
}

export function layout(pitch: Pitch, design: Design = enclosed(pitch)) {
  const halfX = pitch.length/2+design.end, halfZ = pitch.width/2+design.side
  const { radius, end, side } = design
  const clearance = radius > Math.max(end,side)
    ? radius - Math.hypot(radius-end,radius-side) : Math.min(end,side)
  let depth = 1, height = .66
  const tiers = design.tiers.map((tier,i) => {
    if (i) {
      depth += design.balcony
      height += design.suite
    }
    // At constant rake the back pair of rows has the smallest C-value
    // (height above the next spectator's eyes on a ray to the nearest line).
    const setback = .54*tier.depth
    const near = clearance + depth + setback
    const far = near + (tier.rows-1)*tier.depth
    const rise = Math.max(tier.rise, ((height+1.1)*tier.depth + design.sightline*far)/near)
    const start = { ...tier, depthAtFront:depth, height, setback, rise }
    depth += tier.rows*tier.depth
    height += tier.rows*rise
    return start
  })
  depth += .7
  const bays = perimeter(halfX,halfZ,radius,design.spacing,depth)
  const cover = design.roof
  // Traverse the cantilever from the rear supports (0) to its leading edge (1).
  const roof = cover && cover.coverage > 0 ? {
    base:height+cover.headroom, sill:height+cover.headroom-.28, pier:.48, rib:.33,
    glazedFrom:1-cover.glass,
    depth:(t:number)=>depth*(1-cover.coverage*t),
    height:(t:number)=>height+cover.headroom+cover.rise*Math.sqrt(t*(2-t)),
  } : undefined
  return { halfX,halfZ,clearance,depth,parapet:height+.4,bays,tiers,roof,design }
}
export type Bowl = ReturnType<typeof layout>

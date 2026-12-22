// Generate exact ablations without modifying the simulation between replays.
export function setup({orig,nine,origAnkle,nineAnkle,add,swap,block,replaceBlock,read}) {
  const delayed = s => {
    s=swap(s,'function inward(',`// The centre can enter the disc while the ball is still above the boot.
// Keep the low side of the height crossing on the same free trajectory.
function descent(ball: Ball, duration: number, high: number) {
  let low = 1
  for (let i = 0; i < 34; i++) {
    const mid = (high + low) / 2
    if (travel(ball, mid * duration).position.z > bootHeight) high = mid
    else low = mid
  }
  return low
}

function inward(`)
    s=swap(s,'      const u = approach(x, y,','      let u = approach(x, y,')
    s=swap(s,`      const at = travel(ball, u * remaining * DT)
      if (at.position.z > bootHeight) continue`,`      let at = travel(ball, u * remaining * DT)
      const high = at.position.z > bootHeight
      if (high) {
        if (b.z > bootHeight) continue
        u = descent(ball, remaining * DT, u)
        if (u >= limit || u > first + 1e-9) continue
        at = travel(ball, u * remaining * DT)
      }`)
    return swap(s,'      if (!distance) continue','      if (!distance || (high && distance > contactDistance)) continue')
  }
  add('height',delayed(orig))
  const closing=s=>replaceBlock(s,'      // Use the achieved swing','      const foot = strike ?',block(nine,'      // Compare the two available normal speeds','      const foot = strike ?'))
  add('closing',closing(orig))
  add('both',closing(delayed(orig)))
  // Isolate the reach search with stock response, stock ankle and no delayed entry.
  let plane=replaceBlock(orig,'// Relative disc sweep','function inward(',block(nine,'// Relative disc sweep','// The top can support')+block(nine,'function meeting(','function inward('))
  plane=replaceBlock(plane,'  let at = travel(ball, u * remaining * DT)','  const t = elapsed + u * remaining',`  const at = travel(ball, u * remaining * DT)
  if (at.position.z > bootHeight) return
`)
  plane=replaceBlock(plane,'  const normal = bootNormal(nx','function inward(',`  const distance = Math.hypot(nx, ny)
  if (!distance || distance > contactDistance + 1e-12) return
  return { u, at, normal: { x: nx / distance, y: ny / distance, z: 0 } }
}

`)
  plane=swap(plane,'    let first = limit',block(nine,'    const bend = remaining','    let first = limit')+'    let first = limit')
  plane=replaceBlock(plane,'      const x = a.x - start[i].x','      const fx = cos(',block(nine,'      const contact = meeting(','      const fx = cos('))
  add('plane',plane)
  add('planeClosing',closing(plane))
  // These are falsification arms only. The coupled implementation is unchanged.
  add('low',swap(nine,'impact(at, foot, normal, passive.rebound, passive.friction)','impact(at, foot, normal, closing * DT < give ? 0 : passive.rebound, passive.friction)'),nineAnkle)
  add('tight',swap(nine,'contacts.some(c => c.index === i) ? give : 1e-9','1e-9'),nineAnkle)
  const radius=s=>swap(s,'import { contactDistance, field','import { bootRadius, contactDistance, field')
  const side=s=> {
    s=radius(delayed(s))
    return swap(s,`      if (!distance || (high && distance > contactDistance)) continue
      const normal = { x: nx / distance, y: ny / distance, z: 0 }`,`      if (!distance || (high && (distance <= bootRadius || distance > contactDistance))) continue
      const normal = { x: nx / distance, y: ny / distance, z: 0 }
      // A later descent can only meet the side while it is still closing.
      // A prepared swing cannot turn a missed overhead drop into a kick.
      if (high && (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y < 1e-6) continue`)
  }
  add('side',side(orig))
  function cap() {
    let s=side(orig)
    const anchor='function inward('
    s=swap(s,anchor,`// Only the upper surface supports a vertical load. A planar overlap
// well below that surface cannot manufacture an upward normal.
function normalAt(x: number, y: number, distance: number, z: number) {
  if (distance <= bootRadius && Math.abs(z - bootHeight) <= 1e-9) return { x: 0, y: 0, z: 1 }
  if (distance >= 1e-10) return { x: x / distance, y: y / distance, z: 0 }
}

`+block(nine,'// If a small rebound','function meeting(')+anchor)
    s=replaceBlock(s,'    if (d > contactDistance + (contacts.some','  }\n}\n\nfunction resolve',`    if (d > contactDistance + (contacts.some(c => c.index === i) ? give : 1e-9)) continue
    const normal = normalAt(x, y, d, p.z)
    if (normal) constraints.push({ index: i, strike: false, foot: { x: dx / DT, y: dy / DT, z: 0 }, normal })
`)
    s=swap(s,'    const a = ball.position, b = free.position','    if (!restart) settleOnTop(ball, free, start, end, elapsed)\n    const a = ball.position, b = free.position')
    s=replaceBlock(s,'      if (!distance || (high','      const fx = cos(',`      if (high && distance > contactDistance) continue
      const normal = normalAt(nx, ny, distance, at.position.z)
      if (!normal) continue
      // A later descent can only meet the side while it is still closing.
      // A prepared swing cannot turn a missed overhead drop into a kick.
      if (!normal.z && high && (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y < 1e-6) continue
`)
    s=swap(s,'(foot.y - at.velocity.y) * normal.y < 1e-6','(foot.y - at.velocity.y) * normal.y - at.velocity.z * normal.z < 1e-6')
    return s
  }
  add('cap',cap(),nineAnkle)
  const sweptTop = () => {
    let s=cap()
    s=replaceBlock(s,'// If a small rebound','function inward(',`// A resting ball or a small returning bounce can be supported only
// until the footprint leaves. Query the same path at intervening hits.
function supportedPath(ball: Ball, start: Boot[], end: Boot[], elapsed: number) {
  const p = ball.position
  if (Math.abs(p.z - bootHeight) > 1e-9 || ball.velocity.z < 0) return travel
  const duration = (1 - elapsed) * DT
  const free = travel(ball, duration)
  if (free.position.z >= bootHeight) return travel
  let covered = 0
  for (let i = 0; i < start.length; i++) {
    const dx = end[i].x - start[i].x, dy = end[i].y - start[i].y
    const x = start[i].x + elapsed * dx, y = start[i].y + elapsed * dy
    if (Math.hypot(p.x - x, p.y - y) > bootRadius) continue
    if (Math.hypot(free.position.x - end[i].x, free.position.y - end[i].y) <= bootRadius) {
      covered = duration
      break
    }
    let lo = 0, hi = duration
    for (let j = 0; j < 34; j++) {
      const mid = (lo + hi) / 2
      const at = travel(ball, mid).position
      if (Math.hypot(at.x - x - mid * dx / DT, at.y - y - mid * dy / DT) <= bootRadius) lo = mid
      else hi = mid
    }
    covered = Math.max(covered, lo)
  }
  if (!covered) return travel
  return (initial: Ball, seconds: number) => {
    const t = Math.min(covered, seconds)
    const next = travel(initial, t)
    if (!t || next.position.z >= bootHeight || next.velocity.z >= 0)
      return t === seconds ? next : travel(initial, seconds)
    // Only cancel downward motion into a face already under the ball.
    next.position.z = bootHeight
    next.velocity.z = 0
    return t === seconds ? next : travel(next, seconds - t)
  }
}

`)
    s=swap(s,'function descent(ball: Ball, duration: number, high: number)', 'function descent(ball: Ball, duration: number, high: number, path: typeof travel)')
    s=swap(s,'if (travel(ball, mid * duration).position.z','if (path(ball, mid * duration).position.z')
    s=swap(s,`    const free = restart ? ball : travel(ball, remaining * DT)
    if (!restart) settleOnTop(ball, free, start, end, elapsed)`,`    const path = restart ? travel : supportedPath(ball, start, end, elapsed)
    const free = restart ? ball : path(ball, remaining * DT)`)
    const k=s.indexOf('    const free = restart ?')
    s=s.slice(0,k)+s.slice(k).replaceAll('travel(ball,','path(ball,').replace('line, travel, field','line, path, field').replace('descent(ball, remaining * DT, u)','descent(ball, remaining * DT, u, path)')
    return s
  }
  add('supported',sweptTop(),nineAnkle)
  const above = s => replaceBlock(s,'      // A later descent can only meet','      const fx = cos(',`      // While the centre is above the side, overlap alone cannot turn
      // a separating ball into a strike on this or the following sweep.
      if (!normal.z && at.position.z + RADIUS > bootHeight) {
        const closing = (dx / DT - at.velocity.x) * normal.x + (dy / DT - at.velocity.y) * normal.y
        if (closing < 1e-6) continue
      }
`)
  add('upperSide',above(side(orig)))
  add('upper',above(sweptTop()),nineAnkle)
  const airOnly=s=>{
    s=replaceBlock(s,'// Relative disc sweep','// Only the upper surface',block(nine,'// Relative disc sweep','// The top can support'))
    s=swap(s,'    let first = limit',`    // The side and the upper face overlap in projection. Use the aerial
    // path to test their joint timing, keeping the existing ground sweep.
    const raised = Math.max(a.z, b.z) + RADIUS > bootHeight
    const bend = raised ? remaining * DT * (Math.abs(free.velocity.x - ball.velocity.x) +
      Math.abs(free.velocity.y - ball.velocity.y)) : 0
    let first = limit`)
    s=replaceBlock(s,'      let u = approach(x, y,','      const normal = normalAt(nx',`      let u = approach(x, y, b.x - a.x - remaining * dx, b.y - a.y - remaining * dy, contactDistance + bend)
      if (u > 1 || u >= limit || u > first + 1e-9) continue
      const r2 = contactDistance * contactDistance
      if (bend && x*x + y*y > r2) {
        // A curved graze may enter and leave between two clear samples.
        // Search to the first entry or the instant of closest approach.
        const passes = (b.x - boot.x)**2 + (b.y - boot.y)**2 > r2
        u = crossing(0, mid => {
          const { position: p, velocity: v } = path(ball, mid * remaining * DT)
          const t = elapsed + mid * remaining
          const rx = p.x - start[i].x - t * dx, ry = p.y - start[i].y - t * dy
          return rx*rx + ry*ry <= r2 || (passes && rx*(v.x - dx/DT) + ry*(v.y - dy/DT) >= 0)
        })
      }
      let at = path(ball, u * remaining * DT)
      if (at.position.z > bootHeight) {
        if (b.z > bootHeight) continue
        u = crossing(u, mid => path(ball, mid * remaining * DT).position.z <= bootHeight)
        at = path(ball, u * remaining * DT)
      }
      if (u >= limit || u > first + 1e-9) continue
      const t = elapsed + u * remaining
      const nx = at.position.x - start[i].x - t * dx, ny = at.position.y - start[i].y - t * dy
      const distance = Math.hypot(nx, ny)
      if (raised && distance > contactDistance + 1e-12) continue
      if (raised && exit && firstExit(a, at.position, last, field, home)) continue
      if (raised && obstacle && frameImpact(ball, at, u * remaining * DT, Infinity, path, field)) continue
`)
    return s
  }
  add('flight',airOnly(above(sweptTop())),nineAnkle)
  const flight=airOnly(above(sweptTop()))
  const conflict=closing(flight)
  add('flightClosing',conflict,nineAnkle)
  // If the original chord says contact but the integrated point remains
  // outside, bracket a subsequent actual entry. Leave late low chords alone.
  const late=swap(conflict,'      if (bend && x*x + y*y > r2) {',`      let early = false
      if (!raised && u > 0) {
        const p = path(ball, u * remaining * DT).position
        const t = elapsed + u * remaining
        early = Math.hypot(p.x - start[i].x - t * dx, p.y - start[i].y - t * dy) > contactDistance + 1e-12
      }
      if ((bend || early) && x*x + y*y > r2) {`)
  add('early',swap(late,'if (raised && distance > contactDistance + 1e-12)','if (distance > contactDistance + 1e-12)'),nineAnkle)
  add('review',read('review/contact.ts'),read('review/ankle.ts'))
  // Minimal alternative with no top, coupling, ankle, or planar change.
  let minimal=swap(above(side(orig)),'if (!normal.z && at.position.z + RADIUS > bootHeight)','if (at.position.z + RADIUS > bootHeight)')
  minimal=replaceBlock(minimal,'// The centre can enter the disc','function inward(',block(nine,'// Keep the inside end of the bracket','// The top can support'))
  minimal=replaceBlock(minimal,'        if (b.z > bootHeight) continue','      }\n      const t = elapsed',`        // Lift can reverse a descent. A high endpoint alone cannot
        // exclude a short interval below the top.
        const rises = b.z > bootHeight
        if (rises && (at.velocity.z >= 0 || free.velocity.z < 0)) continue
        u = crossing(u, mid => {
          const sample = travel(ball, mid * remaining * DT)
          return sample.position.z <= bootHeight || (rises && sample.velocity.z >= 0)
        })
        if (u >= limit || u > first + 1e-9) continue
        at = travel(ball, u * remaining * DT)
        if (at.position.z > bootHeight) continue
`)
  add('minimal',minimal)
  const highAnkle=swap(origAnkle,'  if (p.z > bootHeight) return',`  // An overhead projection alone cannot compress the ankle sideways.
  if (p.z + RADIUS > bootHeight) return`)
  const reviewAnkle=read('review/ankle.ts'),reviewContact=read('review/contact.ts')
  add('freeHigh',reviewContact,swap(highAnkle,'// The same contact can span',block(reviewAnkle,'// Height is bottom','// The same contact can span')+'// The same contact can span'))
  // Compare changing the release condition everywhere with changing only airborne recovery.
  for (const [name,gate] of [['blocked',''],['airBlock','p.z > 0 && '],['centreBlock','p.z + RADIUS > bootHeight && ']]) {
    const ankle=swap(reviewAnkle,
      '    const loaded = p.z <= bootHeight && Math.hypot(before[i].x - p.x, before[i].y - p.y) <= contactDistance + .00001',
      `    const x = before[i].x - p.x, y = before[i].y - p.y
    const loaded = p.z <= bootHeight && (Math.hypot(x, y) <= contactDistance + .00001 ||
      (${gate}Math.hypot(x - offset.x, y - offset.y) <= contactDistance))`)
    add(name,reviewContact,ankle)
  }
  add('chosen',read('chosen/contact.ts'),read('chosen/ankle.ts'))
  const selected=read('chosen/contact.ts')
  const quicker=swap(selected,'    for (let i = 0; i < players.length; i++) {',`    // Flight has constant acceleration over this interval. Two high
    // endpoints can dip into reach only around an interior minimum.
    const above = a.z > bootHeight && b.z > bootHeight && (ball.velocity.z >= 0 || free.velocity.z < 0)
    const count = above ? 0 : players.length
    for (let i = 0; i < count; i++) {`)
  add('quicker',quicker,read('chosen/ankle.ts'))
}

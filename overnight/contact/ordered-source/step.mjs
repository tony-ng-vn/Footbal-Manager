import { DT, GRAVITY, MASS, RADIUS } from '../../../src/physics/types.ts'
import { substeps, turf } from '../feet/feet.mjs'
import { bootRadius, chord, conflict, label, markers, stamp } from '../encounter/geometry.mjs'
import { add, dot, norm, pitch, resolve, scale, shoe } from './impulse.mjs'
import { centre, entry, gap, locate, piece, velocity } from './sweep.mjs'

// Diagnostic chord minima for the existing encounter metrics. Only the
// curved sweep can admit a contact. Keep every outgoing piece separately.
function span(list, from, to, start, end, ground) {
  const p = centre(start), q = centre(end)
  const gaps = list.map(m => {
    const s = chord(p,q,locate(m,from),locate(m,to),RADIUS+bootRadius)
    return [s.min,(from+(to-from)*s.at)/DT]
  })
  return { from:from/DT, to:to/DT, start, end, gaps, support:ground ? MASS*GRAVITY*(to-from) : 0 }
}

// One instance per run. Subdivisions change only numerical integration,
// never the prescribed marker velocity or its 120 Hz endpoints.
export function solver(env=turf, parts=1) {
  if (!Number.isSafeInteger(parts) || parts<1) throw RangeError('invalid partitions')
  const events = []
  let touching = null
  function interval(k, before, paths, hits, screen) {
    const list = markers(paths), spans = [], issues = []
    let ball = before, t = 0, count = 0
    const finish = stop => ({ ball, spans, issues, stop })
    const fail = (reason,details={}) => finish({ ...stamp(k,t/DT), reason, ...details })
    const finite = v => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)
    if (![ball.position,ball.velocity,ball.spin,env.wind].every(finite) ||
        list.some(m=>!finite(m.start) || !finite(m.end))) return fail('non-finite state')
    let limit = conflict(paths)
    const body = paths.length === 2 && screen?.(paths)
    if (body && (!limit || body.fraction < limit.fraction)) limit = body
    const until = (limit?.fraction ?? 1)*DT
    if (ball.position.z < 0) return fail('below pitch')
    for (let cut=1; cut<=parts && t<until; cut++) {
      const end = Math.min(until,DT*(cut/parts))
      while (t < end) {
        const arc = piece(ball,env,end-t)
        let dt = arc.h, first = null, issue = null
        for (const m of list) {
          const next = entry(arc,m,t)
          if (!next) continue
          if (first && Math.abs(next.time-dt) < 1e-13) {
            dt = Math.min(next.time,dt)
            issue = 'coincident markers'
            continue
          }
          if (next.time > dt) continue
          issue = next.fault
          first = m
          dt = next.time
        }
        const from = t
        const incident = arc.at(dt)
        t = dt === end-from ? end : from+dt
        // A velocity change at a pose knot is not evidence that contact
        // ended. Require a measured open gap before another onset.
        if (touching) {
          const m = list.find(x=>label(x)===touching)
          if (!m || [0,dt/2,dt].some(u=>gap(arc.at(u),locate(m,from+u))>1e-11)) touching = null
        }
        const risk = screen?.piece?.(paths,from/DT,t/DT,ball.position,incident.position)
        if (risk) {
          t = Math.min(t,Math.max(from,risk.fraction*DT))
          const cutoff = arc.at(t-from)
          spans.push(span(list,from,t,ball.position,cutoff.position,arc.ground))
          ball = cutoff
          return fail(risk.reason,{ marker:risk.marker })
        }
        spans.push(span(list,from,t,ball.position,incident.position,arc.ground))
        ball = incident
        if (limit && t >= until-1e-14) break
        if (issue) return fail(issue,issue==='coincident markers' ? {} : { marker:label(first) })
        if (!first && !arc.landing) break
        if (touching) return fail('load without resolved release',{ marker:touching })
        if (++count > 24) return fail('event limit')
        const surfaces = [], gaps = list.map(m=>gap(ball,locate(m,t)))
        const clock = stamp(k,t/DT)
        if (first && gaps.some((g,i)=>list[i]!==first && g<=0))
          return fail('occupied second marker')
        if (first) {
          const p = add(centre(ball.position),locate(first,t),-1)
          if (Math.abs(norm(p)-RADIUS-bootRadius)>1e-10) return fail('unresolved radial distance')
          if (dot(add(ball.velocity,velocity(first),-1),p) >= 0) return fail('nonclosing marker')
          surfaces.push(shoe(label(first),scale(p,1/norm(p)),velocity(first)))
        }
        if (incident.position.z === 0) surfaces.push(pitch(env.surface,incident.velocity.z))
        const result = resolve(incident,surfaces)
        if (!result.fault && first && result.contacts[0].prescribed < -1e-11) {
          result.fault = 'unsupported bearing shoe'
          result.outgoing = null
        }
        const event = { ...clock, incident, gaps, labels:list.map(label), ...result }
        events.push(event)
        if (result.fault) return fail(result.fault)
        ball = result.outgoing
        if (!first) continue
        const c = result.contacts[0]
        touching = c.name
        const { player, side, part, start, end:target } = first
        hits.push({ ...clock, player, side, part, tick:Math.floor(k/substeps), substep:k%substeps,
          start, end:target, normal:c.normal, velocity:c.velocity, gap:gaps[list.indexOf(first)],
          closing:c.approach, incident, outgoing:ball })
      }
    }
    return finish(limit ? { ...limit,...stamp(k,limit.fraction) } : null)
  }
  return { interval, events }
}

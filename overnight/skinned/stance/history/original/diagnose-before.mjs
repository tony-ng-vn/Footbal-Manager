// Isolate the same stride without an upper-body kick. The stride is a control,
// never a replacement for a recorded pose. No ball is supplied to the mixer.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { sides } from '../../../src/body/rig.ts'
import { movement, motion } from '../feet/feet.mjs'
import { modelForAudit } from '../skinned/mesh.mjs'
import { player, point } from '../skinned/replay.mjs'
import { recording } from '../skinned/recording.mjs'
import { degrees, errors, ground, leg, max, min, planar, plants, position, tab, topology } from './geometry.mjs'

const markerNames = ['ankle','toe','heel']
const xyz = p=>p.toArray()
const concise = report => {
  const {chords,...summary} = report
  return summary
}
const peak = (rows,get) => {
  const values = rows.map(get), v = max(values)
  return [v, rows[values.indexOf(v)].k]
}
function study(run) {
  const input = run.cases.reference.input, {frames} = run
  const stride = { frames:movement(input,'stride'), cases:run.cases }
  const frozen = modelForAudit(), control = modelForAudit()
  const pose = player(frozen,motion.Right), walk = player(control,motion.Right)
  const intervals = []
  for (const [i,side] of sides.entries()) {
    const boot = topology(frozen.mesh,side), ordinary = topology(control.mesh,side)
    const other = input.side !== side
    if (other) for (const [k,f] of frames.entries()) {
      const g = stride.frames[k]
      for (const key of ['x','vx','phase','idle','cadence']) assert.equal(f[key],g[key])
      assert.deepEqual(f.boots[i],JSON.parse(JSON.stringify(g.boots[i])))
    }
    for (const span of plants(frames,i)) {
      const {start,end,anchor} = span
      const main = ground(boot.edges,[3,Infinity]), gait = ground(boot.edges)
      const floating = ground(boot.edges,[3,Infinity])
      const rows = []
      for (let k=start;k<=end;k++) {
        const frame = pose(run,k), b = frame.boots[i]
        walk(stride,k)
        const l = leg(frozen,side), g = leg(control,side)
        const low = main.sample(k,boot.skin())
        const full = ordinary.skin()
        const strideFloor = gait.sample(k,full)
        const target = point(b.ankle)
        // Detached reference surface at the measured ankle, diagnostic ONLY.
        // This has no reach limitation. It is not a candidate pose.
        const shift = target.clone().sub(g.ankle)
        const detachedFloor = other ? floating.sample(k,full.map(p=>p.add(shift))) : null
        const measured = tab(markerNames,key=>xyz(point(b[key])))
        const rig = tab(markerNames,key=>xyz(l[key]))
        const estimated = target.clone().setY(l.ankle.y + b.clearance - low*.001)
        const deficit = l.hip.distanceTo(estimated)-l.span
        const e = errors(l,b)
        rows.push({ k, weight:frame.weights.Kick, phase:frame.phase, clearanceMm:1000*b.clearance,
          anchor, measured, rig, hip:xyz(l.hip), pelvis:xyz(position(frozen.joints.Hips)),
          knee:xyz(l.knee), extension:l.extension, lengthErrorMm:l.lengthError*1000,
          yaw:b.yaw, unrolled:xyz(l.sole.base), ...e, low, strideFloor, detachedFloor,
          floorTargetDeficitMm:deficit*1000, ikGoal:xyz(estimated),
          gaitFootDegrees:degrees(l.q.angleTo(g.q)), gaitToeDegrees:degrees(l.tip.angleTo(g.tip)),
          actualHeelRiseMm:1000*l.sole.rear.y, actualBallOfFootMm:1000*l.sole.front.y,
          strideHeelRiseMm:g.sole.rear.y*1000, strideReachMm:1000*(g.hip.distanceTo(target)-g.span),
          gait:other ? errors(g,b) : null,
          liftedByReachMm:low-1000*b.clearance, strideHip:xyz(g.hip) })
      }
      function travel(field,part) {
        const points = rows.map(r=>new Vector3(...r[field][part]))
        return max(points.map(v=>planar(v,points[0])))
      }
      const metrics = ['ankleMm','planarMm','heelMm','toeMm','unrolledMm','reachMm','lengthErrorMm',
        'gaitFootDegrees','gaitToeDegrees','floorTargetDeficitMm','clearanceMm','liftedByReachMm']
      const summary = { ...span,side,other,peak:tab(metrics,key=>peak(rows,r=>r[key])),
        unreachable:rows.filter(r=>r.reachMm>0).map(r=>r.k),
        clippedGoal:rows.filter(r=>r.floorTargetDeficitMm>-.4).map(r=>r.k),
        markerTravelMm:tab(markerNames,part=>[travel('measured',part),travel('rig',part)]),
        minExtension:min(rows.map(r=>r.extension)), maxExtension:max(rows.map(r=>r.extension)),
        skin:concise(main.report()), stride:other ? concise(gait.report()) : null,
        detached:other ? concise(floating.report()) : null,
        strideError:other ? tab(['heelMm','toeMm','unrolledMm','reachMm'],key=>peak(rows,r=>r.gait[key])) : null }
      intervals.push({ summary,rows })
    }
  }
  return intervals
}

const [source,out] = process.argv.slice(2)
const {data,digest} = recording(source)
const archive = { digest, units:'World X/Y/Z in Three metres. Y is up. Scalar lengths in mm.',records:{} }
for (const [side,run] of Object.entries(data.sides)) {
  const result = archive.records[side] = study(run)
  console.log('Kick',side,'side / start / end / covered / bound / stride / detached / max ankle, heel, toe, reach / angle')
  for (const {summary:s,rows} of result) {
    const fmt = n=>Number(n.toFixed(3))
    console.log(s.side,s.start,s.end,s.skin.covered,...[s.skin,s.stride,s.detached].map(p=>p ? fmt(p.stats[3].distanceMm) : '-'),
      ...['ankleMm','heelMm','toeMm','reachMm','gaitFootDegrees'].map(key=>fmt(s.peak[key][0])))
    if (s.start<=91 && s.end>=92 && s.other) {
      console.log('k, mix, recorded ankle Y, posed Y, sole low, reach, IK deficit, unroll error, gait angle, rear, stride rear, detached low')
      for (const r of rows) if (r.k%3===0 || [91,92,103,106].includes(r.k))
        console.log(r.k,...[r.weight,r.measured.ankle[1]*1000,r.rig.ankle[1]*1000,r.low,r.reachMm,
          r.floorTargetDeficitMm,r.unrolledMm,r.gaitFootDegrees,r.actualHeelRiseMm,r.strideHeelRiseMm,r.detachedFloor].map(fmt))
    }
  }
}
writeFileSync(out,JSON.stringify(archive)+'\n',{flag:'wx'})

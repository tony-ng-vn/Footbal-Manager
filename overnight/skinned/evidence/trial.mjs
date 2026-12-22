import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const local = f => import(pathToFileURL(process.env.L+'/'+f))
const { recording }=await local('recording.mjs')
const { modelForAudit,marker,bootIndices,vertex }=await local('mesh.mjs')
const { player,eventStep,ballPath,point,centre }=await local('replay.mjs')
const { motion,turf }=await local('../feet/feet.mjs')
const run=recording(process.env.F+'/traces.json.gz').data.sides.Right
const model=modelForAudit(), pose=player(model,motion.Right), mesh=model.mesh
const { reference,wide }=run.cases, [h]=reference.hits, step=eventStep(h)
const at=s=>{pose(run,s);return marker(model,h.side,h.part)}
const p=point(h.start).lerp(point(h.end),h.fraction)
const chord=at(h.k).lerp(at(h.k+1),h.fraction)
const actual=at(step),target=centre(h.incident.position)
const vertices=bootIndices(mesh,h.side).map(i=>vertex(mesh,i))
const ballErrorMm=target.distanceTo(ballPath(reference,turf)(step).position)*1000
console.log(JSON.stringify({step,vertices: mesh.geometry.attributes.position.count,bootVertices:vertices.length,
  measuredGapMm:h.gap*1000,markerChordErrorMm:chord.distanceTo(p)*1000,
  markerPosedErrorMm:actual.distanceTo(p)*1000,
  nearestVertexMm:1000*(Math.min(...vertices.map(v=>v.distanceTo(target)))-.11),
  ballErrorMm,missSeparationM:ballPath(wide,turf)(step).position.distanceTo(target)},null,2))
assert.ok(ballErrorMm<.001,'Rendered ball misses the measured strike.')

// Experiment 002. The caller supplies a frozen fit and one sighting at a time.
// No world, seed, defender instructions, outcome table or Python at inference.
import { OFFSET, decisionTicks, type Observation } from './possession.ts'
import { timingInput } from './stopping.ts'
import { TICK_HZ } from './types.ts'

type Net = { mu:number[], std:number[], layers:number[][][] }
export type Forecast = {
  nets:Net[], pace:number[][], base:number, trees:number[][][],
  evidence:[number[], number[][]][],
}

function predict(net:Net, features:number[]) {
  let x = net.mu.map((m,j) => (features[j]-m)/net.std[j])
  for (let layer=0; layer<net.layers.length; layer++) {
    const [matrix,bias] = net.layers[layer]
    const last = layer === net.layers.length-1
    const y = new Array<number>(bias.length)
    let p = 0
    for (let j=0; j<bias.length; j++) {
      let s = bias[j]
      for (let k=0; k<x.length; k++) s += x[k]*matrix[p++]
      y[j] = last ? s : s/(1+Math.exp(-s))
    }
    x = y
  }
  return x
}

export function gain(policy:Pick<Forecast,'base'|'trees'>,x:number[]) {
  let sum = policy.base
  for (const tree of policy.trees) {
    let node = tree[0]
    while (node.length > 1) node = tree[x[node[0]] <= node[1] ? node[2] : node[3]]
    sum += node[0]
  }
  return sum
}

export function strikeEstimate(pace:number[][],d:number) {
  const j = pace.findIndex(row => row[0] >= d)
  const [d0,t0,speed] = pace[j < 0 ? pace.length-1 : Math.max(0,j-1)]
  const run = j <= 0 ? t0 : t0 + (d-d0)*(pace[j][1]-t0)/(pace[j][0]-d0)
  return {run,speed}
}

// Compare every possible approach time to the same immediate reference.
// Each column represents one possible future, with no access to the actual one.
export function forecast(policy:Forecast, x:number[]) {
  const d = x[1]*3, along = x[2]*20, across = x[3]*8, vx = x[4]*6, vy = x[5]*6
  const reach = OFFSET / Math.hypot(along,across)
  const {run,speed} = strikeEstimate(policy.pace,d)
  let initial:number[]
  return decisionTicks.map((tick,i) => {
    const kick = run + tick/TICK_HZ
    const arrival = kick + (along*(1-reach) + vx*kick)/(speed-vx)
    const gap = across*(1-reach) + vy*arrival
    const input = [kick,along,across,vx,vy,arrival,gap,across+vy*kick,across+vy*arrival]
    const predictions = policy.nets.map(net => predict(net,input))
    const n = predictions.length
    const means = predictions[0].map((_,r) => predictions.reduce((s,p) => s+p[r],0)/n)
    if (i === 0) initial = means
    return means.map((value,r) => {
      if (i === 0) return 0
      const now = initial[r]
      const spread = Math.sqrt(predictions.reduce((s,p) => s+(p[r]-value)**2,0)/n)
      return gain(policy,[value, Math.abs(value), kick,along,across,vx,vy,gap,20*x[0],
        now,Math.abs(now),value-now,Math.abs(value)-Math.abs(now),run,spread])
    })
  })
}

// For matched research trials only. Bind one frozen fit for one opening.
// Keep the first matrix private, even when a planner also needs its values.
export function frozenOpening(policy:Forecast) {
  let first:{ input:number[], values:number[][] } | undefined
  function values(x:number[]) {
    if (!first) first = { input:[...x], values:forecast(policy,x) }
    else if (x.length !== first.input.length || !first.input.every((v,i) => Object.is(v,x[i]))) {
      return forecast(policy,x)
    }
    return first.values
  }
  return {
    forecast:(x:number[]) => values(x).map(row => row.slice()),
    reader:() => passReader(policy,values),
  }
}

export function readPass(policy:Forecast) {
  return passReader(policy)
}

// One reader per attempted pass. Update the plausibility of the forecasts
// using only changes in speed the player has observed so far.
function passReader(policy:Forecast, opening?:(x:number[]) => number[][]) {
  let values:number[][] | undefined
  let lastSpeed:number | undefined
  let change = 0, index = 0
  function look(x:number[]) {
    values ??= opening ? opening(x) : forecast(policy,x)
    const speed = Math.hypot(x[4],x[5])
    if (lastSpeed !== undefined) change += Math.abs(speed-lastSpeed)
    lastSpeed = speed
    const [cuts,bins] = policy.evidence[index]
    const ix = cuts.findIndex(k => change <= k)
    const weights = bins[ix < 0 ? cuts.length : ix]
    const scores = values.slice(index).map(row => row.reduce((s,v,j) => s+v*weights[j],0))
    const start = index + scores.indexOf(Math.max(...scores))
    const go = start === index
    return { index:index++, start, go, scores, weights:opening ? weights.slice() : weights }
  }
  return { look, shouldStart:(seen:Observation) => look(timingInput(seen)).go }
}

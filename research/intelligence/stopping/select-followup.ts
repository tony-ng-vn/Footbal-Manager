// Run after the eight training conditions. Repeat with the opening-only control fitted.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { decide, type Model } from './policies.ts'

const load = (name: string) => JSON.parse(readFileSync('artifacts/stopping/' + name + '.json', 'utf8'))
const { validation } = load('data') as { validation: { x: number[][], y: number[] }[] }
const pace = load('pace')
const seeds = [17,41,73]
const fits = (tag: string) => seeds.map(seed => load('followup/' + tag + '-' + seed))
const summary = (tag: string) => {
  const group = fits(tag)
  const results = group.map(({ seed, best }: {seed:number, best:Record<string, number>}) => {
    const { epoch, received, gained, lost, delayed, bce } = best
    return { seed, epoch, received, gained, lost, delayed, bce }
  })
  return { tag, results, total: results.reduce((n, row) => n+row.received, 0),
    lost: results.reduce((n, row) => n+row.lost, 0) }
}
const scores = []
for (const task of ['pair','curve']) for (const sight of ['raw','projected']) {
  for (const data of ['single','matched']) scores.push(summary([task,sight,data,'repeated'].join('-')))
}
scores.sort((a,b) => b.total-a.total || a.lost-b.lost ||
  Number(a.tag.includes('projected')) - Number(b.tag.includes('projected')))
const selected = scores[0].tag
console.log('Validation selection',selected)
const control = selected.replace('repeated','snapshot')
const models: Record<string, Model> = {}
for (const tag of [selected, control]) {
  const ranked = fits(tag).sort((a,b) => b.best.received - a.best.received ||
    a.best.bce - b.best.bce || a.best.epoch - b.best.epoch || a.seed - b.seed)
  for (const [i, fit] of ranked.entries()) {
    const { best, seed, opening, projection, objective } = fit
    const mode = objective === 'curve' ? opening ? 'opening' : 'curve' : opening ? 'snapshot' : 'repeated'
    const model: Model = { mode, seed, epoch: best.epoch, weights: best.weights, pace: projection ? pace : undefined }
    const stops = validation.map(row => decide(model,row.x))
    assert.deepEqual(stops, best.stops)
    assert.equal(stops.reduce((n,t,j) => n + (validation[j].y[t] ?? 0), 0), best.received)
    if (!opening || !i) models[(opening ? 'opening' : 'followup') + (i ? seed : '')] = model
  }
}
const save = (name:string, data:unknown, space=0) =>
  writeFileSync('artifacts/stopping/' + name + '.json', JSON.stringify(data, null, space) + '\n')
save('comparisons', { scores, selected, control: summary(control) }, 2)
save('challengers', models)
for (const [key, { seed, epoch }] of Object.entries(models)) console.log(key,seed,epoch)

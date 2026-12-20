import { decisionTicks } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { collect } from './table.ts'

const rows = collect(3100000, 400)
const wins = decisionTicks.map((_, a) => trainingRuns.map((_, d) =>
  rows.filter(({ y }) => y[a][d].received).length))
const bestAttack = trainingRuns.map((_, d) =>
  rows.filter(({ y }) => y.some(row => row[d].received)).length)
const bestDefense = decisionTicks.map((_, a) =>
  rows.filter(({ y }) => y[a].some(cell => !cell.received)).length)
const guaranteedPass = rows.filter(({ y }) => y.some(row => row.every(cell => cell.received))).length
const guaranteedStop = rows.filter(({ y }) =>
  trainingRuns.some((_, d) => y.every(row => !row[d].received))).length
const uniformWins = rows.reduce((n, { y }) =>
  n + Math.max(...y.map(row => row.filter(cell => cell.received).length)), 0)
console.log(JSON.stringify({ openings: rows.length, waitTicks: decisionTicks, runTicks: trainingRuns, wins,
  bestAttack, bestDefense, guaranteedPass, guaranteedStop, uniformWins }))

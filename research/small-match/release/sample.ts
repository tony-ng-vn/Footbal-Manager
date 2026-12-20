import { trials, type Choice } from './trials.ts'

const [first, count, ...modes] = process.argv.slice(2)
const choices = modes as Choice[]
if (!Number.isInteger(+first) || !Number.isInteger(+count) || +count < 1 ||
  !choices.length || choices.some(a => !['go', 'delay', 'reconsider'].includes(a))) throw Error('Expected first seed, count and choices')
for (let seed = +first; seed < +first + +count; seed++) {
  const rows = trials(seed, choices)
  console.log(JSON.stringify({ seed, choices, rows }))
}

// Production replaces this module with the same ranges and their paired outcomes.
export type Samples = { first: number, count: number, labels?: string }

const samples: { validation: Samples, training: Samples } = {
  validation: { first: 12000, count: 200 },
  training: { first: 1000, count: 1000 },
}

export default samples

const actions = new Set([
  'explain',
  'follow',
  'lane',
  'sight',
  'wider',
  'undo',
  'clear',
  'another',
  'play',
  'pause',
  'back',
  'forward',
  'slower',
  'faster',
  'original',
  'save',
])

function valid(s) {
  return (
    typeof s?.clip === 'string' &&
    s.clip.length > 0 &&
    Number.isSafeInteger(s.revision) &&
    s.revision >= 0 &&
    Number.isSafeInteger(s.tick) &&
    Number.isSafeInteger(s.end) &&
    s.tick >= 0 &&
    s.tick <= s.end &&
    Array.isArray(s.roster) &&
    s.roster.includes(s.selected) &&
    s.roster.includes(s.target) &&
    s.target !== s.selected &&
    new Set(s.roster).size === s.roster.length &&
    Array.from(s.roster).every((id) => typeof id === 'string' && /^(home|away)-([1-9]|1[01])$/.test(id))
  )
}

// Check at apply time, including offline. The UI bumps revision on every
// override or new request and clamps seeks against the live recording.
export function validateAction(request, issued, current) {
  if (
    !valid(issued) ||
    !valid(current) ||
    issued.clip !== current.clip ||
    issued.revision !== current.revision ||
    issued.selected !== current.selected ||
    issued.tick !== current.tick ||
    issued.end !== current.end ||
    issued.target !== current.target ||
    issued.roster.length !== current.roster.length ||
    !issued.roster.every((id) => current.roster.includes(id))
  )
    return null

  if (
    !request ||
    typeof request !== 'object' ||
    Array.isArray(request) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(request)) ||
    Reflect.ownKeys(request).length !== 3
  )
    return null
  for (const key of ['action', 'player', 'amount']) {
    const field = Object.getOwnPropertyDescriptor(request, key)
    if (!field?.enumerable || !Object.hasOwn(field, 'value')) return null
  }

  const { action, player, amount } = request
  const id = player === 'selected' ? issued.selected : player
  const limit = action === 'wider' ? 10 : action === 'back' || action === 'forward' ? 30 : 0
  if (
    !actions.has(action) ||
    !current.roster.includes(id) ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > limit
  )
    return null
  return { action, player: id, amount: amount || (limit ? 3 : 0) }
}

"""One-time pure extraction in this checkout. Protect both original files."""
import subprocess as sp
from pathlib import Path
root=Path('src/physics')
for source in ('strike.ts','motion.ts'):
    path=root/source
    assert path.read_bytes()==sp.check_output(['git','show','HEAD:'+str(path)])
p=root/'strike.ts'
s=p.read_text()
p.write_text(s.replace('function scaled(', 'export { FOOT_MASS, RESTITUTION, FRICTION, INERTIA }\n\nfunction scaled('))
p=root/'motion.ts'
s=p.read_text()
start=s.index('// Constant acceleration')
air=s[s.index('    const x = v.x - wind.x'):s.index('    remaining -= h')]
air='\n'.join(line[2:] for line in air.splitlines()).replace('remaining','duration')
after=s[s.index('      const turf = TURF'):s.index('    }\n  }\n  return bounced')]
after='\n'.join(line[2:] for line in after.splitlines())
p.write_text(s[:start]+'''export { TURF, DRAG }

// One continuous piece of the same motion. Return the time to the first
// landing, before the pitch impulse, or null after consuming the whole step.
export function advanceToPitch(ball: Ball, env: Environment, duration: number): number | null {
  const { position: p, velocity: v, spin: w } = ball
  const { wind } = env
  if (p.z <= 0 && v.z === 0) {
    ground(ball, env, duration)
    return null
  }
'''+air+'''
  if (!hit) return null
  p.z = 0
  return h
}

// Constant acceleration within each flight substep. Resolve the descending
// plane crossing analytically, then integrate the unused fraction of this tick.
export function advance(ball: Ball, env: Environment, duration = DT): boolean {
  const { velocity: v } = ball
  let bounced = false
  let remaining = duration
  while (remaining > 0) {
    const h = advanceToPitch(ball, env, remaining)
    if (h === null) break
    remaining -= h
    bounced = true
'''+after+'''
  }
  return bounced
}
''')

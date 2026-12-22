from pathlib import Path
p=Path('src/small-match/rules/compression.ts')
s=p.read_text().split('  // Compress first')[0]
s=s.replace('  const weight = 1.8 / list.length','''  const weight = Math.min(1, 1.8 / list.length)
  const closing = (c: Constraint) => {
    const d = add(c.foot, initial.velocity, -1), n = c.normal
    return Math.max(0, d.x*n.x + d.y*n.y + d.z*n.z)
  }
  const e = fixed.length ? 0 : constraints.some(c => !c.strike && closing(c)) ? passive.rebound : powered.rebound''')
s=s.replace('impact(trial, p.c.foot, p.normal, 0,','impact(trial, add(p.c.foot, p.normal, e * closing(p.c)), p.normal, 0,')
s=s.replace('residual < 1e-7','residual < 1e-12')
s+='''  const changes = boots.map(({ c, v }) => ({ ...c, change: v }))
  return { ball: { position: initial.position, velocity: v, spin: w }, changes }
}
'''
Path(__file__).with_name('trials').joinpath('r1.ts').write_text(s)

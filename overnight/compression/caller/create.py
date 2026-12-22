from pathlib import Path
import subprocess
p='src/small-match/rules/contact.ts'
source=subprocess.check_output(['git','show','fa0d8af952a83b95c6d4e3617247448be6d6aa90:'+p],text=True)
def swap(a,b):
 global source
 assert source.count(a)==1,a
 source=source.replace(a,b)
swap("""// A foot resting against the ball need not be closing until another impulse
// drives the ball into it. Keep the small compliance band only for a foot
// already loaded in this interval, never for a new kick.
function supports(constraints: Constraint[], { position: p }: Ball, t: number, start: Boot[], end: Boot[],
  contacts: Contact[]) {""","""// A touching boot can load when another impulse drives the ball into it.
// A gap, even after recoil, belongs to the next sweep of the remaining time.
function supports(constraints: Constraint[], { position: p }: Ball, t: number, start: Boot[], end: Boot[]) {""")
swap('contactDistance + (contacts.some(c => c.index === i) ? give : 1e-9)','contactDistance + 1e-9')
swap('supports(hit.constraints, incident, elapsed, start, end, contacts)','supports(hit.constraints, incident, elapsed, start, end)')
(Path('artifacts/phase1/compression/caller')/p).write_text(source)

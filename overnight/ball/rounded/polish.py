from pathlib import Path
import re
p=Path(__file__).parent
f=p/'RESULTS.md'
s=f.read_text()
s=s.replace('This precision describes the numerical comparison, not physical calibration.', 'This precision describes only the numerical comparison.\nPhysical calibration remains untested.')
s=s.replace('The nearest point still leaves 39.658 mm of air. The old hit was at 42.795 mm.','The minimum gap is 39.658 mm, with 42.795 mm of air at the old hit.')
s=s.replace('At d = 101 mm a descending ball actually reaches the rim at fraction 0.471472. It touches without spending the swing.', 'At d = 101 mm a descending ball reaches the rim at fraction 0.471472 without spending the swing.')
s=s.replace('The second boot stays at least 35.344 mm clear. The previous lateral push came at 45.564 mm clearance.', 'The second boot stays at least 35.344 mm clear, with 45.564 mm of air at the previous lateral push.')
s=re.sub(r'^\| 10, outward overhead pass \| .*$', '''| 10, outward overhead pass | Descent produces 0.588 m/s inward along the rim normal at step 1 plus fraction 0.729042. |

In test 10 the advancing boot also touches at step 6 plus fraction 0.005483.
The tilted normal is outside the powered face cone.
The old later strike was credited 15.052 mm clear.''',s,flags=re.M)
s='\n'.join(re.sub(r'\. (?=[A-Z])','.\n  ',line)if line.startswith('- ')else line for line in s.splitlines())+'\n'
f.write_text(s)
f=p/'HANDOFF.md'
s=f.read_text().replace('and finished within the 90-minute limit.', 'and the receipt audit finished around 08:12 UTC, within the 90-minute limit.')
s=s.replace('The metered workload used under 100 CPU seconds of the 155-second allowance, including failed probes and repeat checks.', 'The metered workload used about 94 CPU seconds of the 155-second allowance, including failed probes and repeat checks.')
f.write_text(s)

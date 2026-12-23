from pathlib import Path
import runpy,sys
script=Path(__file__).with_name('log.py')
for entry in [
['baseline','baseline','Does a blanket request or one-tick delay preserve support versus passive EarlyBrace?',
 'Only the time of permission for the frozen Steer command varies.',
 'Immediate play can support both directions but adds falls. A blanket delay loses all three two-way results. Both make a real swinging miss on the angled quiet delivery. A wide pass never triggers a command.',
 'Use all three references. Neither unconditional strike is safe.',
 'Apply the frozen single-sole test on these same starts.'],
['1','strict','Is a full stop on the opposite sole necessary to permit the second action?',
 'Require recent mean and last opposite load, recent chest tilt and extrapolated COM inside the single support sole.',
 'The test made only two requests among 16 pushed cases, neither powered. It lost all seven supported actions and both reflected quiet demonstrations. The initial quiet margin is about -60 mm, despite normal load on both feet.',
 'Reject. The absence of additional falls is entirely explained by avoiding failed requests.',
 'Allow finite single support before the fixed motion returns the other foot. Keep the same load and tilt checks.']]:
    sys.argv=[str(script),*entry]
    runpy.run_path(str(script),run_name='__main__')
print('Saved baseline and first result')

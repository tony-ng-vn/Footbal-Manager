# Local screen-time alignment

For the 36.13 s MOV recorded at 3.32.02 PM, use these approximate Movement Lab Start at values for visual review.
The rule is local seconds = Cloud label + offset.
Keep playback rate unchanged.
These are different camera passes through a similar sequence.

| Export | Scene | Offset in 1/600 s | Start at | Last sample |
| --- | --- | ---: | ---: | ---: |
| A a5648f0 | Wider side replay, more pitch around both players | -230 | 11.992 | 12.417 |
| B 63548c6 motion | Tighter replay, white 17 falls as 5 crosses foreground | -120 | 9.717 | 11.217 |
| B 63548c6 drill | Solo footwork | unknown | unset | unknown |

A sample 13 maps to about 12.100 s.
The corrected A handoff assigns left strike and right support with the ball moving to the player's right.
That interpretation comes from A alone.
The old b608eee face and ball marks agree with the corrected export, but the old anatomical labels are superseded.
B has 17 accepted poses in 19 samples.
Keep indices 10 and 11 blank.
Its last sample is close to the cut between local PTS 6735 and 6745.
Avoid extrapolation.
B drill has 24 samples from another recording.
A one-frame-per-second survey of the local movie showed a white-shirt challenge and a green-shirt sequence, with no convincing two-second solo counterpart.
That survey cannot exclude every short passage.
A source still showing the drill background and its sample label would help establish whether to look further.

## Evidence and limits

I identified the replay order and framing first, then estimated offsets from the opening leg sweep and ball position.
For example A opens near local tick 7195 with the ball near (269,202) and a trailing raised boot.
B opens near tick 5830 with the ball near (214,177) and the defender striding across the diagonal line.
Later the ball passes the defender and the face reverses its horizontal motion in A.
In B the ball travels far left while the defender falls.
The local marks are visual estimates made with the Cloud observations available.
The later rows check a different moment but the sheets were inspected together, so this is development evidence.

Compare mean Euclidean distances in a 454 x 254 local image, with no spatial fitting.
Scale A's manual grid independently along each axis.
Undo B's detector crop for the nose and use its normalized image circle candidates where present.
These are imperfect proxies for visible face and ball centers.
Exclude rejected poses and missing marks.
Use the nearest annotated presentation timestamp, with ties going earlier.
The script checks every pairing is within 50 ms.
It uses A's first six marks and B's first seven accepted poses as the early group.

| Later observations | Zero offset | Earlier by about 80 ms | Proposed | Later by about 80 ms |
| --- | ---: | ---: | ---: | ---: |
| A face (6) | 70.91 | 12.64 | 4.73 | 11.95 |
| A ball (4) | 39.20 | 16.27 | 3.88 | 12.59 |
| B nose (10) | 21.87 | 9.35 | 3.24 | 9.84 |
| B ball candidate (8) | 69.51 | 9.84 | 2.47 | 27.73 |

B still gives 3.21 and 2.30 px without its final sample, versus 19.62 and 58.54 at zero.
A's early face alone favors the earlier control (3.64 versus 4.23 px).
Both later landmarks favor the proposed shifts over the coarse controls.
The proposals are not unique.
Moving A 10 ticks later improves later face error to 3.93 px and leaves ball error unchanged.
Moving B 10 ticks earlier gives identical scores because the nearest marks repeat.
Repeated pictures, manual placement, sparse labels and different screen crops limit precision.
No common source clock, speed correction, person identity, contact, support, world trajectory or force follows from this check.
For tighter timing, save two separated source frame crops with their original PTS and export indices per take to check both offset and drift.

## Reproduce from repository root

Set MOV to the supplied local movie path.
The script uses Python 3.11+, Git and ffprobe.
It verifies the file digest, video time base and presentation ticks, then scores the stored manual observations.
It does not decode or infer new landmarks.

```sh
research/.venv/bin/python research/human-motion/alignment/check.py "$MOV"
```

To inspect the annotations again, decode into an empty ignored directory.
Each JPEG filename gives its presentation tick in the CSV.
Read pixel coordinates from the upper left.

```sh
mkdir -p artifacts/movement/alignment
~/.local/bin/agent-process run --name alignment-review --ttl 90 -- ffmpeg -n -loglevel error -threads 1 -ss 7.8 -copyts -i "$MOV" -to 13.9 -filter_threads 1 -vf scale=454:254 -fps_mode passthrough -enc_time_base 1:600 -frame_pts 1 -threads 1 -q:v 2 artifacts/movement/alignment/%05d.jpg
```

Local alignment review checked coordination 38e33b9 with no outstanding alignment orders.

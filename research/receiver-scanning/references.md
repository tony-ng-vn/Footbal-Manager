# What informed the experiment

## Football and perception

[Jordet et al. (2020)](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.553813/full) studied 9574 possessions from 27 players at one Premier League club.
They found differences by position and pressure and a small positive association with pass completion after adjustments.
This motivates the question, without establishing that increasing a player's scan count will cause better receptions.

[Aksum et al. (2021)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0244118) recorded four midfielders and measured absence of the ball from the eye-tracking video.
Across 869 scans the median absence was 0.34 s.
We record both turns and actual loss of the ball from the simulated visual field.
Our horizontal sensor has a different aperture and no vertical axis.
Neither this duration nor an observed match frequency enters the reward.

[Head-movement direction in football (2023)](https://pubmed.ncbi.nlm.nih.gov/37440444/) reports an association between the last look and the foot used at reception.
We can test whether the chosen side affects contact, but the shared motor has one effective boot.
There is no claim about foot preference or human biomechanics.

[Perception and action in sports (2019)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7739830/) discusses peripheral monitoring and limits on spatial detail.
[Eye-head coordination during large gaze shifts](https://pubmed.ncbi.nlm.nih.gov/7760133/) shows distinct eye and head dynamics.
[Large eye-head gaze shifts (2024)](https://link.springer.com/article/10.3758/s13428-023-02316-w) gives a useful example in figure 3.
In that recording, a large combined gaze shift took about 250 ms while the head moved for about 400 ms.
A combined direction can move faster than the head.
Our two levels of position precision, combined gaze ray, finite slew and command interval are modeling choices.
They do not reproduce eye trajectories, blinks, crowding, visual reaction times or the full field of human vision.

At 400 degrees per second, an uninterrupted 200 ms shoulder command covers 80 degrees from a stationary forward start.
The ball straight ahead is just beyond the 78 degree outer half-angle at that instant.
If the controller returns immediately, another 150 ms brings gaze back inside the 30 degree focus region.
It may miss only one ball image in that movement.
Sampled absence in this setup cannot be converted into the duration of a human head turn.
The [slower gaze](results/slowGaze.json) and [sensor](results/sensor.json) tests check how these choices influence possession.

## Learning to gather information

[Bajcsy (1988)](https://people.eecs.berkeley.edu/~yang/courses/cs294-6/papers/Bajcsy.active%20Perception.pdf) treats sensing as controllable.
[Kaelbling, Littman and Cassandra (1998)](https://doi.org/10.1016/S0004-3702(98)00023-X) explain planning with partial observations.
The latest sighting, estimated motion, age and past directions are a compact approximation to a belief state.
Two physically different starts can have identical observations.
Forecast uncertainty here is a heuristic error scale.

[Mnih et al. (2014)](https://proceedings.neurips.cc/paper_files/paper/2014/hash/3e456b31302cf8210edd4029292a40ad-Abstract.html) learned where to sample with a recurrent attention model.
[Hausknecht and Stone (2015)](https://arxiv.org/abs/1507.06527) studied an LSTM value function with incomplete observations.
Both are relevant if explicit tracks lose essential history.
The [previous memory study](../intelligence/experiment-003/memory/README.md) found value in a short history for motion prediction.
The present test asks whether a small model can exploit that history while acting.
It makes no empirical comparison to a recurrent neural network.

[Khatibi, Teimouri and Rezaei (2021)](https://eprints.whiterose.ac.uk/id/eprint/169894/12/102373.pdf) trained active vision in robot soccer for localization with a reward tied to viewpoint and ball visibility.
That reward answers a different question.
Here a look has to earn its value through the ball and the receiver's subsequent play.

[Lagoudakis and Parr (2003)](https://users.cs.duke.edu/~parr/icml03.pdf) discuss policy improvement from simulated action returns.
With cheap deterministic resets we can measure the difference between two returns from the same hidden state and history.
Only the offline data collector can reset.
The actor can only generalize from observations.
We regress differences, including zero on ties.
This estimates one change followed by the baseline, so the new policy's repeated decisions need testing in closed loop.

[Agarwal et al. (2021)](https://proceedings.neurips.cc/paper_files/paper/2021/file/f514cec81cb148559cf475e7426eed5e-Paper.pdf) highlight uncertainty in small numbers of training runs.
We separate variation across three fits from paired scenario sampling intervals conditional on frozen weights.
The latter cannot establish reliability over arbitrary retraining or opponents.

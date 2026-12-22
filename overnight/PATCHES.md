# How to read the changes

The reference commit is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Each file was checked individually with git apply --cached --check against that exact tree.
A clean check means Git understood and could place the diff.
It does not imply that the patch improves play, builds, contains its dependencies or composes with a second patch.
A file that needs context may be an incremental edit, a different base or an ordinary text comparison.
Read its neighboring handoff before using it.

Applying only Joint.patch gave the tree 5f205eac5efd0cc85db80b9ba905ea2dfdc52003.
Reversing it restored the entire reference tree.

| File | Applies by itself |
| --- | --- |
| [Joint.patch](<Joint.patch>) | Yes |
| [across/across-increment.patch](<across/across-increment.patch>) | Yes |
| [across/across.patch](<across/across.patch>) | Yes |
| [animation/animation.patch](<animation/animation.patch>) | Yes |
| [animation/grounding/animation.patch](<animation/grounding/animation.patch>) | Yes |
| [animation/grounding/inherited.patch](<animation/grounding/inherited.patch>) | Yes |
| [animation/grounding/r3-byte.patch](<animation/grounding/r3-byte.patch>) | Yes |
| [animation/grounding/watch-adapter.patch](<animation/grounding/watch-adapter.patch>) | Needs context |
| [animation/r1.diff](<animation/r1.diff>) | Yes |
| [animation/r2.diff](<animation/r2.diff>) | Yes |
| [animation/r3.diff](<animation/r3.diff>) | Yes |
| [animation/r4.diff](<animation/r4.diff>) | Yes |
| [animation/r4b.diff](<animation/r4b.diff>) | Yes |
| [animation/r5.diff](<animation/r5.diff>) | Yes |
| [animation/r5b.diff](<animation/r5b.diff>) | Yes |
| [animation/r5motion.diff](<animation/r5motion.diff>) | Yes |
| [animation/r6.diff](<animation/r6.diff>) | Yes |
| [animation/r7.diff](<animation/r7.diff>) | Yes |
| [animation/r8.diff](<animation/r8.diff>) | Yes |
| [ball/ball.patch](<ball/ball.patch>) | Yes |
| [ball/round1.diff](<ball/round1.diff>) | Yes |
| [ball/round2.diff](<ball/round2.diff>) | Yes |
| [ball/round3.diff](<ball/round3.diff>) | Yes |
| [ball/round4.diff](<ball/round4.diff>) | Yes |
| [ball/round5.diff](<ball/round5.diff>) | Yes |
| [ball/round6.diff](<ball/round6.diff>) | Yes |
| [ball/round7.diff](<ball/round7.diff>) | Yes |
| [ball/round8.diff](<ball/round8.diff>) | Yes |
| [ball/round9.diff](<ball/round9.diff>) | Yes |
| [ball/rounded/ball.patch](<ball/rounded/ball.patch>) | Yes |
| [ball/rounded/geometry-only.patch](<ball/rounded/geometry-only.patch>) | Yes |
| [ball/rounded/inherited/flat.diff](<ball/rounded/inherited/flat.diff>) | Yes |
| [ball/rounded/passive-catch.patch](<ball/rounded/passive-catch.patch>) | Yes |
| [ball/support/ball.patch](<ball/support/ball.patch>) | Yes |
| [ball/support/height-only.patch](<ball/support/height-only.patch>) | Yes |
| [body/body.patch](<body/body.patch>) | Yes |
| [body/brace/brace.patch](<body/brace/brace.patch>) | Yes |
| [body/next-touch/next-touch.patch](<body/next-touch/next-touch.patch>) | Yes |
| [candidate/candidate-after-joint.patch](<candidate/candidate-after-joint.patch>) | Yes |
| [candidate/candidate.patch](<candidate/candidate.patch>) | Yes |
| [choice/choice-after-candidate.patch](<choice/choice-after-candidate.patch>) | Yes |
| [choice/choice.patch](<choice/choice.patch>) | Yes |
| [compression/caller-after-compression.patch](<compression/caller-after-compression.patch>) | Yes |
| [compression/caller-only.patch](<compression/caller-only.patch>) | Yes |
| [compression/compression-only.patch](<compression/compression-only.patch>) | Yes |
| [compression/compression.patch](<compression/compression.patch>) | Yes |
| [contact/contact-increment.patch](<contact/contact-increment.patch>) | Needs context |
| [contact/contact.patch](<contact/contact.patch>) | Yes |
| [delivery/delivery.patch](<delivery/delivery.patch>) | Yes |
| [delivery/pre-repair/delivery.patch](<delivery/pre-repair/delivery.patch>) | Yes |
| [duel/duel-increment.patch](<duel/duel-increment.patch>) | Yes |
| [duel/duel.patch](<duel/duel.patch>) | Yes |
| [encounter/clock/clock-increment.patch](<encounter/clock/clock-increment.patch>) | Yes |
| [encounter/clock/clock.patch](<encounter/clock/clock.patch>) | Yes |
| [encounter/encounter-increment.patch](<encounter/encounter-increment.patch>) | Needs context |
| [encounter/encounter.patch](<encounter/encounter.patch>) | Yes |
| [expose/after-input.patch](<expose/after-input.patch>) | Yes |
| [expose/full.patch](<expose/full.patch>) | Yes |
| [feet/feet.patch](<feet/feet.patch>) | Yes |
| [feet/follow-through/feet.patch](<feet/follow-through/feet.patch>) | Yes |
| [feet/source-motion/diagnostics.patch](<feet/source-motion/diagnostics.patch>) | Yes |
| [feet/source-motion/feet.patch](<feet/source-motion/feet.patch>) | Yes |
| [feet/source-motion/source-motion.patch](<feet/source-motion/source-motion.patch>) | Yes |
| [feet/source-motion/tests.patch](<feet/source-motion/tests.patch>) | Yes |
| [flight/full.patch](<flight/full.patch>) | Needs context |
| [gap/gap.patch](<gap/gap.patch>) | Yes |
| [gather/gather.patch](<gather/gather.patch>) | Yes |
| [heading/heading.patch](<heading/heading.patch>) | Yes |
| [integration/portable/integration.patch](<integration/portable/integration.patch>) | Yes |
| [integration/portable/round8/integration.patch](<integration/portable/round8/integration.patch>) | Yes |
| [intent/intent.patch](<intent/intent.patch>) | Yes |
| [intent/round-1.patch](<intent/round-1.patch>) | Yes |
| [intent/round-10.patch](<intent/round-10.patch>) | Yes |
| [intent/round-2.patch](<intent/round-2.patch>) | Yes |
| [intent/round-3.patch](<intent/round-3.patch>) | Yes |
| [intent/round-4.patch](<intent/round-4.patch>) | Yes |
| [intent/round-5.patch](<intent/round-5.patch>) | Yes |
| [intent/round-7.patch](<intent/round-7.patch>) | Yes |
| [intent/round-8.patch](<intent/round-8.patch>) | Yes |
| [intent/run-review/run-review.patch](<intent/run-review/run-review.patch>) | Yes |
| [keeper/keeper-only.patch](<keeper/keeper-only.patch>) | Yes |
| [keeper/keeper.patch](<keeper/keeper.patch>) | Yes |
| [line/decision.patch](<line/decision.patch>) | Yes |
| [line/full.patch](<line/full.patch>) | Yes |
| [line/trials/attempt-1.patch](<line/trials/attempt-1.patch>) | Yes |
| [line/trials/attempt-2.patch](<line/trials/attempt-2.patch>) | Yes |
| [line/trials/attempt-3.patch](<line/trials/attempt-3.patch>) | Yes |
| [line/trials/attempt-4.patch](<line/trials/attempt-4.patch>) | Yes |
| [line/trials/attempt-5.patch](<line/trials/attempt-5.patch>) | Yes |
| [line/trials/attempt-6.patch](<line/trials/attempt-6.patch>) | Yes |
| [line/trials/attempt-7.patch](<line/trials/attempt-7.patch>) | Yes |
| [line/trials/candidate.patch](<line/trials/candidate.patch>) | Yes |
| [line/trials/lean-attempt.patch](<line/trials/lean-attempt.patch>) | Yes |
| [line/trials/lean2.patch](<line/trials/lean2.patch>) | Yes |
| [line/trials/round13.patch](<line/trials/round13.patch>) | Yes |
| [line/trials/round15.patch](<line/trials/round15.patch>) | Yes |
| [live/live-increment.patch](<live/live-increment.patch>) | Needs context |
| [live/live.patch](<live/live.patch>) | Yes |
| [live/surface/evidence/pilot-to-final.diff](<live/surface/evidence/pilot-to-final.diff>) | Needs context |
| [live/surface/surface-increment.patch](<live/surface/surface-increment.patch>) | Yes |
| [live/surface/surface.patch](<live/surface/surface.patch>) | Yes |
| [locomotion/locomotion.patch](<locomotion/locomotion.patch>) | Yes |
| [locomotion/motor-only.patch](<locomotion/motor-only.patch>) | Yes |
| [locomotion/pace/pace.patch](<locomotion/pace/pace.patch>) | Yes |
| [manager/increment/manager-only.patch](<manager/increment/manager-only.patch>) | Yes |
| [manager/manager.patch](<manager/manager.patch>) | Yes |
| [mesh/mesh-full.patch](<mesh/mesh-full.patch>) | Yes |
| [mesh/mesh-increment.patch](<mesh/mesh-increment.patch>) | Yes |
| [paired/paired.patch](<paired/paired.patch>) | Yes |
| [perception/changes/changes.patch](<perception/changes/changes.patch>) | Yes |
| [perception/perception.patch](<perception/perception.patch>) | Yes |
| [persistent/after-both.patch](<persistent/after-both.patch>) | Needs context |
| [persistent/full.patch](<persistent/full.patch>) | Yes |
| [persistent/solver.patch](<persistent/solver.patch>) | Yes |
| [persistent/stop/full.patch](<persistent/stop/full.patch>) | Yes |
| [persistent/stop/incremental.patch](<persistent/stop/incremental.patch>) | Needs context |
| [persistent/stop/solver.patch](<persistent/stop/solver.patch>) | Yes |
| [quiet/observer.diff](<quiet/observer.diff>) | Yes |
| [quiet/producer/Joint.patch](<quiet/producer/Joint.patch>) | Yes |
| [quiet/quiet.patch](<quiet/quiet.patch>) | Yes |
| [quiet/serialization.diff](<quiet/serialization.diff>) | Needs context |
| [reach/interpolation/core-and-tests.patch](<reach/interpolation/core-and-tests.patch>) | Yes |
| [reach/interpolation/player-guard.patch](<reach/interpolation/player-guard.patch>) | Yes |
| [reach/interpolation/reach.patch](<reach/interpolation/reach.patch>) | Yes |
| [reach/reach.patch](<reach/reach.patch>) | Yes |
| [receipts/mirror-check-only.patch](<receipts/mirror-check-only.patch>) | Yes |
| [receive/copy/focus.patch](<receive/copy/focus.patch>) | Needs context |
| [receive/copy/receive.patch](<receive/copy/receive.patch>) | Yes |
| [receive/moving/receive.patch](<receive/moving/receive.patch>) | Yes |
| [receive/receive.patch](<receive/receive.patch>) | Yes |
| [receive/round1.patch](<receive/round1.patch>) | Yes |
| [receive/round2.patch](<receive/round2.patch>) | Yes |
| [receive/round3.patch](<receive/round3.patch>) | Yes |
| [redirect/approach/full.patch](<redirect/approach/full.patch>) | Yes |
| [redirect/approach/increment.patch](<redirect/approach/increment.patch>) | Yes |
| [redirect/redirect.patch](<redirect/redirect.patch>) | Yes |
| [reuse/pose/pose-complete.patch](<reuse/pose/pose-complete.patch>) | Yes |
| [reuse/pose/pose.patch](<reuse/pose/pose.patch>) | Yes |
| [reuse/reuse.patch](<reuse/reuse.patch>) | Yes |
| [roll/full.patch](<roll/full.patch>) | Yes |
| [roll/red-first.patch](<roll/red-first.patch>) | Yes |
| [roll/red.patch](<roll/red.patch>) | Yes |
| [roll/research.patch](<roll/research.patch>) | Yes |
| [roll/roll.patch](<roll/roll.patch>) | Yes |
| [runline/runline.patch](<runline/runline.patch>) | Yes |
| [runline/target.patch](<runline/target.patch>) | Yes |
| [shoe/shoe-increment.patch](<shoe/shoe-increment.patch>) | Yes |
| [shoe/shoe.patch](<shoe/shoe.patch>) | Yes |
| [skinned/release/stance-release-increment.patch](<skinned/release/stance-release-increment.patch>) | Yes |
| [skinned/release/stance-release.patch](<skinned/release/stance-release.patch>) | Yes |
| [skinned/skinned-increment.patch](<skinned/skinned-increment.patch>) | Yes |
| [skinned/skinned.patch](<skinned/skinned.patch>) | Yes |
| [skinned/stance/stance-core.patch](<skinned/stance/stance-core.patch>) | Yes |
| [skinned/stance/stance-increment.patch](<skinned/stance/stance-increment.patch>) | Yes |
| [skinned/stance/stance.patch](<skinned/stance/stance.patch>) | Yes |
| [step/inputs/later/later-full.patch](<step/inputs/later/later-full.patch>) | Yes |
| [step/step.patch](<step/step.patch>) | Yes |
| [timing/timing-increment.patch](<timing/timing-increment.patch>) | Needs context |
| [timing/timing.patch](<timing/timing.patch>) | Yes |
| [transfer/later/later-full.patch](<transfer/later/later-full.patch>) | Yes |
| [transfer/later/later-increment.patch](<transfer/later/later-increment.patch>) | Yes |
| [transfer/transfer.patch](<transfer/transfer.patch>) | Yes |
| [turf/turf.patch](<turf/turf.patch>) | Yes |
| [turf/validation/turf.patch](<turf/validation/turf.patch>) | Yes |
| [validation/acceptance/after-Joint.patch](<validation/acceptance/after-Joint.patch>) | Yes |
| [validation/acceptance/full.patch](<validation/acceptance/full.patch>) | Yes |
| [validation/acceptance/only-new-tests.patch](<validation/acceptance/only-new-tests.patch>) | Yes |
| [validation/acceptance/validation.patch](<validation/acceptance/validation.patch>) | Yes |
| [validation/causal-cover/clock-correction.patch](<validation/causal-cover/clock-correction.patch>) | Needs context |
| [validation/causal-cover/frozen-increment.patch](<validation/causal-cover/frozen-increment.patch>) | Yes |
| [validation/causal-cover/frozen-validation.patch](<validation/causal-cover/frozen-validation.patch>) | Yes |
| [validation/causal-cover/increment.patch](<validation/causal-cover/increment.patch>) | Yes |
| [validation/causal-cover/validation.patch](<validation/causal-cover/validation.patch>) | Yes |
| [validation/validation.patch](<validation/validation.patch>) | Yes |
| [watch/relay/relay-after-watch.patch](<watch/relay/relay-after-watch.patch>) | Yes |
| [watch/relay/relay.patch](<watch/relay/relay.patch>) | Yes |
| [watch/watch.patch](<watch/watch.patch>) | Yes |

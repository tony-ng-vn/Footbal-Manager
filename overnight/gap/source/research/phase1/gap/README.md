# Where is the boot?

This offline figure explains one Away 6 receipt from the reviewed 2201 opening at 6.050787320338174 s.
The source lives outside gameplay.
No step adjusts a motion target, ball state or event in the game.
The page needs no server, script or package at viewing time.

## Reproduce

Start at the root of fa0d8af952a83b95c6d4e3617247448be6d6aa90 with the original motion bytes and the existing Three installation.
Use Node 24.13.0 and the supplied single-slot guard.
The generator reads the sibling transfer evidence directory, including its original patch and archived hashes.
The optional location of an existing installation is the path to its project package.json in TRANSFER_PACKAGE.
It is only used for resolving Three and its add-ons.
Do not install anything or apply the transfer patch to the checkout.

In the overnight evidence folder, G is the absolute path to gap.
The wrapper sets S to the generator source, TRANSFER_DIR to the sibling transfer folder and the Node path to the existing installation.
The following check works with the archived source from disk and writes no new page.

```sh
S="$G/source/research/phase1/gap"
bash "$G/run.sh" compare node --single-threaded "$S/build.mjs" "$G" --compare
DIAGNOSTIC="$G" bash "$G/run.sh" tests node --single-threaded --test --test-isolation=none --test-concurrency=1 --test-reporter=tap "$S/offline.test.mjs"
bash "$G/run.sh" cue node --single-threaded "$S/isolate.mjs"
```

For a new copy, supply a new directory outside the checkout instead of the last two arguments to build.mjs.
The writer refuses to overwrite existing products.
If the optional source patch has been applied, use S=research/phase1/gap in the commands above.
When repeating frozen evidence use the separate repeat.sh wrapper from the handoff so the original ledger stays sealed.

## Evidence path

1. inputs.mjs checks the eight original digests, the raw release and incident, the disc sweep, the height gate and all four marker surfaces.
2. replay.mjs reads the verified transfer modules in memory.
   It adds read-only observations for the original ball turns and the applied full-detail player.
   It requires the prior eleven-event presentation report byte for byte.
3. geometry.mjs measures both indexed boots and all other material after skinning.
   It compares an independent plane and edge calculation to the original surface reader.
   challenge.mjs checks a changed byte, a degenerate face, an end-on view and a separate receipt where the feet differ.
4. projection.mjs checks a common orthographic transform, height sign, bounds, inverse, ball scale and the true-length unassisted dimension.
   draw.mjs projects the original player triangles and match ball texture with simple diagnostic lighting.
   page.mjs and page.html add the guide layers and native CSS controls.
5. build.mjs checks PNG integrity, image positions and offline markup, then emits the page, evidence and frames.
   offline.test.mjs checks the saved files and negative controls.
6. isolate.mjs uses the normal 400-frame opening and the unmodified match player independently.
   It removes only the chosen event from presentation, reintroduces it alone and restores the full list.
   The source timeline and ball remain unchanged.

The shown gait is a fitted diagnostic at the imposed pass.
It cannot establish which surface would have changed the real motion.
The separate later flight is excluded.

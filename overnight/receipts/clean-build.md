# Clean archive verification

The original file tree and the one independently eligible numerical correction both passed a clean test and production build in separate disposable archives.
The source is the review snapshot fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The second version applies only [the turf correction](../turf/validation/turf.patch).

| Version | Passing | Failed | Skipped | Pages built | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Original | 220 | 0 | 0 | 10 | [Tests](package-ref-test01/proof.json), [build](package-ref-build01/proof.json) |
| Shared turf | 222 | 0 | 0 | 10 | [Tests](package-ground-test01/proof.json), [build](package-ground-build01/proof.json) |

All 220 original test names appear in both runs.
The extra checks compare sliding and rolling under partial steps, and the unused part of a settling bounce.
The ordinary test script covers the 35 top-level TypeScript test files.
I used the same list explicitly with one runner at a time and TAP output.
The additional optional cloud sample assertion requires MOVEMENT_CLOUD and was left off in both runs.
A build is the project's npm run build with the TypeScript check and all ten Vite entries.
It does not include the separate Player Lab.
Both builds carried the existing warning about chunks above 500 kB after minification.
This does not certify performance or a particular browser.

The [verification script](package.py) checks the exact base, patch bytes, absence of uncommitted tracked changes, installed versions and test/build source fingerprints.
The installed direct dependencies matched the lockfile in this environment.
The build and test of each variant agreed on its source digest.
The [full match test](full-ground.md) found different play in each of the six games.
These two versions cannot be interchanged when replaying a seed.

The four temporary archives, working outputs and local caches were removed after the checks.
Excluded from accounting are symlink targets such as the existing dependencies.
The observed sum of regular file lengths at removal was 118,923,736 bytes.
That sum is a record of temporary work removed, not a prediction of newly free space on disk.

To repeat on the same machine from the reviewed checkout, use the single-job guard around each command.
P denotes the containing evidence folder.
The last word is a unique label required to prevent overwriting any earlier receipt.

```sh
python3 -B "$P/receipts/package.py" reference build retry-ref-build
python3 -B "$P/receipts/package.py" reference test retry-ref-test
python3 -B "$P/receipts/package.py" ground test retry-ground-test
python3 -B "$P/receipts/package.py" ground build retry-ground-build
```

# Zero-dollar boundary for GLM-5.3-Flash

Checked December 25, 2026 against public documentation. The replay harness is offline and has no Fireworks client. No free or paid job was submitted. These findings supersede any prior suggestion to use paid evaluation.

## Compare two checkpoints inside one free run

Fireworks [documents a GLM-5.3-Flash run that scores both models at zero cost](https://docs.fireworks.ai/fine-tuning/training-api/serverless). The [free-tier terms](https://docs.fireworks.ai/fine-tuning/training-api/free-training) cover trainer tokens and rollout sampling from checkpoints belonging to that active free run. The [official SFT starter](https://github.com/fw-ai-external/cookbook/blob/main/training/examples/sft/muse_glimmer_starter.py#L650-L739) shows the important distinction. It saves a fresh adapter before any update or resume, samples that checkpoint, trains, then samples a tuned checkpoint. Both sampling clients use the returned snapshot path. This is a step-zero control under the same sampler. It does not establish numerical identity with a separate hosted base endpoint.

For any later authorized experiment, the entire track has a hard $0 ceiling.

1. Freeze prompts, schema, cutoff, split ownership and model revision first. Use local replay labels. Prepare the identical unseen prompt list for both arms before starting a run. Keep held-out outcomes out of prompts and training.
2. Recheck the [January 7 promotion](https://fireworks.ai/blog/train-inkling-2-small-and-glm-5.3-flash-for-free) and eligibility before use. Allow spare-capacity delays. Use Python 3.11+ and a verified compatible SDK at least 1.2.44. Explicitly request the free tier for accounts/fireworks/models/glm-5p3-flash. The default can be paid. Require confirmation of the run's actual free tier and active state. Stop if the service cannot guarantee the zero-dollar boundary.
3. Save step zero before any updates. Sample the frozen inputs immediately through that run checkpoint. Repeat at the final checkpoint before ending the run. Match renderer, reasoning effort, temperature, token limit and number of samples. Cache replies, failures and checkpoint IDs locally. Do not expose the first scores to training or use them to alter the final test.
4. Forbid bare model sampling, paid fallback, late retries, expired or deleted sessions, external judges, deployments, chat completions and all post-run inference. If a checkpoint or its active free status cannot be verified, stop. Do not assume a cached checkpoint path is still free. The fixed prompt comparison tests isolated decisions. Testing adaptive matches would require every new state to be sampled under the same constraints while active.
5. Score cached decisions locally after the run. No need for an endpoint to replay predetermined actions.

## Export is conditional

[Fireworks weight download instructions](https://docs.fireworks.ai/fine-tuning/deploying-loras#downloading-model-weights) require requesting access from support with account and model IDs. The documented download is a PEFT adapter via firectl model download after a checkpoint is promoted to a model. A sampler path alone is not a local weights file. Public terms do not guarantee this account export access or zero-cost export. Confirm both before depending on it. No support request, promotion or download has been made.

A LoRA file needs the matching base and a compatible runtime. [Z.ai lists 320 billion total parameters and 18 billion active](https://huggingface.co/zai-org/GLM-5.3-Flash). Four bits per weight alone would take about 160 GB before metadata and runtime memory. The pilot Mac has 24 GiB. Ordinary local in-memory inference is impractical here. Keep replay evidence usable without exported weights.

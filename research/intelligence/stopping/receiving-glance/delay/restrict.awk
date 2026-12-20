# Install in a disposable copy of the archived full-pitch controller.
# Match exactly one factory and exactly one receiving attention branch.
# The support and cover gaze, decision and motor stay unchanged.
{
  if (sub(/offside = true\): Brain \{$/, "offside = true, ask: (tick: number, target?: number) => number | undefined = (_, a) => a): Brain {"))
    factories++
  if (sub(/action === 'receive' \? checkShoulder\(view, sign, pitch\)$/, "action === 'receive' ? ask(view.tick, checkShoulder(view, sign, pitch))"))
    branches++
  print
}
END { if (factories != 1 || branches != 1) exit 1 }

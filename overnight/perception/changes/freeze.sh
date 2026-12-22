set -eu
cmp "$D/PROTOCOL.md" "$L/PROTOCOL.md"
cp "$L/FROZEN.md" "$D/FROZEN.md"
shasum -a 256 "$L"/*.mjs "$L/PROTOCOL.md" "$L/FROZEN.md" > "$D/frozen.sha256"
{
 date -u
 git rev-parse HEAD
 node --version
 shasum -a 256 "$D/frozen.sha256" "$B/perception/perception.patch" "$B/perception/HANDOFF.md"
} > "$D/freeze.txt"
cat "$D/freeze.txt"

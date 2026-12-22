set -eu
dep=/tmp/fm-review/repo/node_modules; node "$dep/typescript/bin/tsc" --noEmit --strict --skipLibCheck --allowImportingTsExtensions --target ES2023 --module NodeNext --moduleResolution NodeNext --typeRoots "$dep/@types" --types node "$P"/*.ts "$K"/*.ts

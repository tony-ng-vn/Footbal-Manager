set -eu
id=$1
seed=$2
if [ "${3:-trace}" = bare ]; then export BARE=1; fi
node --single-threaded "$OUT/live.mjs" "$id" "$seed" 12 stock cylinder precise catch unified > "$OUT/$id-live.log"

set -eu
python3 "$M/freeze.py" check
node --single-threaded "$M/endpoint.mjs"
python3 "$M/endpoints.py"

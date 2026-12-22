set -eu
node --single-threaded "$A/contacts.mjs" "$S/inputs/traces.json.gz" "$S/contact-witness.json"
python3 -B "$A/contacts-check.py" "$S/inputs/traces.json.gz" "$S/contact-witness.json"

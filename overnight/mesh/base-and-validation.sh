set -eu
bash "$M/base-native.sh"
python3 "$M/validate.py" plans base negative pressure

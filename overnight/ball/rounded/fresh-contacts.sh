set -eu
id=$1
case "$2" in
  pressure1) node --single-threaded "$OUT/pressure.mjs" "$id" 9871808 9871815 stock flat unified > "$OUT/$id-pressure.log";;
  pressure2) node --single-threaded "$OUT/pressure.mjs" "$id" 9871816 9871823 stock flat unified > "$OUT/$id-pressure.log";;
  motor1) node --single-threaded "$OUT/motor.mjs" "$id" 9871848 9871849 stock catch unified > "$OUT/$id-motor.log";;
  motor2) node --single-threaded "$OUT/motor.mjs" "$id" 9871850 9871851 stock catch unified > "$OUT/$id-motor.log";;
  geometry1) node --single-threaded "$OUT/motor.mjs" "$id" 9871848 9871849 stock cylinder precise > "$OUT/$id-motor.log";;
  geometry2) node --single-threaded "$OUT/motor.mjs" "$id" 9871850 9871851 stock cylinder precise > "$OUT/$id-motor.log";;
  *) exit 2;;
esac

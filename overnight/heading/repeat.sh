#!/bin/bash
set -euo pipefail
H="$HEADING_DIR"
repeat_heading_evidence() {
    bash "$H/recheck.sh" "$@"
}
case "$1" in
    shadow)
        repeat_heading_evidence baseline baseline
        repeat_heading_evidence progress shadow progress
        repeat_heading_evidence guarded shadow guarded
        repeat_heading_evidence onset shadow backward
        repeat_heading_evidence courses courses guarded
        repeat_heading_evidence onset-courses courses backward
        repeat_heading_evidence withdraw withdraw
        ;;
    live)
        repeat_heading_evidence single live single guarded
        repeat_heading_evidence all live all guarded
        repeat_heading_evidence onset-single live single backward
        repeat_heading_evidence onset-live live all backward
        ;;
    diagnostic)
        repeat_heading_evidence ray diagnose ray
        repeat_heading_evidence pass diagnose pass
        ;;
    challenge)
        repeat_heading_evidence shift live shift backward
        repeat_heading_evidence ordinary live ordinary backward
        ;;
    *) exit 2;;
esac

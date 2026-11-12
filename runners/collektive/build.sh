#!/bin/sh
# Builds the Collektive runners into <out-dir>:
#   collektive-jvm.jar, js/collektive-bench.js, collektive-native.kexe
set -eu

if [ "$#" -ne 1 ]; then
    echo "usage: $0 <out-dir>" >&2
    exit 2
fi

out_dir=$1
project_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)

"$project_dir/gradlew" --project-dir "$project_dir" --no-daemon --console=plain assembleRunners
mkdir -p "$out_dir"
cp -R "$project_dir/build/runners/." "$out_dir/"

#!/bin/sh
# Builds the ScaFi 2 runner artifacts into <out-dir>:
# JVM fat jars and Node.js (CommonJS) bundles, for Scala 2.13 and Scala 3.
set -eu

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <out-dir>" >&2
  exit 2
fi

mkdir -p "$1"
out_dir=$(CDPATH= cd -- "$1" && pwd)
project_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
artifacts_dir="$project_dir/target/artifacts"

cd "$project_dir"
"${SBT:-sbt}" --batch "+scafi2JVM/assembly" "+scafi2JS/fullLinkJS"

for scala in 2 3; do
  cp "$artifacts_dir/scafi2-jvm-scala$scala.jar" "$out_dir/scafi2-jvm-scala$scala.jar"
  cp "$artifacts_dir/scafi2-js-scala$scala/main.js" "$out_dir/scafi2-js-scala$scala.js"
done

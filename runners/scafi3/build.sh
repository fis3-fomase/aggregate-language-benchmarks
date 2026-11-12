#!/bin/sh
# Builds the ScaFi 3 runner artifacts: scafi3-jvm.jar, scafi3-js.mjs and scafi3-native.
# Needs a JDK (21+), sbt, and clang/clang++ with lld for Scala Native.
set -eu

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <out-dir>" >&2
  exit 2
fi

runner_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
mkdir -p "$1"
out_dir=$(CDPATH='' cd -- "$1" && pwd)

cd "$runner_dir"
sbt --batch stageArtifacts
cp target/artifacts/scafi3-jvm.jar target/artifacts/scafi3-js.mjs target/artifacts/scafi3-native "$out_dir/"

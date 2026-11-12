#!/bin/sh
# Builds the FCPP runner artifacts into <out-dir>: fcpp-gcc and fcpp-gcc-memory, plus
# fcpp-clang and fcpp-clang-memory when clang++ is available. Needs CMake >= 3.24, a C++20
# compiler and network access (FetchContent downloads the pinned dependencies).
set -eu

if [ "$#" -ne 1 ]; then
    echo "usage: $0 <out-dir>" >&2
    exit 2
fi

out_dir=$1
runner_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
jobs=$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)

# build_with <artifact prefix> <c++ compiler>: one CMake build tree per compiler.
build_with() {
    build_dir="$runner_dir/build/$1"
    cmake -S "$runner_dir" -B "$build_dir" \
        -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF -DCMAKE_CXX_COMPILER="$2"
    cmake --build "$build_dir" --parallel "$jobs" --target fcpp-runner fcpp-runner-memory
    cp "$build_dir/src/fcpp-runner" "$out_dir/$1"
    cp "$build_dir/src/fcpp-runner-memory" "$out_dir/$1-memory"
}

mkdir -p "$out_dir"
build_with fcpp-gcc g++
if command -v clang++ >/dev/null 2>&1; then
    build_with fcpp-clang clang++
fi

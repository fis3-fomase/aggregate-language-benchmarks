#!/bin/sh
# Builds every artifact of the YAAIR runner into <out-dir>:
#   yaair-native, yaair-native-memory            native release binaries
#   yaair.wasm, yaair-memory.wasm                WASI modules (when wasm32-wasip1 is installed)
# The *-memory artifacts install the counting allocator used by the memory mode.
set -eu

out_dir="${1:?usage: build.sh <out-dir>}"
here="$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
target_dir="${CARGO_TARGET_DIR:-$here/target}"
binary=yaair-runner
wasm_target=wasm32-wasip1
memory_feature=count-alloc

release() {
    cargo build --locked --release --manifest-path "$here/Cargo.toml" \
        --target-dir "$target_dir" "$@"
}

mkdir -p "$out_dir"

release
cp "$target_dir/release/$binary" "$out_dir/yaair-native"
release --features "$memory_feature"
cp "$target_dir/release/$binary" "$out_dir/yaair-native-memory"

if [ -d "$("${RUSTC:-rustc}" --print sysroot)/lib/rustlib/$wasm_target" ]; then
    release --target "$wasm_target"
    cp "$target_dir/$wasm_target/release/$binary.wasm" "$out_dir/yaair.wasm"
    release --target "$wasm_target" --features "$memory_feature"
    cp "$target_dir/$wasm_target/release/$binary.wasm" "$out_dir/yaair-memory.wasm"
else
    echo "build.sh: $wasm_target is not installed, skipping the wasm artifacts" >&2
fi

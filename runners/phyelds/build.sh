#!/bin/sh
# Builds the MicroPython bundle of the runner into <out-dir>/micropython (entry: main.py).
# Needs uv and Python 3.14. The CPython targets run the installed package instead.
set -eu

if [ "$#" -ne 1 ]; then
    echo "usage: $0 <out-dir>" >&2
    exit 2
fi

here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
package=aggbench_phyelds
bundle=$1/micropython
staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT

# The transpiler writes the modules it is given flat, next to the phyelds package it prunes.
uv run --project "$here" --locked --no-dev python -m phyelds.micropython --prune \
    --out "$staging" "$here/src/$package"/*.py

rm -rf "$bundle"
mkdir -p "$bundle/$package"
mv "$staging/phyelds" "$bundle/"
mv "$staging/__main__.py" "$bundle/main.py"
mv "$staging"/*.py "$bundle/$package/"

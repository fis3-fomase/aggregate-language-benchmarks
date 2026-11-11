"""
Phyelds runner of the Aggregate Computing microbenchmarks.

Every module runs on CPython and, rewritten by ``python -m phyelds.micropython`` (see
``build.sh``), on MicroPython: the package keeps to the Python both understand (no argparse,
pathlib, dict unpacking, ``zip(strict=...)`` nor ``int.bit_length``), and only
``cpython_probes`` imports modules that MicroPython lacks.
"""

"""Shared specification files of the repository: conformance cases and topologies."""

from pathlib import Path

SPEC_DIR = Path(__file__).resolve().parents[3] / "spec"
CONFORMANCE_DIR = SPEC_DIR / "conformance"
TOPOLOGY_16 = CONFORMANCE_DIR / "topologies" / "kreg_n16_k4_s7.json"

"""Shared specification files of the repository: conformance cases and topologies."""

import json
import math
from pathlib import Path
from typing import Any

SPEC_DIR = Path(__file__).resolve().parents[3] / "spec"
CONFORMANCE_DIR = SPEC_DIR / "conformance"
TOPOLOGIES_DIR = CONFORMANCE_DIR / "topologies"
TOPOLOGY_16 = TOPOLOGIES_DIR / "kreg_n16_k4_s7.json"
LINE_10 = TOPOLOGIES_DIR / "line_n10_s7.json"
ISOLATED_4 = TOPOLOGIES_DIR / "kreg_n4_k0_s7.json"
RUNNER_OUTPUT_SCHEMA = SPEC_DIR / "schemas" / "runner-output.schema.json"

_CONFORMANCE = json.loads((CONFORMANCE_DIR / "cases.json").read_text())
CASES: list[dict[str, Any]] = _CONFORMANCE["cases"]
_TOLERANCE = _CONFORMANCE["tolerance"]


def mismatches(
    actual: list[float | None], expected: list[float | None]
) -> list[tuple[int, float | None, float | None]]:
    """The nodes whose result differs from the golden one (``None`` stands for +infinity)."""
    assert len(actual) == len(expected)
    return [
        (node, mine, golden)
        for node, (mine, golden) in enumerate(zip(actual, expected, strict=True))
        if not _same(mine, golden)
    ]


def _same(actual: float | None, expected: float | None) -> bool:
    if actual is None or expected is None:
        return actual is expected
    return math.isclose(
        actual, expected, rel_tol=_TOLERANCE["relative"], abs_tol=_TOLERANCE["absolute"]
    )

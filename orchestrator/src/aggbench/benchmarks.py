"""Catalogue of the benchmark workloads and of their parameters."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, fields
from enum import StrEnum


class Benchmark(StrEnum):
    NOOP = "noop"
    STATE_COUNTER = "state_counter"
    NBR_MIN = "nbr_min"
    GRADIENT = "gradient"
    CHANNEL = "channel"
    CALL_DEPTH = "call_depth"
    COMM_WIDTH = "comm_width"
    DOMAIN_BRANCH = "domain_branch"
    VECTOR_PAYLOAD = "vector_payload"


CHANNEL_WIDTH = 0.5
"""Slack added to the source-target distance when deciding channel membership."""

PAYLOAD_STEP = 0.001
"""Component ``x`` of node ``i``'s payload vector is ``(i + 1) + x * PAYLOAD_STEP``."""

WIDTH_STRIDE = 100
"""Exchange ``k`` of node ``i`` in ``comm_width`` shares ``i * WIDTH_STRIDE + k``."""


@dataclass(frozen=True)
class Params:
    """Structural parameters of the parametric workloads (ignored by the others)."""

    depth: int = 8
    width: int = 4
    branches: int = 4
    payload_len: int = 1

    @classmethod
    def from_mapping(cls, raw: Mapping[str, int]) -> Params:
        known = {field.name for field in fields(cls)}
        unknown = set(raw) - known
        if unknown:
            raise ValueError(f"unknown parameter(s): {sorted(unknown)}")
        return cls(**{name: max(1, int(value)) for name, value in raw.items()})


def branch_levels(branches: int) -> int:
    """Depth of the binary branch tree that separates ``branches`` domains."""
    return (branches - 1).bit_length()

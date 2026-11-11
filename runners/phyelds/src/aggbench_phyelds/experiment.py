"""What a measurement runs: a workload on a topology, and how many rounds."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Rounds:
    """Round counts of the measurement protocol (``W``, ``R`` and ``M`` of the contract)."""

    warmup: int
    measure: int
    repetitions: int

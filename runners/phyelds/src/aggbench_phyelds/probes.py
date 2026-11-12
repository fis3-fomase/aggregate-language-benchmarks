"""Clocks and heap counters of the runtime (``docs/runner-contract.md``, section 6)."""

import sys
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass

from aggbench_phyelds.peak_rss import read_peak_rss_kib

MICROPYTHON = "micropython"


@dataclass(frozen=True)
class Measured:
    """What a timed piece of work returned, and how long it took."""

    value: float
    wall_ns: int
    cpu_ns: int | None
    """CPU time of the calling thread, or ``None`` where the runtime cannot tell it."""


class Probes(ABC):
    @abstractmethod
    def measure(self, work: Callable[[], float]) -> Measured:
        """Run ``work``, reading the monotonic and the thread CPU clock around it."""

    @abstractmethod
    def collect_garbage(self) -> None:
        """Run a full garbage collection."""

    @abstractmethod
    def start_heap_tracking(self) -> None:
        """Start counting heap bytes, if the runtime needs to: before any ``live_bytes``."""

    @abstractmethod
    def live_bytes(self) -> int | None:
        """Bytes currently allocated on the heap, or ``None`` if not exactly measurable."""

    @abstractmethod
    def allocated_bytes(self, work: Callable[[], object]) -> int | None:
        """Run ``work``; the bytes it allocated, or ``None`` if not exactly measurable."""

    def peak_rss_kib(self) -> int | None:
        """Peak resident set of the process in KiB, the same way on every runtime."""
        return read_peak_rss_kib()


def platform_probes() -> Probes:
    """The probes of the running interpreter, which imports only its own."""
    if sys.implementation.name == MICROPYTHON:
        from aggbench_phyelds.micropython_probes import MicroPythonProbes  # noqa: PLC0415

        return MicroPythonProbes()
    from aggbench_phyelds.cpython_probes import CPythonProbes  # noqa: PLC0415

    return CPythonProbes()

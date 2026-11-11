"""Probes of MicroPython."""

import gc
import time
from collections.abc import Callable

from aggbench_phyelds.probes import Measured, Probes

NS_PER_US = 1000


class MicroPythonProbes(Probes):
    """
    The monotonic clock ticks in microseconds and there is no CPU clock. ``gc.mem_alloc``
    counts the live bytes; with the collector disabled, nothing is reclaimed, so its growth
    over a piece of work is what the work allocated. A collection beforehand leaves the work
    the whole free heap.
    """

    def measure(self, work: Callable[[], float]) -> Measured:
        start = time.ticks_us()  # type: ignore[attr-defined]
        value = work()
        elapsed_us = time.ticks_diff(time.ticks_us(), start)  # type: ignore[attr-defined]
        return Measured(value, elapsed_us * NS_PER_US, None)

    def collect_garbage(self) -> None:
        gc.collect()

    def start_heap_tracking(self) -> None:
        """MicroPython always counts its heap."""

    def live_bytes(self) -> int | None:
        return gc.mem_alloc()  # type: ignore[attr-defined,no-any-return]

    def allocated_bytes(self, work: Callable[[], object]) -> int | None:
        gc.collect()
        gc.disable()
        try:
            start = gc.mem_alloc()  # type: ignore[attr-defined]
            work()
            return gc.mem_alloc() - start  # type: ignore[attr-defined,no-any-return]
        finally:
            gc.enable()

"""Probes of CPython, with or without the GIL."""

import gc
import time
import tracemalloc
from collections.abc import Callable

from aggbench_phyelds.probes import Measured, Probes


class CPythonProbes(Probes):
    """
    ``tracemalloc`` counts the live bytes, and only once asked to, as it slows down every
    allocation. CPython counts no cumulative allocation: its peak is a different quantity.
    """

    def measure(self, work: Callable[[], float]) -> Measured:
        wall_start = time.perf_counter_ns()
        cpu_start = time.process_time_ns()
        value = work()
        cpu_ns = time.process_time_ns() - cpu_start
        wall_ns = time.perf_counter_ns() - wall_start
        return Measured(value, wall_ns, cpu_ns)

    def collect_garbage(self) -> None:
        gc.collect()

    def start_heap_tracking(self) -> None:
        tracemalloc.start()

    def live_bytes(self) -> int | None:
        current, _peak = tracemalloc.get_traced_memory()
        return current

    def allocated_bytes(self, work: Callable[[], object]) -> int | None:
        work()
        return None

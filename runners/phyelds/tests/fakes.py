"""Deterministic probes that record what the modes ask them."""

from collections.abc import Callable

from aggbench_phyelds.probes import Measured, Probes

WALL_NS = 1000
CPU_NS = 900
ALLOCATED = 640
PEAK_RSS_KIB = 4096


class FakeProbes(Probes):
    def __init__(self, live: list[int | None] | None = None) -> None:
        self.events: list[str] = []
        self._live = live or []

    def measure(self, work: Callable[[], float]) -> Measured:
        self.events.append("measure")
        return Measured(work(), WALL_NS, CPU_NS)

    def collect_garbage(self) -> None:
        self.events.append("collect")

    def start_heap_tracking(self) -> None:
        self.events.append("track")

    def live_bytes(self) -> int | None:
        self.events.append("live")
        return self._live.pop(0)

    def allocated_bytes(self, work: Callable[[], object]) -> int | None:
        self.events.append("allocated")
        work()
        return ALLOCATED

    def peak_rss_kib(self) -> int | None:
        self.events.append("peak")
        return PEAK_RSS_KIB

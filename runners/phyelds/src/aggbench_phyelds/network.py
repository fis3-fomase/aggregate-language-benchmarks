"""Synchronous, double-buffered network of devices running a program with ``run_round``."""

import math
from collections.abc import Callable, Sequence
from typing import Any

from phyelds.vm.internal import MutableEngine
from phyelds.vm.rounds import run_round

COMPACT_PATHS = "compact"
"""Production encoding of the alignment paths: one small integer per path."""


class Network:
    """
    Every device runs ``program`` once per ``step``, in ascending order, on the messages its
    neighbors sent in the previous step; its own previous values come from its state.
    """

    def __init__(
        self,
        program: Callable[[], float],
        neighbors: Sequence[Sequence[int]],
        sensors: Sequence[dict[str, object]],
        paths: Any = COMPACT_PATHS,
    ) -> None:
        self._program = program
        self._neighbors = neighbors
        self._sensors = sensors
        self._paths = paths
        self.reset()

    def reset(self) -> None:
        """Forget every state and message: the next step is the first of a fresh network."""
        devices = len(self._neighbors)
        self._states: list[dict[Any, Any] | None] = [None] * devices
        self._outboxes: list[dict[Any, Any] | None] = [None] * devices
        self._engine = MutableEngine(paths=self._paths)
        self.results: list[float] = []

    def step(self) -> float:
        """Run one round on every device; return the sum of the finite results."""
        rounds = [self._round_of(device) for device in range(len(self._neighbors))]
        self._states = [done.state for done in rounds]
        self._outboxes = [done.outbox for done in rounds]
        self.results = [done.result for done in rounds]
        return sum((result for result in self.results if math.isfinite(result)), 0.0)

    def steps(self, count: int) -> float:
        """Run ``count`` steps; return the sum of their checksums."""
        return sum((self.step() for _ in range(count)), 0.0)

    def outbox(self, device: int) -> dict[Any, Any]:
        """The messages ``device`` sent in the last step, by alignment path."""
        return self._outboxes[device] or {}

    def _round_of(self, device: int) -> Any:
        return run_round(
            self._program,
            device,
            self._sensors[device],
            self._inbox_of(device),
            self._states[device],
            paths=self._paths,
            engine_instance=self._engine,
        )

    def _inbox_of(self, device: int) -> dict[int, dict[Any, Any]]:
        """What the neighbors of ``device`` sent in the previous step."""
        return {
            neighbor: message
            for neighbor in self._neighbors[device]
            if (message := self._outboxes[neighbor]) is not None
        }

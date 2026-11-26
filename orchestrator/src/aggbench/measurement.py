"""Measure one experiment point on one target.

Every mode runs in a separate fresh process so instrumentation never pollutes timing,
and a failure in one mode is recorded without discarding the others.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from aggbench.benchmarks import Benchmark
from aggbench.process import RunnerError, RunRequest, run_runner
from aggbench.runner_output import Mode, RunnerOutputError, parse_output
from aggbench.suites import Protocol
from aggbench.summaries import (
    CommSummary,
    MemorySummary,
    TimingSummary,
    summarise_comm,
    summarise_memory,
    summarise_timing,
)
from aggbench.targets import Configuration
from aggbench.topology import Topology

UNUSED_REPETITIONS = 1


@dataclass(frozen=True)
class PointSpec:
    """Everything a runner needs to measure one experiment point."""

    topology: Topology
    topology_path: Path
    benchmark: Benchmark
    params: Mapping[str, int] = field(hash=False)
    protocol: Protocol

    def request(
        self, mode: Mode, warmup: int, measure: int, repetitions: int, profile: str | None
    ) -> RunRequest:
        return RunRequest(
            self.topology_path,
            self.benchmark,
            self.params,
            warmup,
            measure,
            repetitions,
            mode,
            profile,
        )


@dataclass(frozen=True)
class PointMeasurement:
    timing: TimingSummary | None = None
    memory: MemorySummary | None = None
    comm: CommSummary | None = None
    errors: dict[Mode, str] = field(default_factory=dict)


def _invoke(
    configuration: Configuration,
    point: PointSpec,
    mode: Mode,
    *,
    warmup: int,
    measure: int,
    repetitions: int = UNUSED_REPETITIONS,
) -> dict[str, Any]:
    request = point.request(mode, warmup, measure, repetitions, configuration.profile_id)
    return run_runner(configuration.target.command_for(mode), request)


def _measure_timing(configuration: Configuration, point: PointSpec) -> TimingSummary:
    timing = point.protocol.timing
    document = _invoke(
        configuration,
        point,
        Mode.TIMING,
        warmup=timing.effective_warmup_rounds(point.topology.nodes),
        measure=timing.measure_rounds,
        repetitions=timing.repetitions,
    )
    output = parse_output(Mode.TIMING, document)
    return summarise_timing(output, point.topology.nodes, timing.measure_rounds)


def _measure_memory(configuration: Configuration, point: PointSpec) -> MemorySummary:
    memory = point.protocol.memory
    document = _invoke(
        configuration,
        point,
        Mode.MEMORY,
        warmup=memory.warmup_rounds,
        measure=memory.measure_rounds,
    )
    output = parse_output(Mode.MEMORY, document)
    return summarise_memory(output, point.topology.nodes, memory.measure_rounds)


def _measure_comm(configuration: Configuration, point: PointSpec) -> CommSummary:
    document = _invoke(
        configuration, point, Mode.COMM, warmup=point.protocol.comm.warmup_rounds, measure=1
    )
    return summarise_comm(parse_output(Mode.COMM, document), point.topology)


@dataclass
class _ModeAttempts:
    """Runs the requested modes of one point, collecting failures per mode."""

    configuration: Configuration
    point: PointSpec
    modes: Sequence[Mode]
    errors: dict[Mode, str] = field(default_factory=dict)

    def attempt[T](self, mode: Mode, measure: Callable[[Configuration, PointSpec], T]) -> T | None:
        if mode not in self.modes:
            return None
        try:
            return measure(self.configuration, self.point)
        except (RunnerError, RunnerOutputError) as error:
            self.errors[mode] = str(error)
            return None


def measure_point(
    configuration: Configuration, point: PointSpec, modes: Sequence[Mode]
) -> PointMeasurement:
    """Run the requested modes that apply to the profile (timing, memory, comm, in this order)."""
    attempts = _ModeAttempts(configuration, point, configuration.applicable(modes))
    return PointMeasurement(
        timing=attempts.attempt(Mode.TIMING, _measure_timing),
        memory=attempts.attempt(Mode.MEMORY, _measure_memory),
        comm=attempts.attempt(Mode.COMM, _measure_comm),
        errors=attempts.errors,
    )

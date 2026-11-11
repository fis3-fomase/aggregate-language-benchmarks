"""Measure one experiment point on one target.

Every mode runs in a separate fresh process so instrumentation never pollutes timing,
and a failure in one mode is recorded without discarding the others.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path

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
from aggbench.targets import Target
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

    def request(self, mode: Mode, warmup: int, measure: int, repetitions: int) -> RunRequest:
        return RunRequest(
            self.topology_path, self.benchmark, self.params, warmup, measure, repetitions, mode
        )


@dataclass(frozen=True)
class PointMeasurement:
    timing: TimingSummary | None = None
    memory: MemorySummary | None = None
    comm: CommSummary | None = None
    errors: dict[Mode, str] = field(default_factory=dict)


def _measure_timing(target: Target, point: PointSpec) -> TimingSummary:
    timing = point.protocol.timing
    request = point.request(
        Mode.TIMING,
        timing.effective_warmup_rounds(point.topology.nodes),
        timing.measure_rounds,
        timing.repetitions,
    )
    result = run_runner(target.command_for(Mode.TIMING), request)
    output = parse_output(Mode.TIMING, result.document)
    return summarise_timing(output, point.topology.nodes, timing.measure_rounds)


def _measure_memory(target: Target, point: PointSpec) -> MemorySummary:
    memory = point.protocol.memory
    request = point.request(
        Mode.MEMORY, memory.warmup_rounds, memory.measure_rounds, UNUSED_REPETITIONS
    )
    result = run_runner(target.command_for(Mode.MEMORY), request)
    output = parse_output(Mode.MEMORY, result.document)
    return summarise_memory(
        output, result.peak_rss_kib, point.topology.nodes, memory.measure_rounds
    )


def _measure_comm(target: Target, point: PointSpec) -> CommSummary:
    request = point.request(
        Mode.COMM, point.protocol.comm.warmup_rounds, measure=1, repetitions=UNUSED_REPETITIONS
    )
    result = run_runner(target.command_for(Mode.COMM), request)
    return summarise_comm(parse_output(Mode.COMM, result.document), point.topology)


@dataclass
class _ModeAttempts:
    """Runs the requested modes of one point, collecting failures per mode."""

    target: Target
    point: PointSpec
    modes: Sequence[Mode]
    errors: dict[Mode, str] = field(default_factory=dict)

    def attempt[T](self, mode: Mode, measure: Callable[[Target, PointSpec], T]) -> T | None:
        if mode not in self.modes:
            return None
        try:
            return measure(self.target, self.point)
        except (RunnerError, RunnerOutputError) as error:
            self.errors[mode] = str(error)
            return None


def measure_point(target: Target, point: PointSpec, modes: Sequence[Mode]) -> PointMeasurement:
    """Run every requested mode (timing, memory, comm, in this order)."""
    attempts = _ModeAttempts(target, point, modes)
    return PointMeasurement(
        timing=attempts.attempt(Mode.TIMING, _measure_timing),
        memory=attempts.attempt(Mode.MEMORY, _measure_memory),
        comm=attempts.attempt(Mode.COMM, _measure_comm),
        errors=attempts.errors,
    )

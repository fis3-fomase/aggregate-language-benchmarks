"""Benchmark suites: measurement protocol parameters and experiment grids (``suites/*.toml``)."""

from __future__ import annotations

import itertools
import math
import tomllib
from collections.abc import Mapping, Sequence
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path
from typing import Any

from aggbench.benchmarks import Benchmark, Params
from aggbench.runner_output import Mode
from aggbench.topology import TopologyKind

MEASUREMENT_MODES = (Mode.TIMING, Mode.MEMORY, Mode.COMM)


def _require_positive(owner: str, **values: int) -> None:
    for name, value in values.items():
        if value < 1:
            raise ValueError(f"{owner}.{name} must be >= 1, got {value}")


@dataclass(frozen=True)
class TimingProtocol:
    warmup_rounds: int
    measure_rounds: int
    repetitions: int
    warmup_node_rounds: int = 0
    """Minimum warm-up work, so JIT compilers see comparable work at every network size."""

    def __post_init__(self) -> None:
        _require_positive(
            "protocol.timing", measure_rounds=self.measure_rounds, repetitions=self.repetitions
        )

    def effective_warmup_rounds(self, nodes: int) -> int:
        return max(self.warmup_rounds, math.ceil(self.warmup_node_rounds / nodes))


@dataclass(frozen=True)
class MemoryProtocol:
    warmup_rounds: int
    measure_rounds: int

    def __post_init__(self) -> None:
        _require_positive("protocol.memory", measure_rounds=self.measure_rounds)


@dataclass(frozen=True)
class CommProtocol:
    warmup_rounds: int
    """Rounds before messages are described: at least one, or nothing has been sent."""

    def __post_init__(self) -> None:
        _require_positive("protocol.comm", warmup_rounds=self.warmup_rounds)


@dataclass(frozen=True)
class Protocol:
    timing: TimingProtocol
    memory: MemoryProtocol
    comm: CommProtocol


@dataclass(frozen=True)
class ExperimentPoint:
    axis: str
    topology_kind: TopologyKind
    nodes: int
    degree: int
    benchmark: Benchmark
    params: Mapping[str, int] = field(hash=False)


@dataclass(frozen=True)
class Experiment:
    axis: str
    topology_kind: TopologyKind
    nodes: tuple[int, ...]
    degrees: tuple[int, ...]
    benchmarks: tuple[Benchmark, ...]
    params: Mapping[str, Sequence[int]] = field(hash=False)

    def parameter_combinations(self) -> list[dict[str, int]]:
        keys = sorted(self.params)
        return [
            dict(zip(keys, values, strict=True))
            for values in itertools.product(*(self.params[key] for key in keys))
        ]

    def points(self) -> list[ExperimentPoint]:
        return [
            ExperimentPoint(self.axis, self.topology_kind, nodes, degree, benchmark, params)
            for nodes, degree, benchmark, params in itertools.product(
                self.nodes, self.degrees, self.benchmarks, self.parameter_combinations()
            )
        ]


@dataclass(frozen=True)
class Suite:
    name: str
    description: str
    seed: int
    modes: tuple[Mode, ...]
    protocol: Protocol
    experiments: tuple[Experiment, ...]

    def points(self) -> list[ExperimentPoint]:
        return [point for experiment in self.experiments for point in experiment.points()]

    def with_timing(self, timing: TimingProtocol) -> Suite:
        return replace(self, protocol=replace(self.protocol, timing=timing))

    def with_modes(self, modes: Sequence[Mode]) -> Suite:
        return replace(self, modes=_measurement_modes(modes))


def _measurement_modes(raw: Sequence[str]) -> tuple[Mode, ...]:
    modes = tuple(Mode(mode) for mode in raw)
    invalid = [mode for mode in modes if mode not in MEASUREMENT_MODES]
    if invalid:
        raise ValueError(f"{invalid[0].value!r} is not a measurement mode")
    return modes


def _validate_parameter_names(params: Mapping[str, Sequence[int]]) -> None:
    Params.from_mapping(dict.fromkeys(params, 1))


def _experiment(entry: Mapping[str, Any]) -> Experiment:
    params: dict[str, list[int]] = entry.get("params", {})
    _validate_parameter_names(params)
    return Experiment(
        axis=entry["axis"],
        topology_kind=TopologyKind(entry.get("topology", TopologyKind.K_REGULAR)),
        nodes=tuple(entry["nodes"]),
        degrees=tuple(entry["degrees"]),
        benchmarks=tuple(Benchmark(name) for name in entry["benchmarks"]),
        params=params,
    )


def load_suite(path: Path) -> Suite:
    document = tomllib.loads(path.read_text(encoding="utf-8"))
    protocol = document["protocol"]
    return Suite(
        name=document["name"],
        description=document.get("description", ""),
        seed=document["seed"],
        modes=_measurement_modes(document.get("modes", [mode.value for mode in MEASUREMENT_MODES])),
        protocol=Protocol(
            timing=TimingProtocol(**protocol["timing"]),
            memory=MemoryProtocol(**protocol["memory"]),
            comm=CommProtocol(**protocol["comm"]),
        ),
        experiments=tuple(_experiment(entry) for entry in document["experiments"]),
    )


def protocol_json(protocol: Protocol, nodes: int) -> dict[str, Any]:
    """Protocol parameters actually used for a network of ``nodes`` nodes."""
    timing = asdict(protocol.timing)
    timing["warmup_rounds"] = protocol.timing.effective_warmup_rounds(nodes)
    return {"timing": timing, "memory": asdict(protocol.memory), "comm": asdict(protocol.comm)}

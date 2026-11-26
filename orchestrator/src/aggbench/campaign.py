"""Run a suite across configurations, appending one JSON record per (point, configuration)."""

from __future__ import annotations

import datetime as dt
import itertools
import json
from collections.abc import Callable, Iterator, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path

from aggbench.measurement import PointSpec, measure_point
from aggbench.records import RunInfo, build_record
from aggbench.suites import ExperimentPoint, Suite
from aggbench.targets import Configuration
from aggbench.topology import Topology, TopologyKind, generate


@dataclass(frozen=True)
class Progress:
    done: int
    total: int
    configuration_id: str
    point: ExperimentPoint
    errors: Mapping[str, str]


class TopologyCache:
    """Generates each topology once per campaign and writes it where runners can read it."""

    def __init__(self, directory: Path, seed: int) -> None:
        self._directory = directory
        self._seed = seed
        self._cache: dict[tuple[TopologyKind, int, int], tuple[Topology, Path]] = {}

    def get(self, kind: TopologyKind, nodes: int, degree: int) -> tuple[Topology, Path]:
        key = (kind, nodes, degree)
        if key not in self._cache:
            topology = generate(kind, nodes, degree, self._seed)
            self._directory.mkdir(parents=True, exist_ok=True)
            path = self._directory / f"{topology.id}.json"
            path.write_text(json.dumps(topology.to_json(), separators=(",", ":")), "utf-8")
            self._cache[key] = (topology, path)
        return self._cache[key]


def _utc_now() -> dt.datetime:
    return dt.datetime.now(dt.UTC)


def _point_specs(
    suite: Suite, topologies: TopologyCache
) -> Iterator[tuple[ExperimentPoint, PointSpec]]:
    for point in suite.points():
        topology, path = topologies.get(point.topology_kind, point.nodes, point.degree)
        yield point, PointSpec(topology, path, point.benchmark, point.params, suite.protocol)


def run_campaign(
    suite: Suite,
    configurations: Sequence[Configuration],
    *,
    versions: Mapping[str, str],
    run: RunInfo,
    output: Path,
    work_dir: Path,
    on_progress: Callable[[Progress], None] = lambda _: None,
    clock: Callable[[], dt.datetime] = _utc_now,
) -> int:
    """Measure every suite point on every configuration; records are flushed one by one."""
    topologies = TopologyCache(work_dir / "topologies", suite.seed)
    total = len(suite.points()) * len(configurations)
    output.parent.mkdir(parents=True, exist_ok=True)
    done = 0
    with output.open("w", encoding="utf-8") as sink:
        points = _point_specs(suite, topologies)
        for (point, spec), configuration in itertools.product(points, configurations):
            record = build_record(
                run,
                configuration=configuration,
                framework_version=versions[configuration.target.language.name],
                axis=point.axis,
                point=spec,
                measurement=measure_point(configuration, spec, suite.modes),
                timestamp=clock(),
            )
            sink.write(json.dumps(record, separators=(",", ":")) + "\n")
            sink.flush()
            done += 1
            on_progress(Progress(done, total, configuration.id, point, record["errors"]))
    return done

"""Golden fixtures that pin down the expected per-node results of every workload.

The fixtures are generated from the reference oracle and committed under
``spec/conformance``. Runners load them in their own unit tests, and ``aggbench verify``
replays them end-to-end through each runner's CLI.
"""

from __future__ import annotations

import json
import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path

from aggbench.benchmarks import Benchmark, Params
from aggbench.oracle import simulate
from aggbench.topology import Topology, k_regular, line

SCHEMA_VERSION = 1
RELATIVE_TOLERANCE = 1e-9
ABSOLUTE_TOLERANCE = 1e-9

ExpectedValue = float | None


@dataclass(frozen=True)
class ConformanceCase:
    topology: Topology
    benchmark: Benchmark
    params: Mapping[str, int] = field(hash=False)
    rounds: int

    @property
    def id(self) -> str:
        suffix = ",".join(f"{key}={value}" for key, value in sorted(self.params.items()))
        return f"{self.topology.id}/{self.benchmark}" + (f"[{suffix}]" if suffix else "")

    @property
    def topology_path(self) -> str:
        return f"topologies/{self.topology.id}.json"

    def expected(self) -> list[ExpectedValue]:
        values = simulate(
            self.topology, self.benchmark, Params.from_mapping(self.params), self.rounds
        )
        return [value if math.isfinite(value) else None for value in values]

    def to_json(self) -> dict[str, object]:
        return {
            "id": self.id,
            "topology": self.topology_path,
            "benchmark": self.benchmark.value,
            "params": dict(self.params),
            "rounds": self.rounds,
            "expected": self.expected(),
        }


_TOPOLOGIES = (
    k_regular(nodes=16, degree=4, seed=7),  # baseline regular neighborhood
    k_regular(nodes=12, degree=3, seed=7),  # odd degree: antipodal links
    line(nodes=10, seed=7),  # long diameter: transient, non-converged values
    k_regular(nodes=4, degree=0, seed=7),  # isolated nodes: empty neighborhoods
)

_WORKLOADS: tuple[tuple[Benchmark, dict[str, int], int], ...] = (
    (Benchmark.NOOP, {}, 4),
    (Benchmark.STATE_COUNTER, {}, 6),
    (Benchmark.NBR_MIN, {}, 4),
    (Benchmark.GRADIENT, {}, 6),
    (Benchmark.CHANNEL, {}, 8),
    (Benchmark.CALL_DEPTH, {"depth": 1}, 3),
    (Benchmark.CALL_DEPTH, {"depth": 5}, 4),
    (Benchmark.COMM_WIDTH, {"width": 1}, 3),
    (Benchmark.COMM_WIDTH, {"width": 4}, 4),
    (Benchmark.DOMAIN_BRANCH, {"branches": 1}, 3),
    (Benchmark.DOMAIN_BRANCH, {"branches": 3}, 4),
    (Benchmark.DOMAIN_BRANCH, {"branches": 4}, 4),
    (Benchmark.VECTOR_PAYLOAD, {"payload_len": 1}, 3),
    (Benchmark.VECTOR_PAYLOAD, {"payload_len": 8}, 4),
)


def conformance_cases() -> list[ConformanceCase]:
    """Every workload variant on every conformance topology."""
    return [
        ConformanceCase(topology, benchmark, params, rounds)
        for topology in _TOPOLOGIES
        for benchmark, params, rounds in _WORKLOADS
    ]


def _cases_document(cases: Sequence[ConformanceCase]) -> str:
    """One case per line keeps the golden file readable and diff-friendly."""
    tolerance = json.dumps({"relative": RELATIVE_TOLERANCE, "absolute": ABSOLUTE_TOLERANCE})
    case_lines = ",\n".join(
        "    " + json.dumps(case.to_json(), separators=(",", ":")) for case in cases
    )
    return (
        "{\n"
        f'  "schema_version": {SCHEMA_VERSION},\n'
        f'  "tolerance": {tolerance},\n'
        '  "cases": [\n'
        f"{case_lines}\n"
        "  ]\n"
        "}\n"
    )


def fixture_files(cases: Sequence[ConformanceCase]) -> dict[str, str]:
    """Relative path -> file content of every fixture file."""
    files = {
        case.topology_path: json.dumps(case.topology.to_json(), separators=(",", ":")) + "\n"
        for case in cases
    }
    files["cases.json"] = _cases_document(cases)
    return files


def write_fixtures(cases: Sequence[ConformanceCase], directory: Path) -> list[Path]:
    """Write the fixtures under ``directory`` and return the written paths."""
    written = []
    for relative_path, content in fixture_files(cases).items():
        path = directory / relative_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        written.append(path)
    return written


def stale_fixtures(cases: Sequence[ConformanceCase], directory: Path) -> list[str]:
    """Relative paths of fixture files that are missing or differ from the oracle."""
    return [
        relative_path
        for relative_path, content in fixture_files(cases).items()
        if not (directory / relative_path).is_file()
        or (directory / relative_path).read_text(encoding="utf-8") != content
    ]


def _values_match(expected: ExpectedValue, actual: ExpectedValue) -> bool:
    if expected is None or actual is None:
        return expected is None and actual is None
    return math.isclose(expected, actual, rel_tol=RELATIVE_TOLERANCE, abs_tol=ABSOLUTE_TOLERANCE)


def results_match(
    expected: Sequence[ExpectedValue], actual: Sequence[ExpectedValue]
) -> tuple[bool, str]:
    """Compare per-node results; ``None`` stands for an unreachable (infinite) value."""
    if len(expected) != len(actual):
        return False, f"length mismatch: expected {len(expected)}, got {len(actual)}"
    for node, (wanted, got) in enumerate(zip(expected, actual, strict=True)):
        if not _values_match(wanted, got):
            return False, f"node {node}: expected {wanted}, got {got}"
    return True, "ok"


@dataclass(frozen=True)
class CaseFixture:
    """A conformance case as read back from the committed fixture files."""

    id: str
    topology_path: Path
    benchmark: Benchmark
    params: Mapping[str, int] = field(hash=False)
    rounds: int
    expected: tuple[ExpectedValue, ...]


def load_cases(cases_file: Path) -> list[CaseFixture]:
    """Read ``cases.json``; topology paths are resolved relative to its directory."""
    document = json.loads(cases_file.read_text(encoding="utf-8"))
    return [
        CaseFixture(
            id=case["id"],
            topology_path=cases_file.parent / case["topology"],
            benchmark=Benchmark(case["benchmark"]),
            params=case["params"],
            rounds=case["rounds"],
            expected=tuple(case["expected"]),
        )
        for case in document["cases"]
    ]

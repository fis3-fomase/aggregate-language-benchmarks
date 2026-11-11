"""Golden per-node results of ``spec/conformance/cases.json``, one test per case."""

import json
import math
from typing import Any

import pytest

from aggbench_phyelds.network import Network
from aggbench_phyelds.params import params_from_json
from aggbench_phyelds.programs import WORKLOADS, program_for
from aggbench_phyelds.sensors import node_sensors
from aggbench_phyelds.topology import load_topology
from tests.spec import CONFORMANCE_DIR

SPEC = json.loads((CONFORMANCE_DIR / "cases.json").read_text())
TOLERANCE = SPEC["tolerance"]


def run_case(case: dict[str, Any]) -> list[float]:
    topology = load_topology(str(CONFORMANCE_DIR / case["topology"]))
    params = params_from_json(case["params"])
    program = program_for(case["benchmark"], params)
    network = Network(program, topology.neighbors, node_sensors(topology, params))
    for _ in range(case["rounds"]):
        network.step()
    return network.results


def matches(actual: float, expected: float | None) -> bool:
    if expected is None:
        return math.isinf(actual) and actual > 0
    return math.isclose(
        actual, expected, rel_tol=TOLERANCE["relative"], abs_tol=TOLERANCE["absolute"]
    )


@pytest.mark.parametrize("case", SPEC["cases"], ids=lambda case: case["id"])
def test_results_match_the_golden_ones(case: dict[str, Any]) -> None:
    if case["benchmark"] not in WORKLOADS:
        pytest.skip("not implemented yet")
    results = run_case(case)

    assert len(results) == len(case["expected"])
    mismatches = [
        (node, actual, expected)
        for node, (actual, expected) in enumerate(zip(results, case["expected"], strict=True))
        if not matches(actual, expected)
    ]
    assert not mismatches

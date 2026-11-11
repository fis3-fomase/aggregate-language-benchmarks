from pathlib import Path

import pytest

from aggbench_phyelds.params import params_from_json
from aggbench_phyelds.sensors import IS_SOURCE, IS_TARGET, PAYLOAD, WEIGHTS, node_sensors
from aggbench_phyelds.topology import load_topology


@pytest.fixture
def sensors(topology_path: Path) -> list[dict[str, object]]:
    return node_sensors(load_topology(str(topology_path)), params_from_json({"payload_len": 3}))


def test_computes_the_sensors_of_every_node(sensors: list[dict[str, object]]) -> None:
    assert len(sensors) == 16


def test_marks_sources_and_targets(sensors: list[dict[str, object]]) -> None:
    assert [node for node, values in enumerate(sensors) if values[IS_SOURCE]] == [0]
    assert [node for node, values in enumerate(sensors) if values[IS_TARGET]] == [8]


def test_maps_each_neighbor_to_the_weight_of_its_edge(sensors: list[dict[str, object]]) -> None:
    assert sensors[0][WEIGHTS] == {1: 1.0, 2: 1.8, 14: 1.5, 15: 1.4}


def test_payload_grows_by_a_thousandth_per_component(sensors: list[dict[str, object]]) -> None:
    assert sensors[4][PAYLOAD] == pytest.approx([5.0, 5.001, 5.002])

from pathlib import Path

from aggbench_phyelds.topology import load_topology


def test_loads_the_graph_of_a_topology_file(topology_path: Path) -> None:
    topology = load_topology(str(topology_path))

    assert topology.nodes == 16
    assert topology.neighbors[0] == (1, 2, 14, 15)
    assert topology.weights[0] == (1.0, 1.8, 1.5, 1.4)
    assert topology.sources == frozenset({0})
    assert topology.targets == frozenset({8})

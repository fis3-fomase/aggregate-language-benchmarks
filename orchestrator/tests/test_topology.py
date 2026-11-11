"""Deterministic static topologies used by every benchmark."""

import pytest

from aggbench.topology import Topology, TopologyKind, generate, k_regular, line, torus_grid


def assert_well_formed(topology: Topology) -> None:
    for node, neighbors in enumerate(topology.neighbors):
        assert list(neighbors) == sorted(set(neighbors)), "neighbors must be sorted and unique"
        assert node not in neighbors, "self loops are not allowed"
        assert len(topology.weights[node]) == len(neighbors)
        for neighbor, weight in zip(neighbors, topology.weights[node], strict=True):
            back = topology.neighbors[neighbor].index(node)
            assert topology.weights[neighbor][back] == weight, "edges must be symmetric"
            assert 1.0 <= weight <= 1.8


class TestKRegular:
    def test_even_degree_gives_exactly_k_neighbors(self) -> None:
        topology = k_regular(nodes=32, degree=6, seed=1)
        assert all(len(n) == 6 for n in topology.neighbors)
        assert_well_formed(topology)

    def test_odd_degree_on_even_nodes_adds_antipodal_edge(self) -> None:
        topology = k_regular(nodes=20, degree=5, seed=3)
        assert all(len(n) == 5 for n in topology.neighbors)
        assert 10 in topology.neighbors[0]
        assert_well_formed(topology)

    def test_degree_is_clamped_to_complete_graph(self) -> None:
        topology = k_regular(nodes=5, degree=64, seed=1)
        assert topology.nominal_degree == 4
        assert all(len(n) == 4 for n in topology.neighbors)

    def test_zero_degree_gives_isolated_nodes(self) -> None:
        topology = k_regular(nodes=4, degree=0, seed=1)
        assert topology.neighbors == ((), (), (), ())
        assert topology.directed_edges == 0

    def test_single_node(self) -> None:
        topology = k_regular(nodes=1, degree=8, seed=1)
        assert topology.neighbors == ((),)
        assert topology.sources == (0,)
        assert topology.targets == (0,)

    def test_rejects_empty_network(self) -> None:
        with pytest.raises(ValueError, match="nodes"):
            k_regular(nodes=0, degree=2, seed=1)

    def test_identifier_encodes_parameters(self) -> None:
        assert k_regular(nodes=16, degree=4, seed=7).id == "kreg_n16_k4_s7"


class TestLine:
    def test_chain_neighbors(self) -> None:
        topology = line(nodes=5, seed=1)
        assert topology.neighbors == ((1,), (0, 2), (1, 3), (2, 4), (3,))
        assert topology.id == "line_n5_s1"
        assert_well_formed(topology)


class TestTorusGrid:
    def test_von_neumann_neighborhood(self) -> None:
        topology = torus_grid(nodes=16, degree=4, seed=1)
        assert all(len(n) == 4 for n in topology.neighbors)
        assert set(topology.neighbors[0]) == {1, 3, 4, 12}
        assert_well_formed(topology)

    def test_moore_neighborhood(self) -> None:
        topology = torus_grid(nodes=16, degree=8, seed=1)
        assert all(len(n) == 8 for n in topology.neighbors)
        assert topology.id == "torus_n16_k8_s1"


class TestCommonProperties:
    def test_source_is_first_node_and_target_is_middle_node(self) -> None:
        topology = k_regular(nodes=10, degree=2, seed=1)
        assert topology.sources == (0,)
        assert topology.targets == (5,)

    def test_weights_depend_on_seed(self) -> None:
        first = k_regular(nodes=16, degree=4, seed=1)
        second = k_regular(nodes=16, degree=4, seed=2)
        assert first.weights != second.weights

    def test_generation_is_deterministic(self) -> None:
        assert k_regular(nodes=64, degree=8, seed=5) == k_regular(nodes=64, degree=8, seed=5)

    def test_mean_degree(self) -> None:
        topology = line(nodes=4, seed=1)
        assert topology.directed_edges == 6
        assert topology.mean_degree == pytest.approx(1.5)


class TestDispatch:
    @pytest.mark.parametrize("kind", list(TopologyKind))
    def test_generate_dispatches_on_kind(self, kind: TopologyKind) -> None:
        assert generate(kind, nodes=16, degree=4, seed=1).kind is kind


class TestJsonRoundTrip:
    def test_round_trip_preserves_topology(self) -> None:
        topology = k_regular(nodes=12, degree=3, seed=9)
        assert Topology.from_json(topology.to_json()) == topology

    def test_json_document_has_schema_fields(self) -> None:
        document = line(nodes=3, seed=1).to_json()
        assert document == {
            "schema_version": 1,
            "topology_id": "line_n3_s1",
            "kind": "line",
            "nodes": 3,
            "degree": 2,
            "seed": 1,
            "sources": [0],
            "targets": [1],
            "neighbors": [[1], [0, 2], [1]],
            "weights": [[1.3], [1.3, 1.6], [1.6]],
        }

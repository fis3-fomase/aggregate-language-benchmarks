"""Reference semantics of every workload, checked against hand-computed values.

All expectations use ``line(3, seed=1)``: ``0 -1.3- 1 -1.6- 2`` with source 0 and target 1.
"""

import math

import pytest

from aggbench.benchmarks import Benchmark, Params, branch_levels
from aggbench.oracle import simulate
from aggbench.topology import k_regular, line

INF = math.inf
LINE = line(nodes=3, seed=1)


def run(benchmark: Benchmark, rounds: int, **params: int) -> list[float]:
    return simulate(LINE, benchmark, Params.from_mapping(params), rounds)


class TestParams:
    def test_defaults(self) -> None:
        assert Params.from_mapping({}) == Params(depth=8, width=4, branches=4, payload_len=1)

    def test_values_are_clamped_to_one(self) -> None:
        assert Params.from_mapping({"depth": 0, "width": -3}) == Params(
            depth=1, width=1, branches=4, payload_len=1
        )

    def test_unknown_keys_are_rejected(self) -> None:
        with pytest.raises(ValueError, match="unknown parameter"):
            Params.from_mapping({"dept": 2})

    @pytest.mark.parametrize(
        ("branches", "levels"), [(1, 0), (2, 1), (3, 2), (4, 2), (5, 3), (16, 4)]
    )
    def test_branch_levels_is_ceil_log2(self, branches: int, levels: int) -> None:
        assert branch_levels(branches) == levels


class TestCanonicalWorkloads:
    def test_noop_returns_zero(self) -> None:
        assert run(Benchmark.NOOP, rounds=3) == [0.0, 0.0, 0.0]

    def test_state_counter_counts_executed_rounds(self) -> None:
        assert run(Benchmark.STATE_COUNTER, rounds=3) == [3.0, 3.0, 3.0]

    def test_nbr_min_sees_only_itself_in_first_round(self) -> None:
        assert run(Benchmark.NBR_MIN, rounds=1) == [0.0, 1.0, 2.0]

    def test_nbr_min_includes_neighbors_afterwards(self) -> None:
        assert run(Benchmark.NBR_MIN, rounds=2) == [0.0, 0.0, 1.0]

    @pytest.mark.parametrize(
        ("rounds", "expected"),
        [(1, [0.0, INF, INF]), (2, [0.0, 1.3, INF]), (3, [0.0, 1.3, 2.9])],
    )
    def test_gradient_propagates_one_hop_per_round(
        self, rounds: int, expected: list[float]
    ) -> None:
        assert run(Benchmark.GRADIENT, rounds=rounds) == pytest.approx(expected)

    def test_gradient_on_isolated_nodes_is_unreachable(self) -> None:
        isolated = k_regular(nodes=3, degree=0, seed=1)
        result = simulate(isolated, Benchmark.GRADIENT, Params(), rounds=4)
        assert result == [0.0, INF, INF]

    @pytest.mark.parametrize(
        ("rounds", "expected"),
        [(1, [0.0, 0.0, 0.0]), (2, [0.0, 1.0, 0.0]), (3, [1.0, 1.0, 0.0])],
    )
    def test_channel_marks_nodes_between_source_and_target(
        self, rounds: int, expected: list[float]
    ) -> None:
        assert run(Benchmark.CHANNEL, rounds=rounds) == expected


class TestParametricWorkloads:
    def test_call_depth_adds_one_per_nesting_level(self) -> None:
        assert run(Benchmark.CALL_DEPTH, rounds=2, depth=3) == [3.0, 3.0, 4.0]

    @pytest.mark.parametrize(
        ("rounds", "expected"), [(1, [1.0, 201.0, 401.0]), (2, [1.0, 1.0, 201.0])]
    )
    def test_comm_width_sums_independent_exchanges(
        self, rounds: int, expected: list[float]
    ) -> None:
        assert run(Benchmark.COMM_WIDTH, rounds=rounds, width=2) == expected

    def test_domain_branch_isolates_different_partitions(self) -> None:
        assert run(Benchmark.DOMAIN_BRANCH, rounds=2, branches=2) == [0.0, 1.0, 2.0]

    def test_domain_branch_with_single_domain_is_nbr_min(self) -> None:
        assert run(Benchmark.DOMAIN_BRANCH, rounds=2, branches=1) == [0.0, 0.0, 1.0]

    def test_vector_payload_sums_first_and_last_component(self) -> None:
        result = run(Benchmark.VECTOR_PAYLOAD, rounds=2, payload_len=2)
        assert result == pytest.approx([6.002, 12.003, 10.002])

    def test_vector_payload_of_length_one(self) -> None:
        assert run(Benchmark.VECTOR_PAYLOAD, rounds=2, payload_len=1) == [6.0, 12.0, 10.0]


def test_rounds_must_be_positive() -> None:
    with pytest.raises(ValueError, match="rounds"):
        run(Benchmark.NOOP, rounds=0)

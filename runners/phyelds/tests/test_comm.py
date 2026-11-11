from typing import Any

from aggbench_phyelds import comm
from tests.builders import experiment
from tests.fakes import FakeProbes
from tests.spec import ISOLATED_4

FORMAT_BYTES = 1
KEY_BYTES = 4
FLOAT32_BYTES = 5
FLOAT64_BYTES = 9


def describe(benchmark: str, **options: Any) -> list[dict[str, Any]]:
    document = comm.run(experiment(benchmark, **options), FakeProbes())
    assert document["mode"] == "comm"
    assert document["wire_format"] == "phyelds-binary-compact"
    nodes: list[dict[str, Any]] = document["nodes"]
    return nodes


def test_sizes_the_compact_binary_message_broadcast_to_every_neighbor() -> None:
    nodes = describe("gradient")

    single_float = FORMAT_BYTES + KEY_BYTES + FLOAT32_BYTES
    double_float = FORMAT_BYTES + KEY_BYTES + FLOAT64_BYTES
    assert nodes[0]["bytes_to"] == [single_float] * 4
    assert nodes[2]["bytes_to"] == [double_float] * 4
    assert all(node["broadcastable"] for node in nodes)


def test_counts_entries_and_depth_of_the_alignment_paths() -> None:
    nodes = describe("gradient")

    assert {(node["entries"], node["max_depth"]) for node in nodes} == {(1, 3)}


def test_call_depth_nests_one_alignment_scope_per_level() -> None:
    nodes = describe("call_depth", params={"depth": 3})

    assert nodes[0]["max_depth"] == len(["call_depth", "d", "d", "neighbors"])


def test_domain_branch_nests_one_function_and_one_branch_per_level() -> None:
    nodes = describe("domain_branch", params={"branches": 4})

    levels = ["branch_on_bit", "left_or_right"] * 2
    assert nodes[0]["max_depth"] == len(["domain_branch", *levels, "neighbors"])


def test_programs_that_share_nothing_send_an_empty_message() -> None:
    nodes = describe("noop")

    assert nodes[0] == {
        "entries": 0,
        "max_depth": 0,
        "bytes_to": [FORMAT_BYTES] * 4,
        "broadcastable": True,
    }


def test_isolated_nodes_send_to_nobody() -> None:
    nodes = describe("gradient", topology=ISOLATED_4)

    assert [node["bytes_to"] for node in nodes] == [[]] * 4

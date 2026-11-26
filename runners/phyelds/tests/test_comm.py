from typing import Any

import pytest

from aggbench_phyelds import comm
from aggbench_phyelds.profiles import COMPACT, DEBUG, PROFILES, Profile
from tests.builders import experiment
from tests.fakes import FakeProbes
from tests.spec import ISOLATED_4

FORMAT_BYTES = 1
KEY_BYTES = 4
STRING_HEADER_BYTES = 2
"""Tag and length of a string shorter than 128 bytes."""
FLOAT32_BYTES = 5
FLOAT64_BYTES = 9

STRUCTURED_WORKLOADS = [
    ("gradient", {}),
    ("channel", {}),
    ("call_depth", {"depth": 5}),
    ("comm_width", {"width": 3}),
    ("domain_branch", {"branches": 4}),
]


def comm_document(benchmark: str, profile: Profile = COMPACT, **options: Any) -> dict[str, Any]:
    document = comm.run(experiment(benchmark, profile=profile, **options), FakeProbes())
    assert document["mode"] == "comm"
    return document


def describe(benchmark: str, profile: Profile = COMPACT, **options: Any) -> list[dict[str, Any]]:
    nodes: list[dict[str, Any]] = comm_document(benchmark, profile, **options)["nodes"]
    return nodes


@pytest.mark.parametrize(
    ("profile", "wire_format"),
    [("compact", "phyelds-binary-compact"), ("debug", "phyelds-binary-debug")],
)
def test_names_the_wire_format_of_the_profile(profile: str, wire_format: str) -> None:
    assert comm_document("gradient", PROFILES[profile])["wire_format"] == wire_format


def test_sizes_the_compact_binary_message_broadcast_to_every_neighbor() -> None:
    nodes = describe("gradient")

    single_float = FORMAT_BYTES + KEY_BYTES + FLOAT32_BYTES
    double_float = FORMAT_BYTES + KEY_BYTES + FLOAT64_BYTES
    assert nodes[0]["bytes_to"] == [single_float] * 4
    assert nodes[2]["bytes_to"] == [double_float] * 4
    assert all(node["broadcastable"] for node in nodes)


def test_sizes_the_debug_binary_message_keyed_by_readable_paths() -> None:
    nodes = describe("gradient", DEBUG)

    key = str(["gradient@0", "metric@0", "exchange@0"])
    single_float = FORMAT_BYTES + STRING_HEADER_BYTES + len(key) + FLOAT32_BYTES
    assert nodes[0]["bytes_to"] == [single_float] * 4
    assert all(node["broadcastable"] for node in nodes)


@pytest.mark.parametrize(
    ("benchmark", "params"), STRUCTURED_WORKLOADS, ids=[name for name, _ in STRUCTURED_WORKLOADS]
)
def test_debug_messages_are_larger_than_compact_ones(
    benchmark: str, params: dict[str, int]
) -> None:
    compact = describe(benchmark, COMPACT, params=params)
    debug = describe(benchmark, DEBUG, params=params)

    assert all(
        readable > hashed
        for compact_node, debug_node in zip(compact, debug, strict=True)
        for hashed, readable in zip(compact_node["bytes_to"], debug_node["bytes_to"], strict=True)
    )


@pytest.mark.parametrize(
    ("benchmark", "params"), STRUCTURED_WORKLOADS, ids=[name for name, _ in STRUCTURED_WORKLOADS]
)
def test_profiles_share_the_entries_and_depth_of_the_paths(
    benchmark: str, params: dict[str, int]
) -> None:
    def structure(profile: Profile) -> list[tuple[int, int]]:
        nodes = describe(benchmark, profile, params=params)
        return [(node["entries"], node["max_depth"]) for node in nodes]

    assert structure(COMPACT) == structure(DEBUG)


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


@pytest.mark.parametrize("profile", PROFILES)
def test_programs_that_share_nothing_send_an_empty_message(profile: str) -> None:
    nodes = describe("noop", PROFILES[profile])

    assert nodes[0] == {
        "entries": 0,
        "max_depth": 0,
        "bytes_to": [FORMAT_BYTES] * 4,
        "broadcastable": True,
    }


def test_isolated_nodes_send_to_nobody() -> None:
    nodes = describe("gradient", topology=ISOLATED_4)

    assert [node["bytes_to"] for node in nodes] == [[]] * 4

"""The JSON Schemas under spec/schemas stay in sync with the documents we produce."""

import json
from pathlib import Path
from typing import Any

import jsonschema
import pytest

from aggbench.topology import Topology, k_regular, line, torus_grid

SPEC = Path(__file__).resolve().parents[2] / "spec"


def schema(name: str) -> dict[str, Any]:
    document: dict[str, Any] = json.loads((SPEC / "schemas" / name).read_text(encoding="utf-8"))
    jsonschema.Draft202012Validator.check_schema(document)
    return document


@pytest.mark.parametrize(
    "topology", [k_regular(16, 4, 1), k_regular(3, 0, 1), line(5, 2), torus_grid(9, 8, 3)]
)
def test_generated_topologies_match_schema(topology: Topology) -> None:
    jsonschema.validate(topology.to_json(), schema("topology.schema.json"))


def test_conformance_fixtures_match_schema() -> None:
    document = json.loads((SPEC / "conformance" / "cases.json").read_text(encoding="utf-8"))
    jsonschema.validate(document, schema("conformance-cases.schema.json"))


@pytest.mark.parametrize(
    "output",
    [
        {"mode": "verify", "results": [0.0, 1.3, None]},
        {
            "mode": "timing",
            "cold_round_ns": 81234,
            "samples": [{"wall_ns": 1203345, "cpu_ns": None}],
            "checksum": 4312.5,
        },
        {"mode": "memory", "retained_bytes": 812345, "allocated_bytes": None, "peak_rss_kib": 1},
        {
            "mode": "comm",
            "wire_format": "scafi3-borer-cbor",
            "nodes": [
                {"entries": 3, "max_depth": None, "bytes_to": [57, 57], "broadcastable": True}
            ],
        },
    ],
)
def test_contract_examples_match_runner_output_schema(output: dict[str, Any]) -> None:
    jsonschema.validate(output, schema("runner-output.schema.json"))


def test_runner_output_schema_rejects_fake_float_times() -> None:
    bad = {"mode": "timing", "cold_round_ns": 1.5, "samples": [], "checksum": 0.0}
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(bad, schema("runner-output.schema.json"))

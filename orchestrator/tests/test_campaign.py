"""Running a whole suite across targets and writing JSON lines."""

import datetime as dt
import json
from pathlib import Path

import jsonschema

from aggbench.campaign import Progress, TopologyCache, run_campaign
from aggbench.records import RunInfo
from aggbench.suites import load_suite
from aggbench.targets import Configuration, Target, configurations
from aggbench.topology import TopologyKind

ROOT = Path(__file__).resolve().parents[2]
SUITE = """
name = "tiny"
seed = 2
modes = ["timing", "memory", "comm"]
[protocol.timing]
warmup_rounds = 1
measure_rounds = 2
repetitions = 2
[protocol.memory]
warmup_rounds = 1
measure_rounds = 2
[protocol.comm]
warmup_rounds = 2
[[experiments]]
axis = "workloads"
nodes = [8]
degrees = [2]
benchmarks = ["noop", "gradient"]
[[experiments]]
axis = "call_depth"
nodes = [8]
degrees = [2]
benchmarks = ["call_depth"]
params = { depth = [1, 3] }
"""


def test_topology_cache_writes_each_topology_once(tmp_path: Path) -> None:
    cache = TopologyCache(tmp_path, seed=5)
    first, first_path = cache.get(TopologyKind.LINE, nodes=4, degree=2)
    second, second_path = cache.get(TopologyKind.LINE, nodes=4, degree=2)
    assert first is second
    assert first_path == second_path == tmp_path / "line_n4_s5.json"
    assert json.loads(first_path.read_text(encoding="utf-8")) == first.to_json()


def test_campaign_writes_one_valid_record_per_point_and_target(
    reference_target: Target, tmp_path: Path
) -> None:
    suite_file = tmp_path / "tiny.toml"
    suite_file.write_text(SUITE, encoding="utf-8")
    suite = load_suite(suite_file)
    output = tmp_path / "results" / "tiny.jsonl"
    progress: list[Progress] = []
    run = RunInfo.start(suite.name, {"cpu": "x"}, dt.datetime.now(dt.UTC))

    written = run_campaign(
        suite,
        [Configuration(reference_target)],
        versions={"reference": "1.0.0"},
        run=run,
        output=output,
        work_dir=tmp_path / "work",
        on_progress=progress.append,
    )

    records = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
    assert written == len(records) == 4
    assert [p.done for p in progress] == [1, 2, 3, 4]
    assert progress[-1].total == 4
    assert all(record["errors"] == {} for record in records)
    assert [r["experiment"]["params"] for r in records[2:]] == [{"depth": 1}, {"depth": 3}]
    schema = json.loads((ROOT / "spec/schemas/measurement-record.schema.json").read_text())
    for record in records:
        record["environment"] = {
            "cpu": "x", "cpus_logical": 1, "cpu_affinity": [0], "memory_gib": 1.0,
            "os": "Linux", "arch": "x86_64", "commit": "c", "in_container": False,
        }  # fmt: skip
        jsonschema.validate(record, schema)


def test_campaign_measures_every_profile(profiled_target: Target, tmp_path: Path) -> None:
    suite_file = tmp_path / "tiny.toml"
    suite_file.write_text(SUITE, encoding="utf-8")
    output = tmp_path / "tiny.jsonl"
    progress: list[Progress] = []

    written = run_campaign(
        load_suite(suite_file),
        configurations([profiled_target]),
        versions={"reference": "1.0.0"},
        run=RunInfo.start("tiny", {"cpu": "x"}, dt.datetime.now(dt.UTC)),
        output=output,
        work_dir=tmp_path / "work",
        on_progress=progress.append,
    )

    records = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
    assert written == 8
    assert [p.configuration_id for p in progress[:2]] == [
        "reference/python@plain",
        "reference/python@in-memory",
    ]
    plain, in_memory = records[:2]
    assert plain["communication"]["wire_format"] == "reference-json-plain"
    assert in_memory["target"]["profile"]["id"] == "in-memory"
    assert in_memory["communication"] is None
    assert in_memory["timing"] is not None
    assert in_memory["errors"] == {}

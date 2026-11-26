"""Minimal runner honouring docs/runner-contract.md, backed by the reference oracle.

Used by the orchestrator's end-to-end tests. Set ``FAKE_RUNNER_BREAK=<benchmark>`` to make
it return wrong results for that benchmark. Its profiles change nothing but the wire format
name; ``in-memory`` has no wire format at all.
"""

import argparse
import json
import math
import os
import sys
import time
from pathlib import Path
from typing import Any

from aggbench.benchmarks import Benchmark, Params
from aggbench.oracle import simulate
from aggbench.topology import Topology

PROFILES = ("plain", "in-memory")
USAGE_ERROR = 2


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--topology", type=Path, required=True)
    parser.add_argument("--benchmark", type=Benchmark, required=True)
    parser.add_argument("--params", type=json.loads, default={})
    parser.add_argument("--warmup-rounds", type=int, required=True)
    parser.add_argument("--measure-rounds", type=int, required=True)
    parser.add_argument("--repetitions", type=int, required=True)
    parser.add_argument("--mode", choices=["verify", "timing", "memory", "comm"], required=True)
    parser.add_argument("--profile", choices=PROFILES)
    return parser.parse_args()


def peak_rss_kib() -> int | None:
    for line in Path("/proc/self/status").read_text(encoding="utf-8").splitlines():
        if line.startswith("VmHWM:"):
            return int(line.split()[1])
    return None


def finite_or_none(value: float) -> float | None:
    return value if math.isfinite(value) else None


def main() -> None:
    args = parse_args()
    topology = Topology.from_json(json.loads(args.topology.read_text(encoding="utf-8")))
    params = Params.from_mapping(args.params)
    output: dict[str, Any]
    if args.mode == "verify":
        results = simulate(topology, args.benchmark, params, args.measure_rounds)
        if os.environ.get("FAKE_RUNNER_BREAK") == args.benchmark.value:
            results = [value + 1 for value in results]
        output = {"mode": "verify", "results": [finite_or_none(v) for v in results]}
    elif args.mode == "timing":
        start = time.perf_counter_ns()
        simulate(topology, args.benchmark, params, args.measure_rounds)
        elapsed = time.perf_counter_ns() - start
        samples = [{"wall_ns": elapsed, "cpu_ns": None} for _ in range(args.repetitions)]
        output = {"mode": "timing", "cold_round_ns": elapsed, "samples": samples, "checksum": 0}
    elif args.mode == "memory":
        output = {
            "mode": "memory",
            "retained_bytes": 1024 * topology.nodes,
            "allocated_bytes": None,
            "peak_rss_kib": peak_rss_kib(),
        }
    else:
        if args.profile == "in-memory":
            sys.exit(USAGE_ERROR)
        nodes = [
            {"entries": 1, "max_depth": 1, "bytes_to": [16] * len(n), "broadcastable": True}
            for n in topology.neighbors
        ]
        wire_format = "-".join(filter(None, ("reference-json", args.profile)))
        output = {"mode": "comm", "wire_format": wire_format, "nodes": nodes}
    sys.stdout.write(json.dumps(output) + "\n")


if __name__ == "__main__":
    main()

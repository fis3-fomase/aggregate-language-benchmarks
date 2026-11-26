"""Small, hand-made schema v3 records for report tests."""

from typing import Any


def record(
    target_id: str,
    benchmark: str,
    wall_median: float | None,
    *,
    axis: str = "workloads",
    params: dict[str, int] | None = None,
    errors: dict[str, str] | None = None,
    profile: str | None = None,
) -> dict[str, Any]:
    language, backend = target_id.split("/")
    profile_json = None
    if profile is not None:
        profile_json = {
            "id": profile, "display_name": profile.title(), "description": f"The {profile} profile",
            "default": False, "modes": ["timing", "memory", "comm"],
        }  # fmt: skip
    timing = None
    if wall_median is not None:
        wall = {
            "median": wall_median, "mean": wall_median, "min": wall_median, "max": wall_median,
            "q1": wall_median, "q3": wall_median, "iqr": 0.0, "p95": wall_median,
            "samples": [wall_median],
        }  # fmt: skip
        timing = {
            "wall_ns_per_node_round": wall,
            "cpu_ns_per_node_round": None,
            "cold_round_ns_per_node": wall_median * 10,
            "node_rounds_per_second": 1e9 / wall_median,
            "checksum": 1.0,
        }
    return {
        "schema_version": 3,
        "run_id": "smoke-20261111T000000Z",
        "timestamp_utc": "2026-11-11T00:00:00+00:00",
        "suite": "smoke",
        "target": {
            "id": target_id,
            "language": language,
            "backend": backend,
            "calculus": "XC",
            "runtime": "native-aot",
            "display_name": target_id,
            "framework_version": "1.0",
            "timing_includes_serialization": False,
            "profile": profile_json,
        },
        "experiment": {
            "axis": axis,
            "benchmark": benchmark,
            "params": params or {},
            "topology": {
                "id": "kreg_n128_k8_s1",
                "kind": "k_regular",
                "nodes": 128,
                "nominal_degree": 8,
                "mean_degree": 8.0,
                "directed_edges": 1024,
            },
        },
        "protocol": {
            "timing": {"warmup_rounds": 1, "measure_rounds": 1, "repetitions": 1},
            "memory": {"warmup_rounds": 1, "measure_rounds": 1},
            "comm": {"warmup_rounds": 1},
        },
        "timing": timing,
        "memory": {
            "peak_rss_mib": 4.0,
            "retained_bytes_per_node": 100.0,
            "alloc_bytes_per_node_round": None,
        },
        "communication": {
            "wire_format": "x-bin",
            "export_entries_mean": 1.0,
            "export_max_depth": None,
            "packet_bytes_per_node_mean": 28.0,
            "delivered_bytes_per_link_mean": 28.0,
            "total_bytes_per_round": 28672.0,
            "anisotropic_ratio": 0.0,
        },
        "errors": errors or {},
        "environment": {"cpu": "Test CPU"},
    }


WORKLOADS = ("noop", "state_counter", "nbr_min", "gradient", "channel")


def workload_records(
    target_id: str, scale: float, profile: str | None = None
) -> list[dict[str, Any]]:
    return [
        record(target_id, name, scale * (i + 1), profile=profile)
        for i, name in enumerate(WORKLOADS)
    ]

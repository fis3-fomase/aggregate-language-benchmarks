"""Host provenance stored with every record."""

from pathlib import Path

from aggbench.environment import cpu_model, host_environment

CPUINFO = "processor\t: 0\nvendor_id\t: GenuineIntel\nmodel name\t: Intel(R) Core(TM) i9\n"


def test_cpu_model_is_read_from_cpuinfo() -> None:
    assert cpu_model(CPUINFO) == "Intel(R) Core(TM) i9"


def test_cpu_model_is_unknown_without_model_name() -> None:
    assert cpu_model("processor : 0\n") == "unknown"


def test_host_environment_describes_the_machine(tmp_path: Path) -> None:
    environment = host_environment(tmp_path, {})
    assert set(environment) == {
        "cpu", "cpus_logical", "cpu_affinity", "memory_gib", "os", "arch", "commit",
        "in_container",
    }  # fmt: skip
    assert environment["commit"] == "unknown", "tmp_path is not a git repository"
    assert environment["cpu_affinity"]


def test_commit_of_this_repository_is_recorded() -> None:
    root = Path(__file__).resolve().parents[2]
    assert host_environment(root, {})["commit"] != "unknown"


def test_commit_can_be_injected_where_git_metadata_is_absent(tmp_path: Path) -> None:
    environment = host_environment(tmp_path, {"AGGBENCH_COMMIT": "1a2b3c4"})
    assert environment["commit"] == "1a2b3c4"

"""Declarative registry of benchmark targets (targets.toml)."""

import stat
from pathlib import Path

import pytest

from aggbench.runner_output import Mode
from aggbench.targets import Calculus, Runtime, load_registry, placeholders_from_env

REGISTRY = """
[languages.fcpp]
display_name = "FCPP"
calculus = "XC"
version = { file = "runners/fcpp/CMakeLists.txt", kind = "cmake-var", key = "FCPP_VERSION" }

[targets."fcpp/cpp-gcc"]
language = "fcpp"
runtime = "native-aot"
display_name = "FCPP (GCC)"
command = ["{BUILD_DIR}/fcpp/fcpp-gcc"]
memory_command = ["{BUILD_DIR}/fcpp/fcpp-gcc-memory"]

[targets."fcpp/js"]
language = "fcpp"
runtime = "managed-jit"
display_name = "FCPP (imaginary JS)"
command = ["{NODE}", "--expose-gc", "{BUILD_DIR}/fcpp/bench.mjs"]
artifacts = ["{BUILD_DIR}/fcpp/bench.mjs"]
timing_includes_serialization = true
"""


@pytest.fixture
def registry_file(tmp_path: Path) -> Path:
    path = tmp_path / "targets.toml"
    path.write_text(REGISTRY, encoding="utf-8")
    return path


def make_executable(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("#!/bin/sh\n", encoding="utf-8")
    path.chmod(path.stat().st_mode | stat.S_IXUSR)


def placeholders(tmp_path: Path) -> dict[str, str]:
    return {"ROOT": str(tmp_path), "BUILD_DIR": str(tmp_path / "build"), "NODE": "/bin/sh"}


def test_loads_targets_with_language_metadata(registry_file: Path, tmp_path: Path) -> None:
    registry = load_registry(registry_file, placeholders(tmp_path))
    target = registry.targets["fcpp/cpp-gcc"]
    assert target.language.name == "fcpp"
    assert target.language.calculus is Calculus.XC
    assert target.backend == "cpp-gcc"
    assert target.runtime is Runtime.NATIVE_AOT
    assert not target.timing_includes_serialization
    assert registry.targets["fcpp/js"].timing_includes_serialization


def test_expands_placeholders(registry_file: Path, tmp_path: Path) -> None:
    target = load_registry(registry_file, placeholders(tmp_path)).targets["fcpp/js"]
    assert target.command == ("/bin/sh", "--expose-gc", f"{tmp_path}/build/fcpp/bench.mjs")


def test_memory_command_defaults_to_command(registry_file: Path, tmp_path: Path) -> None:
    registry = load_registry(registry_file, placeholders(tmp_path))
    native = registry.targets["fcpp/cpp-gcc"]
    assert native.command_for(Mode.MEMORY) == (f"{tmp_path}/build/fcpp/fcpp-gcc-memory",)
    assert native.command_for(Mode.TIMING) == (f"{tmp_path}/build/fcpp/fcpp-gcc",)
    js = registry.targets["fcpp/js"]
    assert js.command_for(Mode.MEMORY) == js.command


def test_target_is_available_only_when_executables_and_artifacts_exist(
    registry_file: Path, tmp_path: Path
) -> None:
    registry = load_registry(registry_file, placeholders(tmp_path))
    native = registry.targets["fcpp/cpp-gcc"]
    assert not native.availability().ready
    assert "fcpp-gcc" in native.availability().reason

    make_executable(tmp_path / "build" / "fcpp" / "fcpp-gcc")
    assert not native.availability().ready, "memory executable is still missing"

    make_executable(tmp_path / "build" / "fcpp" / "fcpp-gcc-memory")
    assert native.availability().ready


def test_declared_artifacts_are_checked(registry_file: Path, tmp_path: Path) -> None:
    js = load_registry(registry_file, placeholders(tmp_path)).targets["fcpp/js"]
    assert "bench.mjs" in js.availability().reason
    (tmp_path / "build" / "fcpp").mkdir(parents=True)
    (tmp_path / "build" / "fcpp" / "bench.mjs").write_text("", encoding="utf-8")
    assert js.availability().ready


def test_unknown_placeholder_is_an_error(tmp_path: Path) -> None:
    path = tmp_path / "targets.toml"
    path.write_text(REGISTRY.replace("{NODE}", "{DENO}"), encoding="utf-8")
    with pytest.raises(ValueError, match="DENO"):
        load_registry(path, placeholders(tmp_path))


def test_target_of_unknown_language_is_an_error(tmp_path: Path) -> None:
    path = tmp_path / "targets.toml"
    misspelled = REGISTRY.replace(
        '"fcpp"\nruntime = "managed-jit"', '"fcp"\nruntime = "managed-jit"'
    )
    path.write_text(misspelled, encoding="utf-8")
    with pytest.raises(ValueError, match="fcp"):
        load_registry(path, placeholders(tmp_path))


def test_placeholders_honour_environment_overrides(tmp_path: Path) -> None:
    resolved = placeholders_from_env(tmp_path, {"AGGBENCH_JAVA": "/opt/jdk/bin/java"})
    assert resolved["JAVA"] == "/opt/jdk/bin/java"
    assert resolved["ROOT"] == str(tmp_path)
    assert resolved["BUILD_DIR"] == str(tmp_path / "build")


def test_repository_registry_is_valid() -> None:
    root = Path(__file__).resolve().parents[2]
    registry = load_registry(root / "targets.toml", placeholders_from_env(root, {}))
    assert registry.targets, "targets.toml must declare at least one target"


class TestSelect:
    def test_without_filters_selects_everything(self, registry_file: Path, tmp_path: Path) -> None:
        registry = load_registry(registry_file, placeholders(tmp_path))
        assert [t.id for t in registry.select()] == ["fcpp/cpp-gcc", "fcpp/js"]

    def test_filters_by_target_and_language(self, registry_file: Path, tmp_path: Path) -> None:
        registry = load_registry(registry_file, placeholders(tmp_path))
        assert [t.id for t in registry.select(target_ids=["fcpp/js"])] == ["fcpp/js"]
        assert registry.select(languages=["yaair"]) == []

    def test_unknown_target_is_an_error(self, registry_file: Path, tmp_path: Path) -> None:
        registry = load_registry(registry_file, placeholders(tmp_path))
        with pytest.raises(ValueError, match="fcpp/cpp-icc"):
            registry.select(target_ids=["fcpp/cpp-icc"])

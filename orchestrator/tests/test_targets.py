"""Declarative registry of benchmark targets (targets.toml)."""

import stat
from pathlib import Path

import pytest

from aggbench.runner_output import Mode
from aggbench.targets import (
    DEFAULT_PROFILES,
    Calculus,
    Registry,
    Runtime,
    configurations,
    load_registry,
    placeholders_from_env,
)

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


PROFILES = """
[languages.collektive]
display_name = "Collektive"
calculus = "XC"
version = { file = "libs.versions.toml", kind = "gradle-catalog", key = "collektive" }

[languages.collektive.profiles.simulation]
display_name = "Simulation"
description = "Full token paths, in memory only"
default = true
modes = ["timing", "memory"]

[languages.collektive.profiles.low-memory-fast]
display_name = "Low memory, fast hash"
description = "One Murmur3 hash per nesting level"

[targets."collektive/jvm"]
language = "collektive"
runtime = "managed-jit"
display_name = "Collektive (JVM 21)"
command = ["{NODE}"]

[targets."collektive/native"]
language = "collektive"
runtime = "native-aot"
display_name = "Collektive (Kotlin/Native)"
command = ["{NODE}"]
"""


def registry_with_profiles(tmp_path: Path, document: str = REGISTRY + PROFILES) -> Registry:
    path = tmp_path / "targets.toml"
    path.write_text(document, encoding="utf-8")
    return load_registry(path, placeholders(tmp_path))


class TestProfiles:
    def test_are_declared_per_language_in_order(self, tmp_path: Path) -> None:
        language = registry_with_profiles(tmp_path).languages["collektive"]
        assert [profile.id for profile in language.profiles] == ["simulation", "low-memory-fast"]
        simulation = language.profiles[0]
        assert simulation.display_name == "Simulation"
        assert simulation.description == "Full token paths, in memory only"
        assert simulation.default
        assert language.default_profile is simulation

    def test_apply_to_every_measurement_mode_unless_restricted(self, tmp_path: Path) -> None:
        simulation, fast = registry_with_profiles(tmp_path).languages["collektive"].profiles
        assert simulation.modes == (Mode.TIMING, Mode.MEMORY)
        assert fast.modes == (Mode.TIMING, Mode.MEMORY, Mode.COMM)
        assert not fast.default

    def test_are_optional(self, tmp_path: Path) -> None:
        language = registry_with_profiles(tmp_path).languages["fcpp"]
        assert language.profiles == ()
        assert language.default_profile is None

    @pytest.mark.parametrize(
        ("original", "replacement", "message"),
        [
            ("default = true\n", "", "exactly one default"),
            ('One Murmur3 hash per nesting level"', 'x"\ndefault = true', "exactly one default"),
            ("profiles.low-memory-fast]", "profiles.Low_Memory]", "invalid profile id"),
            ('modes = ["timing", "memory"]', 'modes = ["timing", "verify"]', "verify"),
        ],
    )
    def test_are_validated(
        self, tmp_path: Path, original: str, replacement: str, message: str
    ) -> None:
        document = REGISTRY + PROFILES.replace(original, replacement, 1)
        with pytest.raises(ValueError, match=message):
            registry_with_profiles(tmp_path, document)


class TestConfigurations:
    def test_measure_every_target_in_every_profile(self, tmp_path: Path) -> None:
        registry = registry_with_profiles(tmp_path)
        assert [c.id for c in configurations(registry.select())] == [
            "fcpp/cpp-gcc",
            "fcpp/js",
            "collektive/jvm@simulation",
            "collektive/jvm@low-memory-fast",
            "collektive/native@simulation",
            "collektive/native@low-memory-fast",
        ]

    def test_can_keep_the_default_profiles(self, tmp_path: Path) -> None:
        registry = registry_with_profiles(tmp_path)
        assert [c.id for c in configurations(registry.select(), [DEFAULT_PROFILES])] == [
            "fcpp/cpp-gcc",
            "fcpp/js",
            "collektive/jvm@simulation",
            "collektive/native@simulation",
        ]

    def test_can_keep_named_profiles(self, tmp_path: Path) -> None:
        registry = registry_with_profiles(tmp_path)
        selected = configurations(registry.select(), ["low-memory-fast"])
        assert [c.id for c in selected] == [
            "collektive/jvm@low-memory-fast",
            "collektive/native@low-memory-fast",
        ]

    def test_unknown_profile_is_an_error(self, tmp_path: Path) -> None:
        registry = registry_with_profiles(tmp_path)
        with pytest.raises(ValueError, match="for-simulation"):
            configurations(registry.select(), ["for-simulation"])

    def test_restrict_measurement_modes_to_the_profile(self, tmp_path: Path) -> None:
        simulation, fast = configurations(registry_with_profiles(tmp_path).select())[2:4]
        every_mode = (Mode.TIMING, Mode.MEMORY, Mode.COMM)
        assert simulation.applicable(every_mode) == (Mode.TIMING, Mode.MEMORY)
        assert fast.applicable((Mode.COMM,)) == (Mode.COMM,)
        assert simulation.profile_id == "simulation"

    def test_without_profiles_keep_the_target_id_and_every_mode(self, tmp_path: Path) -> None:
        gcc = configurations(registry_with_profiles(tmp_path).select())[0]
        assert gcc.id == gcc.target.id == "fcpp/cpp-gcc"
        assert gcc.profile is None
        assert gcc.profile_id is None
        assert gcc.applicable((Mode.COMM,)) == (Mode.COMM,)

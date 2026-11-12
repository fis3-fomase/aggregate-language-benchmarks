"""Framework versions are read from each runner's native manifest."""

from pathlib import Path

import pytest

from aggbench.targets import VersionSource, load_registry, placeholders_from_env
from aggbench.versions import framework_version

MANIFESTS = {
    "pyproject.toml": '[project]\ndependencies = ["numpy>=2", "phyelds==10.0.1"]\n',
    "Cargo.toml": '[dependencies]\nyaair = "0.4.0"\nserde = { version = "1.0.226" }\n',
    "libs.versions.toml": '[versions]\nkotlin = "2.4.10"\ncollektive = "28.3.5"\n',
    "build.sbt": 'val scalaVersion3 = "3.8.1"\nval scafiVersion = "3.3.0"\n',
    "CMakeLists.txt": 'set(FCPP_VERSION "0.9.4")\nset(FCPP_GIT_TAG 9e78292c)\n',
}


@pytest.fixture
def root(tmp_path: Path) -> Path:
    for name, content in MANIFESTS.items():
        (tmp_path / name).write_text(content, encoding="utf-8")
    return tmp_path


@pytest.mark.parametrize(
    ("file", "kind", "key", "version"),
    [
        ("pyproject.toml", "pep508", "phyelds", "10.0.1"),
        ("Cargo.toml", "cargo", "yaair", "0.4.0"),
        ("Cargo.toml", "cargo", "serde", "1.0.226"),
        ("libs.versions.toml", "gradle-catalog", "collektive", "28.3.5"),
        ("build.sbt", "sbt-val", "scafiVersion", "3.3.0"),
        ("CMakeLists.txt", "cmake-var", "FCPP_VERSION", "0.9.4"),
        ("CMakeLists.txt", "cmake-var", "FCPP_GIT_TAG", "9e78292c"),
    ],
)
def test_reads_version(root: Path, file: str, kind: str, key: str, version: str) -> None:
    assert framework_version(root, VersionSource(file, kind, key)) == version


def test_missing_key_is_an_error(root: Path) -> None:
    with pytest.raises(ValueError, match="scafiVersio"):
        framework_version(root, VersionSource("build.sbt", "sbt-val", "scafiVersio"))


def test_unknown_kind_is_an_error(root: Path) -> None:
    with pytest.raises(ValueError, match="maven-pom"):
        framework_version(root, VersionSource("build.sbt", "maven-pom", "x"))


def test_every_language_of_the_repository_has_a_resolvable_version() -> None:
    root = Path(__file__).resolve().parents[2]
    registry = load_registry(root / "targets.toml", placeholders_from_env(root, {}))
    for language in registry.languages.values():
        assert framework_version(root, language.version_source), language.name

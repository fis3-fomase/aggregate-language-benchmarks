"""Publishing uses explicit local results and only advances the gh-pages branch."""

import hashlib
import json
import subprocess
from pathlib import Path

import pytest

from aggbench.publication import SITE_FILES, git, prepare_site, publish_site
from tests.report_fixtures import workload_records

TEMPLATE = '<script type="application/json" id="aggbench-data">[]</script>'


@pytest.fixture
def source(tmp_path: Path) -> Path:
    root = tmp_path / "source"
    root.mkdir()
    git(root, "init", "--initial-branch", "main")
    git(root, "config", "user.name", "Test publisher")
    git(root, "config", "user.email", "publisher@example.com")
    (root / "source.txt").write_text("source code", "utf-8")
    git(root, "add", ".")
    git(root, "commit", "-m", "feat: initial source")
    remote = tmp_path / "remote.git"
    remote.mkdir()
    git(remote, "init", "--bare")
    git(root, "remote", "add", "origin", str(remote))
    git(root, "push", "origin", "main")
    return root


@pytest.fixture
def site(tmp_path: Path) -> Path:
    template = tmp_path / "template.html"
    template.write_text(TEMPLATE, "utf-8")
    results = tmp_path / "local.jsonl"
    results.write_text(
        "".join(json.dumps(row) + "\n" for row in workload_records("fcpp/cpp-gcc", 1.0)), "utf-8"
    )
    directory = tmp_path / "site"
    prepare_site([results], template, directory, "dashboard-revision")
    return directory


def test_prepared_site_has_reports_raw_data_and_provenance(site: Path) -> None:
    assert {path.name for path in site.iterdir()} == set(SITE_FILES)
    snapshot = (site / "measurements.jsonl").read_bytes()
    manifest = json.loads((site / "publication.json").read_text("utf-8"))
    assert manifest["dashboard_commit"] == "dashboard-revision"
    assert manifest["records"] == 5
    assert manifest["measurements_sha256"] == hashlib.sha256(snapshot).hexdigest()
    assert manifest["inputs"] == ["local.jsonl"]
    assert len(snapshot.splitlines()) == 5
    assert '"fcpp/cpp-gcc"' in (site / "index.html").read_text("utf-8")


def test_empty_results_cannot_replace_a_published_site(tmp_path: Path, site: Path) -> None:
    before = (site / "index.html").read_bytes()
    empty = tmp_path / "empty.jsonl"
    empty.touch()
    with pytest.raises(ValueError, match="empty"):
        prepare_site([empty], tmp_path / "template.html", site, "new-revision")
    assert (site / "index.html").read_bytes() == before


def test_missing_template_is_rejected_before_writing(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="dashboard not built"):
        prepare_site([], tmp_path / "missing.html", tmp_path / "site", "revision")
    assert not (tmp_path / "site").exists()


def test_publish_preserves_source_and_appends_pages_history(source: Path, site: Path) -> None:
    source_head = git(source, "rev-parse", "HEAD")
    (site / "private.txt").write_text("must not be published", "utf-8")
    publish_site(source, site, "origin")
    remote = source.parent / "remote.git"
    first = git(remote, "rev-parse", "gh-pages")
    (site / "index.html").write_text("updated dashboard", "utf-8")
    publish_site(source, site, "origin")
    assert git(remote, "rev-parse", "gh-pages^") == first
    assert git(remote, "show", "gh-pages:index.html") == "updated dashboard"
    assert set(git(remote, "ls-tree", "--name-only", "gh-pages").splitlines()) == set(SITE_FILES)
    assert git(remote, "rev-parse", "main") == source_head
    assert git(source, "rev-parse", "HEAD") == source_head
    assert git(source, "branch", "--show-current") == "main"
    assert git(source, "status", "--porcelain") == ""


def test_incomplete_site_does_not_create_a_remote_branch(source: Path, site: Path) -> None:
    (site / "measurements.jsonl").unlink()
    with pytest.raises(ValueError, match="incomplete site"):
        publish_site(source, site, "origin")
    remote = source.parent / "remote.git"
    with pytest.raises(subprocess.CalledProcessError):
        git(remote, "rev-parse", "--verify", "gh-pages")

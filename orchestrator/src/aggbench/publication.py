"""Build a static results snapshot locally and publish it on the gh-pages branch."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import shutil
import subprocess
import tempfile
from collections.abc import Sequence
from pathlib import Path

from aggbench.report.generate import generate_report
from aggbench.report.loading import load_records

SITE_FILES = (
    "index.html", "summary.csv", "summary.md", "summary.tex", "measurements.jsonl",
    "publication.json", ".nojekyll",
)  # fmt: skip
PAGES_BRANCH = "gh-pages"


def git(root: Path, *arguments: str) -> str:
    return subprocess.run(
        ["git", *arguments], cwd=root, check=True, capture_output=True, text=True
    ).stdout.strip()


def prepare_site(inputs: Sequence[Path], template: Path, directory: Path, revision: str) -> Path:
    """Snapshot explicit input files; never run a benchmark or include unrelated local results."""
    if not template.is_file():
        raise ValueError(f"dashboard not built: {template}")
    records = load_records(inputs)
    if not records:
        raise ValueError("cannot publish an empty set of measurements")
    generate_report(records, directory, template)
    (directory / "dashboard.html").replace(directory / "index.html")
    snapshot = "".join(json.dumps(record, ensure_ascii=False) + "\n" for record in records)
    (directory / "measurements.jsonl").write_text(snapshot, encoding="utf-8")
    manifest = {
        "published_at": dt.datetime.now(dt.UTC).isoformat(),
        "dashboard_commit": revision,
        "inputs": [path.name for path in inputs],
        "records": len(records),
        "runs": sorted({record["run_id"] for record in records}),
        "measurements_sha256": hashlib.sha256(snapshot.encode("utf-8")).hexdigest(),
    }
    (directory / "publication.json").write_text(json.dumps(manifest, indent=2) + "\n", "utf-8")
    (directory / ".nojekyll").touch()
    return directory / "index.html"


def publish_site(root: Path, directory: Path, remote: str) -> None:
    """Append a normal commit to gh-pages from a temporary checkout, without force-pushing."""
    for name in SITE_FILES:
        if not (directory / name).is_file():
            raise ValueError(f"incomplete site: {directory / name}")
    url = git(root, "remote", "get-url", "--push", remote)
    author = git(root, "var", "GIT_AUTHOR_IDENT")
    identity, _, _ = author.rpartition(">")
    name, _, email = identity.partition(" <")
    with tempfile.TemporaryDirectory(prefix="aggbench-pages-") as temporary:
        checkout = Path(temporary)
        git(checkout, "init", "--initial-branch", PAGES_BRANCH)
        git(checkout, "config", "user.name", name)
        git(checkout, "config", "user.email", email)
        git(checkout, "remote", "add", "origin", url)
        if git(checkout, "ls-remote", "--heads", "origin", f"refs/heads/{PAGES_BRANCH}"):
            git(checkout, "fetch", "--no-tags", "origin", PAGES_BRANCH)
            git(checkout, "checkout", "-B", PAGES_BRANCH, "FETCH_HEAD")
        for filename in SITE_FILES:
            shutil.copyfile(directory / filename, checkout / filename)
        git(checkout, "add", "--", *SITE_FILES)
        git(checkout, "commit", "-m", "docs(results): publish local benchmark results")
        git(checkout, "push", "origin", f"HEAD:refs/heads/{PAGES_BRANCH}")

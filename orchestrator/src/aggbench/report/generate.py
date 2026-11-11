"""Produce every report artefact for a set of records."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

from aggbench.report.dashboard import write_dashboard
from aggbench.report.loading import Record
from aggbench.report.writers import write_csv, write_latex, write_markdown


def generate_report(
    records: Sequence[Record], directory: Path, dashboard_template: Path
) -> list[Path]:
    """CSV, Markdown and LaTeX summaries, plus the dashboard when its build is available."""
    written = [
        write_csv(records, directory / "summary.csv"),
        write_markdown(records, directory / "summary.md"),
        write_latex(records, directory / "summary.tex"),
    ]
    if dashboard_template.is_file():
        written.append(write_dashboard(records, dashboard_template, directory / "dashboard.html"))
    return written

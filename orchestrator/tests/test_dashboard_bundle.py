"""Embedding records into the self-contained dashboard page."""

import json
import re
from pathlib import Path

import pytest

from aggbench.report.dashboard import embed_records, write_dashboard

TEMPLATE = """<!doctype html><html><head>
<script type="application/json" id="aggbench-data">[]</script>
<script type="module">console.log("app")</script>
</head><body></body></html>"""


def embedded(html: str) -> object:
    match = re.search(r'id="aggbench-data">(.*?)</script>', html, flags=re.DOTALL)
    assert match is not None
    return json.loads(match.group(1))


def test_replaces_the_data_element_content() -> None:
    records = [{"target": {"id": "fcpp/cpp-gcc"}}]
    assert embedded(embed_records(TEMPLATE, records)) == records


def test_escapes_closing_tags_inside_json() -> None:
    html = embed_records(TEMPLATE, [{"note": "</script><script>alert(1)"}])
    assert "</script><script>alert" not in html
    assert embedded(html) == [{"note": "</script><script>alert(1)"}]


def test_keeps_backslashes_intact() -> None:
    assert embedded(embed_records(TEMPLATE, [{"path": "C:\\data"}])) == [{"path": "C:\\data"}]


def test_template_without_data_element_is_rejected() -> None:
    with pytest.raises(ValueError, match="aggbench-data"):
        embed_records("<html></html>", [])


def test_writes_the_page(tmp_path: Path) -> None:
    template = tmp_path / "index.html"
    template.write_text(TEMPLATE, encoding="utf-8")
    page = write_dashboard([{"a": 1}], template, tmp_path / "out" / "dashboard.html")
    assert embedded(page.read_text(encoding="utf-8")) == [{"a": 1}]

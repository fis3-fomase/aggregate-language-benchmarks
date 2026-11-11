"""Embed measurement records into the self-contained dashboard page.

The dashboard build (``dashboard/dist/index.html``) contains exactly one
``<script type="application/json" id="aggbench-data">`` element whose text is a JSON
array of records; the page reads it at start-up.
"""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from pathlib import Path

from aggbench.report.loading import Record

_DATA_ELEMENT = re.compile(
    r'(<script\b[^>]*\bid="aggbench-data"[^>]*>)(.*?)(</script>)', flags=re.DOTALL
)


def embed_records(template: str, records: Sequence[Record]) -> str:
    payload = json.dumps(list(records), separators=(",", ":")).replace("</", "<\\/")
    page, replaced = _DATA_ELEMENT.subn(
        lambda match: match.group(1) + payload + match.group(3), template
    )
    if replaced != 1:
        raise ValueError(f"expected one aggbench-data element in the template, found {replaced}")
    return page


def write_dashboard(records: Sequence[Record], template: Path, output: Path) -> Path:
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(embed_records(template.read_text(encoding="utf-8"), records), "utf-8")
    return output

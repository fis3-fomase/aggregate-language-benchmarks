"""The single JSON line a runner prints."""

import json
import math
from typing import Any


def finite_or_null(value: float) -> float | None:
    """``value``, or ``None`` (JSON ``null``) if it is not finite."""
    return value if math.isfinite(value) else None


def json_line(document: dict[str, Any]) -> str:
    return json.dumps(document)

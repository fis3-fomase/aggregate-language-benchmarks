"""The single JSON line a runner prints."""

import math


def finite_or_null(value: float) -> float | None:
    """``value``, or ``None`` (JSON ``null``) if it is not finite."""
    return value if math.isfinite(value) else None

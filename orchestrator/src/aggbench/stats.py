"""Robust summary statistics for repeated measurements."""

from __future__ import annotations

import math
import statistics
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any

JSON_DECIMALS = 3


def quantile(values: Sequence[float], probability: float) -> float:
    """Quantile with linear interpolation between order statistics (Hyndman-Fan type 7)."""
    if not values:
        raise ValueError("quantile of empty data")
    if not 0.0 <= probability <= 1.0:
        raise ValueError(f"probability must be in [0, 1], got {probability}")
    ordered = sorted(values)
    position = (len(ordered) - 1) * probability
    lower = math.floor(position)
    upper = min(lower + 1, len(ordered) - 1)
    return ordered[lower] + (ordered[upper] - ordered[lower]) * (position - lower)


@dataclass(frozen=True)
class Distribution:
    """Location and spread of a set of samples (one sample per repetition)."""

    median: float
    mean: float
    min: float
    max: float
    q1: float
    q3: float
    p95: float
    samples: tuple[float, ...]

    @property
    def iqr(self) -> float:
        return self.q3 - self.q1

    @classmethod
    def of(cls, samples: Iterable[float]) -> Distribution:
        ordered = tuple(sorted(samples))
        return cls(
            median=statistics.median(ordered),
            mean=statistics.fmean(ordered),
            min=ordered[0],
            max=ordered[-1],
            q1=quantile(ordered, 0.25),
            q3=quantile(ordered, 0.75),
            p95=quantile(ordered, 0.95),
            samples=ordered,
        )

    def scaled(self, factor: float) -> Distribution:
        return Distribution.of(sample * factor for sample in self.samples)

    def to_json(self) -> dict[str, Any]:
        def rounded(value: float) -> float:
            return round(value, JSON_DECIMALS)

        return {
            "median": rounded(self.median),
            "mean": rounded(self.mean),
            "min": rounded(self.min),
            "max": rounded(self.max),
            "q1": rounded(self.q1),
            "q3": rounded(self.q3),
            "iqr": rounded(self.iqr),
            "p95": rounded(self.p95),
            "samples": [rounded(sample) for sample in self.samples],
        }


def geometric_mean(values: Sequence[float]) -> float:
    """Geometric mean of strictly positive values; ``nan`` for no values."""
    if not values:
        return math.nan
    if any(value <= 0 for value in values):
        raise ValueError("geometric mean needs strictly positive values")
    return math.exp(statistics.fmean(math.log(value) for value in values))

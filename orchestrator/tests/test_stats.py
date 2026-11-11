"""Robust summary statistics of repeated measurements."""

import math

import pytest

from aggbench.stats import Distribution, geometric_mean, quantile


class TestQuantile:
    def test_interpolates_linearly_between_order_statistics(self) -> None:
        assert quantile([1.0, 2.0, 3.0, 4.0], 0.25) == pytest.approx(1.75)

    def test_extremes_are_min_and_max(self) -> None:
        values = [5.0, 1.0, 3.0]
        assert quantile(values, 0.0) == 1.0
        assert quantile(values, 1.0) == 5.0

    def test_single_value(self) -> None:
        assert quantile([7.0], 0.95) == 7.0

    def test_rejects_empty_input(self) -> None:
        with pytest.raises(ValueError, match="empty"):
            quantile([], 0.5)

    def test_rejects_probability_out_of_range(self) -> None:
        with pytest.raises(ValueError, match="probability"):
            quantile([1.0], 1.5)


class TestDistribution:
    def test_summarises_samples(self) -> None:
        summary = Distribution.of([4.0, 1.0, 3.0, 2.0, 100.0])
        assert summary.median == 3.0
        assert summary.mean == 22.0
        assert summary.min == 1.0
        assert summary.max == 100.0
        assert summary.q1 == 2.0
        assert summary.q3 == 4.0
        assert summary.iqr == 2.0
        assert summary.p95 == pytest.approx(80.8)
        assert summary.samples == (1.0, 2.0, 3.0, 4.0, 100.0)

    def test_scaling_divides_every_statistic(self) -> None:
        summary = Distribution.of([2.0, 4.0, 6.0]).scaled(0.5)
        assert summary == Distribution.of([1.0, 2.0, 3.0])

    def test_json_rounds_values(self) -> None:
        document = Distribution.of([1.0 / 3.0]).to_json()
        assert document["median"] == 0.333
        assert document["samples"] == [0.333]


class TestGeometricMean:
    def test_of_positive_values(self) -> None:
        assert geometric_mean([1.0, 4.0, 16.0]) == pytest.approx(4.0)

    def test_rejects_non_positive_values(self) -> None:
        with pytest.raises(ValueError, match="positive"):
            geometric_mean([1.0, 0.0])

    def test_of_empty_input_is_nan(self) -> None:
        assert math.isnan(geometric_mean([]))

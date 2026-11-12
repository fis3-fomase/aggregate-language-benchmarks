from pathlib import Path

from aggbench_phyelds.peak_rss import parse_peak_rss_kib, read_peak_rss_kib

STATUS = "Name:\tpython3\nVmPeak:\t  30000 kB\nVmHWM:\t   12345 kB\nVmRSS:\t   12000 kB\n"


def test_peak_rss_is_the_vmhwm_line() -> None:
    assert parse_peak_rss_kib(STATUS) == 12345


def test_peak_rss_is_unknown_without_a_vmhwm_line() -> None:
    assert parse_peak_rss_kib("Name:\tpython3\n") is None


def test_peak_rss_is_unknown_without_a_status_file(tmp_path: Path) -> None:
    assert read_peak_rss_kib(str(tmp_path / "missing")) is None


def test_peak_rss_of_this_process_is_read_from_proc() -> None:
    peak = read_peak_rss_kib()
    assert peak is not None
    assert peak > 0

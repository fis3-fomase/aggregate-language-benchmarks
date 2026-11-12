"""Peak resident set of this process, as Linux reports it in ``/proc/self/status``."""

STATUS_FILE = "/proc/self/status"
PEAK_RSS_FIELD = "VmHWM:"


def parse_peak_rss_kib(status: str) -> int | None:
    """The ``VmHWM`` value (KiB) of a ``/proc/<pid>/status`` text, if present."""
    for line in status.split("\n"):
        if line.startswith(PEAK_RSS_FIELD):
            return int(line.split()[1])
    return None


def read_peak_rss_kib(path: str = STATUS_FILE) -> int | None:
    """Peak resident set of this process in KiB, or ``None`` without ``/proc``."""
    try:
        with open(path) as status:  # noqa: PTH123 - MicroPython has no pathlib
            return parse_peak_rss_kib(status.read())
    except OSError:
        return None

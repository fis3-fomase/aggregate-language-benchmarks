"""The runner: parse the command line, run one mode, print its JSON line."""

import sys

from aggbench_phyelds import comm, memory, timing, verify
from aggbench_phyelds.cli import USAGE, parse_options
from aggbench_phyelds.experiment import Experiment
from aggbench_phyelds.flags import UsageError
from aggbench_phyelds.output import json_line
from aggbench_phyelds.probes import platform_probes
from aggbench_phyelds.programs import WORKLOADS
from aggbench_phyelds.topology import load_topology

MODES = {"verify": verify.run, "timing": timing.run, "memory": memory.run, "comm": comm.run}
SUCCESS = 0
USAGE_ERROR = 2


def main(argv: list[str]) -> int:
    """Run the command line ``argv`` (without the program name); return the exit status."""
    try:
        options = parse_options(argv, WORKLOADS, MODES)
    except UsageError as error:
        print(f"error: {error}", file=sys.stderr)
        print(USAGE, file=sys.stderr)
        return USAGE_ERROR
    experiment = Experiment(
        options.benchmark,
        load_topology(options.topology),
        options.params,
        options.rounds,
        options.profile,
    )
    document = MODES[options.mode](experiment, platform_probes())
    print(json_line(document))
    return SUCCESS

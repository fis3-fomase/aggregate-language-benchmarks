"""What a measurement runs: a workload on a topology, and how many rounds."""

from dataclasses import dataclass
from typing import Any

from aggbench_phyelds.network import COMPACT_PATHS, Network
from aggbench_phyelds.params import Params
from aggbench_phyelds.programs import program_for
from aggbench_phyelds.sensors import node_sensors
from aggbench_phyelds.topology import Topology


@dataclass(frozen=True)
class Rounds:
    """Round counts of the measurement protocol (``W``, ``R`` and ``M`` of the contract)."""

    warmup: int
    measure: int
    repetitions: int


@dataclass(frozen=True)
class Experiment:
    benchmark: str
    topology: Topology
    params: Params
    rounds: Rounds

    def network(self, paths: Any = COMPACT_PATHS) -> Network:
        """A fresh network of the workload, with its sensors computed now."""
        return Network(
            program_for(self.benchmark, self.params),
            self.topology.neighbors,
            node_sensors(self.topology, self.params),
            paths,
        )

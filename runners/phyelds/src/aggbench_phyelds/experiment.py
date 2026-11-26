"""What a measurement runs: a workload on a topology, and how many rounds."""

from dataclasses import dataclass
from typing import Any

from aggbench_phyelds.network import Network
from aggbench_phyelds.params import Params
from aggbench_phyelds.profiles import Profile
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
    profile: Profile

    def network(self) -> Network:
        """A fresh network of the workload on the alignment paths of the profile."""
        return self.network_on(self.profile.paths)

    def network_on(self, paths: Any) -> Network:
        """A fresh network of the workload on the path encoding ``paths``, sensors computed now."""
        return Network(
            program_for(self.benchmark, self.params),
            self.topology.neighbors,
            node_sensors(self.topology, self.params),
            paths,
        )

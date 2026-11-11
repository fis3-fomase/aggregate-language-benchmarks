"""Sensors of each device, computed once when a network is built."""

from aggbench_phyelds.params import Params
from aggbench_phyelds.topology import Topology

IS_SOURCE = "is_source"
IS_TARGET = "is_target"
WEIGHTS = "weights"
"""Weight of the edge to each neighbor, by neighbor id."""
PAYLOAD = "payload"
"""Vector of ``payload_len`` floats shared by ``vector_payload``."""

PAYLOAD_STEP = 0.001
"""Component ``x`` of the payload of node ``i`` is ``(i + 1) + x * PAYLOAD_STEP``."""


def node_sensors(topology: Topology, params: Params) -> list[dict[str, object]]:
    """The sensors of every node, by node index."""
    return [
        {
            IS_SOURCE: node in topology.sources,
            IS_TARGET: node in topology.targets,
            WEIGHTS: dict(zip(topology.neighbors[node], topology.weights[node])),
            PAYLOAD: [(node + 1) + PAYLOAD_STEP * x for x in range(params.payload_len)],
        }
        for node in range(topology.nodes)
    ]

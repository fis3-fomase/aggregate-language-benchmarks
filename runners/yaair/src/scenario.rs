//! What a run executes: a program on a topology.

use crate::network::Network;
use crate::params::Params;
use crate::programs::{Benchmark, Program};
use crate::topology::Topology;

#[derive(Debug)]
pub struct Scenario {
    topology: Topology,
    program: Program,
    payload_len: usize,
}

impl Scenario {
    pub fn new(topology: Topology, benchmark: Benchmark, params: Params) -> Self {
        Self {
            topology,
            program: Program::new(benchmark, &params),
            payload_len: params.payload_len,
        }
    }

    pub fn topology(&self) -> &Topology {
        &self.topology
    }

    /// A fresh network: no device has run yet.
    pub fn network(&self) -> Network {
        Network::new(&self.topology, self.program, self.payload_len)
    }
}

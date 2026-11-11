//! Fixtures shared by the unit tests.

use crate::params::Params;
use crate::programs::Benchmark;
use crate::scenario::Scenario;
use crate::topology::Topology;

pub const TRIANGLE_NODES: usize = 3;

/// `benchmark` with default parameters on three fully connected devices.
pub fn triangle(benchmark: Benchmark) -> Scenario {
    let topology = Topology::parse(
        r#"{"nodes":3,"sources":[0],"targets":[2],
            "neighbors":[[1,2],[0,2],[0,1]],"weights":[[1.0,1.0],[1.0,1.0],[1.0,1.0]]}"#,
    )
    .unwrap();
    Scenario::new(topology, benchmark, Params::default())
}

//! YAAIR runner of the aggregate language microbenchmarks (see `docs/runner-contract.md`).

#[cfg(feature = "count-alloc")]
mod alloc_counter;
pub mod cli;
mod error;
pub mod modes;
pub mod network;
pub mod output;
pub mod params;
pub mod probes;
pub mod programs;
pub mod scenario;
pub mod sensors;
#[cfg(test)]
mod test_support;
pub mod topology;
pub mod wire;

pub use error::Error;

use cli::Cli;
use modes::{Mode, comm, memory, timing, verify};
use output::Output;
use scenario::Scenario;
use topology::Topology;

/// Runs the measurement protocol selected on the command line.
pub fn run(cli: &Cli) -> Result<Output, Error> {
    let topology = Topology::load(&cli.topology)?;
    let scenario = Scenario::new(topology, cli.benchmark, cli.params);
    let rounds = cli.rounds();
    let output = match cli.mode {
        Mode::Verify => Output::Verify(verify::run(&scenario, rounds.measure)?),
        Mode::Timing => Output::Timing(timing::run(&scenario, rounds)?),
        Mode::Memory => Output::Memory(memory::run(&scenario, rounds)?),
        Mode::Comm => Output::Comm(comm::run(&scenario, rounds)?),
    };
    Ok(output)
}

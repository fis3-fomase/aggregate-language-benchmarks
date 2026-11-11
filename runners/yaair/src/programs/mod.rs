//! The benchmark workloads, written with YAAIR's aggregate constructs.

use clap::ValueEnum;
use yaair::yaair::aggregate::{Aggregate, AggregateError};

use crate::params::Params;
use crate::sensors::Sensors;
use crate::topology::DeviceId;

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
#[value(rename_all = "snake_case")]
pub enum Benchmark {
    Noop,
}

/// A benchmark together with the parameters it uses.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Program {
    Noop,
}

impl Program {
    pub fn new(benchmark: Benchmark, _params: &Params) -> Self {
        match benchmark {
            Benchmark::Noop => Self::Noop,
        }
    }

    /// Runs one round of the program on a device.
    pub fn run<A: Aggregate<DeviceId>>(
        self,
        _vm: &mut A,
        _sensors: &Sensors,
    ) -> Result<f64, AggregateError> {
        match self {
            Self::Noop => Ok(0.0),
        }
    }
}

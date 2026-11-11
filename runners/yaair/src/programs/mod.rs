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
    StateCounter,
    NbrMin,
}

/// A benchmark together with the parameters it uses.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Program {
    Noop,
    StateCounter,
    NbrMin,
}

impl Program {
    pub fn new(benchmark: Benchmark, _params: &Params) -> Self {
        match benchmark {
            Benchmark::Noop => Self::Noop,
            Benchmark::StateCounter => Self::StateCounter,
            Benchmark::NbrMin => Self::NbrMin,
        }
    }

    /// Runs one round of the program on a device.
    pub fn run<A: Aggregate<DeviceId>>(
        self,
        vm: &mut A,
        sensors: &Sensors,
    ) -> Result<f64, AggregateError> {
        match self {
            Self::Noop => Ok(0.0),
            Self::StateCounter => Ok(rounds_so_far(vm)),
            Self::NbrMin => neighborhood_min(vm, sensors.uid),
        }
    }
}

fn rounds_so_far<A: Aggregate<DeviceId>>(vm: &mut A) -> f64 {
    f64::from(vm.repeat(&0_u32, |count, _| count + 1))
}

/// Minimum of `value` over the device and its aligned neighbors.
fn neighborhood_min<A: Aggregate<DeviceId>>(
    vm: &mut A,
    value: DeviceId,
) -> Result<f64, AggregateError> {
    Ok(f64::from(*vm.neighboring(&value)?.min()))
}

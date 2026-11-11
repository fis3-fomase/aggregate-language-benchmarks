//! The benchmark workloads, written with YAAIR's aggregate constructs.

mod fields;

use clap::ValueEnum;
use yaair::yaair::aggregate::{Aggregate, AggregateError};
use yaair::yaair::data::field::Field;

use crate::params::Params;
use crate::sensors::Sensors;
use crate::topology::DeviceId;

/// Slack added to the source-target distance when deciding channel membership.
const CHANNEL_WIDTH: f64 = 0.5;

/// Exchange `k` of device `i` in `comm_width` shares `i * WIDTH_STRIDE + k`.
const WIDTH_STRIDE: DeviceId = 100;

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
#[value(rename_all = "snake_case")]
pub enum Benchmark {
    Noop,
    StateCounter,
    NbrMin,
    Gradient,
    Channel,
    CallDepth,
    CommWidth,
    DomainBranch,
    VectorPayload,
}

/// A benchmark together with the parameters it uses.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Program {
    Noop,
    StateCounter,
    NbrMin,
    Gradient,
    Channel,
    CallDepth { depth: u32 },
    CommWidth { width: u32 },
    DomainBranch { branches: u32, levels: u32 },
    VectorPayload,
}

impl Program {
    pub fn new(benchmark: Benchmark, params: &Params) -> Self {
        match benchmark {
            Benchmark::Noop => Self::Noop,
            Benchmark::StateCounter => Self::StateCounter,
            Benchmark::NbrMin => Self::NbrMin,
            Benchmark::Gradient => Self::Gradient,
            Benchmark::Channel => Self::Channel,
            Benchmark::CallDepth => Self::CallDepth {
                depth: params.depth,
            },
            Benchmark::CommWidth => Self::CommWidth {
                width: params.width,
            },
            Benchmark::DomainBranch => Self::DomainBranch {
                branches: params.branches,
                levels: branch_levels(params.branches),
            },
            Benchmark::VectorPayload => Self::VectorPayload,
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
            Self::Gradient => metric(vm, sensors.is_source, &sensors.weights),
            Self::Channel => channel(vm, sensors),
            Self::CallDepth { depth } => nested(vm, depth, sensors.uid),
            Self::CommWidth { width } => independent_exchanges(vm, width, sensors.uid),
            Self::DomainBranch { branches, levels } => {
                domain_tree(vm, levels, sensors.uid % branches, sensors.uid)
            }
            Self::VectorPayload => payload_sum(vm, &sensors.payload),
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

/// Distance from the closest device where `is_source` holds, through weighted edges.
fn metric<A: Aggregate<DeviceId>>(
    vm: &mut A,
    is_source: bool,
    weights: &Field<DeviceId, f64>,
) -> Result<f64, AggregateError> {
    vm.share(&f64::INFINITY, |_, distances| {
        if is_source {
            0.0
        } else {
            distances
                .aligned_map(weights, |distance, weight| distance + weight)
                .min_by_without_self(f64::total_cmp)
                .copied()
                .unwrap_or(f64::INFINITY)
        }
    })
}

/// 1.0 on the devices lying on a shortest path between the sources and the targets.
fn channel<A: Aggregate<DeviceId>>(vm: &mut A, sensors: &Sensors) -> Result<f64, AggregateError> {
    let to_source = align(vm, |vm| metric(vm, sensors.is_source, &sensors.weights))?;
    let to_target = align(vm, |vm| metric(vm, sensors.is_target, &sensors.weights))?;
    let local = if sensors.is_target {
        to_source
    } else {
        f64::INFINITY
    };
    let between = align(vm, |vm| {
        vm.share(&f64::INFINITY, |_, gossiped| {
            local.min(*gossiped.min_by(f64::total_cmp))
        })
    })?;
    let on_channel = between.is_finite() && to_source + to_target <= between + CHANNEL_WIDTH;
    Ok(if on_channel { 1.0 } else { 0.0 })
}

/// `depth` nested alignment scopes around a neighborhood minimum, each adding one.
fn nested<A: Aggregate<DeviceId>>(
    vm: &mut A,
    depth: u32,
    value: DeviceId,
) -> Result<f64, AggregateError> {
    let inner = if depth <= 1 {
        neighborhood_min(vm, value)
    } else {
        align(vm, |vm| nested(vm, depth - 1, value))
    };
    Ok(inner? + 1.0)
}

/// Sum of `width` neighborhood minima, each exchanged in its own alignment scope.
fn independent_exchanges<A: Aggregate<DeviceId>>(
    vm: &mut A,
    width: u32,
    uid: DeviceId,
) -> Result<f64, AggregateError> {
    (0..width)
        .map(|k| align(vm, |vm| neighborhood_min(vm, uid * WIDTH_STRIDE + k)))
        .sum()
}

/// Depth of the binary branch tree that separates `branches` domains: `ceil(log2 branches)`.
fn branch_levels(branches: u32) -> u32 {
    u32::BITS - (branches - 1).leading_zeros()
}

/// Neighborhood minimum within the domain `partition`, isolated by `level` nested branches
/// whose arms run the same code: only the branch alignment separates the domains.
fn domain_tree<A: Aggregate<DeviceId>>(
    vm: &mut A,
    level: u32,
    partition: u32,
    value: DeviceId,
) -> Result<f64, AggregateError> {
    if level == 0 {
        return neighborhood_min(vm, value);
    }
    let bit_set = (partition >> (level - 1)) & 1 == 1;
    let subtree = |vm: &mut A| domain_tree(vm, level - 1, partition, value);
    vm.branch(bit_set, subtree, subtree)
}

/// First plus last component of the neighborhood sum of the whole payload vectors.
fn payload_sum<A: Aggregate<DeviceId>>(
    vm: &mut A,
    payload: &Vec<f64>,
) -> Result<f64, AggregateError> {
    let total = fields::componentwise_sum(&vm.neighboring(payload)?);
    Ok(total[0] + total[total.len() - 1])
}

/// Opens an alignment scope around `body`. YAAIR has no explicit `align`: its idiom is a
/// `branch` on a constant condition, whose invocation counter tells the scopes apart.
fn align<A, V>(vm: &mut A, body: impl FnOnce(&mut A) -> V) -> V
where
    A: Aggregate<DeviceId>,
{
    vm.branch(true, body, |_| {
        unreachable!("an alignment scope always takes its first arm")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn branch_levels_is_the_ceiling_of_the_binary_logarithm() {
        let levels: Vec<u32> = (1..=9).map(branch_levels).collect();
        assert_eq!(levels, [0, 1, 2, 2, 3, 3, 3, 3, 4]);
    }
}

//! Synchronous, double-buffered network of YAAIR virtual machines (contract §3).
//!
//! YAAIR only hands out the outbound message of a device already serialized, and only
//! accepts inbound messages as decoded value trees: every message is decoded once and its
//! value tree is cloned into the inbox of each neighbor.

use yaair::yaair::aggregate::{AggregateError, VM};
use yaair::yaair::messages::inbound::InboundMessage;
use yaair::yaair::messages::valuetree::ValueTree;

use crate::programs::Program;
use crate::sensors::Sensors;
use crate::topology::{DeviceId, Topology};
use crate::wire::{self, Bincode, WireError};

type Vm = VM<DeviceId, Bincode>;

#[derive(Debug, thiserror::Error)]
pub enum RoundError {
    #[error("device {device} failed its round: {cause}")]
    Aggregate {
        device: DeviceId,
        cause: AggregateError,
    },
    #[error("device {device} sent an undecodable message: {source}")]
    Wire { device: DeviceId, source: WireError },
}

/// A message as sent on the wire and as decoded for its receivers.
pub struct Message {
    wire: Vec<u8>,
    tree: ValueTree,
}

impl Message {
    pub fn wire(&self) -> &[u8] {
        &self.wire
    }
}

struct Device {
    vm: Vm,
    sensors: Sensors,
    neighbors: Vec<DeviceId>,
    result: f64,
}

impl Device {
    fn new(sensors: Sensors, neighbors: Vec<DeviceId>) -> Self {
        Self {
            vm: Vm::new(sensors.uid, Bincode),
            sensors,
            neighbors,
            result: f64::NAN,
        }
    }

    fn round(&mut self, program: Program, previous: &[Message]) -> Result<Message, RoundError> {
        let device = self.sensors.uid;
        let failed = |cause| RoundError::Aggregate { device, cause };
        let inbox = self.inbox(previous);
        self.vm.prepare_new_round(inbox);
        self.result = program.run(&mut self.vm, &self.sensors).map_err(failed)?;
        let wire = self.vm.get_outbound().map_err(failed)?;
        let tree =
            wire::decode_value_tree(&wire).map_err(|source| RoundError::Wire { device, source })?;
        Ok(Message { wire, tree })
    }

    fn inbox(&self, previous: &[Message]) -> InboundMessage<DeviceId> {
        let delivered = self.neighbors.iter().filter_map(|&neighbor| {
            let message = previous.get(neighbor as usize)?;
            Some((neighbor, message.tree.clone()))
        });
        InboundMessage::new(delivered.collect())
    }

    fn reset(&mut self) {
        self.vm = Vm::new(self.sensors.uid, Bincode);
    }
}

pub struct Network {
    program: Program,
    devices: Vec<Device>,
    /// Messages sent in the last step, indexed by sender; empty before the first step.
    sent: Vec<Message>,
}

impl Network {
    pub fn new(topology: &Topology, program: Program, payload_len: usize) -> Self {
        let devices = topology.devices().map(|uid| {
            let neighbors = topology.neighbors[uid as usize].clone();
            Device::new(Sensors::of(topology, uid, payload_len), neighbors)
        });
        Self {
            program,
            devices: devices.collect(),
            sent: Vec::new(),
        }
    }

    /// Runs a round on every device in ascending order, each seeing the messages sent in
    /// the previous step. Returns the step checksum: the sum of the finite results.
    pub fn step(&mut self) -> Result<f64, RoundError> {
        let program = self.program;
        let previous = &self.sent;
        let sent = self
            .devices
            .iter_mut()
            .map(|device| device.round(program, previous))
            .collect::<Result<_, _>>()?;
        self.sent = sent;
        Ok(self.results().filter(|result| result.is_finite()).sum())
    }

    /// Runs `steps` steps; returns the sum of their checksums.
    pub fn run(&mut self, steps: u32) -> Result<f64, RoundError> {
        (0..steps).map(|_| self.step()).sum()
    }

    /// Drops every state and message: the next step behaves like the first one.
    pub fn reset(&mut self) {
        self.devices.iter_mut().for_each(Device::reset);
        self.sent.clear();
    }

    /// Result of each device in the last step.
    pub fn results(&self) -> impl Iterator<Item = f64> + '_ {
        self.devices.iter().map(|device| device.result)
    }

    pub fn sent(&self) -> &[Message] {
        &self.sent
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::programs::Benchmark;
    use crate::test_support::{TRIANGLE_NODES, triangle};

    fn network(benchmark: Benchmark) -> Network {
        triangle(benchmark).network()
    }

    #[test]
    fn nothing_is_sent_before_the_first_step() {
        assert!(network(Benchmark::Noop).sent().is_empty());
    }

    #[test]
    fn every_device_sends_one_message_per_step() {
        let mut network = network(Benchmark::Noop);
        network.step().unwrap();
        assert_eq!(network.sent().len(), TRIANGLE_NODES);
        assert!(
            network
                .sent()
                .iter()
                .all(|message| !message.wire().is_empty())
        );
    }

    #[test]
    fn a_step_returns_the_sum_of_the_results() {
        let mut network = network(Benchmark::Noop);
        assert_eq!(network.step().unwrap(), 0.0);
        assert_eq!(network.results().collect::<Vec<_>>(), [0.0; TRIANGLE_NODES]);
    }

    #[test]
    fn running_several_steps_sums_their_checksums() {
        let mut network = network(Benchmark::StateCounter);
        assert_eq!(network.run(3).unwrap(), 3.0 * (1.0 + 2.0 + 3.0));
    }

    #[test]
    fn reset_restarts_every_device_from_its_first_round() {
        let mut network = network(Benchmark::StateCounter);
        network.step().unwrap();
        network.step().unwrap();
        network.reset();
        network.step().unwrap();
        assert_eq!(network.results().collect::<Vec<_>>(), [1.0; TRIANGLE_NODES]);
    }

    #[test]
    fn reset_drops_the_sent_messages() {
        let mut network = network(Benchmark::Noop);
        network.step().unwrap();
        network.reset();
        assert!(network.sent().is_empty());
    }
}

//! Per-device sensors, computed once when the network is built.

use yaair::yaair::data::field::Field;

use crate::topology::{DeviceId, Topology};

/// Component `x` of device `i`'s payload is `(i + 1) + x * PAYLOAD_STEP`.
const PAYLOAD_STEP: f64 = 0.001;

/// Local entry of the weight field: a device is at distance zero from itself.
const SELF_WEIGHT: f64 = 0.0;

#[derive(Debug)]
pub struct Sensors {
    pub uid: DeviceId,
    pub is_source: bool,
    pub is_target: bool,
    /// Weight of the edge towards each neighbor.
    pub weights: Field<DeviceId, f64>,
    pub payload: Vec<f64>,
}

impl Sensors {
    pub fn of(topology: &Topology, uid: DeviceId, payload_len: usize) -> Self {
        let index = uid as usize;
        let edges = topology.neighbors[index]
            .iter()
            .copied()
            .zip(topology.weights[index].iter().copied());
        Self {
            uid,
            is_source: topology.sources.contains(&uid),
            is_target: topology.targets.contains(&uid),
            weights: Field::new(SELF_WEIGHT, edges.collect()),
            payload: payload(uid, payload_len),
        }
    }
}

fn payload(uid: DeviceId, len: usize) -> Vec<f64> {
    let base = f64::from(uid + 1);
    (0..len)
        .map(|component| base + component as f64 * PAYLOAD_STEP)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn line() -> Topology {
        Topology::parse(
            r#"{"nodes":3,"sources":[0],"targets":[2],
                "neighbors":[[1],[0,2],[1]],"weights":[[1.0],[1.0,1.5],[1.5]]}"#,
        )
        .unwrap()
    }

    #[test]
    fn identifies_sources_and_targets() {
        let topology = line();
        let flags = |uid| {
            let sensors = Sensors::of(&topology, uid, 1);
            (sensors.uid, sensors.is_source, sensors.is_target)
        };
        assert_eq!(flags(0), (0, true, false));
        assert_eq!(flags(1), (1, false, false));
        assert_eq!(flags(2), (2, false, true));
    }

    #[test]
    fn exposes_edge_weights_as_a_neighbor_field() {
        let sensors = Sensors::of(&line(), 1, 1);
        assert_eq!(
            sensors.weights,
            Field::new(0.0, HashMap::from([(0, 1.0), (2, 1.5)]))
        );
    }

    #[test]
    fn builds_the_payload_vector_from_the_device_id() {
        let sensors = Sensors::of(&line(), 2, 3);
        assert_eq!(sensors.payload, [3.0, 3.001, 3.002]);
    }
}

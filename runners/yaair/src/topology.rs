//! Topology files (`spec/schemas/topology.schema.json`).

use std::path::{Path, PathBuf};
use std::{fs, io};

use serde::Deserialize;

/// Device identifier: the index of the node in the topology.
pub type DeviceId = u32;

#[derive(Debug, thiserror::Error)]
pub enum TopologyError {
    #[error("cannot read topology {}: {source}", path.display())]
    Io { path: PathBuf, source: io::Error },
    #[error("malformed topology: {0}")]
    Json(#[from] serde_json::Error),
    #[error("inconsistent topology: {0}")]
    Invalid(String),
}

#[derive(Debug, Deserialize)]
pub struct Topology {
    pub nodes: usize,
    pub sources: Vec<DeviceId>,
    pub targets: Vec<DeviceId>,
    /// `neighbors[i]`: ascending neighbors of device `i`.
    pub neighbors: Vec<Vec<DeviceId>>,
    /// `weights[i][k]`: weight of the edge between `i` and `neighbors[i][k]`.
    pub weights: Vec<Vec<f64>>,
}

impl Topology {
    pub fn load(path: &Path) -> Result<Self, TopologyError> {
        let json = fs::read_to_string(path).map_err(|source| TopologyError::Io {
            path: path.to_owned(),
            source,
        })?;
        Self::parse(&json)
    }

    pub fn parse(json: &str) -> Result<Self, TopologyError> {
        let topology: Self = serde_json::from_str(json)?;
        topology.validate()?;
        Ok(topology)
    }

    pub fn devices(&self) -> impl Iterator<Item = DeviceId> + use<> {
        0..self.device_count()
    }

    fn device_count(&self) -> DeviceId {
        DeviceId::try_from(self.nodes).expect("validated device count")
    }

    fn validate(&self) -> Result<(), TopologyError> {
        let invalid = |reason: String| Err(TopologyError::Invalid(reason));
        if DeviceId::try_from(self.nodes).is_err() {
            return invalid(format!("{} nodes exceed the device id range", self.nodes));
        }
        if self.neighbors.len() != self.nodes || self.weights.len() != self.nodes {
            return invalid(format!(
                "expected neighbors and weights for {} nodes",
                self.nodes
            ));
        }
        if let Some(node) =
            (0..self.nodes).find(|&i| self.neighbors[i].len() != self.weights[i].len())
        {
            return invalid(format!(
                "node {node} has a weight count different from its degree"
            ));
        }
        let mut referenced = self
            .sources
            .iter()
            .chain(&self.targets)
            .chain(self.neighbors.iter().flatten());
        if let Some(unknown) = referenced.find(|&&id| id >= self.device_count()) {
            return invalid(format!("unknown device {unknown}"));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LINE: &str = r#"{"schema_version":1,"topology_id":"line_n3","kind":"line","nodes":3,
        "sources":[0],"targets":[2],"neighbors":[[1],[0,2],[1]],"weights":[[1.0],[1.0,1.5],[1.5]]}"#;

    #[test]
    fn parses_a_topology_ignoring_descriptive_fields() {
        let topology = Topology::parse(LINE).unwrap();
        assert_eq!(topology.nodes, 3);
        assert_eq!(topology.sources, [0]);
        assert_eq!(topology.targets, [2]);
        assert_eq!(topology.neighbors, [vec![1], vec![0, 2], vec![1]]);
        assert_eq!(topology.weights, [vec![1.0], vec![1.0, 1.5], vec![1.5]]);
    }

    #[test]
    fn enumerates_devices_in_ascending_order() {
        let topology = Topology::parse(LINE).unwrap();
        assert_eq!(topology.devices().collect::<Vec<_>>(), [0, 1, 2]);
    }

    #[test]
    fn rejects_malformed_json() {
        assert!(matches!(Topology::parse("{"), Err(TopologyError::Json(_))));
    }

    #[test]
    fn rejects_a_neighbor_list_per_node_mismatch() {
        let json = r#"{"nodes":2,"sources":[],"targets":[],"neighbors":[[]],"weights":[[]]}"#;
        assert!(matches!(
            Topology::parse(json),
            Err(TopologyError::Invalid(_))
        ));
    }

    #[test]
    fn rejects_weights_not_matching_neighbors() {
        let json =
            r#"{"nodes":2,"sources":[],"targets":[],"neighbors":[[1],[0]],"weights":[[1.0],[]]}"#;
        assert!(matches!(
            Topology::parse(json),
            Err(TopologyError::Invalid(_))
        ));
    }

    #[test]
    fn rejects_unknown_devices() {
        let unknown_neighbor =
            r#"{"nodes":1,"sources":[],"targets":[],"neighbors":[[1]],"weights":[[1.0]]}"#;
        let unknown_source =
            r#"{"nodes":1,"sources":[3],"targets":[],"neighbors":[[]],"weights":[[]]}"#;
        let unknown_target =
            r#"{"nodes":1,"sources":[],"targets":[3],"neighbors":[[]],"weights":[[]]}"#;
        for json in [unknown_neighbor, unknown_source, unknown_target] {
            assert!(matches!(
                Topology::parse(json),
                Err(TopologyError::Invalid(_))
            ));
        }
    }

    #[test]
    fn reports_unreadable_files() {
        let missing = Path::new("/nonexistent/topology.json");
        assert!(matches!(
            Topology::load(missing),
            Err(TopologyError::Io { .. })
        ));
    }
}

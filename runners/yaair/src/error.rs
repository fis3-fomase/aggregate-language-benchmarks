//! Failures of a run that is not a usage error (exit code 1).

use crate::network::RoundError;
use crate::topology::TopologyError;
use crate::wire::WireError;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Topology(#[from] TopologyError),
    #[error(transparent)]
    Round(#[from] RoundError),
    #[error("cannot describe a message: {0}")]
    Wire(#[from] WireError),
}

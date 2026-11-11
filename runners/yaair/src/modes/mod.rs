//! Measurement protocols (contract §5).

pub mod comm;
pub mod memory;
pub mod timing;
pub mod verify;

use clap::ValueEnum;

/// How many rounds the modes run (contract §1).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rounds {
    /// Rounds executed before measuring.
    pub warmup: u32,
    /// Rounds per measured sample, or rounds to run in `verify`.
    pub measure: u32,
    /// Number of timing samples.
    pub repetitions: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum Mode {
    Verify,
    Timing,
    Memory,
    Comm,
}

//! Measurement protocols (contract §5).

pub mod verify;

use clap::ValueEnum;

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum Mode {
    Verify,
    Timing,
    Memory,
    Comm,
}

//! Wire format of the messages: bincode through YAAIR's `Serializer` abstraction.

use bincode::config::{self, Configuration, Fixint, LittleEndian, NoLimit};
use bincode::error::{DecodeError, EncodeError};
use serde::{Deserialize, Serialize};
use yaair::yaair::messages::outbound::OutboundMessage;
use yaair::yaair::messages::path::Path;
use yaair::yaair::messages::serializer::Serializer;
use yaair::yaair::messages::valuetree::ValueTree;

use crate::topology::DeviceId;

/// Stable identifier of the wire format reported in `comm` mode.
pub const WIRE_FORMAT: &str = "yaair-bincode";

/// Bincode 1 compatible encoding: fixed-width little-endian integers, `u64` lengths.
const CONFIG: Configuration<LittleEndian, Fixint, NoLimit> = config::legacy();

/// Separator of the tokens in the rendering of a YAAIR `Path` (inverse of `Path::from`).
const PATH_SEPARATOR: char = '/';

#[derive(Debug, thiserror::Error)]
pub enum WireError {
    #[error("cannot encode: {0}")]
    Encode(#[from] EncodeError),
    #[error("cannot decode: {0}")]
    Decode(#[from] DecodeError),
}

/// YAAIR serializer backed by bincode: it encodes every shared value and the envelope.
#[derive(Debug, Default, Clone, Copy)]
pub struct Bincode;

impl Serializer for Bincode {
    type Error = WireError;

    fn serialize<T: Serialize>(&self, value: &T) -> Result<Vec<u8>, WireError> {
        Ok(bincode::serde::encode_to_vec(value, CONFIG)?)
    }

    fn deserialize<T: for<'de> Deserialize<'de>>(&self, bytes: &[u8]) -> Result<T, WireError> {
        let (value, _bytes_read) = bincode::serde::decode_from_slice(bytes, CONFIG)?;
        Ok(value)
    }
}

/// Decodes an outbound message into the value tree its receivers are given.
pub fn decode_value_tree(wire: &[u8]) -> Result<ValueTree, WireError> {
    let message: OutboundMessage<DeviceId> = Bincode.deserialize(wire)?;
    Ok(message.into_inner())
}

/// Structure of an encoded message: how many values it carries and its deepest path.
#[derive(Debug, PartialEq, Eq)]
pub struct MessageShape {
    pub entries: usize,
    pub max_depth: usize,
}

/// Serde layout of `OutboundMessage`: YAAIR exposes no way to enumerate the paths of a
/// `ValueTree`, so they are read back from the encoding, as YAAIR's own `Path` values.
#[derive(Deserialize)]
struct EncodedMessage {
    _sender: DeviceId,
    tree: EncodedValueTree,
}

#[derive(Deserialize)]
struct EncodedValueTree {
    entries: Vec<(Path, Vec<u8>)>,
}

impl MessageShape {
    pub fn of(wire: &[u8]) -> Result<Self, WireError> {
        let message: EncodedMessage = Bincode.deserialize(wire)?;
        let entries = message.tree.entries;
        Ok(Self {
            entries: entries.len(),
            max_depth: entries
                .iter()
                .map(|(path, _)| depth(path))
                .max()
                .unwrap_or(0),
        })
    }
}

fn depth(path: &Path) -> usize {
    path.to_string().split(PATH_SEPARATOR).count()
}

#[cfg(test)]
mod tests {
    use super::*;
    use yaair::yaair::aggregate::{Aggregate, VM};
    use yaair::yaair::messages::path::Path;

    fn outbound_of(program: impl FnOnce(&mut VM<DeviceId, Bincode>)) -> Vec<u8> {
        let mut vm = VM::new(7, Bincode);
        program(&mut vm);
        vm.get_outbound().unwrap()
    }

    #[test]
    fn round_trips_values() {
        let payload = vec![1.5, f64::INFINITY, -0.0];
        let bytes = Bincode.serialize(&payload).unwrap();
        assert_eq!(Bincode.deserialize::<Vec<f64>>(&bytes).unwrap(), payload);
    }

    #[test]
    fn encodes_like_bincode_1_with_fixed_width_little_endian_integers() {
        assert_eq!(Bincode.serialize(&1u32).unwrap(), [1, 0, 0, 0]);
        assert_eq!(
            Bincode.serialize(&vec![9u8]).unwrap(),
            [1, 0, 0, 0, 0, 0, 0, 0, 9]
        );
    }

    #[test]
    fn rejects_truncated_input() {
        assert!(Bincode.deserialize::<f64>(&[0, 0, 0]).is_err());
    }

    #[test]
    fn decodes_the_value_tree_of_an_outbound_message() {
        let wire = outbound_of(|vm| {
            vm.share(&f64::INFINITY, |_, _| 2.5).unwrap();
        });
        let tree = decode_value_tree(&wire).unwrap();
        let shared = tree.get(&Path::from("share:0")).unwrap();
        assert_eq!(Bincode.deserialize::<f64>(shared).unwrap(), 2.5);
    }

    #[test]
    fn a_single_shared_double_takes_51_bytes() {
        // sender (4) + entry count (8) + token count (8) + token length (8) + "share:0" (7)
        // + value length (8) + f64 (8)
        let wire = outbound_of(|vm| {
            vm.share(&0.0, |_, _| 1.0).unwrap();
        });
        assert_eq!(wire.len(), 51);
    }

    #[test]
    fn describes_the_entries_and_the_deepest_path_of_a_message() {
        let wire = outbound_of(|vm| {
            vm.neighboring(&1u32).unwrap();
            vm.branch(
                true,
                |vm| vm.branch(false, |_| (), |vm| drop(vm.neighboring(&2u32))),
                |_| (),
            );
        });
        let shape = MessageShape::of(&wire).unwrap();
        assert_eq!(
            shape,
            MessageShape {
                entries: 2,
                max_depth: 3
            }
        );
    }

    #[test]
    fn an_empty_message_has_no_entries() {
        let shape = MessageShape::of(&outbound_of(|_| ())).unwrap();
        assert_eq!(
            shape,
            MessageShape {
                entries: 0,
                max_depth: 0
            }
        );
    }
}

"""
Performance profiles (``docs/runner-contract.md``, section 1.1): the alignment path encodings
that Phyelds offers its applications through ``MutableEngine(paths=...)``.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Profile:
    paths: str
    """The ``paths`` encoding of ``MutableEngine`` and ``run_round``."""
    wire_format: str
    """What the binary codec writes on these paths, as ``comm`` names it."""


COMPACT = Profile(paths="compact", wire_format="phyelds-binary-compact")
"""``CompactPaths``: each path is a 30-bit integer, hashed segment by segment."""

DEBUG = Profile(paths="debug", wire_format="phyelds-binary-debug")
"""``DebugPaths``: each path is the readable string of its ``name@counter`` segments."""

PROFILES = {"compact": COMPACT, "debug": DEBUG}
"""The profiles, by the identifier ``--profile`` takes."""

DEFAULT = "compact"
"""The profile without ``--profile``: the paths the many-device hosts of Phyelds default to."""

"""The language of the reference runner in tests/fakes, with and without profiles."""

from aggbench.runner_output import MEASUREMENT_MODES, Mode
from aggbench.targets import Calculus, Language, Profile, VersionSource

REFERENCE_LANGUAGE = Language(
    name="reference",
    display_name="Reference",
    calculus=Calculus.XC,
    version_source=VersionSource("orchestrator/tests/fakes/pyproject.toml", "pep508", "reference"),
)

PLAIN = Profile("plain", "Plain", "Every mode applies", default=True, modes=MEASUREMENT_MODES)
IN_MEMORY = Profile(
    "in-memory", "In memory", "No wire format", default=False, modes=(Mode.TIMING, Mode.MEMORY)
)

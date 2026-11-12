#pragma once

#include <cstdint>
#include <optional>

//! Platform probes of the runner contract (section 6).
namespace fcpp_runner::probes {

//! Monotonic clock, in nanoseconds.
std::int64_t wall_ns();

//! CPU time (user + system) of the calling thread in nanoseconds, if the platform provides it.
std::optional<std::int64_t> cpu_ns();

//! C++ has no garbage collector: there is nothing to collect.
inline void collect_garbage() {}

} // namespace fcpp_runner::probes

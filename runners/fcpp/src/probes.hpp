#pragma once

#include <cstdint>
#include <optional>
#include <string_view>

//! Platform probes of the runner contract (section 6).
namespace fcpp_runner::probes {

//! Monotonic clock, in nanoseconds.
std::int64_t wall_ns();

//! CPU time (user + system) of the calling thread in nanoseconds, if the platform provides it.
std::optional<std::int64_t> cpu_ns();

//! C++ has no garbage collector: there is nothing to collect.
inline void collect_garbage() {}

//! The `VmHWM` value (KiB) of a `/proc/<pid>/status` text, if present.
std::optional<std::uint64_t> parse_peak_rss_kib(std::string_view status);

//! Peak resident set of this process in KiB, read from `/proc/self/status`.
std::optional<std::uint64_t> peak_rss_kib();

} // namespace fcpp_runner::probes

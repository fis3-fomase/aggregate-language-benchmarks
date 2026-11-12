#pragma once

#include <cstdint>
#include <optional>

#include "modes/round_plan.hpp"
#include "network.hpp"

namespace fcpp_runner {

struct memory_report {
    std::optional<std::int64_t> retained_bytes;
    std::optional<std::uint64_t> allocated_bytes;
    std::optional<std::uint64_t> peak_rss_kib;
};

//! Measures the heap retained by a network after `W` rounds, the bytes allocated by the
//! following `R` rounds, and the peak resident set of the process.
memory_report run_memory(network_factory const& make_network, round_plan const& plan);

} // namespace fcpp_runner

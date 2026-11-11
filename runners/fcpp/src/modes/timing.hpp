#pragma once

#include <cstdint>
#include <optional>
#include <vector>

#include "modes/round_plan.hpp"
#include "network.hpp"

namespace fcpp_runner {

struct timing_sample {
    std::int64_t wall_ns = 0;
    std::optional<std::int64_t> cpu_ns;
};

struct timing_report {
    std::int64_t cold_round_ns = 0;
    std::vector<timing_sample> samples;
    double checksum = 0;
};

//! Times the cold round, warms up for `W` rounds, then takes `M` samples of `R` rounds, each one
//! on a restarted network whose inboxes are primed by two untimed steps.
timing_report run_timing(network_factory const& make_network, round_plan const& plan);

} // namespace fcpp_runner

#pragma once

#include <vector>

#include "modes/round_plan.hpp"
#include "network.hpp"

namespace fcpp_runner {

struct verify_report {
    std::vector<double> results;
};

//! Runs `R` steps on a fresh network and reports the results of the last one.
verify_report run_verify(network_factory const& make_network, round_plan const& plan);

} // namespace fcpp_runner

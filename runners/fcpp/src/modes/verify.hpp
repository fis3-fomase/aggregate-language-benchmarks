#pragma once

#include <cstddef>
#include <vector>

#include "network.hpp"

namespace fcpp_runner {

struct verify_report {
    std::vector<double> results;
};

//! Runs `rounds` steps on a fresh network and reports the results of the last one.
verify_report run_verify(network_factory const& make_network, std::size_t rounds);

} // namespace fcpp_runner

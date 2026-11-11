#pragma once

#include <memory>

#include "network.hpp"
#include "topology.hpp"
#include "workload.hpp"

namespace fcpp_runner {

std::unique_ptr<network> make_network(benchmark workload, topology const& graph,
                                      workload_params const& params);

} // namespace fcpp_runner

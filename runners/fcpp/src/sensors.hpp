#pragma once

#include <vector>

#include "lib/data/field.hpp"
#include "lib/settings.hpp"

#include "topology.hpp"
#include "workload.hpp"

namespace fcpp_runner {

//! Per-node inputs of the aggregate programs, computed once when the network is built.
struct node_sensors {
    bool is_source = false;
    bool is_target = false;
    //! Weight of the edge towards each neighbor (+infinity for non-neighbors).
    fcpp::field<fcpp::real_t> nbr_weight;
    std::vector<fcpp::real_t> payload;
};

std::vector<node_sensors> make_sensors(topology const& graph, workload_params const& params);

} // namespace fcpp_runner

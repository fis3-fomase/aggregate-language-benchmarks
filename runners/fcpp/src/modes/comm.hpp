#pragma once

#include <cstddef>
#include <optional>
#include <string>
#include <vector>

#include "modes/round_plan.hpp"
#include "network.hpp"

namespace fcpp_runner {

struct node_messages {
    std::size_t entries = 0;
    std::optional<std::size_t> max_depth;
    std::vector<std::size_t> bytes_to;
    bool broadcastable = true;
};

struct comm_report {
    std::string wire_format;
    std::vector<node_messages> nodes;
};

//! Describes, node by node, the messages sent in the last of `W` rounds.
comm_report run_comm(network_factory const& make_network, round_plan const& plan);

} // namespace fcpp_runner

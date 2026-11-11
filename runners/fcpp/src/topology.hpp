#pragma once

#include <cstddef>
#include <filesystem>
#include <istream>
#include <vector>

namespace fcpp_runner {

using node_index = std::size_t;

//! Static weighted graph described by `spec/schemas/topology.schema.json`.
struct topology {
    std::size_t nodes = 0;
    std::vector<node_index> sources;
    std::vector<node_index> targets;
    std::vector<std::vector<node_index>> neighbors;
    std::vector<std::vector<double>> weights;
};

//! Parses and validates a topology; throws `std::runtime_error` when it is malformed.
topology read_topology(std::istream& input);

topology load_topology(std::filesystem::path const& path);

} // namespace fcpp_runner

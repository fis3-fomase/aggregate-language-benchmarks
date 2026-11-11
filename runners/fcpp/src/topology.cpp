#include "topology.hpp"

#include <algorithm>
#include <fstream>
#include <stdexcept>
#include <string>

#include <nlohmann/json.hpp>

namespace fcpp_runner {

namespace {

topology parse(nlohmann::json const& document) {
    return topology{
        .nodes = document.at("nodes").get<std::size_t>(),
        .sources = document.at("sources").get<std::vector<node_index>>(),
        .targets = document.at("targets").get<std::vector<node_index>>(),
        .neighbors = document.at("neighbors").get<std::vector<std::vector<node_index>>>(),
        .weights = document.at("weights").get<std::vector<std::vector<double>>>(),
    };
}

void require(bool condition, std::string const& message) {
    if (!condition) {
        throw std::runtime_error("invalid topology: " + message);
    }
}

void require_in_range(std::vector<node_index> const& ids, std::size_t nodes,
                      std::string const& field) {
    require(std::ranges::all_of(ids, [nodes](node_index id) { return id < nodes; }),
            field + " id out of range");
}

void validate(topology const& graph) {
    require(graph.neighbors.size() == graph.nodes, "neighbors must have one row per node");
    require(graph.weights.size() == graph.nodes, "weights must have one row per node");
    require_in_range(graph.sources, graph.nodes, "sources");
    require_in_range(graph.targets, graph.nodes, "targets");
    for (std::size_t node = 0; node < graph.nodes; ++node) {
        require_in_range(graph.neighbors[node], graph.nodes, "neighbors");
        require(graph.weights[node].size() == graph.neighbors[node].size(),
                "weights must have one entry per neighbor");
    }
}

} // namespace

topology read_topology(std::istream& input) {
    topology graph;
    try {
        graph = parse(nlohmann::json::parse(input));
    } catch (nlohmann::json::exception const& error) {
        throw std::runtime_error(std::string{"invalid topology: "} + error.what());
    }
    validate(graph);
    return graph;
}

topology load_topology(std::filesystem::path const& path) {
    std::ifstream input{path};
    if (!input) {
        throw std::runtime_error("cannot open topology " + path.string());
    }
    return read_topology(input);
}

} // namespace fcpp_runner

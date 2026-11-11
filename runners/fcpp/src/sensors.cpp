#include "sensors.hpp"

#include <algorithm>
#include <limits>
#include <utility>

namespace fcpp_runner {

namespace {

constexpr fcpp::real_t payload_step = 0.001;
constexpr fcpp::real_t no_edge_weight = std::numeric_limits<fcpp::real_t>::infinity();

bool contains(std::vector<node_index> const& ids, node_index node) {
    return std::ranges::find(ids, node) != ids.end();
}

fcpp::field<fcpp::real_t> weight_field(std::vector<node_index> const& neighbors,
                                       std::vector<double> const& weights) {
    std::vector<fcpp::device_t> ids(neighbors.begin(), neighbors.end());
    std::vector<fcpp::real_t> values{no_edge_weight};
    values.insert(values.end(), weights.begin(), weights.end());
    return fcpp::details::make_field(std::move(ids), std::move(values));
}

std::vector<fcpp::real_t> payload_of(node_index node, int length) {
    std::vector<fcpp::real_t> payload(static_cast<std::size_t>(length));
    for (std::size_t x = 0; x < payload.size(); ++x) {
        payload[x] =
            static_cast<fcpp::real_t>(node + 1) + (payload_step * static_cast<fcpp::real_t>(x));
    }
    return payload;
}

} // namespace

std::vector<node_sensors> make_sensors(topology const& graph, workload_params const& params) {
    std::vector<node_sensors> sensors;
    sensors.reserve(graph.nodes);
    for (node_index node = 0; node < graph.nodes; ++node) {
        sensors.push_back({
            .is_source = contains(graph.sources, node),
            .is_target = contains(graph.targets, node),
            .nbr_weight = weight_field(graph.neighbors[node], graph.weights[node]),
            .payload = payload_of(node, params.payload_len),
        });
    }
    return sensors;
}

} // namespace fcpp_runner

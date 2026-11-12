#include "output.hpp"

#include <cmath>
#include <optional>

namespace fcpp_runner {

namespace {

nlohmann::ordered_json finite_or_null(double value) {
    return std::isfinite(value) ? nlohmann::ordered_json(value) : nlohmann::ordered_json(nullptr);
}

template <typename T>
nlohmann::ordered_json value_or_null(std::optional<T> const& value) {
    return value ? nlohmann::ordered_json(*value) : nlohmann::ordered_json(nullptr);
}

} // namespace

nlohmann::ordered_json to_json(verify_report const& report) {
    auto results = nlohmann::ordered_json::array();
    for (double const value : report.results) {
        results.push_back(finite_or_null(value));
    }
    return {{"mode", "verify"}, {"results", std::move(results)}};
}

nlohmann::ordered_json to_json(timing_report const& report) {
    auto samples = nlohmann::ordered_json::array();
    for (auto const& sample : report.samples) {
        samples.push_back({{"wall_ns", sample.wall_ns}, {"cpu_ns", value_or_null(sample.cpu_ns)}});
    }
    return {
        {"mode", "timing"},
        {"cold_round_ns", report.cold_round_ns},
        {"samples", std::move(samples)},
        {"checksum", report.checksum},
    };
}

nlohmann::ordered_json to_json(memory_report const& report) {
    return {
        {"mode", "memory"},
        {"retained_bytes", value_or_null(report.retained_bytes)},
        {"allocated_bytes", value_or_null(report.allocated_bytes)},
        {"peak_rss_kib", value_or_null(report.peak_rss_kib)},
    };
}

nlohmann::ordered_json to_json(comm_report const& report) {
    auto nodes = nlohmann::ordered_json::array();
    for (auto const& node : report.nodes) {
        nodes.push_back({
            {"entries", node.entries},
            {"max_depth", value_or_null(node.max_depth)},
            {"bytes_to", node.bytes_to},
            {"broadcastable", node.broadcastable},
        });
    }
    return {{"mode", "comm"}, {"wire_format", report.wire_format}, {"nodes", std::move(nodes)}};
}

} // namespace fcpp_runner

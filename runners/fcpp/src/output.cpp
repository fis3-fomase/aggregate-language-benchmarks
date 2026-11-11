#include "output.hpp"

#include <cmath>

namespace fcpp_runner {

namespace {

nlohmann::ordered_json finite_or_null(double value) {
    return std::isfinite(value) ? nlohmann::ordered_json(value) : nlohmann::ordered_json(nullptr);
}

} // namespace

nlohmann::ordered_json to_json(verify_report const& report) {
    auto results = nlohmann::ordered_json::array();
    for (double const value : report.results) {
        results.push_back(finite_or_null(value));
    }
    return {{"mode", "verify"}, {"results", std::move(results)}};
}

} // namespace fcpp_runner

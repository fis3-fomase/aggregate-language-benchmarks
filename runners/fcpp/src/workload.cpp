#include "workload.hpp"

#include <algorithm>
#include <array>
#include <cstdint>
#include <limits>
#include <string>
#include <utility>

#include <nlohmann/json.hpp>

#include "usage_error.hpp"

namespace fcpp_runner {

namespace {

constexpr int min_parameter_value = 1;

struct parameter_field {
    std::string_view name;
    int workload_params::* member;
};

constexpr std::array parameter_fields{
    parameter_field{.name = "depth", .member = &workload_params::depth},
    parameter_field{.name = "width", .member = &workload_params::width},
    parameter_field{.name = "branches", .member = &workload_params::branches},
    parameter_field{.name = "payload_len", .member = &workload_params::payload_len},
};

int workload_params::* field_named(std::string const& key) {
    auto const* const field = std::ranges::find(parameter_fields, key, &parameter_field::name);
    if (field == parameter_fields.end()) {
        throw usage_error("unknown parameter " + key);
    }
    return field->member;
}

int clamped_value(std::string const& key, nlohmann::json const& value) {
    if (!value.is_number_integer()) {
        throw usage_error("parameter " + key + " must be an integer");
    }
    if (!value.is_number_unsigned()) {
        return min_parameter_value;
    }
    auto const raw = value.get<std::uint64_t>();
    if (std::cmp_greater(raw, std::numeric_limits<int>::max())) {
        throw usage_error("parameter " + key + " is out of range");
    }
    return std::max(min_parameter_value, static_cast<int>(raw));
}

} // namespace

workload_params parse_params(std::string_view json) {
    auto const document = nlohmann::json::parse(json, nullptr, false);
    if (!document.is_object()) {
        throw usage_error("--params must be a JSON object");
    }
    workload_params params;
    for (auto const& [key, value] : document.items()) {
        params.*field_named(key) = clamped_value(key, value);
    }
    return params;
}

} // namespace fcpp_runner
